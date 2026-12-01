import { withLineNumberWidths, withToolRows } from "./collapse-tool-output"
import type { WidthMethod } from "@opentui/core"

export function previewDiff(input: string, maxLines: number, view: "split" | "unified" = "split", extra = 1, wrap?: { width: number; widthMethod: WidthMethod }) {
  // max(1,...) 防止 0/负预算把整个预览清空
  const limit = Math.max(1, maxLines)
  const src = input.split("\n")
  const out: string[] = []
  const body: string[] = []
  let oldStart = "", newStart = "", suffix = "", left = 0, right = 0, cut = false
  let rows = 0
  const wrapped: [string[], string[]][] = []
  const lineNumbers = [0, 0]
  let expectedOld = 0,
    expectedNew = 0,
    changed = false

  // Flush each preview hunk as a fresh, parser-valid hunk. The preview may drop
  // trailing body lines, so the original @@ counts must be rewritten to the
  // actual old/new line counts that remain visible to DiffRenderable.
  // #233：计数改为惰性函数——省略号 context 行 push 后行数变化，重复计数必须实时反映
  const oldVisible = () => body.filter((line) => line[0] === " " || line[0] === "-").length
  const newVisible = () => body.filter((line) => line[0] === " " || line[0] === "+").length
  function flush() {
    if (!oldStart) return

    // 计数重写是本函数的核心契约：截断后 @@ 头若沿用原值，parsePatch 会按虚高行数越界读行
    // #233：计数改为惰性函数——行数变化时重复计数必须实时反映
    const countMismatch = oldVisible() !== expectedOld || newVisible() !== expectedNew
    // #564：截断预览不注入 ` …` sentinel 行：hunk header 已按 oldVisible()/newVisible()
    // 重算为实际保留行数，parsePatch 依此即可解析；“还有更多”由 BlockTool footer 承载。
    changed ||= cut || countMismatch
    if (body.length || !cut) out.push(
      `@@ -${oldStart},${oldVisible()} +${newStart},${newVisible()} @@${suffix}`,
      ...body,
    )
    if (view === "split") lineNumbers[0] = Math.max(lineNumbers[0], left && Number(oldStart) + left - 1)
    lineNumbers[1] = Math.max(lineNumbers[1], right && Number(newStart) + right - 1)
    oldStart = newStart = suffix = ""
    expectedOld = expectedNew = left = right = 0
    body.length = 0
  }

  for (let i = 0; i < src.length && rows < limit + extra; i++) {
    const line = src[i]

    const hunk = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/)
    if (hunk) {
      // #233：进入新 hunk 先 flush 前一 hunk——输出保持解析器可接受的独立 hunk 形态
      flush()
      // hunk 头必须精确锚定：宽松匹配会把正文里类 @@ 的行误判为新 hunk 起点
      oldStart = hunk[1]
      expectedOld = Number(hunk[2] ?? 1)
      newStart = hunk[3]
      expectedNew = Number(hunk[4] ?? 1)
      suffix = hunk[5] ?? ""
      continue
    }

    if (oldStart && line[0] === "\\") {
      if (!cut) body.push(line)
      continue
    }
    // #233：完整 hunk 后可出现新的文件头或 patch 元数据——先 flush 再处理，
    // #233：使类头源行只在预期 hunk 体消费期间才合法。
    if (!oldStart || (left >= expectedOld && right >= expectedNew)) {
      flush()
      if (!cut) out.push(line)
      continue
    }

    if (line[0] === " ") {
      if (wrap) wrapped.push([[line], view === "split" ? [line] : []])
      if (rows++ < limit) body.push(line)
      else cut = true
      left++
      right++
      continue
    }

    // #233：hunk 内 +/- 消费——`+++`/`---` 此时可能是合法源码行，仅按预期
    // #233：行数耗尽停止；已满足侧的行触发 flush 而非死循环。
    if (/^[+-]/.test(line)) {
      const del: string[] = []
      const add: string[] = []
      let j = i
      function collectChanges() {
        while (src[j] && /^[+-]/.test(src[j])) {
          const removed = src[j][0] === "-"
          const side = removed ? del : add
          if (side.length >= (removed ? expectedOld - left : expectedNew - right)) break
          side.push(src[j++])
        }
      }
      collectChanges()
      if (j === i) {
        // #233：畸形或已裁剪 hunk 对已满足侧再抛一行——防止外层循环对同一行无限重处理。
        // #564：flush 只把当前 body 写入 out（不再补省略号行），随后该行按原文透传。
        flush()
        if (!cut) out.push(line)
        continue
      }
      appendGroup(del, add, i, j)
      left += del.length
      right += add.length
      // 一次性消费整组 +/-，外层循环不再重复处理已入账行
      i = j - 1
    }
  }

  flush()
  if (wrap && rows < limit + extra) rows = wrappedDiffRows(wrapped, view, limit + extra, wrap, lineNumbers)
  return { diff: changed ? out.join("\n") : input, hiddenRows: Math.max(0, rows - limit) }

  function appendGroup(del: string[], add: string[], start: number, end: number) {
    if (del.length) lineNumbers[0] = Math.max(lineNumbers[0], Number(oldStart) + left + del.length - 1)
    const budget = Math.max(0, limit - rows)
    const count = view === "split" ? Math.max(del.length, add.length) : end - start
    if (view === "split") body.push(...del.slice(0, budget), ...add.slice(0, budget))
    else body.push(...src.slice(start, Math.min(end, start + budget)))
    rows += count
    if (wrap && rows < limit + extra) wrapped.push(view === "split" ? [del, add] : [src.slice(start, end), []])
    cut ||= count > budget
  }
}

function wrappedDiffRows(groups: [string[], string[]][], view: "split" | "unified", limit: number, wrap: { width: number; widthMethod: WidthMethod }, lineNumbers: number[]) {
  const width = Math.ceil((wrap.width - 1) / (view === "split" ? 2 : 1)) - 2
  const last = view === "split" ? lineNumbers : lineNumbers.map(() => Math.max(...lineNumbers))
  const signs = last.map((_, side) => 2 * Number(groups.some((group) => group[side].some((line) => line[0] !== " "))))
  return withToolRows(width, wrap.widthMethod, (measure) => withLineNumberWidths((digits) => {
    let total = 0
    const [left, right] = last.map((line, side) => width - signs[side] - Math.max(digits, String(line).length))
    const rows = (columns: number, line = " ") => measure(line.slice(1), columns)
    for (const [del, add] of groups) {
      for (let i = 0; i < Math.max(del.length, add.length) && total < limit; i++) {
        total += Math.max(rows(left, del[i]), rows(right, add[i]))
      }
    }
    return total
  }, Math.min(...last) < 10 ? limit : 0))
}
