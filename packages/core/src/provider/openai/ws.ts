import { once } from "node:events"
import { isDeepStrictEqual } from "node:util"
import { isContextOverflow } from "@opencode-ai/llm"
import WebSocket from "ws"
import { APICallError } from "@ai-sdk/provider"
import { NetworkProxy } from "../../network-proxy"
import { ProviderError } from "../error"
import { isRecord } from "../../util/record"
import { Option, Schema } from "effect"

const parseEvent = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)))
const SUCCESS: readonly unknown[] = Object.freeze(["response.completed", "response.done"])
const TERMINAL: readonly unknown[] = Object.freeze([...SUCCESS, "response.failed", "response.incomplete", "error"])
// 额度通知和请求创建回执早于模型输出，不能让它们提前确认增量请求。
const DELIVERY = /^(?:error$|response\.(?!created$|queued$|in_progress$|metadata$))/

export const PROTOCOL_HEADER = "responses_websockets=2026-02-06"
export const MESSAGE_TOO_BIG_CLOSE_CODE = 1009

export interface ConnectResponsesWebSocketOptions {
  url: string
  headers: Record<string, string>
  timeout?: number
  signal?: AbortSignal
}

export interface StreamResponsesWebSocketOptions {
  socket: WebSocket
  body: Record<string, unknown>
  idleTimeout?: number
  signal?: AbortSignal
  cancel?: AbortController
  onEvent?: (event: Item, text: string, error?: WrappedError) =>
    string | ProviderError.ResponseStreamError | Promise<Response> | undefined
  onComplete?: (event: Record<string, unknown>) => void
  onTerminal?: (event: Record<string, unknown>) => void
  onConnectionInvalid?: (error: ProviderError.ResponseStreamError, closeCode?: number) => void
  onAbort?: (error: Error) => void
}

export interface WrappedError {
  status: number
  headers?: Record<string, string>
  body: string
}

export function toWebSocketUrl(url: string) {
  return url.replace(/^http/, "ws")
}

export async function connectResponsesWebSocket(options: ConnectResponsesWebSocketOptions) {
  options.signal?.throwIfAborted()
  const route = await NetworkProxy.resolveProxyRoute(
    options.url.replace(/^wss:/, "https:").replace(/^ws:/, "http:"),
    "provider",
  )
  options.signal?.throwIfAborted()
  const headers: Record<string, string> = {
    ...options.headers,
    "openai-beta": options.headers["openai-beta"] ?? PROTOCOL_HEADER,
  }
  delete headers["content-length"]

  const connect = { headers, ...(route.type === "proxy" ? { proxy: route.proxy } : {}) }
  const socket = new WebSocket(options.url, connect)
  socket.on("error", () => {
    if (socket.readyState === WebSocket.OPEN) socket.terminate()
  })
  const timeout = options.timeout ? AbortSignal.timeout(options.timeout) : undefined
  const signal = AbortSignal.any([options.signal, timeout].filter(s => s !== undefined))
  try {
    await once(socket, "open", { signal })
    return socket
  } catch (error) {
    socket.terminate()
    options.signal?.throwIfAborted()
    if (timeout?.aborted) throw new Error("WebSocket connect timed out", { cause: error })
    throw error
  }
}

export function streamResponsesWebSocket(options: StreamResponsesWebSocketOptions) {
  const { socket, onEvent = (_event, text) => text, onTerminal = () => {} } = options
  const encoder = new TextEncoder()
  const { cancel = new AbortController() } = options
  const signal = options.signal ?? cancel.signal
  let completed = false
  let idleTimer: ReturnType<typeof setTimeout> | undefined
  let controller: ReadableStreamDefaultController<Uint8Array>

  function cleanup() {
    completed = true
    if (idleTimer) clearTimeout(idleTimer)
    socket.onmessage = socket.onerror = socket.onclose = null
    signal.removeEventListener("abort", onAbort)
  }

  function onAbort() {
    const error = abortError(signal)
    cleanup()
    socket.terminate()
    options.onAbort?.(error)
    controller.error(error)
  }

  function invalidate(error: ProviderError.ResponseStreamError, closeCode?: number) {
    if (completed) return
    cleanup()
    options.onConnectionInvalid?.(error, closeCode)
    controller.error(error)
  }

  function resetIdleTimeout(message: string) {
    if (completed) return
    if (!options.idleTimeout) return
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(() => invalidate(new ProviderError.ResponseStreamError(message)), options.idleTimeout)
  }

  function onMessage({ data }: WebSocket.MessageEvent) {
    if (typeof data !== "string") {
      return invalidate(new ProviderError.ResponseStreamError("Unexpected binary WebSocket frame"))
    }
    const text = data
    const event: Record<string, unknown> = Option.getOrElse(parseEvent(text), () => ({}))
    const wrappedError = parseWrappedError(event, text)
    const frame = onEvent(event, text, wrappedError)
    if (frame instanceof Error) return invalidate(frame)
    if (typeof frame !== "string") {
      cleanup()
      if (!frame) return controller.close()
      void frame.then(async response => {
        if (!response.ok || !response.body) {
          const [body] = await Promise.allSettled([response.clone().text()])
          throw new APICallError({
            url: socket.url,
            message: response.statusText,
            statusCode: response.status,
            responseHeaders: Object.fromEntries(response.headers),
            cause: response,
            responseBody: body.status === "fulfilled" ? body.value : undefined,
            requestBodyValues: options.body,
          })
        }
        await response.body.pipeTo(new WritableStream({
          write: bytes => controller.enqueue(bytes),
          close: () => controller.close(),
        }))
      }).catch(error => {
        controller.error(error)
      })
      return
    }
    if (wrappedError) {
      cleanup()
      onTerminal(event)
      controller.error(
        new APICallError({
          message: wrappedError.message,
          url: socket.url,
          requestBodyValues: options.body,
          statusCode: wrappedError.status,
          responseHeaders: wrappedError.headers,
          responseBody: wrappedError.body,
        }),
      )
      return
    }

    controller.enqueue(
      encoder.encode(
        `${frame
          .split(/\r?\n/)
          .map((line) => `data: ${line}`)
          .join("\n")}\n\n`,
      ),
    )
    resetIdleTimeout("idle timeout waiting for websocket")
    if (!TERMINAL.includes(event.type)) return
    if (SUCCESS.includes(event.type)) options.onComplete?.(event)
    onTerminal(event)
    cleanup()
    controller.enqueue(encoder.encode("data: [DONE]\n\n"))
    controller.close()
  }

  return new Response(
    new ReadableStream<Uint8Array>({
      start(next) {
        controller = next
        if (signal.aborted) return onAbort()
        signal.addEventListener("abort", onAbort, { once: true })
        socket.onmessage = onMessage
        socket.onerror = e => invalidate(new ProviderError.ResponseStreamError(e.message, { cause: e.error }))
        socket.onclose = e => invalidate(
          new ProviderError.ResponseStreamError(closeMessage("WebSocket closed before response.completed", e.code, e.reason)),
          e.code,
        )
        const { stream: _stream, background: _background, ...payload } = options.body
        resetIdleTimeout("idle timeout sending websocket request")
        socket.send(JSON.stringify({ type: "response.create", ...payload }), (error) => {
          resetIdleTimeout("idle timeout waiting for websocket")
          if (error) invalidate(new ProviderError.ResponseStreamError(error.message, { cause: error }))
        })
      },
      cancel(reason) {
        cancel.abort(reason)
        if (!completed) onAbort()
      },
    }),
    {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    },
  )
}

function parseWrappedError(event: Record<string, unknown> | undefined, body: string) {
  if (event?.type !== "error") return
  const status = event.status ?? event.status_code
  if (typeof status !== "number" || (status >= 200 && status < 300)) return
  return {
    status,
    headers: isRecord(event.headers)
      ? Object.fromEntries(
          Object.entries(event.headers).flatMap(([key, value]) =>
            typeof value === "string" || typeof value === "number" || typeof value === "boolean"
              ? [[key, String(value)]]
              : [],
          ),
        )
      : undefined,
    body,
    message: isRecord(event.error) && typeof event.error.message === "string" ? event.error.message : `${status}`,
  }
}

function abortError(signal: AbortSignal | undefined) {
  const reason = signal?.reason
  if (reason instanceof Error) return reason
  return new DOMException("Aborted", "AbortError")
}

function closeMessage(message: string, code: number, reason: string) {
  const details = [`code ${code}`]
  if (code === MESSAGE_TOO_BIG_CLOSE_CODE) details.push("message too big")
  if (reason.length > 0) details.push(reason)
  return `${message} (${details.join(": ")})`
}

type Item = Record<string, unknown>

export interface Checkpoint {
  id: string
  fields: Item
  prefix: unknown[]
}

const parse = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown))

function comparable(item: unknown) {
  if (!isRecord(item)) return item
  const { type, name, call_id, role } = item
  switch (type) {
    case "function_call":
      return {
        type, name, call_id,
        arguments: Option.getOrElse(parse(item.arguments), () => item.arguments),
      }
    case "custom_tool_call":
      return { type, name, call_id, input: item.input }
    case "reasoning":
      return { type, summary: item.summary, encrypted_content: item.encrypted_content }
  }
  if (role !== "assistant" || !Array.isArray(item.content)) return item
  const content = item.content.map(part =>
    isRecord(part) && part.type === "output_text"
      ? { type: part.type, text: part.text }
      : part,
  )
  return { role, content, phase: item.phase }
}

export function createContinuation(request: Item, previous?: Checkpoint) {
  const { type: _type, input, previous_response_id, max_output_tokens, ...rest } = request
  if (previous_response_id || request.conversation || !Array.isArray(input)) return undefined
  const fields = { ...rest, max_output_tokens: max_output_tokens !== undefined }
  const replay = input.map(comparable)
  const delta = previous &&
    replay.length > previous.prefix.length &&
    isDeepStrictEqual(fields, previous.fields) &&
    isDeepStrictEqual(replay.slice(0, previous.prefix.length), previous.prefix)
    ? { ...request, input: input.slice(previous.prefix.length), previous_response_id: previous.id }
    : undefined
  const done: Item[] = []
  const streamed: unknown[] = []
  return {
    delta,
    observe(event: Item) {
      if ("delta" in event && !streamed.includes(event.item_id)) streamed.push(event.item_id)
      if (isRecord(event.item)) {
        streamed.push(event.item.id)
        if (event.type === "response.output_item.done") done.push(event.item)
      }
      return DELIVERY.test(String(event.type))
    },
    checkpoint({ response }: Item): Checkpoint | undefined {
      if (!isRecord(response) || typeof response.id !== "string" || !response.id.trim()) return undefined
      const output = Array.isArray(response.output) && response.output.length ? response.output : done
      const ids = new Set(output.map(part => part?.id))
      if (streamed.some(id => !ids.has(id))) return undefined
      const prefix = replay.concat(output.map(item => {
        if (item?.type !== "reasoning") return comparable(item)
        return comparable(done.find(part => part.type === item.type && part.id === item.id) ?? item)
      }))
      return { id: response.id, fields, prefix }
    },
  }
}

export function rejection(event: Item, status = 400) {
  if (!["error", "response.failed"].includes(String(event.type))) return false
  const error = isRecord(event.response) ? event.response.error : event.error
  const { type, code, message = code } = isRecord(error) ? error : event
  if (code === "websocket_connection_limit_reached") {
    return new ProviderError.ResponseStreamError(String(message))
  }
  if (code) return code === "previous_response_not_found"
  return type === "invalid_request_error" && status === 400 && !isContextOverflow(String(message))
}

export * as OpenAIWebSocket from "./ws"
