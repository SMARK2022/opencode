import { TextBuffer, TextBufferView, type WidthMethod } from "@opentui/core"

export const TOOL_PREVIEW_ROWS = 10
export const TOOL_PREVIEW_CHARS = 1000

// 折叠卡片已有footer提示；普通错误摘要仍沿用省略号策略，避免静默丢失溢出提示。
export function collapseToolOutput(output: string, maxLines: number, maxChars: number, ellipsis = true) {
  const lines = output.slice(0, 2 * maxChars + 1).split("\n", maxLines + 1)
  const preview = lines.slice(0, maxLines).join("\n")
  const chars = Array.from(preview)
  if (lines.length <= maxLines && chars.length <= maxChars) {
    return { output, overflow: false }
  }

  if (chars.length > maxChars) {
    return {
      output:
        chars
          .slice(0, Math.max(0, maxChars - (ellipsis ? 1 : 0)))
          .join("") + (ellipsis ? "…" : ""),
      overflow: true,
    }
  }

  return { output: ellipsis ? [preview, "…"].join("\n") : preview, overflow: true }
}

export function withToolRows<T>(width: number, widthMethod: WidthMethod, run: (rows: (text: string, width?: number) => number) => T) {
  const buffer = TextBuffer.create(widthMethod)
  const view = TextBufferView.create(buffer)
  try {
    view.setWrapMode("word")
    return run((text, columns = width) => {
      view.setWrapWidth(Math.max(1, columns))
      buffer.setText(text)
      return view.getVirtualLineCount()
    })
  } finally {
    view.destroy()
    buffer.destroy()
  }
}

export function withLineNumberWidths(measure: (minDigits: number) => number, limit: number, partial = 0) {
  const rows = measure(1) - partial
  return rows >= 10 && rows < limit ? measure(2) - partial : rows
}

export function previewToolOutput(input: string, limit: number, width: number, widthMethod: WidthMethod, numbered = false) {
  const preview = collapseToolOutput(input, TOOL_PREVIEW_ROWS, TOOL_PREVIEW_CHARS, false)
  if (!preview.overflow) return
  const sample = width * (TOOL_PREVIEW_ROWS + limit + 1)
  const lines = input.slice(preview.output.length, preview.output.length + sample).split("\n", limit + 1).length - 1
  const hiddenRows = lines === limit ? limit : withToolRows(width, widthMethod, (rows) => {
    for (let end = sample; ; end *= 2) {
      const text = input.slice(0, end)
      const partial = Number(end < input.length)
      const full = numbered ? withLineNumberWidths((digits) => rows(text, width - 3 - digits), TOOL_PREVIEW_ROWS + limit, partial) : rows(text) - partial
      if (full >= TOOL_PREVIEW_ROWS + limit) return limit
      if (!partial) return Math.max(lines, full - Math.min(TOOL_PREVIEW_ROWS, rows(preview.output, numbered ? width - 4 : width)))
    }
  })
  if (hiddenRows > 0) return { output: preview.output, hiddenRows }
}
