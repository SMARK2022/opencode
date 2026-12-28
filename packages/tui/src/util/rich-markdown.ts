import {
  BoxRenderable,
  MarkdownRenderable,
  type Renderable,
  TextBufferRenderable,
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

// 只携带实测间距和可回绕文字；相同缩进的段落共用一次原生排版。
type WrapLayout = { fixed: number; runs: [indent: number, content: string | string[][]][] }
export type Projections = WeakMap<Renderable, WrapLayout | string | undefined>

export function wrapLayout(root: Renderable, width: number, projections: Projections): WrapLayout | undefined {
  let fixed = root.getLayoutNode().getComputedHeight()
  const groups = new Map<number, string[]>()
  const runs: WrapLayout["runs"] = []
  for (const item of blocks(root, projections)) {
    const node = item.getLayoutNode()
    const indent = width - node.getComputedWidth()
    fixed -= node.getComputedHeight()
    if (projections.has(item)) {
      const part = projections.get(item)
      if (typeof part !== "object") return undefined
      fixed += part.fixed
      runs.push(...part.runs)
      continue
    }
    if (item instanceof TextTableRenderable) {
      const cells = item.content.map((row) => row.map((cell) => cell?.map((chunk) => chunk.text).join("") ?? ""))
      runs.push([indent, cells])
      continue
    }
    if (!(item instanceof TextBufferRenderable) || item.wrapMode !== "word") return undefined
    if (item instanceof TextRenderable && item.parent instanceof MarkdownRenderable) return undefined
    const texts = groups.get(indent) ?? []
    texts.push(item.plainText)
    groups.set(indent, texts)
  }
  groups.forEach((lines, indent) => runs.push([indent, lines.join("\n")]))
  return { fixed, runs }
}

function* blocks(root: Renderable, projections: Projections) {
  const stack = root.getChildren().filter((child) => child.visible)
  for (let item = stack.pop(); item; item = stack.pop()) {
    if (projections.has(item)) {
      yield item
      continue
    }
    if (item instanceof BoxRenderable || item instanceof MarkdownRenderable) stack.push(...item.getChildren())
    else if (item.parent?.primaryAxis !== "row") yield item
  }
}

export function wrappedHeight(
  layout: WrapLayout,
  width: number,
  rows: (text: string, width: number) => number,
  ctx: RenderContext,
) {
  let height = layout.fixed
  for (const [indent, value] of layout.runs) {
    const columns = width - indent
    if (columns < 1) return undefined
    if (typeof value === "string") {
      height += rows(value, columns)
      continue
    }
    const content = value.map((row) => row.map((text) => stringToStyledText(text).chunks))
    const table = new TextTableRenderable(ctx, { content, width: columns })
    try {
      const node = table.getLayoutNode()
      node.calculateLayout(columns)
      height += node.getComputedHeight()
    } finally {
      table.destroyRecursively()
    }
  }
  return height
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
      return fitText(ctx, fg(), token.raw, text, columns)
    }
    if (token.type !== "code") return undefined
    const lang = token.lang
      ?.trim()
      .split(/\s+/, 1)[0]
      ?.toLowerCase()
    if (lang !== "mermaid") return undefined
    const source = token.text
    const draw = source.length > 20_000 ? undefined : (width: number) => renderMermaid(source, width, ctx.widthMethod)
    return fitText(ctx, fg(), source, draw, columns)
  }
  return { syntax, renderNode }
}

function fitText(
  ctx: RenderContext,
  fg: ColorInput,
  raw: string,
  text: string | undefined | ((width: number) => ReturnType<typeof renderMermaid>),
  available: () => number,
) {
  const node = new TextRenderable(ctx, {
    content: raw,
    fg,
    width: "100%",
    marginTop: 0,
    wrapMode: "word",
    flexShrink: 0,
  })
  if (text === undefined) return node
  if (typeof text === "function") {
    // 测量时就预留完整图高。侧栏切换时复用两种宽度，缓存随节点释放。
    const frames = new Map<number, { content: string; height: number }>()
    const at = (cols: number) => {
      const prev = frames.get(cols)
      if (prev) return prev
      if (frames.size === 2) frames.delete([...frames.keys()][0])
      const frame = text(cols) ?? { content: raw, height: withToolRows(cols, ctx.widthMethod, (rows) => rows(raw)) }
      frames.set(cols, frame)
      return frame
    }
    node.getLayoutNode().setMeasureFunc((width) => ({ width, height: at(Math.floor(width)).height }))
    let painted = raw
    node.on("line-info-change", () => {
      const content = at(node.width).content
      if (content === painted) return
      painted = content
      node.wrapMode = content === raw ? "word" : "none"
      node.content = content
    })
    return node
  }
  const columns = Math.max(...text.split("\n").map((line) => Bun.stringWidth(line)))
  // 屏外节点的 width 可能尚未刷新，初测与绘制都用当前消息列宽。
  const fit = () => {
    const fits = available() >= columns
    const content = fits ? text : raw
    if (node.plainText === content) return
    node.wrapMode = fits ? "none" : "word"
    node.content = content
  }
  fit()
  const update = node.onLifecyclePass
  node.onLifecyclePass = () => {
    fit()
    update()
  }
  return node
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
