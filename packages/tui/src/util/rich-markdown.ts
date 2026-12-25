import {
  BoxRenderable,
  CodeRenderable,
  type MarkdownRenderable,
  TextBuffer,
  TextRenderable,
  TextTableRenderable,
  stringToStyledText,
  type WidthMethod,
  type ColorInput,
  type MarkdownOptions,
  type MarkdownSyntax,
  type MarkdownCodeSpan,
  type RenderContext,
} from "@opentui/core"
import { render } from "lovely-mermaid"
import { withToolRows } from "./collapse-tool-output"
import {
  renderLatex,
} from "@earendil-works/pi-tui"

/*
 * Adapted from ccch1mneyyy/dsh-TUI,
 * commit 2d6c9a13fc30358913e88129c79640d50ca0c6db,
 * terminal-utils/math.ts, mermaid.ts,
 * components/MermaidDiagram.tsx.
 * MIT License
 * Copyright (c) 2026, chimney
 * (ccch1mneyyy)
 *
 * Permission is hereby granted, free of charge,
 * to any person obtaining a copy of this
 * software and associated documentation files
 * (the "Software"), to deal in the Software
 * without restriction, including without
 * limitation the rights to use, copy, modify,
 * merge, publish, distribute, sublicense,
 * and/or sell copies of the Software, and to
 * permit persons to whom the Software is
 * furnished to do so, subject to the following
 * conditions:
 *
 * The above copyright notice and this
 * permission notice shall be included in all
 * copies or substantial portions of the
 * Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT
 * WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
 * INCLUDING BUT NOT LIMITED TO THE WARRANTIES
 * OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
 * PURPOSE AND NONINFRINGEMENT. IN NO EVENT
 * SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 * LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
 * TORT OR OTHERWISE, ARISING FROM, OUT OF OR
 * IN CONNECTION WITH THE SOFTWARE OR THE USE
 * OR OTHER DEALINGS IN THE SOFTWARE.
 */

// 文本一律交给原生 word wrap。相同的内缩合并为一次测量，块间距来自 Yoga。
export type WrapLayout = {
  fixed: number
  runs: [indent: number, content: string | string[][], fit?: { columns: number; height: number }][]
}

export function markdownLayout(root: MarkdownRenderable): WrapLayout | undefined {
  const layout = root.getLayoutNode()
  let fixed = layout.getComputedHeight()
  const groups = new Map<number, string[]>()
  const runs: WrapLayout["runs"] = []
  const stack = root.getChildren()
  for (let item = stack.pop(); item; item = stack.pop()) {
    if (item instanceof BoxRenderable) {
      stack.push(...item.getChildren())
      continue
    }
    if (item instanceof FittedText) {
      runs.push(item.run)
      fixed -= item.getLayoutNode().getComputedHeight()
      continue
    }
    if (item instanceof TextTableRenderable) {
      const table = item.getLayoutNode()
      const cells = item.content.map((row) => row.map((cell) => cell?.map((chunk) => chunk.text).join("") ?? ""))
      runs.push([layout.getComputedWidth() - table.getComputedWidth(), cells])
      fixed -= table.getComputedHeight()
      continue
    }
    // 只有普通文本是同行的列表标记；Mermaid 等子类换宽时要重新排版。
    if (item.constructor === TextRenderable) continue
    if (!(item instanceof CodeRenderable) || item.wrapMode !== "word") return undefined
    const node = item.getLayoutNode()
    if (!node.getComputedWidth()) return undefined
    const indent = layout.getComputedWidth() - node.getComputedWidth()
    const lines = groups.get(indent) ?? []
    lines.push(item.plainText)
    groups.set(indent, lines)
    fixed -= node.getComputedHeight()
  }
  groups.forEach((lines, indent) => runs.push([indent, lines.join("\n")]))
  return { fixed, runs }
}

// grid 表格沿用 OpenTUI 的列宽分配；换宽时只重建表格，其他块保留高亮后的文字。
export function tableRows(ctx: RenderContext, cells: string[][], width: number) {
  const content = cells.map((row) => row.map((text) => stringToStyledText(text).chunks))
  const table = new TextTableRenderable(ctx, { content, width })
  try {
    const layout = table.getLayoutNode()
    layout.calculateLayout(width)
    return layout.getComputedHeight()
  } finally {
    table.destroyRecursively()
  }
}

export function richMarkdown(
  ctx: RenderContext,
  fg: () => ColorInput,
  columns: () => number = () => ctx.width,
) {
  let last = ""
  const syntax: MarkdownSyntax = {
    extensions: [{
      name: "mathBlock",
      level: "block",
      start(source) {
        const paragraph = last.length ===
          source.length + 1 ? last : source
        const offset = paragraph.length -
          source.length
        const opener = /\n {0,3}\\\[/g
        for (const m of source.matchAll(opener)) {
          const index = m.index + 1
          if (!insideOpenCodeSpan(
            paragraph, index + offset,
            (text) => this.lexer.options
              .tokenizer?.codespan(text),
          )) return index
        }
      },
      tokenizer(source) {
        last = source
        const opener = /^ {0,3}\\\[/.exec(source)
        if (!opener) return
        const at = findClosingDelimiter(
          source, "\\]", opener[0].length,
        )
        if (at < 0) return {
          type: "mathBlock",
          raw: source,
          text: source.slice(opener[0].length),
          pending: true,
        }
        const end = at + 2
        const trailing = /^[ \t]*(?:\n|$)/
          .exec(source.slice(end))
        const text = source
          .slice(opener[0].length, at).trim()
        if (!trailing || !text) return
        return {
          type: "mathBlock",
          raw: source.slice(
            0, end + trailing[0].length,
          ),
          text,
        }
      },
    }, {
      name: "math",
      level: "inline",
      start(source) {
        const at = source.indexOf("\\(")
        return at < 0 ? undefined : at
      },
      tokenizer(source) {
        if (!source.startsWith("\\(")) return
        const at = findClosingDelimiter(
          source, "\\)", 2,
        )
        if (at < 0) return
        const text = source.slice(2, at)
        if (!text.trim() ||
          text.includes("\n")) return
        return {
          type: "math",
          raw: source.slice(0, at + 2),
          text,
        }
      },
    }],
    renderInline(token) {
      if (token.type !== "math") return
      const text = renderMath(token.text, false)
      return text && !text.includes("\n")
        ? text : token.raw
    },
    stablePrefix(tokens, source, code) {
      let offset = 0
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]
        offset += token.raw.length
        if (token.type === "paragraph" &&
          tokens[i + 1]?.type === "mathBlock" &&
          mayBecomeCodeSpan(
            token.raw, source.slice(offset),
            code,
          )) return i
      }
      return tokens.length
    },
  }
  const renderNode: MarkdownOptions["renderNode"] = (token) => {
    if (token.type === "mathBlock") {
      const text = token.pending ? undefined : renderMath(token.text, true)
      return new FittedText(ctx, fg(), token.raw, text, columns)
    }
    if (token.type !== "code") return undefined
    const lang = token.lang
      ?.trim()
      .split(/\s+/, 1)[0]
      ?.toLowerCase()
    if (lang === "mermaid") return new Mermaid(ctx, fg(), token.text)
    return undefined
  }
  return { syntax, renderNode }
}

class Mermaid extends TextRenderable {
  constructor(ctx: RenderContext, fg: ColorInput, raw: string) {
    super(ctx, { content: raw, fg, width: "100%", marginTop: 0, wrapMode: "word", flexShrink: 0 })
    if (raw.length > 20_000) return
    // 测量时就预留完整图高。侧栏切换时复用两种宽度，缓存随节点释放。
    const frames = new Map<number, { content: string; height: number }>()
    const at = (cols: number) => {
      const prev = frames.get(cols)
      if (prev) return prev
      if (frames.size === 2) frames.delete([...frames.keys()][0])
      const frame = renderMermaid(raw, cols, ctx.widthMethod) ?? {
        content: raw,
        height: withToolRows(cols, ctx.widthMethod, (rows) => rows(raw)),
      }
      frames.set(cols, frame)
      return frame
    }
    this.getLayoutNode().setMeasureFunc((width) => ({ width, height: at(Math.floor(width)).height }))
    let painted = raw
    this.on("line-info-change", () => {
      const content = at(this.width).content
      if (content === painted) return
      painted = content
      this.wrapMode = content === raw ? "word" : "none"
      this.content = content
    })
  }
}

class FittedText extends TextRenderable {
  readonly run: WrapLayout["runs"][number]

  constructor(ctx: RenderContext, fg: ColorInput, raw: string, text: string | undefined, available: () => number) {
    const lines = text?.split("\n")
    const columns = lines ? Math.max(...lines.map((line) => Bun.stringWidth(line))) : Infinity
    let fitted = available() >= columns
    super(ctx, {
      content: fitted ? text : raw,
      fg,
      width: "100%",
      marginTop: 0,
      wrapMode: fitted ? "none" : "word",
      flexShrink: 0,
    })
    // 公式不换行，屏外只保留原文和尺寸。
    this.run = [0, raw, lines && { columns, height: lines.length }]
    if (text === undefined) return
    // 滚动裁剪会让屏外节点的 width 停留在旧值；与初次排版用同一可读列数。
    const update = this.onLifecyclePass
    this.onLifecyclePass = () => {
      const fits = available() >= columns
      if (fitted !== fits) {
        fitted = fits
        this.wrapMode = fits ? "none" : "word"
        this.content = fits ? text : raw
      }
      update()
    }
  }
}

function renderMath(
  source: string,
  display: boolean,
) {
  if (source.length > 4096) return
  try {
    const text = renderLatex(source, { display })
    return text?.trim() ? text : undefined
  } catch {
    return undefined
  }
}

function renderMermaid(source: string, maxWidth: number, mode: WidthMethod) {
  let buffer: TextBuffer | undefined
  const widths = new Map<string, number>()
  try {
    const lines = render(source, {
      maxWidth,
      measure(text) {
        const cached = widths.get(text)
        if (cached !== undefined) return cached
        buffer ??= TextBuffer.create(mode)
        buffer.setText(text)
        const width = buffer.length
        widths.set(text, width)
        return width
      },
    })?.plain
    return lines && { content: lines.join("\n"), height: lines.length }
  } catch {
    return undefined
  } finally {
    buffer?.destroy()
  }
}

function isEscaped(text: string, at: number) {
  let count = 0
  while (at > 0 && text[--at] === "\\") count++
  return count % 2 === 1
}

function findClosingDelimiter(
  source: string,
  closing: string,
  start: number,
) {
  let at = source.indexOf(closing, start)
  while (at >= 0 && isEscaped(source, at)) {
    at = source.indexOf(closing, at + 1)
  }
  return at
}

function codeSpans(
  text: string,
  code: MarkdownCodeSpan,
) {
  const spans: [number, number][] = []
  let end = 0
  let open = false
  for (const match of text.matchAll(/`+/g)) {
    const at = match.index +
      Number(isEscaped(text, match.index))
    if (at < end || at === match.index + match[0].length) continue
    const token = code(text.slice(at))
    if (!token) {
      open = true
      continue
    }
    end = at + token.raw.length
    spans.push([at, end])
  }
  return { spans, open }
}

function insideOpenCodeSpan(
  text: string,
  at: number,
  code: MarkdownCodeSpan,
) {
  const start = text.lastIndexOf("\n\n", at)
  const rest = text.slice(at)
  const end = rest.search(/\n[ \t]*\n/)
  const offset = start < 0 ? 0 : start + 2
  const paragraph = text.slice(
    offset, end < 0 ? undefined : at + end,
  )
  return codeSpans(paragraph, code).spans
    .some(([left, right]) =>
      left <= at - offset && at - offset < right,
    )
}

function mayBecomeCodeSpan(
  paragraph: string,
  following: string,
  code: MarkdownCodeSpan,
) {
  if (/\n[ \t]*\n\s*$/.test(paragraph)) {
    return false
  }
  const at = paragraph.lastIndexOf("\n\n")
  const tail = at < 0 ? paragraph
    : paragraph.slice(at + 2)
  if (!codeSpans(tail, code).open) {
    return false
  }
  return !/\n[ \t]*\n/.test(following)
}
