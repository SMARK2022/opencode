import WebSocket from "ws"
import { ProviderError } from "@/provider/error"
import { isDeepStrictEqual } from "node:util"
import { Option, Schema } from "effect"
import { isRecord } from "@/util/record"
import { NetworkProxy } from "@opencode-ai/core/network-proxy"
import { OpenAIWebSocket } from "./ws"

export const TITLE_HEADER = "x-opencode-title"
export const PURPOSE_HEADER = "x-opencode-request-purpose"

const parse = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown))

function streamedBody(url: string, init: RequestInit) {
  if (init.method !== "POST" || !new URL(url).pathname.endsWith("/responses")) return undefined
  const raw = init.body
  const body = Option.getOrUndefined(parse(raw instanceof Uint8Array ? new TextDecoder().decode(raw) : raw))
  return isRecord(body) && body.stream ? body : undefined
}

function sessionKey(headers: Headers, url: string) {
  const sessionID = headers.get("x-opencode-session-id") ?? headers.get("x-session-affinity") ?? headers.get("session-id")
  if (!sessionID || headers.get(TITLE_HEADER) === "true") return undefined
  const purpose = headers.get(PURPOSE_HEADER) ?? "conversation"
  return `${sessionID}\0${purpose}\0${url}`
}

export interface CreateWebSocketFetchOptions {
  httpFetch?: typeof globalThis.fetch
  url?: string
  connectTimeout?: number
  idleTimeout?: number
  maxConnectionAge?: number
  streamRetries?: number
}

interface PoolEntry {
  socket?: WebSocket
  connectedAt?: number
  headers?: Record<string, string>
  lastUsedAt: number
  busy: boolean
  fallback: boolean
  streamFailures: number
}

const DEFAULT_CONNECT_TIMEOUT = 15_000
const DEFAULT_IDLE_TIMEOUT = 5 * 60 * 1000
const DEFAULT_MAX_CONNECTION_AGE = 55 * 60 * 1000

export function createWebSocketFetch(options: CreateWebSocketFetchOptions = {}) {
  const httpFetch = options.httpFetch ?? ((input: Parameters<typeof fetch>[0], init?: RequestInit) =>
    NetworkProxy.fetch(input, { ...init, purpose: "provider" }))
  const pool = new Map<string, PoolEntry>()
  const idleTimeout = options.idleTimeout ?? DEFAULT_IDLE_TIMEOUT
  const pruneTimer = setInterval(() => prune(), Math.min(idleTimeout, 60_000))
  pruneTimer.unref()

  async function websocketFetch(input: Parameters<typeof fetch>[0], init: RequestInit = {}): Promise<Response> {
    const url = input instanceof Request ? input.url : String(input)
    const headers = new Headers(init.headers)
    const key = sessionKey(headers, url)
    const httpInit = withoutInternalHeaders(init, headers)
    if (!key) return httpFetch(input, httpInit)
    const entry: PoolEntry = pool.get(key) ?? {
      lastUsedAt: Date.now(), busy: false, fallback: false, streamFailures: 0,
    }
    if (entry.fallback || entry.busy) return httpFetch(input, httpInit)
    const body = streamedBody(url, init)
    if (!body) return httpFetch(input, httpInit)
    pool.set(key, entry)
    entry.busy = true
    const target = OpenAIWebSocket.toWebSocketUrl(options.url ?? url)
    function release(failures = 0) {
      entry.busy = false
      entry.lastUsedAt = Date.now()
      entry.streamFailures = failures
    }

    const signal = init.signal ?? new AbortController().signal
    const connection = await socket(entry, target, Object.fromEntries(headers), options, signal)
    if (!connection) return httpFetch(input, httpInit)
    const first = Promise.withResolvers<boolean | OpenAIWebSocket.WrappedError>()
    const request: OpenAIWebSocket.StreamResponsesWebSocketOptions = {
      socket: connection,
      body,
      signal,
      idleTimeout: options.idleTimeout,
      onEvent(event, text, error) {
        const rejected = connectionLimitError(event)
        if (rejected instanceof Error) return rejected
        first.resolve(error ?? true)
        return event.type === "response.done" ? JSON.stringify({ ...event, type: "response.completed" }) : text
      },
      onTerminal(event) {
        release()
        if (event.type !== "response.completed" && event.type !== "response.done") return invalidate(entry)
      },
      onConnectionInvalid(_error, closeCode) {
        release(entry.streamFailures + 1)
        const large = closeCode === OpenAIWebSocket.MESSAGE_TOO_BIG_CLOSE_CODE
        entry.fallback = large || entry.streamFailures > (options.streamRetries ?? 5)
        invalidate(entry)
        first.resolve(!entry.fallback)
      },
      onAbort(error) {
        release()
        invalidate(entry)
        first.reject(error)
      },
    }
    const response = OpenAIWebSocket.streamResponsesWebSocket(request)
    const result = await first.promise
    if (result === false) return httpFetch(input, httpInit)
    if (typeof result === "boolean" || result.status < 200 || result.status > 599) return response
    return new Response(result.body, {
      status: result.status,
      headers: { "content-type": "application/json", ...result.headers },
    })
  }

  function prune() {
    const now = Date.now()
    for (const [key, entry] of pool) {
      if (entry.busy) continue
      if (entry.fallback) continue
      if (now - entry.lastUsedAt < idleTimeout) continue
      invalidate(entry)
      pool.delete(key)
    }
  }

  function close() {
    clearInterval(pruneTimer)
    for (const entry of pool.values()) invalidate(entry)
    pool.clear()
  }

  function remove(sessionID: string) {
    for (const [key, entry] of pool) {
      if (!key.startsWith(`${sessionID}\0`)) continue
      invalidate(entry)
      pool.delete(key)
    }
  }

  websocketFetch.close = close
  websocketFetch.remove = remove
  websocketFetch.preconnect = fetch.preconnect
  return websocketFetch
}

const CONNECTION_LIMIT_REACHED_CODE = "websocket_connection_limit_reached"

function connectionLimitError(event: Record<string, unknown>) {
  if (event.type !== "error" || !isRecord(event.error) || event.error.code !== CONNECTION_LIMIT_REACHED_CODE) return undefined
  return new ProviderError.ResponseStreamError(
    typeof event.error.message === "string" ? event.error.message : CONNECTION_LIMIT_REACHED_CODE,
  )
}

async function socket(
  entry: PoolEntry,
  url: string,
  headers: Record<string, string>,
  options: CreateWebSocketFetchOptions,
  signal: AbortSignal,
) {
  // Effect 为每次 HTTP 调用生成跨度头，它们不改变同一 WS 的鉴权和路由。
  const { b3: _b3, traceparent: _trace, ...stable } = headers
  if (
    entry.socket?.readyState === WebSocket.OPEN &&
    isDeepStrictEqual(entry.headers, stable) &&
    entry.connectedAt &&
    Date.now() - entry.connectedAt < (options.maxConnectionAge ?? DEFAULT_MAX_CONNECTION_AGE)
  ) {
    return entry.socket
  }

  invalidate(entry)
  const next = await OpenAIWebSocket.connectResponsesWebSocket({
    url,
    headers,
    timeout: options.connectTimeout ?? DEFAULT_CONNECT_TIMEOUT,
    signal,
  }).catch((error: unknown) => {
    entry.busy = false
    if (signal.aborted) throw error
    entry.fallback = true
  })
  if (!next) return undefined
  entry.socket = next
  entry.headers = stable
  entry.connectedAt = Date.now()
  return next
}

function invalidate(entry: PoolEntry) {
  entry.socket?.terminate()
  entry.socket = undefined
  entry.headers = undefined
  entry.connectedAt = undefined
}

export function withoutInternalHeaders(init: RequestInit, headers = new Headers(init.headers)) {
  if (!init.headers) return init
  headers.delete(TITLE_HEADER)
  headers.delete(PURPOSE_HEADER)
  return { ...init, headers }
}

export * as OpenAIWebSocketPool from "./ws-pool"
