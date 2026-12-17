import { describe, expect, test } from "bun:test"
import { OpenAIFreeform, ToolDefinition } from "../../src"

const inputSchema = {
  type: "object",
  properties: { code: { type: "string" } },
  required: ["code"],
  additionalProperties: false,
}
const tool = (input: Partial<ToolDefinition.Input> = {}) =>
  ToolDefinition.make({ name: "run", description: "Run code", inputSchema, freeform: { type: "text" }, ...input })
const resolve = (
  definition: ToolDefinition,
  formats: ReadonlyArray<"text" | "lark" | "regex"> = ["text", "lark", "regex"],
) => OpenAIFreeform.resolve(definition, formats)
const custom = { field: "code", format: { type: "text" } } as const

describe("OpenAI freeform tools", () => {
  test("resolves a freeform tool to its string field", () => {
    expect(resolve(tool())).toEqual(custom)
    expect(resolve(tool({ freeform: undefined }))).toBeUndefined()
    expect(resolve(tool({ native: { openai: {} } }))).toBeUndefined()
    expect(resolve(tool({ inputSchema: { ...inputSchema, properties: { code: { type: "number" } } } }))).toBeUndefined()
    expect(resolve(tool({ inputSchema: { ...inputSchema, required: [] } }))).toBeUndefined()
    expect(resolve(tool({ freeform: { type: "text", field: "code" } }))).toEqual({
      field: "code",
      format: { type: "text", field: "code" },
    })
  })

  test("only sends a format the model accepts, and none when the model doesn't say", () => {
    expect(resolve(tool(), ["text", "lark"])).toEqual(custom)
    expect(OpenAIFreeform.resolve(tool())).toBeUndefined()
    expect(resolve(tool(), [])).toBeUndefined()
    expect(resolve(tool(), ["regex"])).toBeUndefined()
  })
})

function required<T>(value: T | undefined) {
  if (value === undefined) throw new Error("Expected custom tool")
  return value
}

describe("OpenAI freeform tools with other parameters", () => {
  const schema = (properties: Record<string, unknown>, required = ["code"]) => ({
    type: "object",
    properties: { code: { type: "string" }, ...properties },
    required,
  })
  const executeSchema = schema({
    timeout: { type: "integer", exclusiveMinimum: 0, description: "How long to wait." },
    background: { type: "boolean" },
  })
  const format = { type: "text", field: "code" } as const
  const options = required(resolve(tool({ inputSchema: executeSchema, freeform: format })))
  const parsed = (raw: string, definition = options) => {
    const result = OpenAIFreeform.parse(definition, raw)
    return { input: JSON.parse(result.input), header: result.header }
  }

  test("reads keys in any order, with spaces, and replays the line as written", () => {
    const cases = [
      ['// @options: {"timeout":5000}\nawait build()', { code: "await build()", timeout: 5000 }],
      ['// @options: { "timeout": 1, "background": true }\nx', { code: "x", timeout: 1, background: true }],
      ['// @options:{"background" :false,"timeout":2}\r\nx', { code: "x", timeout: 2, background: false }],
      ["await build()", { code: "await build()" }],
    ] as const
    for (const [raw, input] of cases) {
      const result = parsed(raw)
      expect(result).toEqual({ input, header: raw.startsWith("//") ? raw.slice(0, raw.indexOf("\n")) : undefined })
      expect(OpenAIFreeform.toRaw(options, input, "header" in result ? result.header : undefined)).toBe(raw)
    }
  })


  test("writes a fresh line when the input no longer matches the saved one, or there is none", () => {
    const header = '// @options: { "background": true }'
    expect(OpenAIFreeform.toRaw(options, { code: "x", background: true, timeout: 9 }, header)).toBe(
      '// @options: {"timeout":9,"background":true}\nx',
    )
    expect(OpenAIFreeform.toRaw(options, { code: "x", background: true })).toBe('// @options: {"background":true}\nx')
    expect(OpenAIFreeform.toRaw(options, { code: "x" }, header)).toBe("x")
  })

  test("leaves a line that isn't a JSON object as raw text, so it fails as malformed JSON", () => {
    expect(OpenAIFreeform.parse(options, "// @options: {timeout: 1}\nx")).toEqual({
      input: "// @options: {timeout: 1}\nx",
    })
    expect(parsed('// @options: {"timeout":"5"}\nx')).toEqual({
      input: { code: "x", timeout: "5" },
      header: '// @options: {"timeout":"5"}',
    })
    expect(parsed('// @options: {"background":true}')).toEqual({ input: { code: '// @options: {"background":true}' }, header: undefined })
  })

  test("takes number, string and enum values", () => {
    const definition = required(resolve(
      tool({
        inputSchema: schema({
          ratio: { type: "number" },
          cwd: { type: "string" },
          mode: { type: "string", enum: ["fast", "safe"] },
        }),
        freeform: format,
      }),
    ))
    expect(definition.options?.grammar).toContain(
      '"\\"ratio\\"" " "* ":" " "* /-?(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/',
    )
    expect(definition.options?.grammar).toContain(
      '"\\"cwd\\"" " "* ":" " "* /"(?:[^"\\\\\\x00-\\x1f]|\\\\["\\\\\\/bfnrt]|\\\\u[0-9a-fA-F]{4})*"/',
    )
    expect(definition.options?.grammar).toContain('"\\"mode\\"" " "* ":" " "* ("\\"fast\\"" | "\\"safe\\"")')
    const raw = '// @options: {"mode": "safe", "ratio": 1.5e2, "cwd": "C:\\\\src"}\nls'
    expect(parsed(raw, definition)).toMatchObject({ input: { code: "ls", mode: "safe", ratio: 150, cwd: "C:\\src" } })
  })

  const strings = { type: "array", items: { type: "string" } }

  test("describes string array options and preserves array order and escapes", () => {
    const definition = tool({ inputSchema: schema({ files: strings }), freeform: format })
    const entry = required(resolve(definition))
    const args = OpenAIFreeform.args(definition, entry)
    expect(args.format).toMatchObject({ syntax: "lark", definition: expect.stringContaining('"["') })
    expect(args.description).toContain("`files` (string[])")
    expect(args.description).toContain('// @options: {"files": ["..."]}')
    const header = String.raw`// @options: {"files":[ "C:\\work", "b\"c", "a" ]}`
    const input = { files: ["C:\\work", 'b"c', "a"], code: "x" }
    expect(parsed(header + "\nx", entry).input).toEqual(input)
    expect(OpenAIFreeform.toRaw(entry, input, header)).toBe(header + "\nx")
    expect(OpenAIFreeform.toRaw(entry, { code: "x", files: [] }, header)).toBe('// @options: {"files":[]}\nx')
  })

  test("supports either branch order for string or string array options", () => {
    const single = { type: "string" }
    for (const anyOf of [[single, strings], [strings, single]]) {
      const definition = tool({ inputSchema: schema({ files: { anyOf } }), freeform: format })
      const entry = required(resolve(definition))
      expect(OpenAIFreeform.description(definition, entry)).toContain("`files` (string | string[])")
      expect(entry.options?.grammar).toContain('| "["')
      for (const [raw, files] of [
        ['// @options: {"files":"*.ts"}\nx', "*.ts"],
        ['// @options: {"files":["a","b"]}\nx', ["a", "b"]],
      ] as const) {
        const input = { code: "x", files }
        expect(parsed(raw, entry).input).toEqual(input)
        expect(OpenAIFreeform.toRaw(entry, input)).toBe(raw)
      }
    }
  })

  test("requires the line when a parameter is required", () => {
    const definition = required(resolve(
      tool({ inputSchema: schema({ path: { type: "string" } }, ["code", "path"]), freeform: format }),
    ))
    expect(definition.options?.grammar?.split("\n").at(0)).toBe("start: ff_line ff_body")
    expect(parsed('// @options: {"path": "a.ts"}\nx', definition)).toMatchObject({ input: { code: "x", path: "a.ts" } })
  })

  test("composes a tool's own grammar as the body", () => {
    const grammar = ["start: patch LF", 'patch: "*** " /(.+)/', "%import common.LF"].join("\n")
    const definition = required(resolve(
      tool({ inputSchema: executeSchema, freeform: { type: "lark", grammar, field: "code" } }),
    ))
    expect(definition.options?.grammar?.split("\n").at(0)).toBe("start: ff_line fb_start | fb_start")
    expect(definition.options?.grammar?.split("\n").slice(-3)).toEqual([
      "fb_start: patch LF",
      'patch: "*** " /(.+)/',
      "%import common.LF",
    ])
  })

  test("parses the line without a grammar for a model that only takes text", () => {
    const definition = required(resolve(tool({ inputSchema: executeSchema, freeform: format }), ["text"]))
    expect(OpenAIFreeform.grammar(definition)).toBeUndefined()
    expect(definition.options?.description).toBe(options.options?.description)
    expect(parsed('// @options: {"background": true}\nx', definition)).toMatchObject({
      input: { code: "x", background: true },
    })
    expect(
      resolve(tool({ inputSchema: executeSchema, freeform: { type: "regex", pattern: "x", field: "code" } }), [
        "text",
        "regex",
      ]),
    ).toBeUndefined()
  })

  test("stays a JSON tool when a parameter can't go on the line", () => {
    for (const property of [{ type: "object" }, { type: ["string", "null"] }, { enum: [] }])
      expect(resolve(tool({ inputSchema: schema({ env: property }), freeform: format }))).toBeUndefined()
    expect(resolve(tool({ inputSchema: executeSchema, freeform: { ...format, field: "script" } }))).toBeUndefined()
  })

  test("preserves a literal options prefix without inventing tool parameters", () => {
    const code = '// @options: {"timeout":1}\nnext'
    const raw = "// @options: {}\n" + code
    expect(OpenAIFreeform.toRaw(options, { code })).toBe(raw)
    expect(parsed(raw)).toEqual({ input: { code }, header: "// @options: {}" })
    expect(OpenAIFreeform.toRaw(options, { code }, "// @options: { }")).toBe("// @options: { }\n" + code)
  })

  test("sends an order-free grammar and a description built from the schema", () => {
    expect(options.options?.grammar).toBe(
      [
        "start: ff_line ff_body | ff_plain",
        'ff_line: "// @options:" " "* "{" " "* (ff_pair (" "* "," " "* ff_pair)*)? " "* "}" "\\n"',
        'ff_pair: "\\"timeout\\"" " "* ":" " "* /[1-9][0-9]*/ | "\\"background\\"" " "* ":" " "* ("true" | "false")',
        "ff_body: /[\\s\\S]+/",
        String.raw`ff_plain: /(?:[^\/]|\/[^\/]|\/\/[^ ]|\/\/ [^@]|\/\/ @[^o]|\/\/ @o[^p]|\/\/ @op[^t]|\/\/ @opt[^i]|\/\/ @opti[^o]|\/\/ @optio[^n]|\/\/ @option[^s]|\/\/ @options[^:])[\s\S]*|\/|\/\/|\/\/ |\/\/ @|\/\/ @o|\/\/ @op|\/\/ @opt|\/\/ @opti|\/\/ @optio|\/\/ @option|\/\/ @options/`,
      ].join("\n"),
    )
    expect(OpenAIFreeform.description(tool(), options)).toBe(
      [
        "Run code",
        "",
        "To set the parameters below, start with a `// @options:` line holding a JSON object of them, then write `code` from the next line. Leave the line out to use the defaults.",
        "If the body starts with `// @options:` and you need no options, put `// @options: {}` on a separate line first.",
        "- `timeout` (integer): How long to wait.",
        "- `background` (boolean)",
        "For example:",
        '// @options: {"background": true}',
        "<code>",
      ].join("\n"),
    )
  })
})
