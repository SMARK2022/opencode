import { tokenizer, type Token } from "acorn"
import { parseInputBlocks } from "./input-blocks.js"

export function observeCalls() {
  const candidate = /\btools(?:\s*\.\s*[\w$]+){2}\s*\(/g
  const seen = new Set<string>()
  let offset = 0
  return (source: string): string[][] => {
    candidate.lastIndex = offset
    if (!candidate.test(source)) return []
    do {
      offset = candidate.lastIndex
    } while (candidate.test(source))
    const parsed = parseInputBlocks(source.replace(/^\s*```(?:js|javascript|ts|typescript)?[^\S\r\n]*\r?\n/, ""))
    if (!parsed.ok) return []
    const calls: string[][] = []
    const tokens: Token[] = []
    const text = (token: Token) => parsed.code.slice(token.start, token.end)
    try {
      for (const token of tokenizer(parsed.code, { ecmaVersion: "latest" })) {
        tokens.push(token)
        if (tokens.length > 7) tokens.shift()
        const call = tokens.slice(-6)
        if (
          call.length !== 6 || token.type.label !== "(" ||
          call[0].type.label !== "name" || text(call[0]) !== "tools" ||
          call[1].type.label !== "." || call[3].type.label !== "." ||
          ![call[2], call[4]].every((part) => part.type.label === "name" || part.type.keyword !== undefined)
        ) continue
        if (tokens.length === 7 && [".", "?."].includes(tokens[0].type.label)) continue
        const path = [text(call[2]), text(call[4])]
        const key = path.join(".")
        if (seen.has(key)) continue
        seen.add(key)
        calls.push(path)
      }
    } catch (error) {
      // 流式后缀可以尚未闭合，已读出的调用仍然有效；最终语法由完整执行校验。
      if (!(error instanceof SyntaxError)) throw error
    }
    return calls
  }
}
