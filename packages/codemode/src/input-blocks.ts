import type { Failure } from "./codemode.js"
import { isBlockedMember } from "./tool-runtime.js"

const marker = /^\s*\/\/[^\S\r\n]*@input:/
const opener = /^\s*\/\/\s*@input:\s*([A-Za-z_$][\w$]*)\s*<<\s*(['"]?)([A-Za-z_$][\w$]*)\2\s*$/

export type ProgramSource = {
  readonly ok: true
  readonly code: string
  readonly offset: number
  readonly inputs?: Readonly<Record<string, string>>
}

export function parseInputBlocks(code: string): ProgramSource | Failure {
  if (!marker.test(code)) return { ok: true, code, offset: 0 }
  const lines = code.split("\n")
  const inputs: Record<string, string> = Object.create(null)
  let index = 0
  // 只读声明区，程序中的模板字符串可以包含完整的输入块示例。
  while (index < lines.length) {
    if (!lines[index].trim()) {
      index++
      continue
    }
    if (!marker.test(lines[index])) break
    const match = opener.exec(lines[index])
    const line = index + 1
    if (!match) return invalid(line, "Invalid input block. Use // @input: name <<'END'.")
    const [, name, , tag] = match
    if (isBlockedMember(name)) return invalid(line, `Input name '${name}' is not available.`)
    if (Object.hasOwn(inputs, name)) return invalid(line, `Duplicate input block '${name}'.`)
    const start = ++index
    while (index < lines.length && lines[index].replace(/\r$/, "") !== tag) index++
    if (index === lines.length) return invalid(line, `Input block '${name}' has no closing ${tag} line.`)
    inputs[name] = lines.slice(start, index).join("\n").replace(/\r$/, "")
    index++
  }
  if (index === lines.length) return invalid(1, "Code cannot be empty.")
  return { ok: true, code: lines.slice(index).join("\n"), offset: index, inputs }
}

function invalid(line: number, message: string): Failure {
  return {
    ok: false,
    error: { kind: "ParseError", message: `${message} (line ${line}, col 1)`, location: { line, column: 1 } },
    toolCalls: [],
  }
}
