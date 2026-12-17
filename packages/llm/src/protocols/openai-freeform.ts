import { Option, Schema } from "effect"
import { JsonSchema, ToolDefinition, type Freeform } from "../schema"
import { encodeJson } from "./shared"
import { isRecord } from "../utils/record"

export const PREFIX = "// @options:"

type Definition = Pick<ToolDefinition, "name" | "description" | "inputSchema" | "freeform" | "native">

export interface Custom {
  readonly field: string
  readonly format: Freeform
  readonly options?: {
    readonly fields: ReadonlyArray<OptionField>
    readonly description: string
    readonly grammar?: string
  }
}

interface OptionField {
  readonly name: string
  readonly schema: JsonSchema
  readonly required: boolean
}

export const resolve = (tool: Definition, formats: ReadonlyArray<Freeform["type"]> = []): Custom | undefined => {
  if (!tool.freeform || tool.native || !formats.includes(tool.freeform.type)) return undefined
  const field = ToolDefinition.freeformField(tool.inputSchema, tool.freeform)
  if (field === undefined) return undefined
  const lark = formats.includes("lark")
  const fields = optionsFor(tool.inputSchema, field)
  if (fields.length === 0) return { field, format: tool.freeform }
  const rules = fields.flatMap((item) => valueRule(item.schema) ?? [])
  if (rules.length !== fields.length || (!lark && tool.freeform.type !== "text")) return undefined
  return {
    field,
    format: tool.freeform,
    options: {
      fields,
      description: describe(field, fields, tool.freeform),
      grammar: lark ? lineGrammar(fields, rules, tool.freeform) : undefined,
    },
  }
}

function optionsFor(input: JsonSchema, field: string): OptionField[] {
  const required = Array.isArray(input.required) ? input.required : []
  return Object.entries(Schema.is(JsonSchema)(input.properties) ? input.properties : {})
    .filter(([name]) => name !== field)
    .map(([name, schema]) => ({
      name,
      schema: Schema.is(JsonSchema)(schema) ? schema : {},
      required: required.includes(name),
    }))
}

const allowsEmptyHeader = (fields: ReadonlyArray<OptionField>, format: Freeform) =>
  format.type === "text" && fields.length > 0 && !fields.some((item) => item.required)

const lineGrammar = (fields: ReadonlyArray<OptionField>, rules: ReadonlyArray<string>, format: Freeform) => {
  const body = format.type === "text" ? "ff_body" : "fb_start"
  const plain = format.type === "text" ? "ff_plain" : body
  const pairs = 'ff_pair (" "* "," " "* ff_pair)*'
  const options = allowsEmptyHeader(fields, format) ? `(${pairs})?` : pairs
  return [
    `start: ff_line ${body}${fields.some((item) => item.required) ? "" : ` | ${plain}`}`,
    `ff_line: ${larkString(PREFIX)} " "* "{" " "* ${options} " "* "}" "\\n"`,
    `ff_pair: ${fields.map((item, index) => `${larkString(encodeJson(item.name))} " "* ":" " "* ${rules[index]}`).join(" | ")}`,
    ...(format.type === "text"
      ? ["ff_body: /[\\s\\S]+/", `ff_plain: /${notStartingWith(PREFIX)}/`]
      : format.type === "regex"
        ? [`fb_start: /${format.pattern.replace(/\\?\//g, "\\/")}/`]
        : [format.grammar.replace(/^([ \t]*)start([ \t]*:)/m, "$1fb_start$2")]),
  ].join("\n")
}

const stringRule = '/"(?:[^"\\\\\\x00-\\x1f]|\\\\["\\\\\\/bfnrt]|\\\\u[0-9a-fA-F]{4})*"/'
const arrayRule = `"[" " "* (${stringRule} (" "* "," " "* ${stringRule})* " "*)? "]"`

const isStringArray = (schema: unknown) =>
  isRecord(schema) && schema.type === "array" && isRecord(schema.items) && schema.items.type === "string"

function listOption(schema: JsonSchema) {
  if (isStringArray(schema)) return { type: "string[]", rule: arrayRule }
  const choices = schema.anyOf
  if (!Array.isArray(choices) || choices.length !== 2) return undefined
  if (!choices.some(isStringArray)) return undefined
  if (!choices.some((item) => isRecord(item) && item.type === "string")) return undefined
  return { type: "string | string[]", rule: `(${stringRule} | ${arrayRule})` }
}

const valueRule = (schema: JsonSchema) => {
  if (Array.isArray(schema.enum))
    return schema.enum.length === 0
      ? undefined
      : `(${schema.enum.map((item) => larkString(encodeJson(item))).join(" | ")})`
  if (schema.type === "boolean") return '("true" | "false")'
  if (schema.type === "number") return "/-?(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/"
  if (schema.type === "string") return stringRule
  if (schema.type !== "integer") return listOption(schema)?.rule
  const lowest = minimum(schema)
  if (lowest >= 1) return "/[1-9][0-9]*/"
  return lowest >= 0 ? "/0|[1-9][0-9]*/" : "/-?(?:0|[1-9][0-9]*)/"
}

const minimum = (schema: JsonSchema) =>
  Math.max(
    typeof schema.minimum === "number" ? schema.minimum : -Infinity,
    typeof schema.exclusiveMinimum === "number" ? schema.exclusiveMinimum + 1 : -Infinity,
  )

const describe = (field: string, fields: ReadonlyArray<OptionField>, format: Freeform) => {
  const required = fields.filter((item) => item.required)
  const example = required.length > 0 ? required : [fields.find((item) => item.schema.type === "boolean") ?? fields[0]]
  return [
    required.length === 0
      ? `To set the parameters below, start with a \`${PREFIX}\` line holding a JSON object of them, then write \`${field}\` from the next line. Leave the line out to use the defaults.`
      : `Start with a \`${PREFIX}\` line holding a JSON object of the parameters below, then write \`${field}\` from the next line.`,
    ...(allowsEmptyHeader(fields, format)
      ? [`If the body starts with \`${PREFIX}\` and you need no options, put \`${PREFIX} {}\` on a separate line first.`]
      : []),
    ...fields.map(
      (item) => {
        const type = Array.isArray(item.schema.enum)
          ? `one of ${item.schema.enum.map((value) => encodeJson(value)).join(", ")}`
          : listOption(item.schema)?.type ?? String(item.schema.type)
        const detail = typeof item.schema.description === "string" ? `: ${item.schema.description}` : ""
        return `- \`${item.name}\` (${type}${item.required ? ", required" : ""})${detail}`
      },
    ),
    "For example:",
    `${PREFIX} {${example.map((item) => `${encodeJson(item.name)}: ${encodeJson(sample(item.schema))}`).join(", ")}}`,
    `<${field}>`,
  ].join("\n")
}

const sample = (schema: JsonSchema) => {
  if (Array.isArray(schema.enum)) return schema.enum[0]
  if (schema.type === "boolean") return true
  if (schema.type === "string") return "..."
  if (listOption(schema)) return ["..."]
  return Math.max(1, minimum(schema))
}

const larkString = (text: string) => encodeJson(text)

const notStartingWith = (prefix: string) => {
  const chars = Array.from(prefix)
  const head = (end: number) => chars.slice(0, end).map(escapeRegex).join("")
  const differs = chars.map((char, index) => `${head(index)}[^${escapeClass(char)}]`)
  const shorter = chars.slice(1).map((_, index) => head(index + 1))
  return [`(?:${differs.join("|")})[\\s\\S]*`, ...shorter].join("|")
}

const escapeRegex = (char: string) => char.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")
const escapeClass = (char: string) => char.replace(/[\\\]^\-/]/g, "\\$&")


export const description = (tool: Definition, custom: Custom) =>
  custom.options ? `${tool.description}\n\n${custom.options.description}` : tool.description

// 回放保留未改写的首行，避免改变提示缓存前缀。
export const toRaw = (custom: Custom, input: unknown, header?: unknown) => {
  if (!isRecord(input)) return encodeJson(input ?? {})
  const value = input[custom.field]
  if (typeof value !== "string") return encodeJson(input)
  if (!custom.options) return value
  const fields = custom.options.fields
  const options = encodeJson(pick(fields, input))
  const reserved = value.startsWith(PREFIX) && allowsEmptyHeader(fields, custom.format)
  if (options === "{}" && !reserved) return value
  const saved = Option.getOrUndefined(decodeLine(header))
  if (saved && encodeJson(pick(fields, saved)) === options) return header + "\n" + value
  return PREFIX + " " + options + "\n" + value
}

const pick = (fields: ReadonlyArray<OptionField>, input: Readonly<Record<string, unknown>>) =>
  Object.fromEntries(fields.flatMap((item) => (input[item.name] === undefined ? [] : [[item.name, input[item.name]]])))

export const parse = (custom: Custom | undefined, raw: string) => {
  const end = raw.indexOf("\n")
  if (!custom?.options || !raw.startsWith(PREFIX) || end === -1) return { input: encodeJson({ [field(custom)]: raw }) }
  const header = raw.slice(0, end)
  const options = Option.getOrUndefined(decodeLine(header))
  if (options === undefined) return { input: raw }
  return { input: encodeJson({ ...options, [custom.field]: raw.slice(end + 1) }), header }
}

const decodeLine = (header: unknown) =>
  typeof header === "string" ? decodeArguments(header.slice(PREFIX.length)) : Option.none()

const field = (custom: Custom | undefined) => custom?.field ?? "input"

const decodeArguments = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)))

export const grammar = (custom: Custom) => {
  if (custom.options)
    return custom.options.grammar === undefined
      ? undefined
      : { syntax: "lark" as const, definition: custom.options.grammar }
  const format = custom.format
  if (format.type === "text") return undefined
  return { syntax: format.type, definition: format.type === "regex" ? format.pattern : format.grammar }
}

export function args(tool: Definition, custom: Custom) {
  const constraint = grammar(custom)
  const format = constraint ? { type: "grammar" as const, ...constraint } : { type: "text" as const }
  const hint = custom.options && custom.format.type === "text"
    ? "\nSend the body exactly as written: no code fence, JSON or other wrapper."
    : ""
  return { name: tool.name, description: description(tool, custom) + hint, format }
}

export const streamStart = (custom: Custom | undefined, raw = "") =>
  `{${encodeJson(field(custom))}:"${streamDelta(raw)}`
export const streamDelta = (raw: string) => encodeJson(raw).slice(1, -1)
export const STREAM_END = '"}'

export * as OpenAIFreeform from "./openai-freeform"
