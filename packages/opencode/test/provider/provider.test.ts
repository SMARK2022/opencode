import { afterEach, expect, spyOn, test } from "bun:test"
import { NetworkProxy } from "@opencode-ai/core/network-proxy"
import { generateText } from "ai"
import { mkdir, unlink } from "fs/promises"
import path from "path"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { AppNodeBuilder } from "@opencode-ai/core/effect/app-node-builder"
import { Deferred, Effect, Layer, Logger } from "effect"
import { NodeFileSystem } from "@effect/platform-node"
import { Logging } from "@opencode-ai/core/observability/logging"
import { ModelsDev } from "@opencode-ai/core/models-dev"
import { FSUtil } from "@opencode-ai/core/fs-util"
import { CrossSpawnSpawner } from "@opencode-ai/core/cross-spawn-spawner"
import { Global } from "@opencode-ai/core/global"
import { disposeAllInstances, provideInstanceEffect, tmpdirScoped, TestInstance } from "../fixture/fixture"
import { markPluginDependenciesReady } from "../fixture/plugin"
import { Auth } from "@/auth"
import { Config } from "@/config/config"
import { Env } from "../../src/env"
import { Plugin } from "../../src/plugin/index"
import { Provider } from "@/provider/provider"
import { SessionRunState } from "@/session/run-state"
import { SessionID } from "@/session/schema"

import { RuntimeFlags } from "@/effect/runtime-flags"
import { Filesystem } from "@/util/filesystem"
import { InstanceBootstrap } from "@/project/bootstrap"
import { InstanceStore } from "@/project/instance-store"
import { testEffect } from "../lib/effect"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { ModelV2 } from "@opencode-ai/core/model"

const originalEnv = new Map<string, string | undefined>()

const rememberEnv = (k: string) => {
  if (!originalEnv.has(k)) originalEnv.set(k, process.env[k])
}

const setProcessEnv = (k: string, v: string) =>
  Effect.sync(() => {
    rememberEnv(k)
    process.env[k] = v
  })

const set = (k: string, v: string) =>
  Effect.gen(function* () {
    rememberEnv(k)
    process.env[k] = v
    yield* Env.use.set(k, v)
  })

const remove = (k: string) =>
  Effect.gen(function* () {
    rememberEnv(k)
    delete process.env[k]
    yield* Env.use.remove(k)
  })

afterEach(async () => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  originalEnv.clear()
  await disposeAllInstances()
})

const providerLayer = (flags: Partial<RuntimeFlags.Info> = {}) =>
  LayerNode.compile(
    LayerNode.group([
      Provider.node,
      FSUtil.node,
      Env.node,
      Config.node,
      Auth.node,
      Plugin.node,
      ModelsDev.node,
      RuntimeFlags.node,
    ]),
    [[RuntimeFlags.node, RuntimeFlags.layer(flags)]],
  )

const list = Provider.use.list()

const paid = (providers: Record<string, { models: Record<string, { cost: { input: number } }> }>) => {
  const item = providers[ProviderV2.ID.make("opencode")]
  expect(item).toBeDefined()
  return Object.values(item.models).filter((model) => model.cost.input > 0).length
}

const languageBaseURL = (language: unknown) => (language as { config: { baseURL: string } }).config.baseURL

const it = testEffect(LayerNode.compile(LayerNode.group([Provider.node, Env.node, Plugin.node, SessionRunState.node])))
const experimentalModels = testEffect(providerLayer({ enableExperimentalModels: true }))

const alphaProviderConfig = {
  provider: {
    "custom-provider": {
      name: "Custom Provider",
      npm: "@ai-sdk/openai-compatible",
      api: "https://api.custom.com/v1",
      models: {
        "active-model": {
          name: "Active Model",
        },
        "alpha-model": {
          name: "Alpha Model",
          status: "alpha" as const,
        },
      },
      options: {
        apiKey: "custom-key",
      },
    },
  },
}

it.instance("provider loaded from env variable", () =>
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    // Provider should retain its connection source even if custom loaders
    // merge additional options.
    expect(providers[ProviderV2.ID.anthropic].source).toBe("env")
    expect(providers[ProviderV2.ID.anthropic].options.headers["anthropic-beta"]).toBeDefined()
  }),
)

it.instance(
  "provider loaded from config with apiKey option",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
  }),
  { config: { provider: { anthropic: { options: { apiKey: "config-api-key" } } } } },
)

it.instance(
  "disabled_providers excludes provider",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeUndefined()
  }),
  { config: { disabled_providers: ["anthropic"] } },
)

it.instance(
  "enabled_providers restricts to only listed providers",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    yield* setProcessEnv("OPENAI_API_KEY", "test-openai-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    expect(providers[ProviderV2.ID.openai]).toBeUndefined()
  }),
  { config: { enabled_providers: ["anthropic"] } },
)

it.instance(
  "model whitelist filters models for provider",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    const models = Object.keys(providers[ProviderV2.ID.anthropic].models)
    expect(models).toContain("claude-sonnet-4-6")
    expect(models.length).toBe(1)
  }),
  { config: { provider: { anthropic: { whitelist: ["claude-sonnet-4-6"] } } } },
)

it.instance(
  "model blacklist excludes specific models",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    const models = Object.keys(providers[ProviderV2.ID.anthropic].models)
    expect(models).not.toContain("claude-sonnet-4-20250514")
  }),
  { config: { provider: { anthropic: { blacklist: ["claude-sonnet-4-20250514"] } } } },
)

it.instance(
  "custom model alias via config",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    expect(providers[ProviderV2.ID.anthropic].models["my-alias"]).toBeDefined()
    expect(providers[ProviderV2.ID.anthropic].models["my-alias"].name).toBe("My Custom Alias")
  }),
  {
    config: {
      provider: {
        anthropic: { models: { "my-alias": { id: "claude-sonnet-4-20250514", name: "My Custom Alias" } } },
      },
    },
  },
)

it.instance(
  "chat model classification follows the actual model behind a configured alias",
  () => Effect.gen(function* () {
    yield* setProcessEnv("OPENAI_API_KEY", "test-api-key")
    const providers = yield* list
    const models = providers[ProviderV2.ID.openai].models
    expect(Provider.isChatModel(models["text-embedding-3-small"])).toBe(false)
    expect(Provider.isChatModel(models["vector-alias"])).toBe(false)
    expect(Provider.isChatModel(models["embedding-chat-alias"])).toBe(true)
  }),
  {
    config: {
      provider: {
        openai: {
          models: {
            "vector-alias": { id: "text-embedding-3-small" },
            "embedding-chat-alias": { id: "gpt-5.2" },
          },
        },
      },
    },
  },
)

it.instance(
  "custom provider with npm package",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("custom-provider")]).toBeDefined()
    expect(providers[ProviderV2.ID.make("custom-provider")].name).toBe("Custom Provider")
    expect(providers[ProviderV2.ID.make("custom-provider")].models["custom-model"]).toBeDefined()
  }),
  {
    config: {
      provider: {
        "custom-provider": {
          name: "Custom Provider",
          npm: "@ai-sdk/openai-compatible",
          api: "https://api.custom.com/v1",
          env: ["CUSTOM_API_KEY"],
          models: {
            "custom-model": {
              name: "Custom Model",
              tool_call: true,
              limit: { context: 128000, output: 4096 },
            },
          },
          options: { apiKey: "custom-key" },
        },
      },
    },
  },
)

it.instance(
  "filters alpha provider models by default",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("custom-provider")].models["active-model"]).toBeDefined()
    expect(providers[ProviderV2.ID.make("custom-provider")].models["alpha-model"]).toBeUndefined()
  }),
  { config: alphaProviderConfig },
)

experimentalModels.instance(
  "includes alpha provider models when experimental models are enabled",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("custom-provider")].models["active-model"]).toBeDefined()
    expect(providers[ProviderV2.ID.make("custom-provider")].models["alpha-model"]).toBeDefined()
  }),
  { config: alphaProviderConfig },
)

it.instance(
  "custom DeepSeek openai-compatible model defaults interleaved reasoning field",
  Effect.gen(function* () {
    const providers = yield* list
    const provider = providers[ProviderV2.ID.make("custom-provider")]
    expect(provider.models["deepseek-r1"].capabilities.interleaved).toEqual({ field: "reasoning_content" })
    expect(provider.models["deepseek-details"].capabilities.interleaved).toEqual({ field: "reasoning_details" })
    expect(provider.models["deepseek-text"].capabilities.interleaved).toEqual({ field: "reasoning_text" })
    expect(provider.models["custom-reasoning"].capabilities.interleaved).toEqual({ field: "vendor_reasoning" })
    expect(provider.models["custom-model"].capabilities.interleaved).toBe(false)
    expect(
      providers[ProviderV2.ID.make("custom-anthropic-provider")].models["deepseek-r1"].capabilities.interleaved,
    ).toBe(false)
  }),
  {
    config: {
      provider: {
        "custom-provider": {
          name: "Custom Provider",
          npm: "@ai-sdk/openai-compatible",
          api: "https://api.custom.com/v1",
          models: {
            "deepseek-r1": { name: "DeepSeek R1" },
            "deepseek-details": { name: "DeepSeek Details", interleaved: { field: "reasoning_details" } },
            "deepseek-text": { name: "DeepSeek Text", interleaved: "reasoning_text" },
            "custom-reasoning": { name: "Custom Reasoning", interleaved: { field: "vendor_reasoning" } },
            "custom-model": { name: "Custom Model" },
          },
          options: { apiKey: "custom-key" },
        },
        "custom-anthropic-provider": {
          name: "Custom Anthropic Provider",
          npm: "@ai-sdk/anthropic",
          api: "https://api.custom.com/v1",
          models: { "deepseek-r1": { name: "DeepSeek R1" } },
          options: { apiKey: "custom-key" },
        },
      },
    },
  },
)

it.instance(
  "env variable takes precedence, config merges options",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "env-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    // Config options should be merged
    expect(providers[ProviderV2.ID.anthropic].options.timeout).toBe(60000)
    expect(providers[ProviderV2.ID.anthropic].options.headerTimeout).toBe(10000)
    expect(providers[ProviderV2.ID.anthropic].options.chunkTimeout).toBe(15000)
  }),
  { config: { provider: { anthropic: { options: { timeout: 60000, headerTimeout: 10000, chunkTimeout: 15000 } } } } },
)

it.instance("getModel returns model for valid provider/model", () =>
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("claude-sonnet-4-6"))
    expect(model).toBeDefined()
    expect(String(model.providerID)).toBe("anthropic")
    expect(String(model.id)).toBe("claude-sonnet-4-6")
    const language = yield* provider.getLanguage(model)
    expect(language).toBeDefined()
  }),
)

it.instance("getModel throws ModelNotFoundError for invalid model", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const exit = yield* Provider.use
      .getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("nonexistent-model"))
      .pipe(Effect.exit)
    expect(exit._tag).toBe("Failure")
  }),
)

it.instance("getModel throws ModelNotFoundError for invalid provider", () =>
  Effect.gen(function* () {
    const exit = yield* Provider.use
      .getModel(ProviderV2.ID.make("nonexistent-provider"), ModelV2.ID.make("some-model"))
      .pipe(Effect.exit)
    expect(exit._tag).toBe("Failure")
  }),
)

// Pure synchronous unit tests — no Effect runtime needed.

test("parseModel correctly parses provider/model string", () => {
  const result = Provider.parseModel("anthropic/claude-sonnet-4")
  expect(String(result.providerID)).toBe("anthropic")
  expect(String(result.modelID)).toBe("claude-sonnet-4")
})

test("parseModel handles model IDs with slashes", () => {
  const result = Provider.parseModel("openrouter/anthropic/claude-3-opus")
  expect(String(result.providerID)).toBe("openrouter")
  expect(String(result.modelID)).toBe("anthropic/claude-3-opus")
})

it.instance("defaultModel returns first available model when no config set", () =>
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const model = yield* Provider.use.defaultModel()
    expect(model.providerID).toBeDefined()
    expect(model.modelID).toBeDefined()
  }),
)

it.instance(
  "defaultModel respects config model setting",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const model = yield* Provider.use.defaultModel()
    expect(String(model.providerID)).toBe("anthropic")
    expect(String(model.modelID)).toBe("claude-sonnet-4-20250514")
  }),
  { config: { model: "anthropic/claude-sonnet-4-20250514" } },
)

it.instance(
  "defaultModel treats empty provider config as no allowlist",
  Effect.gen(function* () {
    yield* setProcessEnv("ANTHROPIC_API_KEY", "test-api-key")
    const model = yield* Provider.use.defaultModel()
    expect(model.providerID).toBeDefined()
    expect(model.modelID).toBeDefined()
  }),
  { config: { provider: {} } },
)

it.instance(
  "defaultModel returns a typed error when config excludes every provider",
  Effect.gen(function* () {
    const error = yield* Provider.use.defaultModel().pipe(Effect.flip)
    expect(error).toBeInstanceOf(Provider.NoProvidersError)
    expect(error._tag).toBe("ProviderNoProvidersError")
  }),
  { config: { enabled_providers: [] } },
)

it.instance(
  "provider with baseURL from config",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("custom-openai")]).toBeDefined()
    expect(providers[ProviderV2.ID.make("custom-openai")].options.baseURL).toBe("https://custom.openai.com/v1")
  }),
  {
    config: {
      provider: {
        "custom-openai": {
          name: "Custom OpenAI",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { "gpt-4": { name: "GPT-4", tool_call: true, limit: { context: 128000, output: 4096 } } },
          options: { apiKey: "test-key", baseURL: "https://custom.openai.com/v1" },
        },
      },
    },
  },
)

it.instance(
  "claudecode config models infer Anthropic thinking variants",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("claudecode")].models["claude-opus-4-6"]
    // 不填 reasoning:true 才能锁定缺省推断，避免 fixture 绕过本次新增的生产分支。
    expect(model.capabilities.reasoning).toBe(true)
    expect(model.variants?.low?.thinking?.type).toBe("adaptive")
    expect(model.variants?.max?.effort).toBe("max")
  }),
  {
    config: {
      provider: {
        claudecode: {
          options: {
            apiKey: "test-key",
          },
          models: {
            "claude-opus-4-6": {
              name: "Claude Opus 4.6",
            },
          },
        },
      },
    },
  },
)

it.instance(
  "provider extending claudecode uses Anthropic SDK and ClaudeCode loader",
  Effect.gen(function* () {
    // 环境值刻意不同于 options.apiKey，才能捕获后续重合并把 loader 选择覆盖回去。
    yield* set("ANTHROPIC_AUTH_TOKEN", "env-test-key")
    yield* remove("ANTHROPIC_BASE_URL")
    const providers = yield* list
    const provider = providers[ProviderV2.ID.make("Cubence")]
    const model = provider.models["claude-opus-4-6"]
    expect(model.api.npm).toBe("@ai-sdk/anthropic")
    expect(provider.options.baseURL).toBe("https://api-dmit.cubence.com/v1")
    expect(provider.options.apiKey).toBe("env-test-key")
    // SDK 包正确仍不足以证明专用包装生效，fetch 断言锁定真实 ClaudeCode loader。
    expect(typeof provider.options.fetch).toBe("function")
  }),
  {
    config: {
      provider: {
        Cubence: {
          extends: "claudecode",
          options: {
            baseURL: "https://api-dmit.cubence.com/v1",
            apiKey: "test-key",
          },
          models: {
            "claude-opus-4-6": {
              name: "Claude Opus 4.6",
            },
          },
        },
      },
    },
  },
)

it.instance(
  "model cost defaults to zero when not specified",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("test-provider")].models["test-model"]
    expect(model.cost.input).toBe(0)
    expect(model.cost.output).toBe(0)
    expect(model.cost.cache.read).toBe(0)
    expect(model.cost.cache.write).toBe(0)
  }),
  {
    config: {
      provider: {
        "test-provider": {
          name: "Test Provider",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { "test-model": { name: "Test Model", tool_call: true, limit: { context: 128000, output: 4096 } } },
          options: { apiKey: "test-key" },
        },
      },
    },
  },
)

it.instance(
  "model options are merged from existing model",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.options.customOption).toBe("custom-value")
  }),
  {
    config: {
      provider: {
        anthropic: {
          options: { apiKey: "test-api-key" },
          models: { "claude-sonnet-4-6": { options: { customOption: "custom-value" } } },
        },
      },
    },
  },
)

it.instance(
  "provider removed when all models filtered out",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeUndefined()
  }),
  { config: { provider: { anthropic: { options: { apiKey: "test-api-key" }, whitelist: ["nonexistent-model"] } } } },
)

it.instance("closest finds model by partial match", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const result = yield* Provider.use.closest(ProviderV2.ID.anthropic, ["sonnet-4"])
    expect(result).toBeDefined()
    expect(String(result?.providerID)).toBe("anthropic")
    expect(String(result?.modelID)).toContain("sonnet-4")
  }),
)

it.instance("closest returns undefined for nonexistent provider", () =>
  Effect.gen(function* () {
    const result = yield* Provider.use.closest(ProviderV2.ID.make("nonexistent"), ["model"])
    expect(result).toBeUndefined()
  }),
)

it.instance(
  "getModel uses realIdByKey for aliased models",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic].models["my-sonnet"]).toBeDefined()

    const model = yield* Provider.use.getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("my-sonnet"))
    expect(model).toBeDefined()
    expect(String(model.id)).toBe("my-sonnet")
    expect(model.name).toBe("My Sonnet Alias")
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: { "my-sonnet": { id: "claude-sonnet-4-20250514", name: "My Sonnet Alias" } },
        },
      },
    },
  },
)

it.instance(
  "provider api field sets model api.url",
  Effect.gen(function* () {
    const providers = yield* list
    // api field is stored on model.api.url, used by getSDK to set baseURL
    expect(providers[ProviderV2.ID.make("custom-api")].models["model-1"].api.url).toBe("https://api.example.com/v1")
  }),
  {
    config: {
      provider: {
        "custom-api": {
          name: "Custom API",
          npm: "@ai-sdk/openai-compatible",
          api: "https://api.example.com/v1",
          env: [],
          models: { "model-1": { name: "Model 1", tool_call: true, limit: { context: 8000, output: 2000 } } },
          options: { apiKey: "test-key" },
        },
      },
    },
  },
)

it.instance(
  "explicit baseURL overrides api field",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("custom-api")].options.baseURL).toBe("https://custom.override.com/v1")
  }),
  {
    config: {
      provider: {
        "custom-api": {
          name: "Custom API",
          npm: "@ai-sdk/openai-compatible",
          api: "https://api.example.com/v1",
          env: [],
          models: { "model-1": { name: "Model 1", tool_call: true, limit: { context: 8000, output: 2000 } } },
          options: { apiKey: "test-key", baseURL: "https://custom.override.com/v1" },
        },
      },
    },
  },
)

it.instance(
  "model inherits properties from existing database model",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.name).toBe("Custom Name for Sonnet")
    expect(model.capabilities.toolcall).toBe(true)
    expect(model.capabilities.attachment).toBe(true)
    expect(model.limit.context).toBeGreaterThan(0)
  }),
  {
    config: {
      provider: { anthropic: { models: { "claude-sonnet-4-6": { name: "Custom Name for Sonnet" } } } },
    },
  },
)

it.instance(
  "model config preserves explicitly empty models.dev variants",
  Effect.gen(function* () {
    yield* set("OPENAI_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.openai].models["custom-gpt-chat"]
    expect(model.name).toBe("Custom GPT Chat")
    expect(model.variants).toEqual({})
  }),
  {
    config: {
      provider: {
        openai: { models: { "custom-gpt-chat": { id: "gpt-5-chat-latest", name: "Custom GPT Chat" } } },
      },
    },
  },
)

it.instance(
  "model config reasoning options replace catalog variants under configured variants",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const models = providers[ProviderV2.ID.anthropic].models
    expect(Object.keys(models["claude-sonnet-4-6"].variants ?? {})).toEqual(["low", "high"])
    expect(models["claude-sonnet-4-6"].variants?.high).toMatchObject({ effort: "high", extra: true })
    expect(models["claude-fixed"].variants).toEqual({})
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: {
            "claude-sonnet-4-6": {
              reasoning_options: [{ type: "effort", values: ["low", "high"] }],
              variants: { high: { extra: true } },
            },
            "claude-fixed": { id: "claude-sonnet-4-6", reasoning: true, reasoning_options: [] },
          },
        },
      },
    },
  },
)

it.instance(
  "model config regenerates variants when overriding the provider package",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.variants?.low).toEqual({ reasoningEffort: "low" })
    expect(model.variants?.max).toBeUndefined()
  }),
  {
    config: {
      provider: {
        anthropic: {
          npm: "@ai-sdk/openai-compatible",
          models: { "claude-sonnet-4-6": { name: "Claude via OpenAI" } },
        },
      },
    },
  },
)

it.instance(
  "disabled_providers prevents loading even with env var",
  Effect.gen(function* () {
    yield* set("OPENAI_API_KEY", "test-openai-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.openai]).toBeUndefined()
  }),
  { config: { disabled_providers: ["openai"] } },
)

it.instance(
  "enabled_providers with empty array allows no providers",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    yield* set("OPENAI_API_KEY", "test-openai-key")
    const providers = yield* list
    expect(Object.keys(providers).length).toBe(0)
  }),
  { config: { enabled_providers: [] } },
)

it.instance(
  "whitelist and blacklist can be combined",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    const models = Object.keys(providers[ProviderV2.ID.anthropic].models)
    expect(models).toContain("claude-sonnet-4-6")
    expect(models).not.toContain("claude-opus-4-6")
    expect(models.length).toBe(1)
  }),
  {
    config: {
      provider: {
        anthropic: {
          whitelist: ["claude-sonnet-4-6", "claude-opus-4-6"],
          blacklist: ["claude-opus-4-6"],
        },
      },
    },
  },
)

it.instance(
  "model modalities default correctly",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("test-provider")].models["test-model"]
    expect(model.capabilities.input.text).toBe(true)
    expect(model.capabilities.output.text).toBe(true)
  }),
  {
    config: {
      provider: {
        "test-provider": {
          name: "Test",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { "test-model": { name: "Test Model", tool_call: true, limit: { context: 8000, output: 2000 } } },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance(
  "model with custom cost values",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("test-provider")].models["test-model"]
    expect(model.cost.input).toBe(5)
    expect(model.cost.output).toBe(15)
    expect(model.cost.cache.read).toBe(2.5)
    expect(model.cost.cache.write).toBe(7.5)
  }),
  {
    config: {
      provider: {
        "test-provider": {
          name: "Test",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: {
            "test-model": {
              name: "Test Model",
              tool_call: true,
              limit: { context: 8000, output: 2000 },
              cost: { input: 5, output: 15, cache_read: 2.5, cache_write: 7.5 },
            },
          },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance("getSmallModel returns appropriate small model", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.anthropic)
    expect(model).toBeDefined()
    expect(model?.id).toContain("haiku")
  }),
)

it.instance("getSmallModel prefers Gemini for Google Vertex", () =>
  Effect.gen(function* () {
    yield* set("GOOGLE_VERTEX_PROJECT", "test-project")
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.googleVertex)
    expect(model).toBeDefined()
    expect(model?.id).toContain("gemini")
  }),
)

it.instance(
  "getSmallModel selects the latest model in the preferred family",
  Effect.gen(function* () {
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.make("test-provider"))
    expect(model?.id).toBe(ModelV2.ID.make("new-flash"))
  }),
  {
    config: {
      provider: {
        "test-provider": {
          name: "Test Provider",
          npm: "@ai-sdk/openai-compatible",
          models: {
            "old-flash": { family: "gemini-flash", release_date: "2025-01-01" },
            "new-flash": { family: "gemini-flash", release_date: "2026-01-01" },
            "newer-haiku": { family: "claude-haiku", release_date: "2026-06-01" },
          },
          options: { apiKey: "test-key" },
        },
      },
    },
  },
)

it.instance(
  "getSmallModel matches exact model families",
  Effect.gen(function* () {
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.make("test-provider"))
    expect(model?.id).toBe(ModelV2.ID.make("claude-haiku"))
  }),
  {
    config: {
      provider: {
        "test-provider": {
          name: "Test Provider",
          npm: "@ai-sdk/openai-compatible",
          models: {
            "glm-flash": { family: "glm-flash", release_date: "2026-06-01" },
            "claude-haiku": { family: "claude-haiku", release_date: "2026-01-01" },
          },
          options: { apiKey: "test-key" },
        },
      },
    },
  },
)

it.instance(
  "getSmallModel ignores model IDs without family metadata",
  Effect.gen(function* () {
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.make("test-provider"))
    expect(model).toBeUndefined()
  }),
  {
    config: {
      provider: {
        "test-provider": {
          name: "Test Provider",
          npm: "@ai-sdk/openai-compatible",
          models: {
            "gpt-5-nano": { release_date: "2026-01-01" },
          },
          options: { apiKey: "test-key" },
        },
      },
    },
  },
)

it.instance("getSmallModel skips inferred models for Azure", () =>
  Effect.gen(function* () {
    yield* set("AZURE_RESOURCE_NAME", "test-resource")
    yield* set("AZURE_API_KEY", "test-key")
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.azure)
    expect(model).toBeUndefined()
  }),
)

it.instance("getSmallModel skips inferred models for Azure Cognitive Services", () =>
  Effect.gen(function* () {
    yield* set("AZURE_COGNITIVE_SERVICES_RESOURCE_NAME", "test-resource")
    yield* set("AZURE_COGNITIVE_SERVICES_API_KEY", "test-key")
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.make("azure-cognitive-services"))
    expect(model).toBeUndefined()
  }),
)

it.instance(
  "getSmallModel respects config small_model override",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.anthropic)
    expect(model).toBeDefined()
    expect(String(model?.providerID)).toBe("anthropic")
    expect(String(model?.id)).toBe("claude-sonnet-4-6")
  }),
  { config: { small_model: "anthropic/claude-sonnet-4-6" } },
)

it.instance(
  "getSmallModel ignores invalid config small_model",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const model = yield* Provider.use.getSmallModel(ProviderV2.ID.anthropic)
    expect(model).toBeUndefined()
  }),
  { config: { small_model: "anthropic/not-a-real-model" } },
)

test("provider.sort prioritizes preferred models", () => {
  const models = [
    { id: "random-model", name: "Random" },
    { id: "claude-sonnet-4-latest", name: "Claude Sonnet 4" },
    { id: "gpt-5-turbo", name: "GPT-5 Turbo" },
    { id: "other-model", name: "Other" },
  ] as any[]

  const sorted = Provider.sort(models)
  expect(sorted[0].id).toContain("sonnet-4")
  expect(sorted[0].id).toContain("latest")
  expect(sorted[sorted.length - 1].id).not.toContain("gpt-5")
  expect(sorted[sorted.length - 1].id).not.toContain("sonnet-4")
})

it.instance(
  "multiple providers can be configured simultaneously",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-anthropic-key")
    yield* set("OPENAI_API_KEY", "test-openai-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    expect(providers[ProviderV2.ID.openai]).toBeDefined()
    expect(providers[ProviderV2.ID.anthropic].options.timeout).toBe(30000)
    expect(providers[ProviderV2.ID.openai].options.timeout).toBe(60000)
  }),
  {
    config: {
      provider: {
        anthropic: { options: { timeout: 30000 } },
        openai: { options: { timeout: 60000 } },
      },
    },
  },
)

it.instance(
  "provider with custom npm package",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("local-llm")]).toBeDefined()
    expect(providers[ProviderV2.ID.make("local-llm")].models["llama-3"].api.npm).toBe("@ai-sdk/openai-compatible")
    expect(providers[ProviderV2.ID.make("local-llm")].options.baseURL).toBe("http://localhost:11434/v1")
  }),
  {
    config: {
      provider: {
        "local-llm": {
          name: "Local LLM",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { "llama-3": { name: "Llama 3", tool_call: true, limit: { context: 8192, output: 2048 } } },
          options: { apiKey: "not-needed", baseURL: "http://localhost:11434/v1" },
        },
      },
    },
  },
)

// Edge cases for model configuration

it.instance(
  "model alias name defaults to alias key when id differs",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic].models["sonnet"].name).toBe("sonnet")
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: { sonnet: { id: "claude-sonnet-4-20250514" } },
        },
      },
    },
  },
)

it.instance(
  "provider with multiple env var options only includes apiKey when single env",
  Effect.gen(function* () {
    yield* set("MULTI_ENV_KEY_1", "test-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("multi-env")]).toBeDefined()
    // When multiple env options exist, key should NOT be auto-set
    expect(providers[ProviderV2.ID.make("multi-env")].key).toBeUndefined()
  }),
  {
    config: {
      provider: {
        "multi-env": {
          name: "Multi Env Provider",
          npm: "@ai-sdk/openai-compatible",
          env: ["MULTI_ENV_KEY_1", "MULTI_ENV_KEY_2"],
          models: { "model-1": { name: "Model 1", tool_call: true, limit: { context: 8000, output: 2000 } } },
          options: { baseURL: "https://api.example.com/v1" },
        },
      },
    },
  },
)

it.instance(
  "provider with single env var includes apiKey automatically",
  Effect.gen(function* () {
    yield* set("SINGLE_ENV_KEY", "my-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("single-env")]).toBeDefined()
    // Single env option should auto-set key
    expect(providers[ProviderV2.ID.make("single-env")].key).toBe("my-api-key")
  }),
  {
    config: {
      provider: {
        "single-env": {
          name: "Single Env Provider",
          npm: "@ai-sdk/openai-compatible",
          env: ["SINGLE_ENV_KEY"],
          models: { "model-1": { name: "Model 1", tool_call: true, limit: { context: 8000, output: 2000 } } },
          options: { baseURL: "https://api.example.com/v1" },
        },
      },
    },
  },
)

it.instance(
  "model cost overrides existing cost values",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-20250514"]
    expect(model.cost.input).toBe(999)
    expect(model.cost.output).toBe(888)
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: { "claude-sonnet-4-20250514": { cost: { input: 999, output: 888 } } },
        },
      },
    },
  },
)

it.instance(
  "completely new provider not in database can be configured",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("brand-new-provider")]).toBeDefined()
    expect(providers[ProviderV2.ID.make("brand-new-provider")].name).toBe("Brand New")
    const model = providers[ProviderV2.ID.make("brand-new-provider")].models["new-model"]
    expect(model.capabilities.reasoning).toBe(true)
    expect(model.capabilities.attachment).toBe(true)
    expect(model.capabilities.input.image).toBe(true)
  }),
  {
    config: {
      provider: {
        "brand-new-provider": {
          name: "Brand New",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          api: "https://new-api.com/v1",
          models: {
            "new-model": {
              name: "New Model",
              tool_call: true,
              reasoning: true,
              attachment: true,
              temperature: true,
              limit: { context: 32000, output: 8000 },
              modalities: { input: ["text", "image"], output: ["text"] },
            },
          },
          options: { apiKey: "new-key" },
        },
      },
    },
  },
)

it.instance(
  "disabled_providers and enabled_providers interaction",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-anthropic")
    yield* set("OPENAI_API_KEY", "test-openai")
    yield* set("GOOGLE_GENERATIVE_AI_API_KEY", "test-google")
    const providers = yield* list
    // anthropic: in enabled, not in disabled = allowed
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    // openai: in enabled, but also in disabled = NOT allowed
    expect(providers[ProviderV2.ID.openai]).toBeUndefined()
    // google: not in enabled = NOT allowed (even though not disabled)
    expect(providers[ProviderV2.ID.google]).toBeUndefined()
  }),
  {
    // enabled_providers takes precedence — only these are considered
    // Then disabled_providers filters from the enabled set
    config: { enabled_providers: ["anthropic", "openai"], disabled_providers: ["openai"] },
  },
)

it.instance(
  "model with tool_call false",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("no-tools")].models["basic-model"].capabilities.toolcall).toBe(false)
  }),
  {
    config: {
      provider: {
        "no-tools": {
          name: "No Tools Provider",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { "basic-model": { name: "Basic Model", tool_call: false, limit: { context: 4000, output: 1000 } } },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance(
  "model defaults tool_call to true when not specified",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("default-tools")].models["model"].capabilities.toolcall).toBe(true)
  }),
  {
    config: {
      provider: {
        "default-tools": {
          name: "Default Tools Provider",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { model: { name: "Model", limit: { context: 4000, output: 1000 } } },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance(
  "model headers are preserved",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("headers-provider")].models["model"]
    expect(model.headers).toEqual({
      "X-Custom-Header": "custom-value",
      Authorization: "Bearer special-token",
    })
  }),
  {
    config: {
      provider: {
        "headers-provider": {
          name: "Headers Provider",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: {
            model: {
              name: "Model",
              tool_call: true,
              limit: { context: 4000, output: 1000 },
              headers: { "X-Custom-Header": "custom-value", Authorization: "Bearer special-token" },
            },
          },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance(
  "provider env fallback - second env var used if first missing",
  Effect.gen(function* () {
    // Only set fallback, not primary
    yield* set("FALLBACK_KEY", "fallback-api-key")
    const providers = yield* list
    // Provider should load because fallback env var is set
    expect(providers[ProviderV2.ID.make("fallback-env")]).toBeDefined()
  }),
  {
    config: {
      provider: {
        "fallback-env": {
          name: "Fallback Env Provider",
          npm: "@ai-sdk/openai-compatible",
          env: ["PRIMARY_KEY", "FALLBACK_KEY"],
          models: { model: { name: "Model", tool_call: true, limit: { context: 4000, output: 1000 } } },
          options: { baseURL: "https://api.example.com" },
        },
      },
    },
  },
)

it.instance("getModel returns consistent results", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const model1 = yield* Provider.use.getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("claude-sonnet-4-6"))
    const model2 = yield* Provider.use.getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("claude-sonnet-4-6"))
    expect(model1.providerID).toEqual(model2.providerID)
    expect(model1.id).toEqual(model2.id)
    expect(model1).toEqual(model2)
  }),
)

it.instance(
  "provider name defaults to id when not in database",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("my-custom-id")].name).toBe("my-custom-id")
  }),
  {
    config: {
      provider: {
        "my-custom-id": {
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { model: { name: "Model", tool_call: true, limit: { context: 4000, output: 1000 } } },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance("ModelNotFoundError includes suggestions for typos", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const error = yield* Provider.use
      .getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("claude-sonet-4"))
      .pipe(Effect.flip)
    expect(error.suggestions).toBeDefined()
    expect((error.suggestions ?? []).length).toBeGreaterThan(0)
    expect(error.message).toContain("Model not found: anthropic/claude-sonet-4")
    expect(error.message).toContain("Did you mean:")
  }),
)

it.instance("ModelNotFoundError for provider includes suggestions", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const error = yield* Provider.use
      .getModel(ProviderV2.ID.make("antropic"), ModelV2.ID.make("claude-sonnet-4"))
      .pipe(Effect.flip)
    expect(error.suggestions).toBeDefined()
    expect(error.suggestions).toContain("anthropic")
  }),
)

it.instance("ModelNotFoundError suggests catalog models for unloaded providers", () =>
  Effect.gen(function* () {
    yield* remove("OPENCODE_API_KEY")
    const error = yield* Provider.use
      .getModel(ProviderV2.ID.opencode, ModelV2.ID.make("claude-haiku-fake-model"))
      .pipe(Effect.flip)
    if (!Provider.ModelNotFoundError.isInstance(error)) throw error
    expect(error.suggestions ?? []).toContain("claude-haiku-4-5")
  }),
)

it.instance("getProvider returns undefined for nonexistent provider", () =>
  Effect.gen(function* () {
    const provider = yield* Provider.Service.use((svc) => svc.getProvider(ProviderV2.ID.make("nonexistent")))
    expect(provider).toBeUndefined()
  }),
)

it.instance("getProvider returns provider info", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const provider = yield* Provider.use.getProvider(ProviderV2.ID.anthropic)
    expect(provider).toBeDefined()
    expect(String(provider?.id)).toBe("anthropic")
  }),
)

it.instance("closest returns undefined when no partial match found", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const result = yield* Provider.use.closest(ProviderV2.ID.anthropic, ["nonexistent-xyz-model"])
    expect(result).toBeUndefined()
  }),
)

it.instance("closest checks multiple query terms in order", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    // First term won't match, second will
    const result = yield* Provider.use.closest(ProviderV2.ID.anthropic, ["nonexistent", "haiku"])
    expect(result).toBeDefined()
    expect(result?.modelID).toContain("haiku")
  }),
)

it.instance(
  "model limit defaults to zero when not specified",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("no-limit")].models["model"]
    expect(model.limit.context).toBe(0)
    expect(model.limit.output).toBe(0)
  }),
  {
    config: {
      provider: {
        "no-limit": {
          name: "No Limit Provider",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: { model: { name: "Model", tool_call: true } },
          options: { apiKey: "test" },
        },
      },
    },
  },
)

it.instance(
  "provider options are deeply merged",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    // Custom options should be merged
    expect(providers[ProviderV2.ID.anthropic].options.timeout).toBe(30000)
    expect(providers[ProviderV2.ID.anthropic].options.headers["X-Custom"]).toBe("custom-value")
    // anthropic custom loader adds its own headers, they should coexist
    expect(providers[ProviderV2.ID.anthropic].options.headers["anthropic-beta"]).toBeDefined()
  }),
  {
    config: {
      provider: { anthropic: { options: { headers: { "X-Custom": "custom-value" }, timeout: 30000 } } },
    },
  },
)

// #168：header-ua 快捷键映射为 User-Agent
// #168：纯函数单测，不依赖 instance/config 加载
test("provider header-ua maps to request headers", () => {
  expect(Provider.requestHeaders({ "header-ua": "codex_cli_rs/0.2333" })).toEqual({
    "User-Agent": "codex_cli_rs/0.2333",
  })
})

// #168：显式 headers.User-Agent 覆盖 shortcut，并保留其它头
test("provider headers User-Agent overrides header-ua shortcut", () => {
  expect(
    Provider.requestHeaders({
      "header-ua": "shortcut",
      headers: {
        "User-Agent": "codex_cli_rs/0.2333",
        "X-Custom": "custom-value",
      },
    }),
  ).toEqual({
    "X-Custom": "custom-value",
    "User-Agent": "codex_cli_rs/0.2333",
  })
})

it.instance(
  "hosted nvidia provider adds billing origin header",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("nvidia")].options.headers).toEqual({
      "HTTP-Referer": "https://opencode.ai/",
      "X-Title": "opencode",
      "X-BILLING-INVOKE-ORIGIN": "OpenCode",
    })
  }),
  { config: { provider: { nvidia: { options: { apiKey: "test-api-key" } } } } },
)

it.instance(
  "custom nvidia baseURL adds billing origin header",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("nvidia")].options.headers).toEqual({
      "HTTP-Referer": "https://opencode.ai/",
      "X-Title": "opencode",
      "X-BILLING-INVOKE-ORIGIN": "OpenCode",
    })
  }),
  { config: { provider: { nvidia: { options: { apiKey: "test-api-key", baseURL: "http://localhost:8000/v1" } } } } },
)

it.instance(
  "explicit nvidia billing origin header is preserved",
  Effect.gen(function* () {
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("nvidia")].options.headers["X-BILLING-INVOKE-ORIGIN"]).toBe("CustomOrigin")
  }),
  {
    config: {
      provider: {
        nvidia: {
          options: {
            apiKey: "test-api-key",
            baseURL: "http://localhost:8000/v1",
            headers: { "X-BILLING-INVOKE-ORIGIN": "CustomOrigin" },
          },
        },
      },
    },
  },
)

it.instance(
  "custom model inherits npm package from models.dev provider config",
  Effect.gen(function* () {
    yield* set("OPENAI_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.openai].models["my-custom-model"]
    expect(model).toBeDefined()
    expect(model.api.npm).toBe("@ai-sdk/openai")
  }),
  {
    config: {
      provider: {
        openai: {
          models: {
            "my-custom-model": {
              name: "My Custom Model",
              tool_call: true,
              limit: { context: 8000, output: 2000 },
            },
          },
        },
      },
    },
  },
)

it.instance(
  "custom model inherits api.url from models.dev provider",
  Effect.gen(function* () {
    yield* set("OPENROUTER_API_KEY", "test-api-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.openrouter]).toBeDefined()

    // New model not in database should inherit api.url from provider
    const intellect = providers[ProviderV2.ID.openrouter].models["prime-intellect/intellect-3"]
    expect(intellect).toBeDefined()
    expect(intellect.api.url).toBe("https://openrouter.ai/api/v1")

    // Another new model should also inherit api.url
    const deepseek = providers[ProviderV2.ID.openrouter].models["deepseek/deepseek-r1-0528"]
    expect(deepseek).toBeDefined()
    expect(deepseek.api.url).toBe("https://openrouter.ai/api/v1")
    expect(deepseek.name).toBe("DeepSeek R1")
  }),
  {
    config: {
      provider: {
        openrouter: {
          models: {
            "prime-intellect/intellect-3": {},
            "deepseek/deepseek-r1-0528": { name: "DeepSeek R1" },
          },
        },
      },
    },
  },
)

test("mode options and cost are derived from the base model", () => {
  const provider = {
    id: "openai",
    name: "OpenAI",
    env: [],
    npm: "@ai-sdk/openai",
    api: "https://api.openai.com/v1",
    models: {
      "gpt-5.6-sol": {
        id: "gpt-5.6-sol",
        name: "GPT-5.6 Sol",
        family: "gpt",
        release_date: "2026-03-05",
        attachment: true,
        reasoning: true,
        temperature: false,
        tool_call: true,
        cost: {
          input: 2.5,
          output: 15,
          cache_read: 0.25,
          context_over_200k: {
            input: 5,
            output: 22.5,
            cache_read: 0.5,
          },
        },
        limit: {
          context: 1_050_000,
          input: 922_000,
          output: 128_000,
        },
        experimental: {
          modes: {
            fast: {
              cost: {
                input: 5,
                output: 30,
                cache_read: 0.5,
              },
              provider: {
                body: {
                  service_tier: "priority",
                },
              },
            },
            pro: {
              provider: {
                body: {
                  reasoning: { mode: "pro" },
                  service_tier: "priority",
                },
              },
            },
          },
        },
      },
    },
  } as unknown as ModelsDev.Provider

  const model = Provider.fromModelsDevProvider(provider).models["gpt-5.6-sol-fast"]
  expect(model.cost.input).toEqual(5)
  expect(model.cost.output).toEqual(30)
  expect(model.cost.cache.read).toEqual(0.5)
  expect(model.cost.cache.write).toEqual(0)
  expect(model.options["serviceTier"]).toEqual("priority")
  const pro = Provider.fromModelsDevProvider(provider).models["gpt-5.6-sol-pro"]
  expect(pro.api.id).toEqual("gpt-5.6-sol")
  expect(pro.options).toEqual({ reasoningMode: "pro", serviceTier: "priority" })
  expect(model.cost.experimentalOver200K).toEqual({
    input: 5,
    output: 22.5,
    cache: { read: 0.5, write: 0 },
  })
})

test("models.dev normalization fills required response fields", () => {
  const provider = {
    id: "gateway",
    name: "Gateway",
    env: [],
    models: {
      "gpt-5.4": {
        id: "gpt-5.4",
        name: "GPT-5.4",
        family: "gpt",
        interleaved: "reasoning_text",
        cost: { input: 2.5, output: 15 },
        limit: { context: 1_050_000, input: 922_000, output: 128_000 },
      },
    },
  } as unknown as ModelsDev.Provider

  const model = Provider.fromModelsDevProvider(provider).models["gpt-5.4"]
  expect(model.api.url).toBe("")
  expect(model.capabilities.temperature).toBe(false)
  expect(model.capabilities.reasoning).toBe(false)
  expect(model.capabilities.attachment).toBe(false)
  expect(model.capabilities.toolcall).toBe(true)
  expect(model.capabilities.interleaved).toEqual({ field: "reasoning_text" })
  expect(model.release_date).toBe("")

  // 调用真实规范化 owner 验证默认地址，原未知包 fixture 继续约束不猜测端点的行为。
  for (const [npm, url] of [
    ["@ai-sdk/anthropic", "https://api.anthropic.com/v1"],
    ["@ai-sdk/google", "https://generativelanguage.googleapis.com/v1beta"],
    ["@ai-sdk/openai", "https://api.openai.com/v1"],
  ]) {
    const parsed = Provider.fromModelsDevProvider({ ...provider, npm }).models["gpt-5.4"]
    expect(parsed.api.url).toBe(url)
    expect(parsed.api.npm).toBe(npm)
    // 显式地址和显式空串都保持原值，补默认不能改写调用者的配置意图。
    expect(Provider.fromModelsDevProvider({ ...provider, npm, api: "https://custom.example.com/v1" }).models["gpt-5.4"].api.url).toBe("https://custom.example.com/v1")
    expect(Provider.fromModelsDevProvider({ ...provider, npm, api: "" }).models["gpt-5.4"].api.url).toBe("")
    // 模型覆盖仍高于提供者地址，固定两者同时存在的用例避免颠倒优先级。
    const overridden = Provider.fromModelsDevProvider({ ...provider, npm, api: "https://provider.example.com/v1", models: { "gpt-5.4": { ...provider.models["gpt-5.4"], provider: { npm, api: "https://model.example.com/v1" } } } }).models["gpt-5.4"]
    expect(overridden.api.url).toBe("https://model.example.com/v1")
  }
})

test("models.dev reasoning options replace generated variants and unsupported toggles fall back", () => {
  const provider = {
    id: "reasoning",
    name: "Reasoning",
    env: [],
    npm: "@ai-sdk/openai",
    models: {
      explicit: {
        id: "gpt-5.4",
        name: "Explicit",
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["low"] }],
        limit: { context: 128_000, output: 64_000 },
      },
      empty: {
        id: "gpt-5.4",
        name: "Empty",
        reasoning: true,
        reasoning_options: [],
        limit: { context: 128_000, output: 64_000 },
      },
      fallback: {
        id: "gpt-5.4",
        name: "Fallback",
        reasoning: true,
        reasoning_options: [{ type: "toggle" }],
        limit: { context: 128_000, output: 64_000 },
      },
      override: {
        id: "gemini-3-pro",
        name: "Override",
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["high"] }],
        provider: { npm: "@ai-sdk/google" },
        limit: { context: 128_000, output: 64_000 },
        experimental: { modes: { fast: {} } },
      },
      anthropicCompatible: {
        id: "k3",
        name: "Anthropic Compatible",
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["max"] }],
        provider: { npm: "@ai-sdk/anthropic" },
        limit: { context: 1_048_576, output: 131_072 },
      },
    },
  } as unknown as ModelsDev.Provider

  const models = Provider.fromModelsDevProvider(provider).models
  expect(models.explicit.variants).toEqual({
    low: {
      reasoningEffort: "low",
      reasoningSummary: "auto",
      include: ["reasoning.encrypted_content"],
    },
  })
  expect(models.empty.variants).toEqual({})
  expect(Object.keys(models.fallback.variants ?? {})).toEqual(["none", "low", "medium", "high", "xhigh"])
  expect(models.override.variants).toEqual({
    high: { thinkingConfig: { includeThoughts: true, thinkingLevel: "high" } },
  })
  expect(models.anthropicCompatible.variants).toEqual({ max: { effort: "max" } })
  expect(models["gemini-3-pro-fast"].variants).toEqual(models.override.variants)
})

test("MERGE Gateway exposes declared effort variants without model-specific handling", () => {
  const provider = {
    id: "merge-gateway",
    name: "MERGE Gateway",
    env: ["MERGE_GATEWAY_API_KEY"],
    npm: "merge-gateway-ai-sdk-provider",
    models: {
      "openai/gpt-5.6-sol": {
        id: "openai/gpt-5.6-sol",
        name: "GPT-5.6 Sol",
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["none", "low", "medium", "high", "xhigh", "max"] }],
        limit: { context: 128_000, output: 64_000 },
      },
    },
  } as unknown as ModelsDev.Provider

  expect(Provider.fromModelsDevProvider(provider).models["openai/gpt-5.6-sol"].variants).toEqual({
    none: { reasoningEffort: "none" },
    low: { reasoningEffort: "low" },
    medium: { reasoningEffort: "medium" },
    high: { reasoningEffort: "high" },
    xhigh: { reasoningEffort: "xhigh" },
    max: { reasoningEffort: "max" },
  })
})

test("public provider info omits invalid models", () => {
  const provider = Provider.fromModelsDevProvider({
    id: "test",
    name: "Test",
    env: [],
    models: {
      valid: {
        id: "valid",
        name: "Valid",
        cost: { input: 1, output: 1 },
        limit: { context: 128_000, output: 16_000 },
      },
    },
  } as unknown as ModelsDev.Provider)
  provider.models.invalid = {
    ...provider.models.valid,
    id: ModelV2.ID.make("invalid"),
    cost: { ...provider.models.valid.cost, input: Number.NaN },
  }

  const result = Provider.toPublicInfo(provider)

  expect(result.models.valid).toBeDefined()
  expect(result.models.invalid).toBeUndefined()
})

it.instance("model variants are generated for reasoning models", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    // Claude sonnet 4 has reasoning capability
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.capabilities.reasoning).toBe(true)
    expect(model.variants).toBeDefined()
    expect(Object.keys(model.variants!).length).toBeGreaterThan(0)
  }),
)

it.instance(
  "model variants can be disabled via config",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.variants).toBeDefined()
    expect(model.variants!["high"]).toBeUndefined()
    // max variant should still exist
    expect(model.variants!["max"]).toBeDefined()
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: { "claude-sonnet-4-6": { variants: { high: { disabled: true } } } },
        },
      },
    },
  },
)

it.instance(
  "model variants can be customized via config",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.variants!["high"]).toBeDefined()
    expect(model.variants!["high"].thinking.budgetTokens).toBe(20000)
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: {
            "claude-sonnet-4-6": {
              variants: { high: { thinking: { type: "enabled", budgetTokens: 20000 } } },
            },
          },
        },
      },
    },
  },
)

it.instance(
  "disabled key is stripped from variant config",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.variants!["max"]).toBeDefined()
    expect(model.variants!["max"].disabled).toBeUndefined()
    expect(model.variants!["max"].customField).toBe("test")
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: {
            "claude-sonnet-4-6": {
              variants: { max: { disabled: false, customField: "test" } },
            },
          },
        },
      },
    },
  },
)

it.instance(
  "all variants can be disabled via config",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.variants).toBeDefined()
    expect(Object.keys(model.variants!).length).toBe(0)
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: {
            "claude-sonnet-4-6": {
              variants: {
                low: { disabled: true },
                medium: { disabled: true },
                high: { disabled: true },
                max: { disabled: true },
              },
            },
          },
        },
      },
    },
  },
)

it.instance(
  "variant config merges with generated variants",
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.anthropic].models["claude-sonnet-4-6"]
    expect(model.variants!["high"]).toBeDefined()
    // Should have both the generated thinking config and the custom option
    expect(model.variants!["high"].thinking).toBeDefined()
    expect(model.variants!["high"].extraOption).toBe("custom-value")
  }),
  {
    config: {
      provider: {
        anthropic: {
          models: {
            "claude-sonnet-4-6": { variants: { high: { extraOption: "custom-value" } } },
          },
        },
      },
    },
  },
)

it.instance(
  "variants filtered in second pass for database models",
  Effect.gen(function* () {
    yield* set("OPENAI_API_KEY", "test-api-key")
    const providers = yield* list
    const model = providers[ProviderV2.ID.openai].models["gpt-5"]
    expect(model.variants).toBeDefined()
    expect(model.variants!["high"]).toBeUndefined()
    // Other variants should still exist
    expect(model.variants!["medium"]).toBeDefined()
  }),
  {
    config: {
      provider: { openai: { models: { "gpt-5": { variants: { high: { disabled: true } } } } } },
    },
  },
)

it.instance(
  "custom model with variants enabled and disabled",
  Effect.gen(function* () {
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("custom-reasoning")].models["reasoning-model"]
    expect(model.variants).toBeDefined()
    // Enabled variants should exist
    expect(model.variants!["low"]).toBeDefined()
    expect(model.variants!["low"].reasoningEffort).toBe("low")
    expect(model.variants!["medium"]).toBeDefined()
    expect(model.variants!["medium"].reasoningEffort).toBe("medium")
    expect(model.variants!["custom"]).toBeDefined()
    expect(model.variants!["custom"].reasoningEffort).toBe("custom")
    expect(model.variants!["custom"].budgetTokens).toBe(5000)
    // Disabled variant should not exist
    expect(model.variants!["high"]).toBeUndefined()
    // disabled key should be stripped from all variants
    expect(model.variants!["low"].disabled).toBeUndefined()
    expect(model.variants!["medium"].disabled).toBeUndefined()
    expect(model.variants!["custom"].disabled).toBeUndefined()
  }),
  {
    config: {
      provider: {
        "custom-reasoning": {
          name: "Custom Reasoning Provider",
          npm: "@ai-sdk/openai-compatible",
          env: [],
          models: {
            "reasoning-model": {
              name: "Reasoning Model",
              tool_call: true,
              reasoning: true,
              limit: { context: 128000, output: 16000 },
              variants: {
                low: { reasoningEffort: "low" },
                medium: { reasoningEffort: "medium" },
                high: { reasoningEffort: "high", disabled: true },
                custom: { reasoningEffort: "custom", budgetTokens: 5000 },
              },
            },
          },
          options: { apiKey: "test-key" },
        },
      },
    },
  },
)

it.instance(
  "Google Vertex: retains baseURL for custom proxy",
  Effect.gen(function* () {
    yield* set("GOOGLE_APPLICATION_CREDENTIALS", "test-creds")
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("vertex-proxy")]).toBeDefined()
    expect(providers[ProviderV2.ID.make("vertex-proxy")].options.baseURL).toBe("https://my-proxy.com/v1")
  }),
  {
    config: {
      provider: {
        "vertex-proxy": {
          name: "Vertex Proxy",
          npm: "@ai-sdk/google-vertex",
          api: "https://my-proxy.com/v1",
          env: ["GOOGLE_APPLICATION_CREDENTIALS"],
          models: { "gemini-pro": { name: "Gemini Pro", tool_call: true } },
          options: {
            project: "test-project",
            location: "us-central1",
            baseURL: "https://my-proxy.com/v1",
          },
        },
      },
    },
  },
)

it.instance(
  "Google Vertex: supports OpenAI compatible models",
  Effect.gen(function* () {
    yield* set("GOOGLE_APPLICATION_CREDENTIALS", "test-creds")
    const providers = yield* list
    const model = providers[ProviderV2.ID.make("vertex-openai")].models["gpt-4"]
    expect(model).toBeDefined()
    expect(model.api.npm).toBe("@ai-sdk/openai-compatible")
  }),
  {
    config: {
      provider: {
        "vertex-openai": {
          name: "Vertex OpenAI",
          npm: "@ai-sdk/google-vertex",
          env: ["GOOGLE_APPLICATION_CREDENTIALS"],
          models: {
            "gpt-4": {
              name: "GPT-4",
              provider: { npm: "@ai-sdk/openai-compatible", api: "https://api.openai.com/v1" },
            },
          },
          options: { project: "test-project", location: "us-central1" },
        },
      },
    },
  },
)

it.instance(
  "custom Provider fetch receives the common timeout policy",
  Effect.gen(function* () {
    // 用目标 TestInstance + Plugin fixture 重建源 0434 的 plugin custom fetch 捕获：
    // init.timeout 必须携带 Provider 统一 transport policy 的显式 false（INV-04/RP-02）。
    const instance = yield* TestInstance
    const configDir = path.join(instance.directory, ".opencode")
    const pluginDir = path.join(configDir, "plugin")
    yield* Effect.promise(() => mkdir(pluginDir, { recursive: true }))
    yield* Effect.promise(() => markPluginDependenciesReady(configDir))
    const capture = path.join(Global.Path.tmp, `provider-timeout-${crypto.randomUUID()}.txt`)
    yield* Effect.promise(() =>
      Bun.write(
        path.join(pluginDir, "provider-timeout-policy.ts"),
        [
          "export default {",
          '  id: "test.provider-timeout-policy",',
          "  server: async () => ({",
          "    auth: {",
          '      provider: "custom-timeout",',
          "      loader: async () => ({",
          '        apiKey: "[redacted]",',
          "        fetch: async (_input, init) => { await Bun.write(" + JSON.stringify(capture) + ', String(init?.timeout ?? "missing")); return new Response(JSON.stringify({ id: "test", choices: [{ message: { role: "assistant", content: "ok" }, finish_reason: "stop" }] }), { headers: { "content-type": "application/json" } }) },',
          "      }),",
          "      methods: [{ type: 'api', label: 'API key' }],",
          "    },",
          "  }),",
          "}",
        ].join("\n"),
      ),
    )
    yield* set("OPENCODE_AUTH_CONTENT", JSON.stringify({ "custom-timeout": { type: "oauth", refresh: "dummy", access: "dummy", expires: 9_999_999_999_999 } }))
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ProviderV2.ID.make("custom-timeout"), ModelV2.ID.make("gpt-test"))
    const language = yield* provider.getLanguage(model)
    // baseURL 故意不可连接；plugin fetch 会先捕获 init 并返回 canned response，测试不依赖外部网络。
    // maxRetries=0 只关闭 AI SDK 自己的额外重试，不改变 SessionRetry 的生产策略。
    yield* Effect.promise(() => generateText({ model: language, prompt: "Hello", maxRetries: 0 }))
    // plugin 的 custom fetch 捕获的 init.timeout 必须是 Provider 统一 policy 的显式 false。
    const capturedText = yield* Effect.promise(() => Bun.file(capture).text())
    expect(capturedText).toBe("false")
  }),
  {
    config: {
      provider: {
        "custom-timeout": {
          npm: "@ai-sdk/openai-compatible",
          name: "Custom Timeout Provider",
          options: { apiKey: "[redacted]", baseURL: "https://provider.invalid/v1" },
          models: {
            "gpt-test": {
              name: "GPT Test",
              modalities: { input: ["text"], output: ["text"] },
            },
          },
        },
      },
    },
  },
)
it.instance("Google Vertex: uses REP endpoint for Claude continental multi-regions", () =>
  Effect.gen(function* () {
    yield* set("GOOGLE_CLOUD_PROJECT", "test-project")
    yield* set("VERTEX_LOCATION", "eu")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(
      ProviderV2.ID.make("google-vertex"),
      ModelV2.ID.make("claude-sonnet-4-6@default"),
    )
    const language = yield* provider.getLanguage(model)
    expect(languageBaseURL(language)).toBe(
      "https://aiplatform.eu.rep.googleapis.com/v1/projects/test-project/locations/eu/publishers/anthropic/models",
    )
  }),
)

it.instance("Google Vertex Anthropic: uses REP endpoint for continental multi-regions", () =>
  Effect.gen(function* () {
    yield* set("GOOGLE_CLOUD_PROJECT", "test-project")
    yield* set("VERTEX_LOCATION", "us")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(
      ProviderV2.ID.make("google-vertex-anthropic"),
      ModelV2.ID.make("claude-sonnet-4-6@default"),
    )
    const language = yield* provider.getLanguage(model)
    expect(languageBaseURL(language)).toBe(
      "https://aiplatform.us.rep.googleapis.com/v1/projects/test-project/locations/us/publishers/anthropic/models",
    )
  }),
)

it.instance("Google Vertex: keeps regional Claude endpoints unchanged", () =>
  Effect.gen(function* () {
    yield* set("GOOGLE_CLOUD_PROJECT", "test-project")
    yield* set("VERTEX_LOCATION", "europe-west1")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(
      ProviderV2.ID.make("google-vertex"),
      ModelV2.ID.make("claude-sonnet-4-6@default"),
    )
    const language = yield* provider.getLanguage(model)
    expect(languageBaseURL(language)).toBe(
      "https://europe-west1-aiplatform.googleapis.com/v1/projects/test-project/locations/europe-west1/publishers/anthropic/models",
    )
  }),
)

it.instance("Google Vertex: uses REP endpoint for Gemini continental multi-regions", () =>
  Effect.gen(function* () {
    yield* set("GOOGLE_CLOUD_PROJECT", "test-project")
    yield* set("VERTEX_LOCATION", "eu")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ProviderV2.ID.make("google-vertex"), ModelV2.ID.make("gemini-3.5-flash"))
    const language = yield* provider.getLanguage(model)
    expect(languageBaseURL(language)).toBe(
      "https://aiplatform.eu.rep.googleapis.com/v1beta1/projects/test-project/locations/eu/publishers/google",
    )
  }),
)

it.instance("Google Vertex: keeps regional Gemini endpoints unchanged", () =>
  Effect.gen(function* () {
    yield* set("GOOGLE_CLOUD_PROJECT", "test-project")
    yield* set("VERTEX_LOCATION", "europe-west1")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ProviderV2.ID.make("google-vertex"), ModelV2.ID.make("gemini-3.5-flash"))
    const language = yield* provider.getLanguage(model)
    expect(languageBaseURL(language)).toBe(
      "https://europe-west1-aiplatform.googleapis.com/v1beta1/projects/test-project/locations/europe-west1/publishers/google",
    )
  }),
)

it.instance("cloudflare-ai-gateway loads with env variables", () =>
  Effect.gen(function* () {
    yield* set("CLOUDFLARE_ACCOUNT_ID", "test-account")
    yield* set("CLOUDFLARE_GATEWAY_ID", "test-gateway")
    yield* set("CLOUDFLARE_API_TOKEN", "test-token")
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("cloudflare-ai-gateway")]).toBeDefined()
  }),
)

it.instance(
  "cloudflare-ai-gateway forwards config metadata options",
  Effect.gen(function* () {
    yield* set("CLOUDFLARE_ACCOUNT_ID", "test-account")
    yield* set("CLOUDFLARE_GATEWAY_ID", "test-gateway")
    yield* set("CLOUDFLARE_API_TOKEN", "test-token")
    const providers = yield* list
    expect(providers[ProviderV2.ID.make("cloudflare-ai-gateway")]).toBeDefined()
    expect(providers[ProviderV2.ID.make("cloudflare-ai-gateway")].options.metadata).toEqual({
      invoked_by: "test",
      project: "opencode",
    })
  }),
  {
    config: {
      provider: { "cloudflare-ai-gateway": { options: { metadata: { invoked_by: "test", project: "opencode" } } } },
    },
  },
)

// Tests that need plugin file setup or multi-instance flows fall back to a
// scoped tmpdir + provideInstance pattern via it.effect.

const instanceStoreLayer = LayerNode.compile(InstanceStore.node, [
  [InstanceStore.bootstrapNode, InstanceBootstrap.node],
])
const provideMultiInstance = <A, E, R>(eff: Effect.Effect<A, E, R>) =>
  eff.pipe(Effect.provide(instanceStoreLayer), Effect.provide(AppNodeBuilder.build(CrossSpawnSpawner.node)))

it.effect("plugin config providers persist after instance dispose", () =>
  Effect.gen(function* () {
    const dir = yield* tmpdirScoped()
    const configDir = path.join(dir, ".opencode")
    const root = path.join(configDir, "plugin")
    yield* Effect.promise(() => mkdir(root, { recursive: true }))
    yield* Effect.promise(() => markPluginDependenciesReady(configDir))
    yield* Effect.promise(() => markPluginDependenciesReady(Global.Path.config))
    yield* Effect.promise(() =>
      Bun.write(
        path.join(root, "demo-provider.ts"),
        [
          "export default {",
          '  id: "demo.plugin-provider",',
          "  server: async () => ({",
          "    async config(cfg) {",
          "      cfg.provider ??= {}",
          "      cfg.provider.demo = {",
          '        name: "Demo Provider",',
          '        npm: "@ai-sdk/openai-compatible",',
          '        api: "https://example.com/v1",',
          "        models: {",
          "          chat: {",
          '            name: "Demo Chat",',
          "            tool_call: true,",
          "            limit: { context: 128000, output: 4096 },",
          "          },",
          "        },",
          "      }",
          "    },",
          "  }),",
          "}",
          "",
        ].join("\n"),
      ),
    )

    const loadAndList = Effect.gen(function* () {
      const plugin = yield* Plugin.Service
      const provider = yield* Provider.Service
      yield* plugin.init()
      return yield* provider.list()
    }).pipe(provideInstanceEffect(dir))

    const first = yield* loadAndList
    expect(first[ProviderV2.ID.make("demo")]).toBeDefined()
    expect(first[ProviderV2.ID.make("demo")].models[ModelV2.ID.make("chat")]).toBeDefined()

    yield* Effect.promise(() => disposeAllInstances())

    const second = yield* loadAndList
    expect(second[ProviderV2.ID.make("demo")]).toBeDefined()
    expect(second[ProviderV2.ID.make("demo")].models[ModelV2.ID.make("chat")]).toBeDefined()
  }).pipe(provideMultiInstance),
)

it.instance(
  "plugin config enabled and disabled providers are honored",
  Effect.gen(function* () {
    const instance = yield* TestInstance
    const configDir = path.join(instance.directory, ".opencode")
    const root = path.join(configDir, "plugin")
    yield* Effect.promise(() => mkdir(root, { recursive: true }))
    yield* Effect.promise(() => markPluginDependenciesReady(configDir))
    yield* Effect.promise(() =>
      Bun.write(
        path.join(root, "provider-filter.ts"),
        [
          "export default {",
          '  id: "demo.provider-filter",',
          "  server: async () => ({",
          "    async config(cfg) {",
          '      cfg.enabled_providers = ["anthropic", "openai"]',
          '      cfg.disabled_providers = ["openai"]',
          "    },",
          "  }),",
          "}",
          "",
        ].join("\n"),
      ),
    )

    yield* set("ANTHROPIC_API_KEY", "test-anthropic-key")
    yield* set("OPENAI_API_KEY", "test-openai-key")
    const providers = yield* list
    expect(providers[ProviderV2.ID.anthropic]).toBeDefined()
    expect(providers[ProviderV2.ID.openai]).toBeUndefined()
  }),
)

it.effect("opencode loader keeps paid models when config apiKey is present", () =>
  Effect.gen(function* () {
    const noneDir = yield* tmpdirScoped()
    const keyedDir = yield* tmpdirScoped({
      config: { provider: { opencode: { options: { apiKey: "test-key" } } } },
    })

    const listIn = (directory: string) =>
      Provider.use
        .list()
        .pipe(provideInstanceEffect(directory))
        .pipe(Effect.provide(instanceStoreLayer), Effect.provide(AppNodeBuilder.build(CrossSpawnSpawner.node)))

    const none = paid(yield* listIn(noneDir))
    const keyedCount = paid(yield* listIn(keyedDir))

    expect(none).toBe(0)
    expect(keyedCount).toBeGreaterThan(0)
  }).pipe(provideMultiInstance),
)

// #114：别名映射与 oauth 判定（不依赖网络）
// #114：纯函数单测，保证 buildBaseProviderMap 契约不回退
test("provider alias map resolves extends and openai oauth", async () => {
  const { buildBaseProviderMap, isOpenaiOauthProvider, isOpenaiOauthByModelNpm } = await import("../../src/provider/alias")
  const map = buildBaseProviderMap({
    OpenAIA: { extends: "openai" },
    GeminiA: { extends: "google" },
    plain: {},
  })
  expect(map.OpenAIA).toBe("openai")
  expect(map.GeminiA).toBe("google")
  expect(map.plain).toBeUndefined()
  expect(isOpenaiOauthProvider("openai", map)).toBe(true)
  expect(isOpenaiOauthProvider("OpenAIA", map)).toBe(true)
  expect(isOpenaiOauthProvider("GeminiA", map)).toBe(false)
  expect(isOpenaiOauthByModelNpm("OpenAIA", "@ai-sdk/openai")).toBe(true)
  expect(isOpenaiOauthByModelNpm("other", "@ai-sdk/anthropic")).toBe(false)
})

it.instance(
  "provider extending openai inherits models and npm",
  Effect.gen(function* () {
    const providers = yield* list
    const a = ProviderV2.ID.make("OpenAIA")
    const provider = providers[a]
    expect(provider).not.toBeUndefined()
    expect(provider.name).toBe("OpenAI Account A")
    expect(provider.options.baseURL).toBe("https://custom-openai.example.com/v1")
    const gptModel = Object.values(provider.models).find((m) => m.api.id.includes("gpt") || m.api.npm === "@ai-sdk/openai")
    // #114：别名应继承 openai npm 与独立 providerID
    // #114：name/baseURL 来自 alias 配置，不可回落到基类展示名
    expect(gptModel).not.toBeUndefined()
    expect(gptModel?.api.npm).toBe("@ai-sdk/openai")
    expect(gptModel?.providerID).toBe(a)
  }),
  {
    config: {
      provider: {
        OpenAIA: {
          extends: "openai",
          name: "OpenAI Account A",
          options: {
            baseURL: "https://custom-openai.example.com/v1",
            apiKey: "test-key",
          },
        },
      },
    },
  },
)

// #362：invalidateAll 的核心行为：刷新 Provider.Service 缓存后，
// 下次 list() 会重新读取 env/auth，反映最新的连接状态。
// 这验证了 "auth 变更后不销毁实例、仅刷 provider 缓存" 的关键路径。
it.instance("invalidateAll 后 provider.list 反映最新的 env 状态", () =>
  Effect.gen(function* () {
    // 设置 env → provider 初始化后包含 anthropic
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const before = yield* list
    expect(before[ProviderV2.ID.anthropic]).toBeDefined()

    // 移除 env，但缓存仍持有旧数据（未刷新）
    yield* remove("ANTHROPIC_API_KEY")
    const stale = yield* list
    expect(stale[ProviderV2.ID.anthropic]).toBeDefined()

    // 等待真实 work 启动，再验证 Provider 失效不会触发其他服务的取消终结器。
    const running = yield* SessionRunState.Service
    const sessionID = SessionID.make("ses_provider_invalidation")
    const started = yield* Deferred.make<void>()
    yield* running.ensureRunning(
      sessionID,
      Effect.die("unexpected cancellation"),
      Deferred.succeed(started, undefined).pipe(Effect.andThen(Effect.never)),
    ).pipe(Effect.exit, Effect.forkChild)
    yield* Deferred.await(started)
    // 刷新缓存后，下次 list 重新读取 env → anthropic 不再存在
    yield* Provider.use.invalidateAll()
    const busy = yield* running.assertNotBusy(sessionID).pipe(Effect.flip)
    expect(busy.sessionID).toBe(sessionID)
    const after = yield* list
    expect(after[ProviderV2.ID.anthropic]).toBeUndefined()
  }),
)

// #362：invalidateAll 不能破坏后续的 getLanguage 调用——
// 缓存被清空后，下次 getLanguage 应惰性重建并正常返回。
// 这验证了 invalidateAll 是安全的：不产生半态或损坏的缓存。
it.instance("invalidateAll 后 getLanguage 仍能正常重建缓存", () =>
  Effect.gen(function* () {
    yield* set("ANTHROPIC_API_KEY", "test-api-key")
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("claude-sonnet-4-6"))
    // 首次调用 → 初始化缓存
    const lang1 = yield* provider.getLanguage(model)
    expect(lang1).toBeDefined()

    // 刷新缓存 → 清空
    yield* Provider.use.invalidateAll()

    // 再次调用 → 惰性重建，应正常返回
    const model2 = yield* provider.getModel(ProviderV2.ID.anthropic, ModelV2.ID.make("claude-sonnet-4-6"))
    const lang2 = yield* provider.getLanguage(model2)
    expect(lang2).toBeDefined()
  }),
)
it.instance(
  "alias providers appear as independent list entries",
  Effect.gen(function* () {
    const providers = yield* list
    const a = ProviderV2.ID.make("OpenAIA")
    const b = ProviderV2.ID.make("OpenAIB")
    expect(providers[a]).not.toBeUndefined()
    expect(providers[b]).not.toBeUndefined()
    expect(a).not.toBe(b)
    // #114：两个 openai 别名各自独立，不共享同一 provider 键
    expect(Object.keys(providers).filter((k) => k.startsWith("OpenAI")).length).toBe(2)
  }),
  {
    config: {
      provider: {
        OpenAIA: { extends: "openai", options: { apiKey: "a" } },
        OpenAIB: { extends: "openai", options: { apiKey: "b" } },
      },
    },
  },
)

// #114：google 多账号 extends 集成测（original 源测试适配 tip harness）
// #114：验证 projectId/options 与 providerID 不串号
it.instance(
  "provider extending google inherits models and npm",
  Effect.gen(function* () {
    const providers = yield* list
    const a = ProviderV2.ID.make("GeminiA")
    const b = ProviderV2.ID.make("GeminiB")
    expect(providers[a]).not.toBeUndefined()
    expect(providers[a].name).toBe("Gemini Account A")
    expect(providers[a].options.projectId).toBe("project-a")
    expect(providers[b]).not.toBeUndefined()
    expect(providers[b].name).toBe("Gemini Account B")
    expect(providers[b].options.projectId).toBe("project-b")
    const geminiModelA = Object.values(providers[a].models).find((m) => m.api.id.includes("gemini") || m.api.npm === "@ai-sdk/google")
    // #114：google 别名继承 npm 且 providerID 独立
    // #114：A/B 各自 models 归属不可落到基类 google id
    expect(geminiModelA).not.toBeUndefined()
    expect(geminiModelA?.api.npm).toBe("@ai-sdk/google")
    expect(geminiModelA?.providerID).toBe(a)
    const geminiModelB = Object.values(providers[b].models).find((m) => m.api.id.includes("gemini") || m.api.npm === "@ai-sdk/google")
    expect(geminiModelB).not.toBeUndefined()
    expect(geminiModelB?.api.npm).toBe("@ai-sdk/google")
    expect(geminiModelB?.providerID).toBe(b)
  }),
  {
    config: {
      provider: {
        GeminiA: {
          extends: "google",
          name: "Gemini Account A",
          options: {
            projectId: "project-a",
            apiKey: "test-key-a",
          },
        },
        // #114：第二 google 别名，证明列表键与 options 独立
        GeminiB: {
          extends: "google",
          name: "Gemini Account B",
          options: {
            projectId: "project-b",
            apiKey: "test-key-b",
          },
        },
      },
    },
  },
)


it.instance(
  "routes Snowflake PAT transformations through NetworkProxy",
  () =>
    Effect.gen(function* () {
      const endpoint = "http://127.0.0.1:9/v1/chat/completions"
      const targetsPAT = (input: Parameters<typeof NetworkProxy.fetch>[0]) =>
        (input instanceof Request ? input.url : input.toString()) === endpoint
      const originalFetch = NetworkProxy.fetch
      const fetchSpy = spyOn(NetworkProxy, "fetch").mockImplementation(async (input, init) => {
        // 同一传输入口还承载后台目录和 npm 初始化，只为此用例的目标返回 SSE。
        if (!targetsPAT(input)) return originalFetch(input, init)
        return new Response('data: {"choices":[{"delta":{"role":"","content":"hello"}}]}\n\n', {
          headers: { "content-type": "text/event-stream" },
        })
      })
      yield* Effect.addFinalizer(() => Effect.sync(() => fetchSpy.mockRestore()))
      const providers = yield* list
      const provider = providers[ProviderV2.ID.make("snowflake-cortex")]
      expect(typeof provider.options.fetch).toBe("function")
      const signal = new AbortController().signal
      const response = yield* Effect.promise<Response>(() =>
        provider.options.fetch(endpoint, {
          method: "POST",
          headers: { authorization: "Bearer test-pat", "x-keep": "yes" },
          body: JSON.stringify({ model: "test-model", max_tokens: 1024 }),
          signal,
        }),
      )
      // 同地址的非 POST 也要计入，避免共享入口的筛选吞掉目标请求的方法回归。
      const calls = fetchSpy.mock.calls.filter(([input]) => targetsPAT(input))
      expect(calls).toHaveLength(1)
      const init = calls[0]?.[1]
      expect(init?.method).toBe("POST")
      expect(init?.purpose).toBe("provider")
      expect(init?.signal).toBe(signal)
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-pat")
      expect(JSON.parse(String(init?.body))).toEqual({
        model: "test-model", max_completion_tokens: 1024,
      })
      expect(yield* Effect.promise(() => response.text())).toContain('"role":"assistant"')
    }),
  {
    config: {
      enabled_providers: ["snowflake-cortex"],
      provider: {
        "snowflake-cortex": {
          npm: "@ai-sdk/openai-compatible",
          models: { "test-model": { name: "Test" } },
          options: { account: "test-account", token: "test-pat" },
        },
      },
    },
  },
)

// 由真实plugin/SDK驱动cancel与在途pull，不新增生产导出；正常EOF组钉住遥测可观测性。
Array.of("dev", "timestamp", "stderr").forEach((mode) => it.instance(`SSE wrap: in-flight cancel with prior ${mode} logging`, () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const dir = instance.directory
  const encoder = new TextEncoder()
  const controllersKey = Symbol.for("opencode.test.sse-race-controllers")
  const chunk =
    'data: {"id":"chatcmpl-race","object":"chat.completion.chunk","created":1,"model":"race","choices":[{"index":0,"delta":{"role":"assistant","content":"hi"}}]}\n\n'
  yield* Effect.promise(async () => {
      await mkdir(path.join(dir, ".opencode", "plugin"), { recursive: true })
      await markPluginDependenciesReady(path.join(dir, ".opencode"))
      // SDK按provider共享闭包，因此用两个provider分辨取消与正常EOF，不能仅换modelID。
      for (const id of ["race-a", "race-b"]) {
        await Bun.write(
          path.join(dir, ".opencode", "plugin", `sse-race-${id}.ts`),
          [
            "export default {",
            `  id: "test.sse-race-${id}",`,
            "  server: async () => ({",
            "    auth: {",
            `      provider: "${id}",`,
            "      loader: async () => ({",
            '        apiKey: "test-key",',
            // plugin module 与测试 module 实例隔离，经 globalThis 注册每次请求的 body controller
            // （lazy-runtime.test.ts 已有同法先例）；fetch 每次调用新建流，两组顺序消费。
            "        fetch: async () => {",
            "          const g = globalThis",
            `          g[Symbol.for("opencode.test.sse-race-controllers")] ??= []`,
            "          const body = new ReadableStream({",
            "            start(controller) {",
            `              g[Symbol.for("opencode.test.sse-race-controllers")].push(controller)`,
            "            },",
            "          })",
            '          return new Response(body, { headers: { "content-type": "text/event-stream" } })',
            "        },",
            "      }),",
            "      methods: [{ type: 'api', label: 'API key' }],",
            "    },",
            "  }),",
            "}",
          ].join("\n"),
        )
      }
      const raceProvider = (id: string) => [
        `"${id}": {`,
        '  "npm": "@ai-sdk/openai-compatible",',
        `  "name": "Race ${id}",`,
        '  "models": { "race-model": { "name": "Race Model", "modalities": { "input": ["text"], "output": ["text"] } } },',
        '  "options": { "apiKey": "test-key", "baseURL": "https://race.invalid/v1" }',
        "}",
      ]
      await Bun.write(
        path.join(dir, "opencode.json"),
        `{ "enabled_providers": ["race-a", "race-b"], "provider": { ${[raceProvider("race-a"), raceProvider("race-b")].map((lines) => lines.join(" ")).join(", ")} } }`,
      )
      // baseURL 故意不可连接：fetch 必须由 plugin loader 的注入捕获，走到真实网络就是测试失败。
  })
  // auth记录使真实plugin loader可达，凭据完全合成且fetch不出网。
  yield* set("OPENCODE_AUTH_CONTENT", JSON.stringify({
    "race-a": { type: "oauth", refresh: "dummy", access: "dummy", expires: 9_999_999_999_999 },
    "race-b": { type: "oauth", refresh: "dummy", access: "dummy", expires: 9_999_999_999_999 },
  }))
  const logfile = path.join(dir, "sse-race.log")
  // 三种前序logger都真实获取资源；内层必须独立选择文件，不能继承旧目标。
  const prior = Logger.layer([
    mode === "stderr"
      ? Logger.consolePretty({ stderr: true, colors: false })
      : Logging.fileLogger(path.join(dir, mode === "dev" ? "dev.log" : "2026-10-21T000000.log")),
  ]).pipe(Layer.provide(NodeFileSystem.layer), Layer.orDie)
  // 先发布前序日志再运行现有真实SDK路径，保留目标不可变作用域而非复活全局Log.init。
  const baseline = yield* Effect.logInfo("previous SSE logger state", { mode }).pipe(
    Effect.andThen(Effect.gen(function* () {
      const provider = yield* Provider.Service
      const baseline = yield* Effect.promise(() => Bun.file(logfile).text())
      const g = globalThis as unknown as Record<PropertyKey, ReadableStreamDefaultController<Uint8Array>[] | undefined>

      // 判别点不用 unhandledRejection spy：探针实证 Bun 在该管道拓扑下会吞掉 pull 的 rejection，
      // spy 无法判别；done 分支执行前必然先记录 sse.end 遥测，因此"cancel 后是否出现 sse.end"
      // 是 write-after-close 是否发生的可靠前哨；两组以唯一 providerID 区分。
      const race = Effect.fn("test.sseRace")(function* (providerID: string, cancel: boolean) {
        const model = yield* provider.getModel(ProviderV2.ID.make(providerID), ModelV2.ID.make("race-model"))
        const language = yield* provider.getLanguage(model)
        const result = yield* Effect.promise(() => language.doStream({
          prompt: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        }))
        const body = g[controllersKey]!.at(-1)!
        const reader = result.stream.getReader()
        body.enqueue(encoder.encode(chunk))
        // 就绪信号：读到 chunk 对应的 text-delta part，证明 chunk 已穿越 wrap 与 SDK 解析管道；
        // pipeThrough 预取拓扑下 wrap 的 refill pull 此时已在飞（探针实证的生产拓扑）。
        let traversed = false
        for (let i = 0; i < 10 && !traversed; i++) {
          const part = yield* Effect.promise(() => reader.read())
          traversed = !part.done && part.value.type === "text-delta"
        }
        expect(traversed).toBe(true)
        if (cancel) {
          // cancel() 的返回值是结构性完成闩：传播链上在途 pull 的恢复先于 cancel resolve，
          // buggy 遥测写入若存在必已在日志 FIFO 中排队（先于后面的控制组）。
          yield* Effect.promise(() => reader.cancel())
          return
        }
        body.close()
        // 控制组消费到真正EOF；中间事件不代表结束，读取错误不能被吞掉。
        for (;;) {
          if ((yield* Effect.promise(() => reader.read())).done) break
        }
      })

      // cancelled 组先行：buggy 写入若存在，必排在控制组之前进入日志 FIFO；
      // 控制组的 sse.end 落盘即确定性关闭负断言窗口，不需要任何固定 sleep。
      yield* race("race-a", true)
      yield* race("race-b", false)
      return baseline
  }).pipe(
    // 在getSDK捕获EffectBridge之前安装真实文件logger，不改Global.Path.log或重建全局Log。
    Effect.provide(Logger.layer([Logging.fileLogger(logfile)]).pipe(Layer.provide(NodeFileSystem.layer), Layer.orDie)),
    Effect.scoped,
  )),
    Effect.provide(prior),
    Effect.scoped,
  )
  // 真实 logger scope 已 flush，控制组 EOF 与取消组负断言使用同一完整日志。
  const delta = (
    yield* Effect.promise(() => Bun.file(logfile).text())
  ).slice(baseline.length)
  const ended = (id: string) =>
    delta
      .split("\n")
      .filter((line) => line.includes("body.end") && line.includes(`providerID=${id}`))
  expect(ended("race-b")).not.toEqual([])
  expect(ended("race-a")).toEqual([])
})))

it.effect("opencode loader keeps paid models when auth exists", () =>
  Effect.gen(function* () {
    const noneDir = yield* tmpdirScoped()
    const keyedDir = yield* tmpdirScoped()

    const listIn = (directory: string) =>
      Provider.use
        .list()
        .pipe(provideInstanceEffect(directory))
        .pipe(Effect.provide(instanceStoreLayer), Effect.provide(AppNodeBuilder.build(CrossSpawnSpawner.node)))

    const none = paid(yield* listIn(noneDir))

    const authPath = path.join(Global.Path.data, "auth.json")
    const original = yield* Effect.promise(() => Filesystem.readText(authPath).catch(() => undefined))

    yield* Effect.acquireRelease(
      Effect.promise(() => Filesystem.write(authPath, JSON.stringify({ opencode: { type: "api", key: "test-key" } }))),
      () =>
        Effect.promise(async () => {
          if (original !== undefined) await Filesystem.write(authPath, original)
          else await unlink(authPath).catch(() => undefined)
        }),
    )

    const keyedCount = paid(yield* listIn(keyedDir))

    expect(none).toBe(0)
    expect(keyedCount).toBeGreaterThan(0)
  }).pipe(provideMultiInstance),
)

it.instance("provider request byte accounting preserves UTF8 content and stream completion", () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const logfile = path.join(instance.directory, "request-bytes.log")
  let sent = ""
  // 只替换网络出口，SDK序列化、请求包装和日志计量均沿真实公开路径执行。
  const fetchSpy = spyOn(NetworkProxy, "fetch").mockImplementation(async (_url, init) => {
    sent = String(init?.body)
    return new Response(
      'data: {"id":"bytes","object":"chat.completion.chunk","created":1,"model":"test-model","choices":[{"index":0,"delta":{"role":"assistant","content":"reply"},"finish_reason":null}]}\n\ndata: [DONE]\n\n',
      { headers: { "content-type": "text/event-stream" } },
    )
  })
  yield* Effect.addFinalizer(() => Effect.sync(() => fetchSpy.mockRestore()))
  yield* Effect.gen(function* () {
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ProviderV2.ID.make("request-bytes"), ModelV2.ID.make("test-model"))
    const language = yield* provider.getLanguage(model)
    // 同一输入同时覆盖多字节编码、引号转义和孤立代理项的原生JSON转义。
    const prompt = '中文😀 "quoted"\\slash\nline\t tab \ud800'
    const result = yield* Effect.promise(() => language.doStream({
      prompt: [{ role: "user", content: [{ type: "text", text: prompt }] }],
    }))
    const reader = result.stream.getReader()
    // 真实EOF关闭日志断言窗口；只读到首段会遗漏响应包装的收尾行为。
    for (;;) {
      if ((yield* Effect.promise(() => reader.read())).done) break
    }
    expect(JSON.parse(sent).messages[0].content).toBe(prompt)
  }).pipe(
    // 必须在getLanguage捕获bridge前安装logger，验证本次请求的日志环境。
    Effect.provide(Logger.layer([Logging.fileLogger(logfile)]).pipe(Layer.provide(NodeFileSystem.layer), Layer.orDie)),
    Effect.scoped,
  )
  const log = yield* Effect.promise(() => Bun.file(logfile).text())
  expect(log).toContain("body.end")
  const line = log
    .split("\n")
    .find((line) => line.includes("fetch.start") && line.includes("bodyBytes="))
  // 先证明实际日志存在，防止空值转换成数字后让长度断言失去判别力。
  expect(line).toBeDefined()
  const observed = Number(line?.match(/bodyBytes=(\d+)/)?.[1])
  // 独立编码oracle核对真实wire字节数，避免复用生产的无分配长度算法。
  expect(observed).toBe(
    new TextEncoder().encode(sent).byteLength,
  )
}), {
  config: {
    enabled_providers: ["request-bytes"],
    provider: {
      "request-bytes": {
        npm: "@ai-sdk/openai-compatible",
        models: { "test-model": { name: "Test" } },
        // 该地址不提供服务；任何漏过网络mock的调用都会使测试失败。
        options: { apiKey: "test-key", baseURL: "http://127.0.0.1:9/v1" },
      },
    },
  },
})
