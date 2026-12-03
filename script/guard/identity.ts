import type { Node, SourceFile } from "typescript"
import { ts } from "./lib"

export type Hit = { line: number; identity: string }
export type Finding = Hit & { rule: string; file: string; value: number; message?: string }

export const isFunction = (node: Node) =>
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
    line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
    identity: JSON.stringify(tokens),
  }
}

export function identifyMatch(source: SourceFile, start: number, length: number, content = false): Hit {
  if (content) {
    const match = source.text.slice(start, start + length)
    const line = source.getLineAndCharacterOfPosition(start + match.length - match.trimStart().length).line
    const from = source.getLineStarts()[line]
    const end = source.text.indexOf("\n", start + length)
    return {
      line: line + 1,
      identity: source.text
        .slice(from, end < 0 ? source.end : end)
        .replaceAll("\r\n", "\n")
        .trim(),
    }
  }
  let match: Node = source
  const visit = (node: Node) => {
    if (node.getStart(source) > start || node.end < start + length) return
    match = node
    ts.forEachChild(node, visit)
  }
  visit(source)
  return identify(match)
}
