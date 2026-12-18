import { afterEach, expect } from "bun:test"
import { createServer, type Server } from "node:http"
import { getEventListeners } from "node:events"
import { streamText } from "ai"
import type { LanguageModelV3StreamPart } from "@ai-sdk/provider"
import { WebSocketServer } from "ws"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { CrossSpawnSpawner } from "@opencode-ai/core/cross-spawn-spawner"
import { Effect, Stream } from "effect"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { ModelV2 } from "@opencode-ai/core/model"
import { disposeAllInstances, provideTmpdirInstance } from "../fixture/fixture"
import { awaitWithTimeout, testEffect } from "../lib/effect"
import { testProviderConfig } from "../lib/test-provider"
import { Env } from "@/env"
import { Plugin } from "@/plugin"
import { Provider } from "@/provider/provider"
import { ProviderError } from "@/provider/error"
import { MessageV2 } from "@/session/message-v2"
import { SessionRetry } from "@/session/retry"

afterEach(async () => {
  await disposeAllInstances()
})

const it = testEffect(
  LayerNode.compile(LayerNode.group([Provider.node, Env.node, Plugin.node, CrossSpawnSpawner.node])),
)

it.live("releases deadline listeners at EOF", () =>
  provideTmpdirInstance(() => Effect.gen(function* () {
    const provider = yield* Provider.Service
    const configured = yield* provider.getProvider(ProviderV2.ID.make("test"))
    const signals: AbortSignal[] = []
    configured.options.fetch = async (
      _input: RequestInfo | URL, init?: RequestInit,
    ) => {
      if (init?.signal) signals.push(init.signal)
      return new Response(
        'data: {"choices":[{"delta":{"content":"ok"}}]}\n\n' +
        'data: [DONE]\n\n',
        { headers: { "content-type": "text/event-stream" } },
      )
    }
    const model = yield* provider.getModel(
      ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"),
    )
    const language = yield* provider.getLanguage(model)
    const result = streamText({ model: language,
      messages: [{ role: "user", content: "hello" }],
    })
    expect(yield* Effect.promise(() => result.text)).toBe("ok")
    expect(signals).toHaveLength(1)
    expect(signals[0].aborted).toBe(false)
    expect(getEventListeners(signals[0], "abort")).toHaveLength(0)
  }), { config: providerConfig("http://127.0.0.1:1", {
    headerTimeout: false, chunkTimeout: 60000, timeout: 120000,
  }) }),
)

it.live("headerTimeout does not abort delayed SSE body after headers arrive", () =>
  Effect.gen(function* () {
    const server = yield* Effect.acquireRelease(
      Effect.promise(() => delayedBodyServer(1_000)),
      (server) => Effect.sync(() => server.server.close()),
    )

    yield* provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const provider = yield* Provider.Service
          const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
          const result = streamText({
            model: yield* provider.getLanguage(model),
            messages: [{ role: "user", content: "hello" }],
          })

          expect(yield* Effect.promise(() => result.text)).toBe("late")
        }),
      { config: providerConfig(server.url, { headerTimeout: 500 }) },
    )
  }),
)

for (const timeout of ["chunkTimeout", "headerTimeout"] as const) {
  it.live(`default ${timeout} is applied at fetch without changing provider options`, () =>
    Effect.gen(function* () {
      const server = yield* Effect.acquireRelease(
        Effect.promise(() => delayedBodyServer(250)),
        (server) => Effect.sync(() => server.server.close()),
      )

      yield* provideTmpdirInstance(
        () =>
          Effect.gen(function* () {
            const provider = yield* Provider.Service
            const configured = yield* provider.getProvider(ProviderV2.ID.make("test"))
            const signals: (AbortSignal | null | undefined)[] = []
            configured.options.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
              signals.push(init?.signal)
              return fetch(input, init)
            }
            const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
            const language = yield* provider.getLanguage(model)
            yield* Effect.acquireRelease(
              Effect.promise(() =>
                language.doStream({ prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }] }),
              ),
              (result) => Effect.promise(() => result.stream.cancel()),
            )

            expect(signals).toHaveLength(1)
            expect(signals[0]).toBeInstanceOf(AbortSignal)
            expect(configured.options[timeout]).toBeUndefined()
          }),
        {
          config: providerConfig(server.url, {
            [timeout === "chunkTimeout" ? "headerTimeout" : "chunkTimeout"]: false,
          }),
        },
      )
    }),
  )
}

it.live("configured chunkTimeout raises a retryable response stream error when SSE body stalls", () =>
  Effect.gen(function* () {
    const server = yield* Effect.acquireRelease(
      Effect.promise(() => delayedBodyServer(250)),
      (server) => Effect.sync(() => server.server.close()),
    )

    yield* provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const provider = yield* Provider.Service
          const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
          const result = streamText({
            model: yield* provider.getLanguage(model),
            onError() {},
            messages: [{ role: "user", content: "hello" }],
          })

          const error = yield* Effect.promise(async () => {
            try {
              for await (const part of result.fullStream) {
                if (part.type === "error") return part.error
              }
            } catch (error) {
              return error
            }
          })
          expect(error).toBeInstanceOf(ProviderError.ResponseStreamError)
          expect(
            SessionRetry.retryable(MessageV2.fromError(error, { providerID: model.providerID }), model.providerID),
          ).toEqual({ message: "SSE read timed out" })
        }),
      { config: providerConfig(server.url, { chunkTimeout: 50 }) },
    )
  }),
)

it.live("chunkTimeout can be disabled with false", () =>
  Effect.gen(function* () {
    const server = yield* Effect.acquireRelease(
      Effect.promise(() => delayedBodyServer(250)),
      (server) => Effect.sync(() => server.server.close()),
    )

    yield* provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const provider = yield* Provider.Service
          const configured = yield* provider.getProvider(ProviderV2.ID.make("test"))
          expect(configured.options.chunkTimeout).toBe(false)
          const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
          const result = streamText({
            model: yield* provider.getLanguage(model),
            messages: [{ role: "user", content: "hello" }],
          })

          expect(yield* Effect.promise(() => result.text)).toBe("late")
        }),
      { config: providerConfig(server.url, { chunkTimeout: false }) },
    )
  }),
)

for (const kind of ["headerless", "wrong-mime", "json", "error"] as const) {
  it.live(`bounds ${kind} response reads with the provider chunk timeout`, () =>
    Effect.gen(function* () {
      const server = yield* Effect.acquireRelease(
        Effect.promise(() => delayedBodyServer(
          500,
          kind === "headerless" ? "" : kind === "wrong-mime" ? "text/plain" : "application/json",
          kind === "error" ? 400 : 200,
        )),
        (server) => Effect.sync(() => server.server.close()),
      )
      yield* provideTmpdirInstance(() => Effect.gen(function* () {
        const provider = yield* Provider.Service
        const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
        const language = yield* provider.getLanguage(model)
        const error = yield* Effect.promise(async () => {
          if (kind === "json") {
            return Promise.resolve(language.doGenerate({
              prompt: [{ role: "user", content: [{ type: "text", text: "hello" }] }],
            })).catch((error: unknown) => error)
          }
          return firstStreamError(streamText({
            model: language,
            maxRetries: 0,
            onError() {},
            messages: [{ role: "user", content: "hello" }],
          }).fullStream)
        })
        expect(error).toBeInstanceOf(ProviderError.ResponseStreamError)
        expect(SessionRetry.retryable(MessageV2.fromError(error, { providerID: model.providerID }), model.providerID))
          .toEqual({ message: "SSE read timed out" })
      }), { config: providerConfig(server.url, { chunkTimeout: 50, timeout: 300 }) })
    }),
  )
}

it.live("preserves the deadline when a custom fetch returns a late empty response", () =>
  provideTmpdirInstance(() => Effect.gen(function* () {
    const provider = yield* Provider.Service
    const configured = yield* provider.getProvider(ProviderV2.ID.make("test"))
    configured.options.fetch = (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((resolve) => init?.signal?.addEventListener("abort", () => resolve(new Response(null, { status: 204 })), { once: true }))
    const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
    const language = yield* provider.getLanguage(model)
    const error = yield* Effect.promise(() => Promise.resolve(language.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
    })).catch((error: unknown) => error))
    expect(error).toBeInstanceOf(ProviderError.ResponseStreamError)
  }), { config: providerConfig("http://127.0.0.1:1", { chunkTimeout: 40 }) }),
)

for (const mode of ["cancel", "total", "total-no-idle"] as const) {
  it.live(`settles a custom response reader on ${mode}`, () =>
    provideTmpdirInstance(() => Effect.gen(function* () {
      const provider = yield* Provider.Service
      const configured = yield* provider.getProvider(ProviderV2.ID.make("test"))
      const abort = new AbortController()
      const reason = new DOMException("User cancelled", "AbortError")
      const ready = Promise.withResolvers<void>()
      configured.options.fetch = async () => new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(": heartbeat\n\n"))
          ready.resolve()
        },
      }))
      const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
      const language = yield* provider.getLanguage(model)
      const pending = language.doStream({
        abortSignal: abort.signal,
        prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
      }).then((result) => firstStreamError(Stream.toAsyncIterable(
        Stream.fromReadableStream({ evaluate: () => result.stream, onError: (error) => error }),
      )), (error: unknown) => error)
      yield* Effect.promise(() => ready.promise)
      if (mode === "cancel") abort.abort(reason)
      const error = yield* awaitWithTimeout(Effect.promise(() => pending), "response reader did not settle", 500)
      if (mode === "cancel") {
        expect(error).toBe(reason)
        return
      }
      expect(error).toBeInstanceOf(DOMException)
      expect(error).toHaveProperty("name", "TimeoutError")
    }), { config: providerConfig("http://127.0.0.1:1", {
      chunkTimeout: mode === "total-no-idle" ? false : 1000, timeout: mode === "cancel" ? false : 40,
    }) }),
  )
}

for (const contentType of ["", "text/plain"]) {
  it.live(`parses fragmented SSE and bounds its stalled tail with MIME '${contentType}'`, () =>
    provideTmpdirInstance(() => Effect.gen(function* () {
      const provider = yield* Provider.Service
      const configured = yield* provider.getProvider(ProviderV2.ID.make("test"))
      configured.options.fetch = async () => new Response(new ReadableStream({
        start(controller) {
          const data = ': heartbeat\r\n\r\n' +
            'data: {"choices":[\r\ndata: {"delta":{"content":"Hi"}}]}\r\n\r\n' +
            'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call_1","type":"function","function":{"name":"read","arguments":"{}"}}]}}]}\n\n' +
            'data: {"choices":[{"delta":{},"finish_reason":"tool_calls"}]}\n\ndata: [DONE]\n\n'
          new TextEncoder().encode(data).forEach((byte) => controller.enqueue(Uint8Array.of(byte)))
        },
      }), { headers: contentType ? { "content-type": contentType } : {} })
      const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
      const language = yield* provider.getLanguage(model)
      const result = yield* Effect.promise(() => language.doStream({
        prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
      }))
      const events: LanguageModelV3StreamPart[] = []
      const pending = firstStreamError(Stream.toAsyncIterable(Stream.fromReadableStream({
        evaluate: () => result.stream, onError: (error) => error,
      }).pipe(Stream.tap((event) => Effect.sync(() => events.push(event))))))
      const error = yield* awaitWithTimeout(Effect.promise(() => pending), "SSE tail did not time out", 500)
      expect(error).toBeInstanceOf(ProviderError.ResponseStreamError)
      expect(events.filter((event) => event.type === "text-delta").map((event) => event.delta).join("")).toBe("Hi")
      expect(events.find((event) => event.type === "tool-call")).toMatchObject({ toolCallId: "call_1", toolName: "read", input: "{}" })
    }), { config: providerConfig("http://127.0.0.1:1", { chunkTimeout: 50 }) }),
  )
}

for (const credential of ["env", "config", "alias", "fallback"] as const) {
  it.live(`uses websocket with ${credential} credentials and no stored auth`, () =>
    withAuthContent(Effect.gen(function* () {
      const http = yield* Effect.acquireRelease(Effect.sync(() => createServer((_, res) => {
        if (credential === "fallback") {
          res.writeHead(200)
          res.write(": heartbeat\n\n")
          return
        }
        res.writeHead(400, { "content-type": "application/json" })
        res.end('{"error":{"message":"expected websocket"}}')
      })), (server) => Effect.sync(() => { server.closeAllConnections(); server.close() }))
      yield* Effect.promise(() => new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve)))
      const address = http.address()
      if (!address || typeof address === "string") throw new Error("No server address")
      const ws = yield* Effect.acquireRelease(
        Effect.sync(() => new WebSocketServer({ server: http })),
        (server) => Effect.sync(() => { for (const socket of server.clients) socket.terminate(); server.close() }),
      )
      ws.on("connection", (socket, request) => {
        expect(request.headers.authorization).toBe("Bearer test-key")
        socket.once("message", () => {
          if (credential === "fallback") return socket.close(1009)
          socket.send(JSON.stringify({
            type: "response.completed", response: { usage: { input_tokens: 1, output_tokens: 0 } },
          }))
        })
      })
      const id = credential === "alias" ? "openai-copy" : "openai"
      yield* provideTmpdirInstance(() => Effect.gen(function* () {
        yield* Env.use.set("OPENAI_API_KEY", credential === "env" ? "test-key" : "")
        const plugins = yield* Plugin.Service
        const hooks = yield* plugins.list()
        hooks.push({ auth: { provider: "openai", methods: [], loader: async (getAuth) =>
          ({ headers: { "x-auth-kind": (await getAuth()).type } }) } })
        const provider = yield* Provider.Service
        const model = yield* provider.getModel(ProviderV2.ID.make(id), ModelV2.ID.make("gpt-5.2"))
        const language = yield* provider.getLanguage(model)
        const pending = language.doStream({
          headers: { "session-id": "test-credential-source" },
          prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        })
        if (credential === "fallback") {
          const error = yield* Effect.promise(() => Promise.resolve(pending).then(
            (result) => firstStreamError(Stream.toAsyncIterable(Stream.fromReadableStream({
              evaluate: () => result.stream, onError: (error) => error,
            }))), (error: unknown) => error,
          ))
          expect(error).toBeInstanceOf(ProviderError.ResponseStreamError)
          return
        }
        const result = yield* Effect.promise(() => pending)
        const events = yield* Stream.runCollect(Stream.fromReadableStream({
          evaluate: () => result.stream, onError: (error) => error,
        }))
        expect(events.some((event) => event.type === "finish")).toBe(true)
        expect(events.some((event) => event.type === "error")).toBe(false)
      }), { config: { provider: { [id]: {
        ...(credential === "alias" ? { extends: "openai" } : {}),
        options: {
          baseURL: `http://127.0.0.1:${address.port}/v1`,
          ...(credential === "env" ? {} : { apiKey: "test-key" }), timeout: 1000, chunkTimeout: 100,
        },
      } } } })
    }), {}),
  )
}

it.live("headerTimeout aborts when response headers do not arrive", () =>
  Effect.gen(function* () {
    const server = yield* Effect.acquireRelease(
      Effect.promise(() => delayedHeaderServer(250)),
      (server) => Effect.sync(() => server.server.close()),
    )

    yield* provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const provider = yield* Provider.Service
          const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
          const result = streamText({
            model: yield* provider.getLanguage(model),
            onError() {},
            messages: [{ role: "user", content: "hello" }],
          })

          const errors = yield* Effect.promise(async () => {
            const errors: string[] = []
            for await (const part of result.fullStream) {
              if (part.type === "error") errors.push(String(part.error))
            }
            return errors
          })
          expect(errors.join("\n")).toContain("response headers timed out")
        }),
      { config: providerConfig(server.url, { headerTimeout: 50 }) },
    )
  }),
)

it.live("headerTimeout can be disabled with false for non-OpenAI providers", () =>
  Effect.gen(function* () {
    const server = yield* Effect.acquireRelease(
      Effect.promise(() => delayedHeaderServer(100)),
      (server) => Effect.sync(() => server.server.close()),
    )

    yield* provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const provider = yield* Provider.Service
          const model = yield* provider.getModel(ProviderV2.ID.make("test"), ModelV2.ID.make("test-model"))
          const result = streamText({
            model: yield* provider.getLanguage(model),
            messages: [{ role: "user", content: "hello" }],
          })

          expect(yield* Effect.promise(() => result.text)).toBe("ok")
        }),
      { config: providerConfig(server.url, { headerTimeout: false }) },
    )
  }),
)

it.live("OpenAI Codex header and chunk timeout defaults can be disabled by config", () =>
  Effect.gen(function* () {
    yield* withAuthContent(
      Effect.gen(function* () {
        yield* provideTmpdirInstance(
          () =>
            Effect.gen(function* () {
              const provider = yield* Provider.Service
              const openai = yield* provider.getProvider(ProviderV2.ID.openai)
              expect(openai.options.headerTimeout).toBe(false)
              expect(openai.options.chunkTimeout).toBe(false)
            }),
          { config: { provider: { openai: { options: { headerTimeout: false, chunkTimeout: false } } } } },
        )
      }),
    )
  }),
)

it.live("OpenAI API auth gets default headerTimeout", () =>
  Effect.gen(function* () {
    yield* withAuthContent(
      Effect.gen(function* () {
        yield* provideTmpdirInstance(() =>
          Effect.gen(function* () {
            const provider = yield* Provider.Service
            const openai = yield* provider.getProvider(ProviderV2.ID.openai)
            expect(openai.options.headerTimeout).toBe(300_000)
          }),
        )
      }),
      { openai: { type: "api", key: "sk-test" } },
    )
  }),
)

const gatewayModels = {
  "native passthrough": "anthropic/claude-sonnet-4-6",
  "REST catalog": "google/gemini-2.5-flash",
}

for (const [route, modelID] of Object.entries(gatewayModels)) {
  it.live(`cloudflare-ai-gateway ${route} applies chunkTimeout when the SSE body stalls`, () =>
    Effect.gen(function* () {
      yield* provideTmpdirInstance(
        () =>
          Effect.gen(function* () {
            const urls = yield* setupGateway(() =>
              Promise.resolve(new Response(new ReadableStream(), { headers: { "content-type": "text/event-stream" } })),
            )
            const provider = yield* Provider.Service
            const model = yield* provider.getModel(
              ProviderV2.ID.make("cloudflare-ai-gateway"),
              ModelV2.ID.make(modelID),
            )
            const result = streamText({
              model: yield* provider.getLanguage(model),
              onError() {},
              messages: [{ role: "user", content: "hello" }],
            })

            const error = yield* Effect.promise(() => firstStreamError(result.fullStream))
            expect(urls).toHaveLength(1)
            expect(error).toBeInstanceOf(ProviderError.ResponseStreamError)
          }),
        { config: gatewayConfig({ chunkTimeout: 50 }) },
      )
    }),
  )
}

it.live("cloudflare-ai-gateway applies headerTimeout when response headers do not arrive", () =>
  Effect.gen(function* () {
    yield* provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const urls = yield* setupGateway(
            (init) =>
              new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))),
          )
          const provider = yield* Provider.Service
          const model = yield* provider.getModel(
            ProviderV2.ID.make("cloudflare-ai-gateway"),
            ModelV2.ID.make(gatewayModels["native passthrough"]),
          )
          const result = streamText({
            model: yield* provider.getLanguage(model),
            onError() {},
            messages: [{ role: "user", content: "hello" }],
          })

          const error = yield* Effect.promise(() => firstStreamError(result.fullStream))
          expect(urls).toEqual(["https://gateway.ai.cloudflare.com/v1/test-account/test-gateway"])
          expect(String(error)).toContain("response headers timed out")
        }),
      { config: gatewayConfig({ headerTimeout: 50 }) },
    )
  }),
)

// Routes the gateway provider's requests to `respond` through the configured custom fetch, which
// the timeout wrapper calls instead of the global fetch. Returns the requested URLs.
function setupGateway(respond: (init?: RequestInit) => Promise<Response>) {
  return Effect.gen(function* () {
    yield* Env.use.set("CLOUDFLARE_ACCOUNT_ID", "test-account")
    yield* Env.use.set("CLOUDFLARE_GATEWAY_ID", "test-gateway")
    yield* Env.use.set("CLOUDFLARE_API_TOKEN", "test-token")
    const provider = yield* Provider.Service
    const configured = yield* provider.getProvider(ProviderV2.ID.make("cloudflare-ai-gateway"))
    const urls: string[] = []
    configured.options.fetch = (input: string, init?: RequestInit) => {
      urls.push(input)
      return respond(init)
    }
    return urls
  })
}

function gatewayConfig(options: Record<string, unknown>) {
  return {
    provider: {
      "cloudflare-ai-gateway": {
        options,
        models: {
          // The gateway loader builds its own client; a bundled npm keeps resolveSDK off the network.
          [gatewayModels["REST catalog"]]: { name: "Gemini 2.5 Flash", provider: { npm: "@ai-sdk/openai-compatible" } },
        },
      },
    },
  }
}

async function firstStreamError(stream: AsyncIterable<{ type: string; error?: unknown }>) {
  try {
    for await (const part of stream) {
      if (part.type === "error") return part.error
    }
  } catch (error) {
    return error
  }
}

function providerConfig(url: string, options: Record<string, unknown> = {}) {
  const config = testProviderConfig(url)
  return {
    ...config,
    provider: {
      test: {
        ...config.provider.test,
        options: { ...config.provider.test.options, ...options },
      },
    },
  }
}

async function delayedHeaderServer(delay: number): Promise<{ server: Server; url: string }> {
  const server = createServer((_, res) => {
    setTimeout(() => {
      res.writeHead(200, { "content-type": "text/event-stream" })
      res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n')
    }, delay)
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("server did not bind to a TCP port")
  return { server, url: `http://127.0.0.1:${address.port}` }
}

async function delayedBodyServer(
  delay: number, contentType = "text/event-stream", status = 200,
): Promise<{ server: Server; url: string }> {
  const server = createServer((_, res) => {
    res.writeHead(status, contentType ? { "content-type": contentType } : {})
    res.flushHeaders()
    setTimeout(() => {
      res.end('data: {"choices":[{"delta":{"content":"late"}}]}\n\ndata: [DONE]\n\n')
    }, delay)
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("server did not bind to a TCP port")
  return { server, url: `http://127.0.0.1:${address.port}` }
}

function withAuthContent<A, E, R>(self: Effect.Effect<A, E, R>, value: Record<string, unknown> = defaultAuthContent()) {
  return Effect.acquireUseRelease(
    Effect.sync(() => {
      const previous = process.env.OPENCODE_AUTH_CONTENT
      process.env.OPENCODE_AUTH_CONTENT = JSON.stringify(value)
      return previous
    }),
    () => self,
    (previous) =>
      Effect.sync(() => {
        if (previous === undefined) delete process.env.OPENCODE_AUTH_CONTENT
        else process.env.OPENCODE_AUTH_CONTENT = previous
      }),
  )
}

function defaultAuthContent() {
  return {
    openai: { type: "oauth", refresh: "refresh", access: "access", expires: Date.now() + 60_000 },
  }
}
