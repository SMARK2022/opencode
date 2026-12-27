import WebSocket from "ws"
import { isDeepStrictEqual } from "node:util"
import { Effect, Option, Schema } from "effect"
import { isRecord } from "../../util/record"
import { NetworkProxy } from "../../network-proxy"
import { OpenAIWebSocket } from "./ws"

export const TITLE_HEADER = "x-opencode-title"
export const PURPOSE_HEADER = "x-opencode-request-purpose"

export const title = Symbol("responses.title")
export type SessionRequest = RequestInit & { [title]?: boolean }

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
  previous?: OpenAIWebSocket.Checkpoint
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

  async function websocketFetch(input: Parameters<typeof fetch>[0], init: SessionRequest = {}): Promise<Response> {
    const url = input instanceof Request ? input.url : String(input)
    const headers = new Headers(init.headers)
    const key = sessionKey(headers, url)
    const httpInit = withoutInternalHeaders(init, headers)
    if (!key || init[title]) return httpFetch(input, httpInit)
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

    const cancel = new AbortController()
    const signal = init.signal ? AbortSignal.any([init.signal, cancel.signal]) : cancel.signal
    const settings = [entry, target, Object.fromEntries(headers), options, signal] as const
    const initHTTP = { ...httpInit, signal }
    const send = async (socket: WebSocket | undefined): Promise<Response> => {
      if (!socket) return httpFetch(input, initHTTP)
      const first = Promise.withResolvers<boolean | OpenAIWebSocket.WrappedError | Response>()
      const turn = OpenAIWebSocket.createContinuation(body, entry.previous)
      let delta = turn?.delta
      let started = false
      const request: OpenAIWebSocket.StreamResponsesWebSocketOptions = {
        socket,
        body: delta ?? body,
        signal,
        cancel,
        idleTimeout: options.idleTimeout,
        onEvent(event, text, error) {
          const rejected = OpenAIWebSocket.rejection(event, error?.status)
          if (delta && rejected) {
            invalidate(entry)
            const retry = connect(...settings).then(send)
            if (started) return retry
            first.resolve(retry)
            return undefined
          }
          if (turn?.observe(event)) delta = undefined
          started = true
          if (rejected instanceof Error) {
            first.resolve(false)
            return rejected
          }
          first.resolve(error ?? true)
          return event.type === "response.done" ? JSON.stringify({ ...event, type: "response.completed" }) : text
        },
        onTerminal(event) {
          release()
          if (event.type !== "response.completed" && event.type !== "response.done") return invalidate(entry)
          entry.previous = turn?.checkpoint(event)
        },
        onConnectionInvalid(_error, closeCode) {
          release(entry.streamFailures + 1)
          const large = closeCode === OpenAIWebSocket.MESSAGE_TOO_BIG_CLOSE_CODE
          entry.fallback = large || entry.streamFailures > (options.streamRetries ?? 5)
          invalidate(entry)
          first.resolve(false)
        },
        onAbort(error) {
          release()
          invalidate(entry)
          first.reject(error)
        },
      }
      const response = OpenAIWebSocket.streamResponsesWebSocket(request)
      const result = await first.promise
      if (result instanceof Response) return result
      if (result === false && entry.fallback) return httpFetch(input, initHTTP)
      if (typeof result === "boolean" || result.status < 200 || result.status > 599) return response
      return new Response(result.body, {
        status: result.status,
        headers: { "content-type": "application/json", ...result.headers },
      })
    }

    return connect(...settings).then(send)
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

async function connect(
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
  entry.previous = undefined
  entry.connectedAt = undefined
}

export function withoutInternalHeaders(init: RequestInit, headers = new Headers(init.headers)) {
  if (!init.headers) return init
  headers.delete(TITLE_HEADER)
  headers.delete(PURPOSE_HEADER)
  return { ...init, headers }
}

export const scoped = Effect.acquireRelease(
  Effect.sync(() => createWebSocketFetch()),
  pool => Effect.sync(pool.close),
)

export * as OpenAIWebSocketPool from "./ws-pool"
