import type { Node, Program, SourceFile } from "typescript"
import { PACKAGE_SOURCE, HTTPAPI } from "../core/scope"
import { loadPackages, matchingFiles, loadTexts, readSource, type Snapshot } from "../core/snapshot"

export const ts: typeof import("typescript") = require(process.env.GUARD_TYPESCRIPT ?? "typescript")

export function parseSource(file: string, text: string, forceTypeScript = false) {
  const kind = forceTypeScript ? (file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : undefined
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
}

export function sourceFiles(texts: Map<string, string>, load?: (file: string) => string | undefined) {
  const read = (file: string) => {
    const text = texts.get(file) ?? load?.(file)
    if (text !== undefined && !texts.has(file)) texts.set(file, text)
    return text
  }
  const trees = new Map<string, WeakRef<SourceFile>>()
  const source = (file: string, forceTypeScript = false) => {
    const key = forceTypeScript && /\.[cm]?jsx?$/.test(file) ? file + "\0ts" : file
    const saved = trees.get(key)?.deref()
    if (saved) return saved
    const text = read(file)
    if (text === undefined) throw new Error(`未载入源码：${file}`)
    const tree = parseSource(file, text, forceTypeScript)
    trees.set(key, new WeakRef(tree))
    return tree
  }
  return { source, read, commentRanges: new Map<string, [number, number][]>() }
}

export type SourceFiles = ReturnType<typeof sourceFiles>

export async function sourceView(snapshot: Snapshot, selected?: ReadonlySet<string>, includeHttp = false) {
  const [pkgs, files] = await Promise.all([loadPackages(snapshot.root), matchingFiles(snapshot, PACKAGE_SOURCE)])
  if (includeHttp) files.push(...(await matchingFiles(snapshot, HTTPAPI)))
  const available = new Set(files)
  const parsed = selected ? files.filter((file) => selected.has(file)) : files
  const texts = await loadTexts(snapshot, parsed)
  const access = sourceFiles(texts, (file) => readSource(snapshot, file))
  const read = (file: string) => (available.has(file) ? access.read(file) : undefined)
  return { snapshot, pkgs, files, available, parsed, ...access, read }
}

export type SourceView = Awaited<ReturnType<typeof sourceView>>

export function nodeAt(source: SourceFile, start: number, length: number) {
  let match: Node = source
  let anchor: Node = source
  const visit = (node: Node) => {
    if (node.getStart(source) > start || node.end < start + length) return
    match = node
    if (ts.isStatement(node) || ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isPropertyAssignment(node))
      anchor = node
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { match, anchor }
}

export function changedSource(view: SourceView | undefined, file: string, text: string) {
  return view?.read(file) === text ? view.source(file, true) : parseSource(file, text, true)
}

export const lineNumber = (source: SourceFile, position: number) =>
  source.getLineAndCharacterOfPosition(position).line + 1

export const lineOf = (node: Node, source = node.getSourceFile()) => lineNumber(source, node.getStart(source))

export const lineAt = (text: string, index: number) => {
  let n = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) n++
  return n
}

export function tokenCount(text: string) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, undefined, text)
  let count = 0
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) count++
  return count
}

export function commentPositions(source: SourceFile, node: Node, add: (start: number, end: number) => void) {
  if (node.pos) ts.forEachTrailingCommentRange(source.text, node.pos, add)
  ts.forEachLeadingCommentRange(source.text, node.pos, add)
}

export function codeAndComments(text: string, ranges: [number, number][]) {
  const comments: string[] = []
  let code = ""
  let from = 0
  for (const [start, end] of ranges) {
    const comment = text.slice(start, end).replaceAll("\r\n", "\n")
    comments.push(comment)
    code += text.slice(from, start) + (comment.includes("\n") ? "\n" : "")
    from = end
  }
  const lines = (code + text.slice(from))
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
  return { lines, comments }
}

export function checkSyntax(program: Program, source: SourceFile, includeFile = true) {
  const diagnostic = program.getSyntacticDiagnostics(source)[0]
  if (!diagnostic) return
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")
  throw new Error(includeFile ? `${source.fileName}: ${message}` : message)
}
