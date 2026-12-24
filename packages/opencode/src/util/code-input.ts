import { Effect, Option, Schema } from "effect"
import { parse, PartialJSON, MalformedJSON } from "partial-json"
import { OpenAIFreeform } from "@opencode-ai/llm"
import type { Tool } from "@/tool/tool"
import type { CatalogEntry } from "@/tool/code-mode"
import { ToolJsonSchema } from "@/tool/json-schema"

const code = Schema.Struct({ code: Schema.String })
const decode = Schema.decodeUnknownOption(code)
const json = Schema.decodeUnknownOption(Schema.fromJsonString(code))

export const observeWorktree = Effect.fn("CodeInput.observeWorktree")(function* (
  item: Tool.Def | undefined,
  catalog: readonly CatalogEntry[],
  inventory: Record<string, Tool.Def>,
) {
  if (!item?.runtimeParameters) return undefined
  const { CodeMode } = yield* Effect.promise(() => import("@opencode-ai/codemode"))
  const custom = OpenAIFreeform.resolve({
    name: item.id,
    description: item.description,
    inputSchema: { ...ToolJsonSchema.fromTool(item) },
    freeform: item.freeform,
  }, ["text"])
  return () => {
    const observe = CodeMode.observeCalls()
    return (raw: string) => {
      const source = parseCodeInput(raw, custom)
      if (!source) return false
      return observe(source).some((path) => {
        const entry = catalog.find((entry) => entry.path[0] === path[0] && entry.path[1] === path[1])
        const worktree = entry && inventory[entry.id]?.worktree
        return worktree === "declared" || worktree === "ambient"
      })
    }
  }
})

function parseCodeInput(raw: string, custom: OpenAIFreeform.Custom | undefined) {
  let value: unknown
  try {
    value = parse(raw)
  } catch (error) {
    // 未闭合或尚在生成的 JSON 没有可观察值，完整调用仍由工具 decoder 校验。
    if (!(error instanceof PartialJSON || error instanceof MalformedJSON)) throw error
  }
  const input = Option.getOrUndefined(decode(value))
  if (!input) return undefined
  return Option.getOrUndefined(json(OpenAIFreeform.parse(custom, input.code).input))?.code
}
