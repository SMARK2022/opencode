import type { Node, SourceFile, Type } from "typescript"
import {
  hasExport,
  isCoordInit,
  isDurableContainerInit,
  isLiteral,
  unwrapExpr,
  type FileFacts,
  type StructuralFacts,
  type SymbolFacts,
} from "../analysis/facts"
import { lineOf, ts } from "../analysis/source"
import { isFunction } from "../core/identity"
import { LIMITS } from "../core/policy"

type StateItem = { key: string; file: string; line: number; why: string; info: string }
type StateHit = { key: string; file: string; line: number; info: string }
export type CoordScope = { key: string; file: string; line: number; count: number; containers: number; names: string[] }

export function moduleState(node: Node, source: SourceFile, origin: SymbolFacts["origin"]) {
  return (
    ts.isVariableDeclaration(node) &&
    ts.isVariableDeclarationList(node.parent) &&
    ts.isVariableStatement(node.parent.parent) &&
    node.parent.parent.parent === source &&
    (!(node.parent.flags & ts.NodeFlags.Const) ||
      (node.initializer &&
        ts.isNewExpression(node.initializer) &&
        /^global\/(Map|Set|WeakMap|WeakSet)$/.test(origin(node.initializer.expression)?.join("/") ?? "")))
  )
}

export function stateRules(facts: StructuralFacts) {
  const { types, localVars, blocks, symbolOf } = facts
  const states: StateItem[] = []
  const dupSources: StateHit[] = []
  const dupUpdates: StateHit[] = []
  const coordScopes = new Map<string, CoordScope>()
  for (const index of facts.sources) {
    if (!facts.scope.has(index.file)) continue
    scanDuplicateStateSources(index, dupSources)
    scanDuplicateStateUpdates(index, dupUpdates)
    scanCoordinationScopes(index, facts, coordScopes)
  }

  const isLocalUnexportedUnionType = (t: Type, sf: SourceFile): boolean => {
    if (!t.isUnion() || t.types.length < 2) return false
    if (!t.types.every((m) => !!(m.flags & ts.TypeFlags.StringLiteral))) return false
    const decl = t.aliasSymbol?.declarations?.[0]
    if (decl) return decl.getSourceFile() === sf && ts.isTypeAliasDeclaration(decl) && !hasExport(decl)
    return true
  }

  for (const [n, current, sf] of facts.branches) {
    const file = current.file
    if (ts.isSwitchStatement(n)) {
      const exprType = types.getTypeAtLocation(n.expression)
      if (isLocalUnexportedUnionType(exprType, sf)) {
        const bodies = new Map<string, string[]>()
        for (const cl of n.caseBlock.clauses) {
          if (!ts.isCaseClause(cl) || !isLiteral(cl.expression) || !cl.statements.length) continue
          const norm = cl.statements
            .map((st) => st.getText(sf).replace(/\s+/g, " ").trim().replace(/;+$/, ""))
            .join(";")
          const list = bodies.get(norm) ?? []
          list.push(cl.expression.getText(sf))
          bodies.set(norm, list)
        }
        for (const labels of bodies.values()) {
          if (labels.length >= 2)
            states.push({
              key: `${current.key}::equivalent-cases:${labels.sort().join("=")}`,
              file,
              line: lineOf(n),
              why: "equivalent-cases",
              info: labels.sort().join("="),
            })
        }
      }
    }
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      const init = unwrapExpr(n.initializer, sf)
      if (ts.isObjectLiteralExpression(init) && init.properties.length > 1) {
        for (const group of equivalentTableGroups(init, sf))
          states.push({
            key: `${current.key}::equivalent-table:${n.name.text}:${group.sort().join("=")}`,
            file,
            line: lineOf(n),
            why: "equivalent-table",
            info: group.sort().join("="),
          })
      }
    }
  }

  for (const [block, owner, sf] of blocks) {
    const pendingWrites = new Map<string, { text: string; root: string }>()
    const stmts = block.statements
    for (let idx = 0; idx < stmts.length; idx++) {
      const s = stmts[idx]
      if (ts.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations) {
          if (ts.isIdentifier(d.name) && d.initializer) {
            const init = unwrapExpr(d.initializer, sf)
            if (ts.isObjectLiteralExpression(init)) {
              for (const prop of init.properties) {
                if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name) && isLiteral(prop.initializer))
                  pendingWrites.set(`${d.name.text}.${prop.name.text}`, {
                    text: `${d.name.text}.${prop.name.text} = ${prop.initializer.getText(sf)}`,
                    root: d.name.text,
                  })
              }
              continue
            }
            if (!(s.declarationList.flags & ts.NodeFlags.Const) && isLiteral(init)) {
              pendingWrites.set(d.name.text, { text: `${d.name.text} = ${init.getText(sf)}`, root: d.name.text })
              continue
            }
          }
        }
      }
      const expr = ts.isExpressionStatement(s) ? s.expression : undefined
      if (expr && ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        if (
          ts.isPropertyAccessExpression(expr.left) &&
          ts.isBinaryExpression(expr.right) &&
          [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(
            expr.right.operatorToken.kind,
          ) &&
          ts.isPropertyAccessExpression(expr.right.left) &&
          isLiteral(expr.right.right) &&
          expr.right.left.expression.getText(sf) === expr.left.expression.getText(sf)
        ) {
          const srcProp = expr.right.left.getText(sf)
          const rest = stmts
            .slice(idx + 1)
            .map((x) => x.getText(sf))
            .join("\n")
          const escaped = srcProp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          if (!new RegExp(`${escaped}\\s*=`).test(rest))
            states.push({
              key: `${owner.key}::derived-flag:${expr.getText(sf)}`,
              file: owner.file,
              line: lineOf(expr),
              why: "derived-flag",
              info: expr.getText(sf),
            })
        }
        if (isLiteral(expr.right) && (ts.isIdentifier(expr.left) || ts.isPropertyAccessExpression(expr.left))) {
          const lhs = expr.left.getText(sf)
          const root = lhs.split(".")[0]
          const isTracked =
            ts.isPropertyAccessExpression(expr.left) ||
            (() => {
              const sym = symbolOf(expr.left)
              return !!sym && localVars.has(sym)
            })()
          if (isTracked) {
            const prev = pendingWrites.get(lhs)
            if (prev)
              states.push({
                key: `${owner.key}::transit:${prev.text}->${expr.getText(sf)}`,
                file: owner.file,
                line: lineOf(expr),
                why: "transit",
                info: `${prev.text} -> ${expr.getText(sf)}`,
              })
            pendingWrites.set(lhs, { text: expr.getText(sf), root })
            continue
          }
        }
      }
      let hasBarrier = false
      const scanBarrier = (x: Node) => {
        if (hasBarrier) return
        if (
          ts.isCallExpression(x) ||
          ts.isNewExpression(x) ||
          ts.isAwaitExpression(x) ||
          ts.isYieldExpression(x) ||
          ts.isReturnStatement(x) ||
          ts.isThrowStatement(x) ||
          ts.isIfStatement(x) ||
          ts.isSwitchStatement(x) ||
          ts.isTryStatement(x) ||
          ts.isIterationStatement(x, false)
        ) {
          hasBarrier = true
          return
        }
        ts.forEachChild(x, scanBarrier)
      }
      scanBarrier(s)
      if (hasBarrier) {
        pendingWrites.clear()
        continue
      }
      const txt = s.getText(sf)
      for (const [k, v] of Array.from(pendingWrites.entries())) {
        if (new RegExp(`\\b${v.root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(txt)) pendingWrites.delete(k)
      }
    }
  }

  for (const v of localVars.values()) {
    if (v.reads === 0 && v.writes > 0) {
      const sf = v.node.getSourceFile()
      const line = lineOf(v.node)
      const name =
        ts.isVariableDeclaration(v.node) || ts.isPropertyDeclaration(v.node) ? v.node.name.getText(sf) : "state"
      states.push({
        key: `${v.owner.key}::write-only:${name}`,
        file: v.owner.file,
        line,
        why: "write-only",
        info: name,
      })
    }
  }
  return { states, dupSources, dupUpdates, coordScopes }
}

function equivalentTableGroups(table: Node, sf: SourceFile): string[][] {
  const pairs = (o: Node) => {
    const u = unwrapExpr(o, sf)
    if (!ts.isObjectLiteralExpression(u) || !u.properties.length) return undefined
    const map = new Map<string, Node>()
    for (const prop of u.properties) {
      if (!ts.isPropertyAssignment(prop) || ts.isComputedPropertyName(prop.name)) return undefined
      const key =
        ts.isIdentifier(prop.name) || ts.isStringLiteralLike(prop.name) ? prop.name.text : prop.name.getText(sf)
      map.set(key, prop.initializer)
    }
    return map
  }
  const rows = pairs(table)
  if (!rows || rows.size < 2) return []
  const transitions = new Map<string, [string, string, [string, string][]][]>()
  for (const [name, row] of rows) {
    const events = pairs(row)
    if (!events) return []
    const edges: [string, string, [string, string][]][] = []
    for (const [event, to] of events) {
      const spec = pairs(to)
      const target = unwrapExpr(spec?.get("target") ?? to, sf)
      if (!ts.isStringLiteralLike(target) || !rows.has(target.text)) return []
      const output = spec
        ? [...spec].filter(([k]) => k !== "target").map(([k, v]) => [k, v.getText(sf)] as [string, string])
        : []
      edges.push([event, target.text, output])
    }
    transitions.set(
      name,
      edges.sort(([a], [b]) => a.localeCompare(b)),
    )
  }
  let classes = new Map([...rows.keys()].map((name) => [name, 0]))
  for (let i = 0; i < rows.size; i++) {
    const groups = new Map<string, string[]>()
    for (const [name, edges] of transitions) {
      const key = JSON.stringify([classes.get(name), edges.map(([e, to, a]) => [e, classes.get(to), a])])
      const list = groups.get(key) ?? []
      list.push(name)
      groups.set(key, list)
    }
    if (groups.size === new Set(classes.values()).size) return [...groups.values()].filter((g) => g.length > 1)
    classes = new Map([...groups.values()].flatMap((g, j) => g.map((name) => [name, j] as const)))
  }
  return []
}

function scanDuplicateStateSources(index: FileFacts, out: StateHit[]) {
  const { file, sf, maps, sets } = index
  if (!maps.size || !sets.size) return

  const pairedAdd = new Map<string, { line: number; map: string; set: string }>()
  const pairedDel = new Map<string, { line: number; map: string; set: string }>()
  const unpairedSetAdd = new Set<string>()

  for (const n of index.blocks) {
    const mapOps = new Map<string, Set<string>>()
    const setAddOps = new Map<string, { set: string; line: number }[]>()
    const setDelOps = new Map<string, { set: string; line: number }[]>()
    for (const st of n.statements) {
      if (!ts.isExpressionStatement(st) || !ts.isCallExpression(st.expression)) continue
      const call = st.expression
      if (!ts.isPropertyAccessExpression(call.expression)) continue
      const recv = call.expression.expression.getText(sf)
      const meth = call.expression.name.text
      if (
        maps.has(recv) &&
        ((meth === "set" && call.arguments.length >= 2 && isLiteral(call.arguments[1])) ||
          (meth === "delete" && call.arguments.length === 1))
      ) {
        const k = call.arguments[0].getText(sf)
        const list = mapOps.get(k) ?? new Set<string>()
        list.add(recv)
        mapOps.set(k, list)
      }
      if (sets.has(recv) && meth === "add" && call.arguments.length === 1) {
        const k = call.arguments[0].getText(sf)
        const list = setAddOps.get(k) ?? []
        list.push({ set: recv, line: lineOf(st) })
        setAddOps.set(k, list)
      }
      if (sets.has(recv) && meth === "delete" && call.arguments.length === 1) {
        const k = call.arguments[0].getText(sf)
        const list = setDelOps.get(k) ?? []
        list.push({ set: recv, line: lineOf(st) })
        setDelOps.set(k, list)
      }
    }
    for (const [k, adds] of setAddOps) {
      const mList = mapOps.get(k)
      for (const a of adds) {
        if (!mList) {
          unpairedSetAdd.add(a.set)
          continue
        }
        for (const m of mList) pairedAdd.set(`${m}::${a.set}`, { line: a.line, map: m, set: a.set })
      }
    }
    for (const [k, dels] of setDelOps) {
      const mList = mapOps.get(k)
      if (!mList) continue
      for (const d of dels) {
        for (const m of mList) pairedDel.set(`${m}::${d.set}`, { line: d.line, map: m, set: d.set })
      }
    }
  }

  for (const [pairKey, info] of pairedAdd) {
    if (!pairedDel.has(pairKey) || unpairedSetAdd.has(info.set)) continue
    out.push({
      key: `${file}::dup-source:${pairKey}`,
      file,
      line: info.line,
      info: `${info.map} + ${info.set}`,
    })
  }
}

function scanDuplicateStateUpdates(index: FileFacts, out: StateHit[]) {
  const { file, sf } = index
  for (const n of index.scopes) {
    if (ts.isObjectLiteralExpression(n) && n.properties.length >= LIMITS.updateCallbacks) {
      const cbWrites: { name: string; props: Set<string> }[] = []
      for (const p of n.properties) {
        const fn = ts.isMethodDeclaration(p)
          ? p
          : ts.isPropertyAssignment(p) && (ts.isArrowFunction(p.initializer) || ts.isFunctionExpression(p.initializer))
            ? p.initializer
            : undefined
        if (!fn?.body) continue
        const props = index.propertyWrites.get(fn)
        if (props && props.size >= LIMITS.sharedWrites) cbWrites.push({ name: p.name?.getText(sf) ?? "cb", props })
      }
      if (cbWrites.length >= LIMITS.updateCallbacks) {
        const freq = new Map<string, number>()
        for (const cb of cbWrites) for (const pr of cb.props) freq.set(pr, (freq.get(pr) ?? 0) + 1)
        const shared = [...freq.entries()]
          .filter(([, count]) => count >= LIMITS.updateCallbacks)
          .map(([k]) => k)
          .sort()
        if (shared.length >= LIMITS.sharedWrites) {
          const names = cbWrites
            .map((c) => c.name)
            .sort()
            .join(",")
          out.push({
            key: `${file}::dup-update:${names}:${shared.join("+")}`,
            file,
            line: lineOf(n),
            info: `[${names}] 重复更新 {${shared.join(", ")}}`,
          })
        }
      }
    }
  }
}

function isStatefulLocalClassInit(
  init: Node | undefined,
  sf: SourceFile,
  statefulClasses: ReadonlySet<string>,
): boolean {
  if (!init || !statefulClasses.size) return false
  const expr = unwrapExpr(init, sf)
  if (!ts.isNewExpression(expr)) return false
  const ctor = expr.expression.getText(sf)
  return statefulClasses.has(ctor)
}

function scanCoordinationScopes(index: FileFacts, facts: StructuralFacts, out: Map<string, CoordScope>) {
  const { file, sf } = index
  const { owners, statefulClasses } = facts
  for (const n of index.scopes) {
    if (isFunction(n) && n.body && ts.isBlock(n.body)) {
      const decls = new Map<string, { durable: boolean }>()
      for (const st of n.body.statements) {
        if (!ts.isVariableStatement(st)) continue
        const isLet = !(st.declarationList.flags & ts.NodeFlags.Const)
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name)) continue
          const durable = isDurableContainerInit(d.initializer, sf)
          if (isLet || durable || isCoordInit(d.initializer, sf)) decls.set(d.name.text, { durable })
        }
      }
      if (decls.size >= 1) {
        const refFns = new Map<string, Set<Node>>()
        for (const ref of index.references.get(n)!) {
          if (!decls.has(ref.text)) continue
          let fn = ref.parent
          while (!isFunction(fn)) fn = fn.parent
          if (fn === n) continue
          const set = refFns.get(ref.text) ?? new Set<Node>()
          set.add(fn)
          refFns.set(ref.text, set)
        }
        const captured = [...refFns.entries()].filter(([, s]) => s.size >= LIMITS.capturedBy).map(([k]) => k)
        if (captured.length) {
          const key = owners.get(n)?.key ?? `${file}::scope@${lineOf(n)}`
          const containers = captured.filter((k) => decls.get(k)?.durable).length
          out.set(key, { key, file, line: lineOf(n), count: captured.length, containers, names: captured })
        }
      }
    }
    if (ts.isObjectLiteralExpression(n) && n.properties.length >= LIMITS.bagStates) {
      const bagNames: string[] = []
      let containers = 0
      let stateful = 0
      for (const prop of n.properties) {
        if (!ts.isPropertyAssignment(prop)) continue
        if (!ts.isIdentifier(prop.name) && !ts.isStringLiteralLike(prop.name)) continue
        const durable = isDurableContainerInit(prop.initializer, sf)
        const coord = isCoordInit(prop.initializer, sf)
        const instance = !coord && isStatefulLocalClassInit(prop.initializer, sf, statefulClasses)
        if (durable) containers++
        if (coord || instance) {
          stateful++
          bagNames.push(prop.name.text)
        }
      }
      if (stateful >= LIMITS.bagStates) {
        const key = `${index.owners.get(n)}::bag:${bagNames.slice(0, 3).sort().join("+")}`
        const prev = out.get(key)
        if (!prev || stateful > prev.count)
          out.set(key, { key, file, line: lineOf(n), count: stateful, containers, names: bagNames })
      }
    }
    if (ts.isClassDeclaration(n) || ts.isClassExpression(n)) {
      const mutable: string[] = []
      let containers = 0
      for (const m of n.members) {
        if (!ts.isPropertyDeclaration(m) || m.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.StaticKeyword))
          continue
        if (!ts.isIdentifier(m.name) && !ts.isPrivateIdentifier(m.name)) continue
        const isReadonly = m.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ReadonlyKeyword)
        const durable = isDurableContainerInit(m.initializer, sf)
        if (!isReadonly || durable || isCoordInit(m.initializer, sf)) {
          mutable.push(m.name.text)
          if (durable) containers++
        }
      }
      if (mutable.length) {
        const clsName = n.name?.text ?? `class@${lineOf(n)}`
        const key = `${file}::class:${clsName}`
        out.set(key, { key, file, line: lineOf(n), count: mutable.length, containers, names: mutable })
      }
    }
  }
}
