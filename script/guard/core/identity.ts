import type { FunctionLikeDeclaration, Node, SourceFile } from "typescript"
import { lineNumber, lineOf, nodeAt, tokenCount, ts } from "../analysis/source"
import type { FunctionNode } from "../analysis/facts"
import { LIMITS } from "./policy"
import type { Edge } from "../analysis/graph"

export type Hit = { line: number; identity: string }
export type Finding = Hit & { rule: string; file: string; value: number; message?: string }

export const isFunction = (node: Node): node is FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) ||
  ts.isFunctionExpression(node) ||
  ts.isArrowFunction(node) ||
  ts.isMethodDeclaration(node) ||
  ts.isConstructorDeclaration(node) ||
  ts.isGetAccessor(node) ||
  ts.isSetAccessor(node)

export function functionIdentity(root: Node, owner: string, names: Map<string, number>) {
  const source = root.getSourceFile()
  const named = ts.isFunctionLike(root) && root.name ? root.name.getText(source) : undefined
  const parent = root.parent
  const label =
    root === source
      ? "<module>"
      : (named ??
        (ts.isCallExpression(parent)
          ? `${identify(parent.expression).identity}[${parent.arguments.findIndex((arg) => arg === root)}]`
          : ts.SyntaxKind[root.kind]))
  const containers: string[] = []
  for (let node = parent; node && node !== source && !isFunction(node); node = node.parent) {
    if (
      (ts.isClassDeclaration(node) ||
        ts.isClassExpression(node) ||
        ts.isVariableDeclaration(node) ||
        ts.isPropertyAssignment(node) ||
        ts.isPropertyDeclaration(node)) &&
      node.name
    )
      containers.unshift(
        ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name) ? node.name.text : identify(node.name).identity,
      )
  }
  const path = [owner, ...containers, label].join("/")
  const ordinal = names.get(path) ?? 0
  names.set(path, ordinal + 1)
  return `${path}#${ordinal}`
}

export function identify(node: Node): Hit {
  const source = node.getSourceFile()
  const tokens: [number, string][] = []
  const visit = (child: Node) => {
    if (child.kind >= ts.SyntaxKind.FirstJSDocNode && child.kind <= ts.SyntaxKind.LastJSDocNode) return
    const children = child.getChildren(source)
    if (children.length) return children.forEach(visit)
    tokens.push([child.kind, ts.isStringLiteralLike(child) ? child.text : child.getText(source)])
  }
  visit(node)
  return {
    line: lineOf(node, source),
    identity: JSON.stringify(tokens),
  }
}

export function identifyMatch(source: SourceFile, start: number, length: number, content = false): Hit {
  if (content) {
    const match = source.text.slice(start, start + length)
    const line = lineNumber(source, start + match.length - match.trimStart().length)
    const from = source.getLineStarts()[line - 1]
    const end = source.text.indexOf("\n", start + length)
    return {
      line,
      identity: source.text
        .slice(from, end < 0 ? source.end : end)
        .replaceAll("\r\n", "\n")
        .trim(),
    }
  }
  return identify(nodeAt(source, start, length).match)
}

export function syntaxIdentity(rule: string, node: Node, owner: string, positions: Map<string, number>): Hit {
  if (rule !== "fallback" && rule !== "swallow") return identify(node)
  const key = `${rule}/${owner}`
  const ordinal = positions.get(key) ?? 0
  positions.set(key, ordinal + 1)
  return { line: lineOf(node), identity: `${owner}/${ordinal}` }
}

export const cycleKey = (edge: Edge) => `${edge.file} -> ${edge.target} [${edge.kind}]`

export function identifyDiagnostic(source: SourceFile, start: number, length: number): Hit {
  const { match, anchor } = nodeAt(source, start, length)
  const ordinal = tokenCount(source.text.slice(anchor.getStart(), start))
  return {
    line: lineNumber(source, start),
    identity: JSON.stringify([identify(anchor).identity, ordinal, identify(match).identity]),
  }
}

export function movedFunctions(functions: { prior: Map<string, string>; current: Map<string, string> }) {
  const moved = new Map<string, string>()
  const removed = [...functions.prior].filter(([key]) => !functions.current.has(key))
  for (const [key, implementation] of functions.current) {
    if (functions.prior.has(key)) continue
    const index = removed.findIndex(([, old]) => old === implementation)
    if (index >= 0) moved.set(key, removed.splice(index, 1)[0][0])
  }
  return moved
}

export function occurrenceKey(finding: Finding, moved?: Map<string, string>) {
  const key = finding.file + "\0" + finding.identity
  return JSON.stringify([
    finding.rule,
    /^(cc|depth)-excess$/.test(finding.rule) ? (moved?.get(key) ?? key) : finding.identity,
  ])
}

export function bindingOf(n: FunctionLikeDeclaration, sf: SourceFile): Node | undefined {
  let x: Node = n
  while (
    x.parent &&
    ts.isCallExpression(x.parent) &&
    /(?:^|\.)(?:fn|fnUntraced|gen|suspend|effect|scoped|make|pipe)\b/.test(x.parent.expression.getText(sf).slice(0, 80))
  )
    x = x.parent
  const p = x.parent
  if (p && (ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p))) return p
  if (n.name || ts.isConstructorDeclaration(n)) return n
  return undefined
}

export function declarationIdentity(
  n: FunctionLikeDeclaration,
  decl: Node,
  parent: string,
  sf: SourceFile,
  file: string,
) {
  const cls =
    n.parent && (ts.isClassDeclaration(n.parent) || ts.isClassExpression(n.parent))
      ? (n.parent.name?.text ?? "class")
      : undefined
  const base = ts.isConstructorDeclaration(n)
    ? "constructor"
    : (ts.isVariableDeclaration(decl) || ts.isPropertyAssignment(decl) || ts.isPropertyDeclaration(decl)
        ? decl.name?.getText(sf)
        : n.name?.getText(sf)) || `anon@${lineOf(n)}`
  const name = cls ? `${cls}.${base}` : base
  const key = `${parent}::${name}`
  const classKey = cls ? `${file}::class:${cls}` : undefined
  const fingerprint = n.body ? n.body.getText(sf).replace(/\s+/g, " ").trim() : ""
  return { cls, base, name, key, classKey, fingerprint }
}

export function inheritedFunctions(before: Map<string, FunctionNode>, after: Map<string, FunctionNode>) {
  const afterFiles = new Set([...after.values()].map((n) => n.file))
  const removedByFingerprint = new Map<string, number>()
  const removedFromDeletedByName = new Map<string, FunctionNode[]>()
  for (const prev of before.values()) {
    if (prev.key === prev.file || after.has(prev.key)) continue
    if (prev.fingerprint) {
      const fpKey = `${prev.name}\0${prev.fingerprint}`
      removedByFingerprint.set(fpKey, (removedByFingerprint.get(fpKey) ?? 0) + 1)
    }
    if (!afterFiles.has(prev.file)) {
      const list = removedFromDeletedByName.get(prev.name) ?? []
      list.push(prev)
      removedFromDeletedByName.set(prev.name, list)
    }
  }
  const inherited = new Set<string>()
  for (const n of after.values()) {
    if (n.key === n.file || before.has(n.key)) continue
    const fpKey = n.fingerprint ? `${n.name}\0${n.fingerprint}` : ""
    const fpAvail = fpKey ? (removedByFingerprint.get(fpKey) ?? 0) : 0
    if (fpAvail > 0) {
      removedByFingerprint.set(fpKey, fpAvail - 1)
      inherited.add(n.key)
      continue
    }
    const delList = removedFromDeletedByName.get(n.name)
    const idx = delList ? delList.findIndex((p) => n.cc <= p.cc + LIMITS.moveCC) : -1
    if (idx >= 0 && delList) {
      delList.splice(idx, 1)
      inherited.add(n.key)
    }
  }
  return inherited
}
