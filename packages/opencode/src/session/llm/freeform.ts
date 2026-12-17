import { Schema } from "effect"
import { type Freeform, FreeformFormats, OpenAIFreeform } from "@opencode-ai/llm"
import type { LanguageModelV3CallOptions, LanguageModelV3StreamPart } from "@ai-sdk/provider"
import type { Tool } from "ai"
import type { Provider } from "@/provider/provider"
import type { Auth } from "@/auth"
import { isRecord } from "@/util/record"

// 本地 /api.json 不含格式能力，按 models.opencode.ai v2 的 Responses 清单精确匹配。
const subscription: readonly string[] = [
  "gpt-5.6-luna", "gpt-6-astra", "gpt-6-luna", "gpt-6-sol", "gpt-6.1-sol", "gpt-6.1-terra",
  "gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.3-astra",
]
const official: readonly string[] = [
  ...subscription,
  "chat-latest", "gpt-5.1", "gpt-5.2", "gpt-5.2-pro", "gpt-5.3-codex", "gpt-5.4", "gpt-5.4-mini",
  "gpt-5.4-nano", "gpt-5.4-pro", "gpt-5.5", "gpt-5.5-pro", "gpt-5.6", "gpt-5.6-cyber", "gpt-5.6-sol",
  "gpt-5.6-terra", "gpt-6-astra-healthcare", "gpt-6-cyber", "gpt-6-luna-healthcare", "gpt-6.1-sol-healthcare",
  "gpt-6.1-terra-healthcare", "gpt-6.2-astra-healthcare", "gpt-6.2-sol-healthcare", "gpt-6.3-astra-healthcare",
  "gpt-daybreak-blue-latest", "gpt-daybreak-red-latest",
]

export function selected(model: Provider.Model, provider: Provider.Info, auth: Auth.Info | undefined) {
  if (model.api.npm !== "@ai-sdk/openai") return []
  const configured: unknown = model.options.freeform
  if (configured !== undefined) return Schema.is(FreeformFormats)(configured) ? configured : []
  if (provider.id !== "openai" || !officialURL(model, provider)) return []
  const catalog = auth?.type === "oauth" ? subscription : official
  return catalog.includes(model.api.id) ? ["text", "lark", "regex"] as const : []
}

function officialURL(model: Provider.Model, provider: Provider.Info) {
  const base = provider.options.baseURL
  const url = typeof base === "string" && base ? base : model.api.url
  return url.replace(/\/$/, "") === "https://api.openai.com/v1"
}

type DirectTool = Tool & { readonly freeform?: Freeform }

const decode = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.String))

function completed(part: Extract<LanguageModelV3StreamPart, { type: "tool-call" }>, entry: OpenAIFreeform.Custom) {
  // SDK 将 custom 的原始字符串再编码为 JSON；须在参数校验和本地执行之前还原。
  const parsed = OpenAIFreeform.parse(entry, decode(part.input))
  return {
    ...part,
    input: parsed.input,
    providerMetadata: {
      ...part.providerMetadata,
      openai: {
        ...part.providerMetadata?.openai,
        custom: true,
        ...(parsed.header !== undefined && { header: parsed.header }),
      },
    },
  }
}

export function adapter(tools: Record<string, DirectTool>, supported: readonly Freeform["type"][], provider: string) {
  const custom = new Map<string, OpenAIFreeform.Custom>()
  return {
    prepare(params: LanguageModelV3CallOptions) {
      if (!provider.endsWith(".responses")) return
      // SDK 将 allowed_tools 的每个引用固定编码为 function，声明必须同型。
      const allowed = params.providerOptions?.openai?.allowedTools
      const names = isRecord(allowed) && Array.isArray(allowed.toolNames)
        ? allowed.toolNames
        : []
      if (supported.length) params.tools = params.tools?.map((tool) => {
        if (tool.type !== "function" || names.includes(tool.name)) return tool
        const freeform = tools[tool.name]?.freeform
        if (!freeform) return tool
        const definition = {
          name: tool.name,
          inputSchema: { ...tool.inputSchema },
          description: tool.description ?? "",
          freeform,
        }
        const entry = OpenAIFreeform.resolve(definition, supported)
        if (!entry) return tool
        custom.set(tool.name, entry)
        return {
          type: "provider",
          name: tool.name,
          id: "openai.custom",
          args: OpenAIFreeform.args(definition, entry),
        }
      })
      params.prompt = params.prompt.map((message) => {
        if (message.role !== "assistant") return message
        const content = message.content.map((part) => {
          if (part.type !== "tool-call" || part.providerExecuted) return part
          const entry = custom.get(part.toolName)
          const metadata = part.providerOptions?.openai
          if (!entry && !metadata?.custom) return part
          // store:true 下 SDK 优先发送 item_reference，会遮蔽插件已经改写的输入。
          const { itemId: _id, ...openai } = metadata ?? {}
          return {
            ...part,
            input: entry ? OpenAIFreeform.toRaw(entry, part.input, metadata?.header) : part.input,
            providerOptions: { ...part.providerOptions, openai },
          }
        })
        return { ...message, content }
      })
    },
    stream(source: ReadableStream<LanguageModelV3StreamPart>) {
      if (!custom.size) return source
      const pending = new Set<string>()
      return source.pipeThrough(new TransformStream<LanguageModelV3StreamPart, LanguageModelV3StreamPart>({
        transform(part, controller) {
          if (part.type === "tool-input-start") {
            controller.enqueue(part)
            const tool = custom.get(part.toolName)
            if (tool) {
              pending.add(part.id)
              controller.enqueue({ type: "tool-input-delta", id: part.id, delta: OpenAIFreeform.streamStart(tool) })
            }
            return
          }
          if (part.type === "tool-input-delta" && pending.has(part.id))
            return controller.enqueue({ ...part, delta: OpenAIFreeform.streamDelta(part.delta) })
          if (part.type === "tool-input-end" && pending.delete(part.id))
            controller.enqueue({ type: "tool-input-delta", id: part.id, delta: OpenAIFreeform.STREAM_END })
          if (part.type !== "tool-call") return controller.enqueue(part)
          const entry = custom.get(part.toolName)
          controller.enqueue(entry ? completed(part, entry) : part)
        },
      }))
    },
  }
}

export * as FreeformTools from "./freeform"
