import { describe, expect, test } from "bun:test"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { SessionV1 } from "@opencode-ai/core/v1/session"
import type { NamedError } from "@opencode-ai/core/util/error"
import { APICallError } from "ai"
import { Effect, Schedule, Schema } from "effect"
import { CrossSpawnSpawner } from "@opencode-ai/core/cross-spawn-spawner"
import { SessionRetry } from "../../src/session/retry"
import { MessageV2 } from "../../src/session/message-v2"
import { ProviderError } from "../../src/provider/error"
import { SessionID } from "../../src/session/schema"
import { SessionStatus } from "../../src/session/status"
import { testEffect } from "../lib/effect"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { AuthenticationReason, ContentPolicyReason, HttpContext, HttpRequestDetails, HttpResponseDetails, InvalidRequestReason, LLMError, LLMEvent, ProviderInternalReason, RateLimitReason, TransportReason } from "@opencode-ai/llm"

const providerID = ProviderV2.ID.make("test")
const retryProvider = "test"
const it = testEffect(LayerNode.compile(LayerNode.group([SessionStatus.node, CrossSpawnSpawner.node])))
const cloudflareHeaders = { server: "cloudflare", "cf-ray": "test-HKG" }
const cloudflareBody =
  '<html>Unable to load site. Please try again later. <a href="https://status.openai.com/">Status</a></html>'

function apiError(headers?: Record<string, string>): SessionV1.APIError {
  return Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
    new SessionV1.APIError({
      message: "boom",
      isRetryable: true,
      responseHeaders: headers,
    }).toObject(),
  )
}

function wrap(message: unknown): ReturnType<NamedError["toObject"]> {
  return { name: "", data: { message } }
}

// #192：withCause——给 Error 附加 cause，兼容 AI SDK 错误包装
function withCause<T extends Error>(error: T, cause: unknown) {
  Object.defineProperty(error, "cause", { value: cause })
  return error
}

describe("session.retry.delay", () => {
  test("caps delay at 30 seconds when headers missing", () => {
    const error = apiError()
    const delays = Array.from({ length: 10 }, (_, index) => SessionRetry.delay(index + 1, error, 0))
    expect(delays).toStrictEqual([2000, 4000, 8000, 16000, 30000, 30000, 30000, 30000, 30000, 30000])
  })

  test("adds jitter to exponential delays", () => {
    const error = apiError()
    expect(SessionRetry.delay(1, error, 0)).toBe(2000)
    expect(SessionRetry.delay(1, error, 1)).toBe(2500)
    expect(SessionRetry.delay(4, error, 1)).toBe(20000)
    expect(SessionRetry.delay(5, error, 1)).toBe(30000)
  })

  test("prefers retry-after-ms when shorter than exponential", () => {
    const error = apiError({ "retry-after-ms": "1500" })
    expect(SessionRetry.delay(4, error)).toBe(1500)
  })

  test("uses retry-after seconds when reasonable", () => {
    const error = apiError({ "retry-after": "30" })
    expect(SessionRetry.delay(3, error)).toBe(30000)
  })

  test("accepts http-date retry-after values", () => {
    const date = new Date(Date.now() + 20000).toUTCString()
    const error = apiError({ "retry-after": date })
    const d = SessionRetry.delay(1, error)
    expect(d).toBeGreaterThanOrEqual(19000)
    expect(d).toBeLessThanOrEqual(20000)
  })
  test("uses retry-after values up to the 10-minute cap", () => {
    const error = apiError({ "retry-after": "50" })
    expect(SessionRetry.delay(1, error)).toBe(50000)
    const longError = apiError({ "retry-after-ms": "700000" })
    expect(SessionRetry.delay(1, longError)).toBe(600000)
    const veryLongError = apiError({ "retry-after-ms": "999999999999" })
    expect(SessionRetry.delay(1, veryLongError)).toBe(600_000)
  })

  test("ignores invalid retry hints", () => {
    const error = apiError({ "retry-after": "not-a-number" })
    expect(SessionRetry.delay(1, error, 0)).toBe(2000)
  })

  test("ignores malformed date retry hints", () => {
    const error = apiError({ "retry-after": "Invalid Date String" })
    expect(SessionRetry.delay(1, error, 0)).toBe(2000)
  })

  test("ignores past date retry hints", () => {
    const pastDate = new Date(Date.now() - 5000).toUTCString()
    const error = apiError({ "retry-after": pastDate })
    expect(SessionRetry.delay(1, error, 0)).toBe(2000)
  })

  test.each([
    ["retry-after", "Thu, 01 Jan 1970 00:00:00 GMT", 0, 2000],
    ["retry-after", "0", 0, 0],
    ["retry-after-ms", "0", 0, 0],
    ["retry-after", "7", 7000, 7000],
    ["retry-after", "not-a-date", undefined, 2000],
    ["retry-after", "", 0, 2000],
  ] as const)("preserves native retry hint %s=%s", (key, value, retryAfterMs, expected) => {
    // 使用真实原生 carrier 和旧 HTTP 解析，区分过期日期归一化的零与显式零等待。
    const error = new LLMError({ module: "retry-test", method: "stream", reason: new RateLimitReason({
      message: "rate limited", retryAfterMs, http: new HttpContext({
        request: new HttpRequestDetails({ method: "POST", url: "https://fixture.invalid", headers: {} }),
        response: new HttpResponseDetails({ status: 429, headers: { [key]: value } }),
      }),
    }) })
    expect(SessionRetry.delay(1, error, 0)).toBe(expected)
  })

  test.each([[0, 0], [250, 250], [3_600_000, 600_000]])("preserves native millisecond hint %s without headers", (retryAfterMs, expected) => {
    const error = new LLMError({ module: "retry-test", method: "stream",
      reason: new RateLimitReason({ message: "rate limited", retryAfterMs }) })
    expect(SessionRetry.delay(1, error, 0)).toBe(expected)
  })

  test("keeps unbounded attempt delays finite with zero jitter", () => {
    // 无限次数不等于无限指数：避免 Infinity * 0 让定时器变成 NaN。
    expect(SessionRetry.delay(10_000, apiError(), 0)).toBe(30_000)
    expect(SessionRetry.delay(10_000, apiError({}), 0)).toBe(600_000)
  })

  test("caps retry-after values exceeding 10 minutes with headers", () => {
    const error = apiError({ "retry-after": "50" })
    expect(SessionRetry.delay(1, error)).toBe(50000)

    const longError = apiError({ "retry-after-ms": "700000" })
    expect(SessionRetry.delay(1, longError)).toBe(600000)
  })

  test("caps oversized header delays to the runtime timer limit", () => {
    const error = apiError({ "retry-after-ms": "999999999999" })
    expect(SessionRetry.delay(1, error)).toBe(SessionRetry.RETRY_MAX_DELAY)
  })

  test.each([
    ...[408, 499, 502, 504, 524].map(statusCode => ({ statusCode, message: "Request failed" })),
    { message: "SSE read timed out" },
    { message: "socket hang up" },
    { message: "network error" },
    { message: "Request failed", metadata: { code: "ETIMEDOUT" } },
    { statusCode: 503, message: "busy", responseBody: "request time out" },
  ])("caps network waits at one minute: %j", (data) => {
    const headers: Record<string, string>[] = [
      {}, { "retry-after-ms": "3600000" }, { "retry-after": "3600" },
      { "retry-after": new Date(Date.now() + 3_600_000).toUTCString() },
    ]
    for (const responseHeaders of headers) {
      const error = new SessionV1.APIError({ ...data, isRetryable: true, responseHeaders })
      expect(SessionRetry.delay(12, error, 0)).toBe(60_000)
    }
  })

  test("caps native transport and network hints at one minute", () => {
    for (const reason of [
      new TransportReason({ message: "HTTP transport failed", http: new HttpContext({
        request: new HttpRequestDetails({ method: "POST", url: "https://fixture.invalid", headers: {} }),
        response: new HttpResponseDetails({ status: 200, headers: { "retry-after": "3600" } }),
      }) }),
      new RateLimitReason({ message: "connection reset", retryAfterMs: 3_600_000 }),
    ]) {
      expect(SessionRetry.delay(12, new LLMError({ module: "test", method: "stream", reason }), 0)).toBe(60_000)
    }
  })

  it.instance("policy updates retry status and increments attempts", () =>
    Effect.gen(function* () {
      const sessionID = SessionID.make("session-retry-test")
      const error = apiError({ "retry-after-ms": "0" })
      const status = yield* SessionStatus.Service

      const step = yield* Schedule.toStepWithMetadata(
        SessionRetry.policy({
          provider: "test",
          parse: Schema.decodeUnknownSync(SessionV1.APIError.Schema),
          set: (info) =>
            status.set(sessionID, {
              type: "retry",
              attempt: info.attempt,
              message: info.message,
              next: info.next,
            }),
        }),
      )
      yield* step(error)
      yield* step(error)

      expect(yield* status.get(sessionID)).toMatchObject({
        type: "retry",
        attempt: 2,
        message: "boom",
      })
    }),
  )

  it.instance("policy continues beyond five transient failures", () =>
    Effect.gen(function* () {
      const attempts: number[] = []
      const error = apiError({ "retry-after-ms": "0" })
      const step = yield* Schedule.toStepWithMetadata(
        SessionRetry.policy({
          provider: "test",
          parse: Schema.decodeUnknownSync(SessionV1.APIError.Schema),
          set: (info) =>
            Effect.sync(() => {
              attempts.push(info.attempt)
            }),
        }),
      )

      // 超过旧截止后仍发布重试；零等待头只加速测试，不替换真实调度器。
      yield* Effect.forEach(Array.from({ length: 8 }), () =>
        Effect.ignore(step(error)),
      )

      expect(attempts).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8])
    }),
  )
})

describe("session.retry.retryable", () => {
  test("retries serialized too_many_requests messages", () => {
    const error = wrap(JSON.stringify({ type: "error", error: { type: "too_many_requests" } }))
    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: "Too Many Requests" })
  })

  test("retries serialized overloaded provider codes", () => {
    const error = wrap(JSON.stringify({ code: "resource_exhausted" }))
    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: "Provider is overloaded" })
  })

  test("retries serialized rate_limit messages", () => {
    const message = JSON.stringify({ type: "error", error: { code: "rate_limit_exceeded" } })
    expect(SessionRetry.retryable(wrap(message), retryProvider)).toEqual({ message })
  })

  test("does not retry unknown json messages", () => {
    const error = wrap(JSON.stringify({ error: { message: "no_kv_space" } }))
    expect(SessionRetry.retryable(error, retryProvider)).toBeUndefined()
  })

  test("does not throw on numeric error codes", () => {
    const error = wrap(JSON.stringify({ type: "error", error: { code: 123 } }))
    const result = SessionRetry.retryable(error, retryProvider)
    expect(result).toBeUndefined()
  })

  test("returns undefined for non-json message", () => {
    const error = wrap("not-json")
    expect(SessionRetry.retryable(error, retryProvider)).toBeUndefined()
  })

  test("retries plain text rate limit errors from Alibaba", () => {
    const msg =
      "Upstream error from Alibaba: Request rate increased too quickly. To ensure system stability, please adjust your client logic to scale requests more smoothly over time."
    const error = wrap(msg)
    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: msg })
  })

  test("retries plain text rate limit errors", () => {
    const msg = "Rate limit exceeded, please try again later"
    const error = wrap(msg)
    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: msg })
  })

  test("retries too many requests in plain text", () => {
    const msg = "Too many requests, please slow down"
    const error = wrap(msg)
    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: msg })
  })

  test.each([
    "Internal server error",
    "internal error",
    "server-error",
    "Provider returned error",
    "provider-returned-error",
    "terminated",
    "fetch failed",
    "network error",
    "network-error",
    "network_error",
    "connection refused",
    "connect ECONNREFUSED",
    "request ETIMEDOUT",
    "failed to fetch",
    "EAI_AGAIN",
    "response timed out",
    "Please retry your request",
    "try your request again",
    "Please try again in a few minutes",
    "The model is currently at capacity due to high demand",
    "The service is temporarily at capacity",
    "upstream returned status 524",
  ])("retries matching API error text: %s", (message) => {
    expect(SessionRetry.retryable(wrap(message), retryProvider)).toEqual({ message })
  })

  test("retries hyphenated service-unavailable errors", () => {
    expect(SessionRetry.retryable(wrap("service-unavailable"), retryProvider)).toEqual({
      message: "Provider is overloaded",
    })
  })

  test("matches retryable API response bodies", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Request failed",
        isRetryable: false,
        statusCode: 400,
        responseBody: JSON.stringify({ error: { message: "upstream connection refused" } }),
      }).toObject(),
    )
    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: "Request failed" })
  })

  test("preserves native quota actions and explicit provider refusals", () => {
    const error = new LLMError({ module: "retry-test", method: "stream", reason: new RateLimitReason({
      message: "rate limited", http: new HttpContext({
        request: new HttpRequestDetails({ method: "POST", url: "https://fixture.invalid", headers: {} }),
        response: new HttpResponseDetails({ status: 429, headers: { "retry-after": "7" } }),
        body: "FreeUsageLimitError",
      }),
    }) })
    // 原生 carrier 必须进入原限额分支，正例不仅断言“可以 retry”。
    expect(SessionRetry.retryable(error, "opencode")).toMatchObject({ action: {
      reason: "free_tier_limit", provider: "opencode", label: "subscribe", link: "https://opencode.ai/go",
    } })
    expect(MessageV2.fromError(error, { providerID })).toMatchObject({ name: "APIError", data: {
      statusCode: 429, isRetryable: true, responseHeaders: { "retry-after": "7" }, responseBody: "FreeUsageLimitError",
    } })
    // 同样含暂时错误关键词的鉴权、上下文和显式拒绝事件仍须停止。
    expect(SessionRetry.retryable(new LLMError({ module: "retry-test", method: "stream",
      reason: new AuthenticationReason({ message: "service unavailable", kind: "invalid" }) }), retryProvider)).toBeUndefined()
    expect(SessionRetry.retryable(new LLMError({ module: "retry-test", method: "stream",
      reason: new InvalidRequestReason({ message: "service unavailable", classification: "context-overflow" }) }), retryProvider)).toBeUndefined()
    expect(SessionRetry.retryable(LLMEvent.providerError({ message: "service unavailable", retryable: false }), retryProvider)).toBeUndefined()
    expect(SessionRetry.retryable(LLMEvent.providerError({ message: "connection refused" }), retryProvider)).toEqual({ message: "connection refused" })
    // 未标记的流失败也持续恢复，不要求每个入口按正文关键词再次放行。
    expect(SessionRetry.retryable(LLMEvent.providerError({ message: "provider request failed" }), retryProvider)).toEqual({ message: "provider request failed" })
  })

  test("projects native refusals into existing specific V1 errors", () => {
    // 具体拒绝不能降为普通 Unknown/API 错误，否则旧 Goal 会错误取得续跑资格。
    for (const [reason, name] of [
      [new AuthenticationReason({ message: "service unavailable", kind: "invalid" }), "ProviderAuthError"],
      [new InvalidRequestReason({ message: "service unavailable", classification: "context-overflow" }), "ContextOverflowError"],
      [new ContentPolicyReason({ message: "service unavailable" }), "ContentFilterError"],
    ] as const) {
      expect(MessageV2.fromError(new LLMError({ module: "retry-test", method: "stream", reason }), { providerID }).name).toBe(name)
    }
  })

  test("aligns native 429, server errors, Cloudflare and the legacy OpenAI 404 exception", () => {
    const http = (status: number) => new HttpContext({
      request: new HttpRequestDetails({ method: "POST", url: "https://fixture.invalid", headers: {} }),
      response: new HttpResponseDetails({ status, headers: cloudflareHeaders }), body: cloudflareBody,
    })
    // 429/5xx/Cloudflare 沿上游原生分类；此处不重写 HTTP 或拦截页识别。
    for (const reason of [new RateLimitReason({ message: "limited" }),
      ...[403, 500, 503, 524].map(status => new ProviderInternalReason({ message: "temporary", status, http: http(status) })),
    ]) expect(SessionRetry.retryable(new LLMError({ module: "test", method: "stream", reason }), "custom")).toBeDefined()
    const missing = new LLMError({ module: "test", method: "stream",
      reason: new InvalidRequestReason({ message: "Not Found", http: http(404) }) })
    // 只有这一项按旧 provider 前缀覆盖默认否决，不把所有提供者的 404 都重发。
    expect(SessionRetry.retryable(missing, "openai")).toEqual({ message: "Not Found" })
    expect(SessionRetry.retryable(missing, "openai-custom")).toEqual({ message: "Not Found" })
    expect(SessionRetry.retryable(missing, "custom")).toBeUndefined()
  })

  test("retries transport timeout errors", () => {
    const request = MessageV2.fromError(new ProviderError.HeaderTimeoutError(10000), { providerID })
    expect(SessionV1.APIError.isInstance(request)).toBe(true)
    expect(SessionRetry.retryable(request, retryProvider)).toEqual({
      message: "Provider response headers timed out after 10000ms",
    })
  })

  test("retries websocket stream transport errors", () => {
    const request = MessageV2.fromError(
      new ProviderError.ResponseStreamError("WebSocket closed before response.completed (code 1006: Connection ended)"),
      { providerID },
    )
    expect(SessionV1.APIError.isInstance(request)).toBe(true)
    expect(SessionRetry.retryable(request, retryProvider)).toEqual({
      message: "WebSocket closed before response.completed (code 1006: Connection ended)",
    })
  })

  test("does not retry context overflow errors", () => {
    const error = new SessionV1.ContextOverflowError({
      message: "Input exceeds context window of this model",
      responseBody: '{"error":{"code":"context_length_exceeded"}}',
    }).toObject()

    expect(SessionRetry.retryable(error, retryProvider)).toBeUndefined()
  })

  test.each(["openai", "anthropic", "smark-codex", "custom-provider"])(
    "retries Cloudflare HTML blocks for %s even when the SDK marks them non-retryable",
    (provider) => {
      // 保留source的outage页，并用无通用重试措辞的challenge锁定新增指纹路径。
      for (const responseBody of [cloudflareBody, '<html><script>window._cf_chl_opt={};</script>/cdn-cgi/challenge-platform/</html>']) {
        const error = MessageV2.fromError(
          new APICallError({
            message: "Forbidden",
            url: "https://example.com/v1/responses",
            requestBodyValues: {},
            statusCode: 403,
            responseHeaders: cloudflareHeaders,
            responseBody,
            isRetryable: false,
          }),
          { providerID: ProviderV2.ID.make(provider) },
        )
        if (!SessionV1.APIError.isInstance(error)) throw new Error("expected APIError")
        expect(error.data.isRetryable).toBe(false)
        expect(SessionRetry.retryable(error, provider)).toEqual({ message: error.data.message })
      }
    },
  )

  test("retries 429 errors even when isRetryable is false", () => {
    // 中性message排除旧文本正则提前命中，仍保留source原始输入和七秒Retry-After断言。
    for (const message of ["Too many requests", "Wait"]) {
      const error = new SessionV1.APIError({
        message,
        isRetryable: false,
        statusCode: 429,
        responseHeaders: { "retry-after": "7" },
      }).toObject()

      expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message })
      expect(SessionRetry.delay(1, error)).toBe(7000)
    }
  })

  test("retries 500 errors even when isRetryable is false", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Internal server error",
        isRetryable: false,
        statusCode: 500,
        responseBody: '{"type":"api_error","message":"Internal server error"}',
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: "Internal server error" })
  })

  test("retries 502 bad gateway errors", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Bad gateway",
        isRetryable: false,
        statusCode: 502,
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: "Bad gateway" })
  })

  test("retries 503 service unavailable errors", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Service unavailable",
        isRetryable: false,
        statusCode: 503,
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, retryProvider)).toEqual({ message: "Service unavailable" })
  })

  test("does not retry 4xx errors when isRetryable is false", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Bad request",
        isRetryable: false,
        statusCode: 400,
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, retryProvider)).toBeUndefined()
  })

  test("retries ZlibError decompression failures", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Response decompression failed",
        isRetryable: true,
        metadata: { code: "ZlibError" },
      }).toObject(),
    )

    const retryable = SessionRetry.retryable(error, retryProvider)
    expect(retryable).toBeDefined()
    expect(retryable).toEqual({ message: "Response decompression failed" })
  })

  test("maps free limits to Go upsell action", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Free usage exceeded",
        isRetryable: true,
        statusCode: 429,
        responseBody: JSON.stringify({
          type: "error",
          error: { type: "FreeUsageLimitError", message: "Free usage exceeded" },
        }),
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, "opencode")).toEqual({
      message: SessionRetry.GO_UPSELL_MESSAGE,
      action: {
        reason: "free_tier_limit",
        provider: "opencode",
        title: "Free limit reached",
        message: "Subscribe to OpenCode Go for reliable access to the best open-source models for $10/month.",
        label: "subscribe",
        link: SessionRetry.GO_UPSELL_URL,
      },
    })
  })

  test("maps Go subscription limits to workspace PAYG upsell", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Subscription quota exceeded. You can continue using free models.",
        isRetryable: true,
        statusCode: 429,
        responseHeaders: {
          "retry-after": "19380",
        },
        responseBody: JSON.stringify({
          type: "error",
          error: {
            type: "GoUsageLimitError",
            message: "Subscription quota exceeded. You can continue using free models.",
          },
          metadata: {
            workspace: "wrk_01K6XGM22R6FM8JVABE9XDQXGH",
            limitName: "5 hour",
          },
        }),
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, "opencode-go")).toEqual({
      message:
        "5 hour usage limit reached. It will reset in 5 hours 23 minutes. To continue using this model now, enable usage from your available balance - https://opencode.ai/workspace/wrk_01K6XGM22R6FM8JVABE9XDQXGH/go",
      action: {
        reason: "account_rate_limit",
        provider: "opencode-go",
        title: "Go limit reached",
        message:
          "5 hour usage limit reached. It will reset in 5 hours 23 minutes. To continue using this model now, enable usage from your available balance",
        label: "open settings",
        link: "https://opencode.ai/workspace/wrk_01K6XGM22R6FM8JVABE9XDQXGH/go",
      },
    })
  })

  test("maps Go subscription limits without limit metadata", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Subscription quota exceeded. You can continue using free models.",
        isRetryable: true,
        statusCode: 429,
        responseHeaders: {
          "retry-after": "900",
        },
        responseBody: JSON.stringify({
          type: "error",
          error: {
            type: "GoUsageLimitError",
            message: "Subscription quota exceeded. You can continue using free models.",
          },
          metadata: {
            workspace: "wrk_01K6XGM22R6FM8JVABE9XDQXGH",
          },
        }),
      }).toObject(),
    )

    expect(SessionRetry.retryable(error, "opencode-go")?.action?.message).toBe(
      "Usage limit reached. It will reset in 15 minutes. To continue using this model now, enable usage from your available balance",
    )
  })

  // #191：isRetryable=false 且无 statusCode 时不重试
  // #191：验证移除 status !== undefined 守卫后此路径仍正确
  test("does not retry statusless API errors when isRetryable is false", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Invalid provider output",
        isRetryable: false,
      }).toObject(),
    )
    expect(SessionRetry.retryable(error, retryProvider)).toBeUndefined()
  })
})

describe("session.message-v2.fromError", () => {
  test.concurrent(
    "converts ECONNRESET socket errors to retryable APIError",
    async () => {
      using server = Bun.serve({
        port: 0,
        fetch() {
          return new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new TextEncoder().encode("Hello,"))
              },
            }),
            { headers: { "Content-Type": "text/plain" } },
          )
        },
      })

      const response = await fetch(new URL("/", server.url.origin))
      if (!response.body) throw new Error("Expected streaming response")
      const reader = response.body.getReader()
      await reader.read()
      const pending = reader.read().catch((error) => error)
      await server.stop(true)
      const error = await pending

      const result = MessageV2.fromError(error, { providerID })

      expect(SessionV1.APIError.isInstance(result)).toBe(true)
      if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
      expect(result.data.isRetryable).toBe(true)
      expect(result.data.message).toBe("Connection reset by server")
      expect(result.data.metadata?.code).toBe("ECONNRESET")
      expect(result.data.metadata?.message).toInclude("socket connection")
    },
    15_000,
  )

  test("ECONNRESET socket error is retryable", () => {
    const error = Schema.decodeUnknownSync(SessionV1.APIError.Schema)(
      new SessionV1.APIError({
        message: "Connection reset by server",
        isRetryable: true,
        metadata: { code: "ECONNRESET", message: "The socket connection was closed unexpectedly" },
      }).toObject(),
    )

    const retryable = SessionRetry.retryable(error, retryProvider)
    expect(retryable).toBeDefined()
    expect(retryable).toEqual({ message: "Connection reset by server" })
  })

  test("marks OpenAI 404 status codes as retryable", () => {
    const error = new APICallError({
      message: "boom",
      url: "https://api.openai.com/v1/chat/completions",
      requestBodyValues: {},
      statusCode: 404,
      responseHeaders: { "content-type": "application/json" },
      responseBody: '{"error":"boom"}',
      isRetryable: false,
    })
    const result = MessageV2.fromError(error, { providerID: ProviderV2.ID.make("openai") })
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
  })

  test("converts OpenAI server_error stream chunks to retryable APIError", () => {
    const result = MessageV2.fromError(
      {
        message: JSON.stringify({
          type: "error",
          sequence_number: 2,
          error: {
            type: "server_error",
            code: "server_error",
            message: "An error occurred while processing your request.",
            param: null,
          },
        }),
      },
      { providerID: ProviderV2.ID.make("openai") },
    )

    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({
      message: "An error occurred while processing your request.",
    })
  })

  // #191：SSE 超时转为可重试 APIError
  test("converts SSE read timeouts to retryable APIError", () => {
    const result = MessageV2.fromError(Object.assign(new Error("SSE read timed out"), { code: "SSE_READ_TIMEOUT" }), { providerID })
    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: "SSE read timed out" })
  })

  // #191：瞬时 socket/DNS 故障转为可重试
  test("converts transient socket and DNS failures to retryable APIError", () => {
    for (const code of ["ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EPIPE"]) {
      const result = MessageV2.fromError(Object.assign(new Error(`${code} while connecting`), { code }), { providerID })
      expect(SessionV1.APIError.isInstance(result)).toBe(true)
      if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
      expect(result.data.isRetryable).toBe(true)
      expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: `${code} while connecting` })
    }
  })

  // #191：嵌套 ECONNRESET 也应可重试
  test("converts wrapped connection resets to retryable APIError", () => {
    const result = MessageV2.fromError(Object.assign(new TypeError("terminated"), { cause: Object.assign(new Error("socket closed"), { code: "ECONNRESET" }) }), { providerID })
    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: "socket closed" })
  })

  // #191：DOMException TimeoutError 也应可重试
  test("converts provider timeout aborts to retryable APIError", () => {
    const result = MessageV2.fromError(new DOMException("The operation timed out.", "TimeoutError"), { providerID })
    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: "The operation timed out." })
  })

  // #191：TLS 证书故障转为可重试
  test("converts TLS certificate failures to retryable APIError", () => {
    for (const error of [
      Object.assign(new Error("certificate has expired"), { code: "CERT_HAS_EXPIRED" }),
      Object.assign(new TypeError("fetch failed"), { cause: Object.assign(new Error("self-signed certificate"), { code: "DEPTH_ZERO_SELF_SIGNED_CERT" }) }),
    ]) {
      const result = MessageV2.fromError(error, { providerID })
      expect(SessionV1.APIError.isInstance(result)).toBe(true)
      if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
      expect(result.data.isRetryable).toBe(true)
      expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: error.message })
    }
  })

  // #191：用户主动 abort 不可重试
  test("keeps user aborts non-retryable", () => {
    const result = MessageV2.fromError(new DOMException("Aborted", "AbortError"), { providerID, aborted: true })
    expect(SessionV1.AbortedError.isInstance(result)).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toBeUndefined()
  })

  // #191：普通错误不转为可重试
  test("does not convert ordinary errors to retryable APIError", () => {
    const result = MessageV2.fromError(new Error("Invalid request body"), { providerID })
    expect(SessionV1.APIError.isInstance(result)).toBe(false)
    expect(SessionRetry.retryable(result, retryProvider)).toBeUndefined()
  })

  // #191：AI SDK RetryError 解包后取 lastError 判定
  test("unwraps AI SDK retry errors before deciding retryability", () => {
    const result = MessageV2.fromError(
      Object.assign(new Error("Failed after retries"), { name: "AI_RetryError", lastError: Object.assign(new Error("fetch failed"), { code: "ETIMEDOUT" }) }),
      { providerID },
    )
    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: "fetch failed" })
  })



  // #192：无 statusCode 的 APICallError 无法自证重试性，需查 cause 决定重试
  // #192：有 statusCode 的 4xx 保持非重试，即使 cause 链中有 transport 故障
  // #192：无状态码的 APICallError 可能是 provider 包装了 transport 错误——需解包 cause 判定
  // #192：metadata.code 必须透传 transport 错误码（如 ETIMEDOUT），供日志和诊断使用
  test("converts statusless APICallError transport causes to retryable APIError", () => {
    const result = MessageV2.fromError(
      withCause(
        new APICallError({
          message: "provider request failed",
          url: "https://example.com/v1/chat/completions",
          requestBodyValues: {},
          isRetryable: false,
        }),
        Object.assign(new Error("socket timed out"), { code: "ETIMEDOUT" }),
      ),
      { providerID },
    )

    // #192：statusless APICallError 应转为可重试 APIError
    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    // #192：isRetryable=true——transport cause 使非重试变可重试
    expect(result.data.isRetryable).toBe(true)
    // #192：metadata.code 让下游能按错误码区分重试原因，便于观测与告警
    expect(result.data.metadata?.code).toBe("ETIMEDOUT")
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({ message: "socket timed out" })
  })

  // #192：4xx 是确定性业务错误，transport cause 不改变其重试性
  // #192：statusCode 存在即进入 APICallError 自身判定，无需解包 cause
  // #192：responseBody 必须保留——4xx 的诊断体不能因 cause 解包而丢失
  test("keeps explicit APICallError 4xx failures non-retryable even with transport causes", () => {
    const result = MessageV2.fromError(
      withCause(
        new APICallError({
          message: "bad request",
          url: "https://example.com/v1/chat/completions",
          requestBodyValues: {},
          statusCode: 400,
          responseHeaders: { "content-type": "application/json" },
          responseBody: '{"error":"bad request"}',
          isRetryable: false,
        }),
        Object.assign(new Error("socket timed out"), { code: "ETIMEDOUT" }),
      ),
      { providerID },
    )

    // #192：4xx APICallError 保持非重试——即使 cause 有 transport 故障
    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    // #192：4xx 语义优先——statusCode 存在时不解包 transport cause
    expect(result.data.isRetryable).toBe(false)
    expect(SessionRetry.retryable(result, retryProvider)).toBeUndefined()
  })

  // #192：外层 Error 包装的 4xx APICallError 也应保持非重试——apiCallErrorCause 递归查找
  // #192：depth 限制 2 层——防止循环 cause 链导致无限递归
  // #192：外层 Error 无 statusCode，但 cause 链中的 APICallError 有——需递归发现
  test("keeps wrapped explicit APICallError 4xx failures non-retryable", () => {
    const result = MessageV2.fromError(
      new Error("outer wrapper", {
        cause: withCause(
          new APICallError({
            message: "bad request",
            url: "https://example.com/v1/chat/completions",
            requestBodyValues: {},
            statusCode: 400,
            responseHeaders: { "content-type": "application/json" },
            responseBody: '{"error":"bad request"}',
            isRetryable: false,
          }),
          Object.assign(new Error("socket timed out"), { code: "ETIMEDOUT" }),
        ),
      }),
      { providerID },
    )

    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(false)
    expect(SessionRetry.retryable(result, retryProvider)).toBeUndefined()
  })

  // #192：cause 携带结构化 stream 错误时按类型精确映射，不丢 responseBody，解析为对应错误类型
  // #192：stream error 结构为 { type:"error", error:{ code, message } }——ProviderError.parseStreamError 解析
  // #192：server_error 是可重试的 provider 侧故障——与 transport 故障区分
  // #192：openai provider 的 stream error 格式与其他 provider 可能不同
  test("converts structured stream errors carried by Error.cause to retryable APIError", () => {
    const result = MessageV2.fromError(
      new Error("stream failed", {
        cause: {
          type: "error",
          error: {
            code: "server_error",
            message: "The provider stream failed after it started.",
          },
        },
      }),
      { providerID: ProviderV2.ID.make("openai") },
    )

    expect(SessionV1.APIError.isInstance(result)).toBe(true)
    if (!SessionV1.APIError.isInstance(result)) throw new Error("expected APIError")
    expect(result.data.isRetryable).toBe(true)
    expect(SessionRetry.retryable(result, retryProvider)).toEqual({
      message: "The provider stream failed after it started.",
    })
  })

  // #192：context_length_exceeded 等结构化错误必须走 ContextOverflowError，不能退化为 transport 重试
  // #192：ContextOverflowError 携带 responseBody 供诊断定位，不随 cause 丢失日志使用
  // #192：TypeError("fetch failed") 的 cause 可能携带 provider 结构化错误——先查 streamError
  // #192：context_length_exceeded 映射为 ContextOverflowError——不可重试，与 transport 故障区分
  // #192：parseStreamError 将 context_length_exceeded 映射为统一消息——"Input exceeds context window of this model"
  // #192：responseBody 从 parsed 结果透传到错误对象，供调用方诊断——fromStreamError 必须保留完整诊断信息
  test("prioritizes structured stream errors over generic fetch wrappers", () => {
    const result = MessageV2.fromError(
      new TypeError("fetch failed", {
        cause: {
          type: "error",
          error: {
            code: "context_length_exceeded",
            message: "Input exceeds the context window.",
          },
        },
      }),
      { providerID: ProviderV2.ID.make("openai") },
    )

    expect(SessionV1.ContextOverflowError.isInstance(result)).toBe(true)
    if (!SessionV1.ContextOverflowError.isInstance(result)) throw new Error("expected ContextOverflowError")
    expect(result.data.message).toBe("Input exceeds context window of this model")
    // #192：错误构造时 responseBody 一并携带，避免诊断信息在转换中丢失，透传到 ContextOverflowError
    expect(result.data.responseBody).toBeDefined()
    expect(SessionRetry.retryable(result, retryProvider)).toBeUndefined()
  })

})
