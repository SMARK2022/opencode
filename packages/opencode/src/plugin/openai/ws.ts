import { once } from "node:events"
import WebSocket from "ws"
import { APICallError } from "ai"
import { NetworkProxy } from "@opencode-ai/core/network-proxy"
import { ProviderError } from "@/provider/error"
import { isRecord } from "@/util/record"
import { Option, Schema } from "effect"

const parseEvent = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)))
const SUCCESS: readonly unknown[] = Object.freeze(["response.completed", "response.done"])
const TERMINAL: readonly unknown[] = Object.freeze([...SUCCESS, "response.failed", "response.incomplete", "error"])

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
  onEvent?: (event: Item, text: string, error?: WrappedError) =>
    string | ProviderError.ResponseStreamError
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
  const cancel = new AbortController()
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

export * as OpenAIWebSocket from "./ws"
