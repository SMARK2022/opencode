import path from "node:path"
import type { CallExpression, FunctionLikeDeclaration, Node, SourceFile, Symbol } from "typescript"
import { isSrcFile, SOURCE } from "../core/scope"
import type { Tree } from "../core/snapshot"
import { isFunction } from "../core/identity"
import type { StructuralFacts, FunctionNode } from "./facts"
import { checker, moduleResolver, moduleStem, relativeImport, type ImportRef } from "./project"
import { changedSource, lineOf, ts, type SourceView } from "./source"

export type Edge = ImportRef & { file: string } & ReturnType<ReturnType<typeof moduleResolver>["resolve"]>

// 用 TypeScript AST 收集全部模块引用。Bun.Transpiler.scanImports 会丢掉 import type 与 import("x").T。
export function collectImports(sf: SourceFile): ImportRef[] {
  const out: ImportRef[] = []
  const lit = (n: Node | undefined) => (n && ts.isStringLiteralLike(n) ? n.text : undefined)
  const visit = (n: Node) => {
    if (ts.isImportDeclaration(n)) {
      const spec = lit(n.moduleSpecifier)
      const clause = n.importClause
      const typeOnly =
        !!clause &&
        (clause.isTypeOnly ||
          (!clause.name &&
            !!clause.namedBindings &&
            ts.isNamedImports(clause.namedBindings) &&
            clause.namedBindings.elements.length > 0 &&
            clause.namedBindings.elements.every((e) => e.isTypeOnly)))
      if (spec) out.push({ spec, line: lineOf(n, sf), type: typeOnly, kind: "import" })
    } else if (ts.isExportDeclaration(n) && n.moduleSpecifier) {
      const spec = lit(n.moduleSpecifier)
      const typeOnly =
        n.isTypeOnly ||
        (!!n.exportClause &&
          ts.isNamedExports(n.exportClause) &&
          n.exportClause.elements.length > 0 &&
          n.exportClause.elements.every((entry) => entry.isTypeOnly))
      if (spec) out.push({ spec, line: lineOf(n, sf), type: typeOnly, kind: "export" })
    } else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference)) {
      const spec = lit(n.moduleReference.expression)
      if (spec) out.push({ spec, line: lineOf(n, sf), type: n.isTypeOnly, kind: "require" })
    } else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument)) {
      const spec = lit(n.argument.literal)
      if (spec) out.push({ spec, line: lineOf(n, sf), type: true, kind: "import-type" })
    } else if (ts.isCallExpression(n)) {
      const callee = n.expression
      const spec = lit(n.arguments[0])
      if (spec && callee.kind === ts.SyntaxKind.ImportKeyword)
        out.push({ spec, line: lineOf(n, sf), type: false, kind: "dynamic" })
      if (spec && ts.isIdentifier(callee) && callee.text === "require" && !checker(callee).getSymbolAtLocation(callee))
        out.push({ spec, line: lineOf(n, sf), type: false, kind: "require" })
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return out
}

export function moduleGraph(view: SourceView, dependencies: string) {
  const files = view.available
  const { options, resolve } = moduleResolver(view.snapshot.root, view.pkgs, files, dependencies)
  const edges = view.parsed.flatMap((file) =>
    collectImports(view.source(file, true)).map((ref) => ({ ...ref, file, ...resolve(file, ref) })),
  )
  const imports = Map.groupBy(edges, (edge) => edge.file)
  const targets = new Map(
    edges.filter((edge) => edge.target).map((edge) => [edge.file + "\0" + edge.spec, edge.target!]),
  )
  const commit = view.snapshot.commit
  if (commit)
    commit.read(
      edges.flatMap((edge) => (edge.local && !edge.type && edge.target && files.has(edge.target) ? [edge.target] : [])),
    )
  const transpilers = new Map<string, Bun.Transpiler>()
  let runtime: Edge[] | undefined
  const emitted = () =>
    (runtime ??= [...imports].flatMap(([file, refs]) => {
      const loader = file.endsWith("x") ? "tsx" : "ts"
      const preserve = options(file).verbatimModuleSyntax === true
      const key = `${loader}:${preserve}`
      const transpiler = transpilers.get(key) ?? new Bun.Transpiler({ loader, trimUnusedImports: !preserve })
      transpilers.set(key, transpiler)
      const emittedPaths = new Set(
        transpiler.scanImports(view.read(file)!.replace(/^#![^\r\n]*/, "")).map((ref) => ref.path),
      )
      return refs.filter((ref) => !ref.type && emittedPaths.has(ref.spec))
    }))
  return {
    edges,
    imports,
    target: (file: string, spec: string, kind: "import" | "require") => {
      const cached = targets.get(file + "\0" + spec)
      if (cached) return cached
      const found = resolve(file, { spec, kind, type: false })
      return found.local ? found.target : undefined
    },
    bundle(scope: string[]) {
      const bundle = new Map<string, string>()
      for (const file of scope) {
        const text = view.read(file)
        if (text === undefined) continue
        bundle.set(file, text)
        for (const edge of imports.get(file) ?? []) {
          if (!edge.target || bundle.has(edge.target)) continue
          const targetText = view.read(edge.target)
          if (targetText !== undefined) bundle.set(edge.target, targetText)
        }
      }
      return bundle
    },
    get cycles() {
      return cyclicEdges(emitted(), files)
    },
  }
}

export type ModuleGraph = ReturnType<typeof moduleGraph>

export function consumers(graph: ModuleGraph, pkgs: SourceView["pkgs"]) {
  const reverse = new Map<string, Set<string>>()
  const dependencies = new Map<string, Set<string>>()
  const link = (map: Map<string, Set<string>>, from: string, to: string) => {
    if (from !== to) (map.get(from) ?? map.set(from, new Set()).get(from)!).add(to)
  }
  for (const edge of graph.edges) {
    if (!edge.target) continue
    link(reverse, edge.target, edge.file)
    const owner = pkgs.dirOf(edge.file)
    const dependency = pkgs.dirOf(edge.target)
    if (owner && dependency) link(dependencies, owner, dependency)
  }
  return { reverse, dependencies, link }
}

export function matchingImporters(
  tree: Tree,
  file: string,
  stem: string,
  inSrc: string,
  view?: SourceView,
  graph?: ModuleGraph,
) {
  const importers = new Map<string, boolean>() // 导入方 → 是否只是转出它
  for (const other of tree.grep(path.posix.basename(stem))) {
    if (other === file || !SOURCE.test(other)) continue
    const text = tree.read(other) ?? ""
    const shared = view?.read(other) === text ? graph?.imports.get(other) : undefined
    const refs = (shared ?? collectImports(changedSource(view, other, text))).filter((ref) => {
      const resolved = relativeImport(other, ref.spec)
      return resolved ? moduleStem(resolved) === stem : moduleStem(ref.spec).endsWith(`/${inSrc}`)
    })
    if (refs.length)
      importers.set(
        other,
        refs.every((r) => r.kind === "export"),
      )
  }
  return importers
}

function cyclicEdges(edges: Edge[], files: Set<string>) {
  const runtime = edges.filter(
    (edge) =>
      !edge.type &&
      edge.kind !== "dynamic" &&
      edge.target &&
      files.has(edge.target) &&
      edge.target !== edge.file &&
      isSrcFile(edge.file) &&
      isSrcFile(edge.target),
  )
  const outgoing = Map.groupBy(runtime, (edge) => edge.file)
  const indices = new Map<string, number>()
  const low = new Map<string, number>()
  const stack: string[] = []
  const pending = new Set<string>()
  const component = new Map<string, number>()
  const sizes: number[] = []
  const visit = (file: string) => {
    const index = indices.size
    indices.set(file, index)
    low.set(file, index)
    stack.push(file)
    pending.add(file)
    for (const edge of outgoing.get(file) ?? []) {
      const target = edge.target!
      if (!indices.has(target)) {
        visit(target)
        low.set(file, Math.min(low.get(file)!, low.get(target)!))
      } else if (pending.has(target)) low.set(file, Math.min(low.get(file)!, indices.get(target)!))
    }
    if (low.get(file) !== index) return
    const id = sizes.length
    let size = 0
    for (;;) {
      const member = stack.pop()!
      pending.delete(member)
      component.set(member, id)
      size++
      if (member === file) break
    }
    sizes.push(size)
  }
  for (const file of outgoing.keys()) if (!indices.has(file)) visit(file)
  return runtime.filter(
    (edge) => component.get(edge.file) === component.get(edge.target!) && sizes[component.get(edge.file)!] > 1,
  )
}

export function callGraph(facts: StructuralFacts) {
  const {
    types,
    nodes,
    owners,
    calls,
    propReads,
    callbackRefs,
    yieldRefs,
    classMembers,
    fileMembers,
    idUses,
    symbolOf,
  } = facts
  const flows: [string, string][] = []
  const ownerFor = (s: Symbol | undefined) => {
    for (const d of s?.declarations ?? []) {
      const hit = owners.get(d)
      if (hit) return hit
    }
    return undefined
  }
  const resolvedCalls = new Map<Node, FunctionNode>()
  const linkEdge = (from: FunctionNode, to: FunctionNode) => {
    from.out.add(to.key)
    if (from.key !== to.key) to.in.add(from.key)
  }

  for (const [from, call] of calls) {
    const direct = ownerFor(symbolOf(call.expression))
    const sigDecl = types.getResolvedSignature(call)?.declaration
    let to = direct ?? (sigDecl ? owners.get(sigDecl) : undefined)
    if (!to && ts.isPropertyAccessExpression(call.expression)) {
      const memberName = call.expression.name.text
      if (call.expression.expression.kind === ts.SyntaxKind.ThisKeyword && from.classKey)
        to = classMembers.get(from.classKey)?.get(memberName)
      if (!to) {
        const sameFile = fileMembers.get(from.file)?.get(memberName)
        if (sameFile && sameFile.length === 1) to = sameFile[0]
      }
    }
    if (!to) continue
    resolvedCalls.set(call, to)
    linkEdge(from, to)
  }

  for (const [from, read] of propReads) {
    let to = ownerFor(symbolOf(read))
    if (!to && read.expression.kind === ts.SyntaxKind.ThisKeyword && from.classKey)
      to = classMembers.get(from.classKey)?.get(read.name.text)
    if (to) linkEdge(from, to)
  }

  for (const [from, ref] of callbackRefs) {
    const to = owners.get(ref) ?? ownerFor(symbolOf(ref))
    if (to) linkEdge(from, to)
  }

  for (const [from, ref] of yieldRefs) {
    const to = ownerFor(symbolOf(ref))
    if (to) linkEdge(from, to)
  }

  for (const n of nodes.values()) {
    if (!n.relay) continue
    const target = resolvedCalls.get(n.relay.call)
    if (target) n.relay.targetKey = target.key
  }

  for (const [call, consumer] of resolvedCalls) {
    if (!ts.isCallExpression(call)) continue
    for (let arg of call.arguments) {
      const seen = new Set<Node>()
      while (ts.isIdentifier(arg) && !seen.has(arg)) {
        seen.add(arg)
        const s = symbolOf(arg)
        const decl = s?.valueDeclaration
        if (!s || idUses.get(s) !== 1 || !decl || !ts.isVariableDeclaration(decl) || !decl.initializer) break
        arg = decl.initializer
      }
      const producer = resolvedCalls.get(arg)
      if (producer?.dto && producer.in.size === 1) flows.push([producer.key, consumer.key])
    }
  }

  const callee = (call: CallExpression): FunctionLikeDeclaration | undefined => {
    const target = symbolOf(call.expression)
    for (const d of target?.declarations ?? []) {
      if (isFunction(d) && d.body) return d
      if (ts.isVariableDeclaration(d) && d.initializer && isFunction(d.initializer) && d.initializer.body)
        return d.initializer
    }
    const sig = types.getResolvedSignature(call)?.declaration
    return sig && isFunction(sig) && sig.body ? sig : undefined
  }
  return { nodes, flows, callee }
}

export function ownedClosure(nodes: Map<string, FunctionNode>, rootKey: string) {
  const seen = new Set<string>()
  const walk = (k: string) => {
    if (seen.has(k)) return
    const node = nodes.get(k)
    if (!node) return
    seen.add(k)
    for (const next of node.out) walk(next)
  }
  walk(rootKey)
  const remove = (k: string) => {
    if (k === rootKey || !seen.delete(k)) return
    const node = nodes.get(k)
    if (!node) return
    for (const next of node.out) remove(next)
  }
  let changed = true
  while (changed) {
    changed = false
    for (const k of Array.from(seen)) {
      if (k === rootKey) continue
      const node = nodes.get(k)
      if (node && [...node.in].some((caller) => !seen.has(caller))) {
        remove(k)
        changed = true
      }
    }
  }
  return seen
}

export function maxAddedDepth(nodes: Map<string, FunctionNode>, startKey: string, addedSet: Set<string>): number {
  const start = nodes.get(startKey)
  if (!start) return 0
  let best = 0
  for (const first of start.out) {
    if (!addedSet.has(first) || first === startKey) continue
    if (best < 1) best = 1
    const mid = nodes.get(first)
    if (!mid) continue
    for (const second of mid.out) {
      if (addedSet.has(second) && second !== first && second !== startKey) return 2
    }
  }
  return best
}
