import type {
  ArrowFunction,
  Block,
  CallExpression,
  CatchClause,
  FunctionDeclaration,
  FunctionExpression,
  FunctionLikeDeclaration,
  Identifier,
  Node,
  SourceFile,
  Symbol,
  Type,
} from "typescript"
import {
  isLiteral,
  unwrap,
  type FileFacts,
  type FunctionNode,
  type StructuralFacts,
  type SymbolFacts,
} from "../analysis/facts"
import type { callGraph } from "../analysis/graph"
import { lineOf, ts } from "../analysis/source"
import { isFunction } from "../core/identity"
import { LIMITS } from "../core/policy"

export function failureRecovery(facts: SymbolFacts) {
  const { origin, reference, returnsSuccess } = facts
  function matchFailure(value: Node | undefined, seen = new Set<Node>()): Node | undefined {
    const node = unwrap(value)
    if (!node || seen.has(node)) return undefined
    const visited = new Set(seen).add(node)
    if (ts.isObjectLiteralExpression(node)) {
      for (const prop of node.properties) {
        const key =
          prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteralLike(prop.name)) ? prop.name.text : undefined
        if (key !== "onFailure") continue
        if (ts.isPropertyAssignment(prop)) return prop.initializer
        if (ts.isMethodDeclaration(prop)) return prop
        if (ts.isShorthandPropertyAssignment(prop)) return prop.name
      }
      return undefined
    }
    const ref = reference(node, visited)
    return ref && !Array.isArray(ref) ? matchFailure(ref, visited) : undefined
  }

  return (node: CallExpression | CatchClause, hit: (rule: string, node: Node) => void, name?: string) => {
    if (ts.isCatchClause(node)) {
      if (!node.block.statements.length || isLogOnlyBlock(node.block, node.getSourceFile())) hit("swallow", node)
      if (returnsSuccess(node.block)) hit("fallback", node)
      return
    }
    if (
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "catch" &&
      emptyCallback(node.arguments[0], origin)
    )
      hit("swallow", node)
    if (
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "then" &&
      node.arguments.length >= 2 &&
      emptyCallback(node.arguments[1], origin)
    )
      hit("swallow", node)
    if (/^effect\/Effect\/catch\w*$/.test(name ?? "") && emptyEffectCallback(node.arguments[0], origin))
      hit("swallow", node)
    const matchKind = name?.match(/^effect\/Effect\/match(Cause)?(Effect)?$/)
    if (
      name === "effect/Effect/orElseSucceed" ||
      (/^effect\/Effect\/(catch\w*|orElse\w*)$/.test(name ?? "") && returnsSuccess(node.arguments.at(-1), true)) ||
      (matchKind && returnsSuccess(matchFailure(node.arguments.at(-1)), !!matchKind[2])) ||
      (ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "catch" &&
        returnsSuccess(node.arguments[0])) ||
      (ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "then" &&
        node.arguments.length >= 2 &&
        isValueConsumed(node) &&
        returnsSuccess(node.arguments[1]))
    )
      hit("fallback", node)
  }
}

function emptyCallback(node: Node | undefined, origin: (node: Node | undefined) => string[] | undefined) {
  if (!node || (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node))) return false
  if (ts.isBlock(node.body)) return node.body.statements.length === 0
  return (
    node.body.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isVoidExpression(node.body) && ts.isNumericLiteral(node.body.expression)) ||
    (ts.isIdentifier(node.body) && origin(node.body)?.join("/") === "global/undefined")
  )
}

function emptyEffectCallback(node: Node | undefined, origin: (node: Node | undefined) => string[] | undefined) {
  if (!node || !ts.isArrowFunction(node) || node.parameters.length) return false
  const body = ts.isCallExpression(node.body) ? node.body.expression : node.body
  return /^effect\/Effect\/(void|succeed)$/.test(origin(body)?.join("/") ?? "")
}

function isValueConsumed(node: Node) {
  let cur: Node = node
  while (cur.parent && (ts.isParenthesizedExpression(cur.parent) || ts.isAwaitExpression(cur.parent))) cur = cur.parent
  return !!cur.parent && !ts.isExpressionStatement(cur.parent) && !ts.isVoidExpression(cur.parent)
}

function isLogOnlyBlock(block: Block, source: SourceFile) {
  if (!block.statements.length) return false
  return block.statements.every((stmt) => {
    if (!ts.isExpressionStatement(stmt)) return false
    let expr: Node = stmt.expression
    while (ts.isParenthesizedExpression(expr) || ts.isVoidExpression(expr) || ts.isAwaitExpression(expr))
      expr = expr.expression
    if (!ts.isCallExpression(expr) || !ts.isPropertyAccessExpression(expr.expression)) return false
    const obj = expr.expression.expression.getText(source)
    const method = expr.expression.name.text
    if (obj === "console") return true
    if (/(^|\.)(log|logger)$/i.test(obj) && /^(log|info|warn|error|debug|trace)$/.test(method)) return true
    return obj === "Effect" && /^log(Fatal|Error|Warning|Info|Debug|Trace)?$/.test(method)
  })
}

export function findPrivateWrappers(source: SourceFile): Node[] {
  const decls = new Map<string, { decl: Node; fn: FunctionDeclaration | ArrowFunction | FunctionExpression }>()
  for (const st of source.statements) {
    if (ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    if (ts.isFunctionDeclaration(st) && st.name && st.body) decls.set(st.name.text, { decl: st, fn: st })
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (
          ts.isIdentifier(d.name) &&
          d.initializer &&
          (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))
        )
          decls.set(d.name.text, { decl: d, fn: d.initializer })
      }
    }
  }
  if (!decls.size) return []
  const refs = new Map<string, Identifier[]>()
  const walk = (n: Node) => {
    if (ts.isIdentifier(n) && decls.has(n.text)) {
      const list = refs.get(n.text) ?? []
      list.push(n)
      refs.set(n.text, list)
    }
    ts.forEachChild(n, walk)
  }
  walk(source)
  const out: Node[] = []
  for (const [name, { decl, fn }] of decls) {
    if (!fn.body) continue
    let body: Node | undefined
    if (!ts.isBlock(fn.body)) body = fn.body
    else if (fn.body.statements.length === 1) {
      const only = fn.body.statements[0]
      if (ts.isReturnStatement(only)) body = only.expression
      if (ts.isExpressionStatement(only)) body = only.expression
    }
    const expr = unwrap(body)
    if (!expr || !ts.isCallExpression(expr)) continue
    if (!ts.isIdentifier(expr.expression) && !ts.isPropertyAccessExpression(expr.expression)) continue
    if (fn.parameters.length !== expr.arguments.length) continue
    const verbatim = fn.parameters.every((p, i) => {
      const arg = expr.arguments[i]
      return (
        !p.initializer &&
        !p.dotDotDotToken &&
        ts.isIdentifier(p.name) &&
        ts.isIdentifier(arg) &&
        p.name.text === arg.text
      )
    })
    if (!verbatim) continue
    if (
      ts.isIdentifier(expr.expression) &&
      fn.parameters.some((p) => ts.isIdentifier(p.name) && p.name.text === expr.expression.getText(source))
    )
      continue
    const uses = (refs.get(name) ?? []).filter((r) => {
      if (
        r.parent === decl &&
        ((ts.isFunctionDeclaration(decl) && decl.name === r) || (ts.isVariableDeclaration(decl) && decl.name === r))
      )
        return false
      if (ts.isPropertyAccessExpression(r.parent) && r.parent.name === r) return false
      if (ts.isPropertyAssignment(r.parent) && r.parent.name === r) return false
      if (ts.isTypeReferenceNode(r.parent)) return false
      return true
    })
    if (uses.length > 0 && uses.every((r) => ts.isCallExpression(r.parent) && r.parent.expression === r)) out.push(decl)
  }
  return out
}

type FlowItem = { key: string; file: string; line: number; info: string }
type LocalDto = FlowItem & { depth: number }
type Graph = ReturnType<typeof callGraph>

export function flowRules(facts: StructuralFacts, graph: Graph) {
  const localDtos: LocalDto[] = []
  const passThroughs: FlowItem[] = []
  const unusedOpts: FlowItem[] = []
  const uselessTypes: FlowItem[] = []
  for (const file of facts.sources) {
    if (!facts.scope.has(file.file)) continue
    scanLocalDtos(file, localDtos)
    scanUnusedLocalOptions(file, facts.types, unusedOpts)
    scanUselessTypes(file, uselessTypes)
  }
  scanPassThroughs(facts, graph.callee, passThroughs)
  return {
    localDtos,
    passThroughs,
    unusedOpts,
    uselessTypes,
    chains: dtoChains(graph),
    relays: collectRelayChains(graph),
  }
}

function isControlType(type: Type): boolean {
  if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never)) return false
  if (type.flags & ts.TypeFlags.BooleanLike) return true
  if (type.isUnion()) {
    const members = type.types.filter((t) => !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)))
    if (!members.length) return false
    if (members.every((t) => !!(t.flags & ts.TypeFlags.BooleanLike))) return true
    if (
      members.length >= 2 &&
      members.length <= LIMITS.controlVariants &&
      members.every((t) => !!(t.flags & (ts.TypeFlags.StringLiteral | ts.TypeFlags.BooleanLiteral)))
    )
      return true
  }
  return false
}

function scanLocalDtos(index: FileFacts, out: LocalDto[]) {
  const { sf, file } = index
  for (const node of index.functions) {
    if (!node.body || !ts.isBlock(node.body)) continue
    const nextOwner = index.owners.get(node)!
    const uses = new Map<string, number>()
    for (const ref of index.references.get(node)!) {
      if (!ts.isVariableDeclaration(ref.parent) || ref.parent.name !== ref)
        uses.set(ref.text, (uses.get(ref.text) ?? 0) + 1)
    }
    const chain = new Map<string, string[]>()
    for (const statement of node.body.statements) {
      if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue
      for (const d of statement.declarationList.declarations) {
        if (
          !d.initializer ||
          !ts.isIdentifier(d.name) ||
          uses.get(d.name.text) !== 1 ||
          !ts.isObjectLiteralExpression(d.initializer) ||
          !d.initializer.properties.length
        )
          continue
        const sources = d.initializer.properties.map((p) => {
          if (
            ts.isPropertyAssignment(p) &&
            !ts.isComputedPropertyName(p.name) &&
            ts.isPropertyAccessExpression(p.initializer)
          )
            return p.initializer.expression.getText(sf)
          if (ts.isSpreadAssignment(p)) return p.expression.getText(sf)
          return undefined
        })
        if (!sources[0] || !sources.every((s) => s === sources[0]) || !/^[a-z_$]\w*$/i.test(sources[0])) continue
        const seq = [...(chain.get(sources[0]) ?? [sources[0]]), d.name.text]
        chain.set(d.name.text, seq)
        if (seq.length > LIMITS.dtoLayers)
          out.push({
            key: `${nextOwner}::local-dto:${seq.join("->")}`,
            file,
            line: lineOf(d),
            depth: seq.length - 1,
            info: seq.join(" -> "),
          })
      }
    }
  }
}

function scanPassThroughs(facts: StructuralFacts, resolveCallee: Graph["callee"], out: FlowItem[]) {
  const { types, scope } = facts
  type ParamFlow = {
    fn: FunctionLikeDeclaration
    file: string
    line: number
    paramIndex: number
    paramName: string
    propName?: string
    forwards: { callee: FunctionLikeDeclaration; argIndex: number; propName?: string }[]
  }
  const flows: ParamFlow[] = []
  const inspectDirect = (
    fn: FunctionLikeDeclaration,
    index: FileFacts,
    paramIndex: number,
    paramSym: Symbol,
    paramName: string,
    propName?: string,
  ) => {
    const forwards: ParamFlow["forwards"] = []
    for (const x of index.references.get(fn)!) {
      if (facts.referenceSymbol(x) !== paramSym) continue
      if ((ts.isParameter(x.parent) || ts.isBindingElement(x.parent)) && x.parent.name === x) continue
      const par = x.parent
      if (ts.isCallExpression(par)) {
        const idx = par.arguments.indexOf(x)
        const callee = resolveCallee(par)
        if (idx >= 0 && callee && callee !== fn) {
          forwards.push({ callee, argIndex: idx })
          continue
        }
      }
      if (ts.isShorthandPropertyAssignment(par) || (ts.isPropertyAssignment(par) && par.initializer === x)) {
        const obj = par.parent
        if (ts.isObjectLiteralExpression(obj) && obj.parent && ts.isCallExpression(obj.parent)) {
          const idx = obj.parent.arguments.indexOf(obj)
          const callee = resolveCallee(obj.parent)
          const key = ts.isIdentifier(par.name) ? par.name.text : undefined
          if (idx >= 0 && callee && callee !== fn && key) {
            forwards.push({ callee, argIndex: idx, propName: key })
            continue
          }
        }
      }
      return
    }
    if (forwards.length)
      flows.push({ fn, file: index.file, line: lineOf(fn), paramIndex, paramName, propName, forwards })
  }

  const inspectOptionsObject = (
    fn: FunctionLikeDeclaration,
    index: FileFacts,
    paramIndex: number,
    paramSym: Symbol,
    paramName: string,
    controlProps: string[],
    smallBag: boolean,
  ) => {
    const propForwards = new Map<string, ParamFlow["forwards"]>()
    const propOther = new Set<string>()
    const wholeForwards: { callee: FunctionLikeDeclaration; argIndex: number }[] = []
    let wholeOther = false
    for (const x of index.references.get(fn)!) {
      if (types.getSymbolAtLocation(x) !== paramSym) continue
      if (ts.isParameter(x.parent) && x.parent.name === x) continue
      const par = x.parent
      if (ts.isPropertyAccessExpression(par) && par.expression === x) {
        const key = par.name.text
        if (!controlProps.includes(key)) continue
        const grand = par.parent
        if (ts.isCallExpression(grand)) {
          const idx = grand.arguments.indexOf(par)
          const callee = resolveCallee(grand)
          if (idx >= 0 && callee && callee !== fn) {
            const list = propForwards.get(key) ?? []
            list.push({ callee, argIndex: idx })
            propForwards.set(key, list)
            continue
          }
        }
        if (ts.isPropertyAssignment(grand) && grand.initializer === par) {
          const obj = grand.parent
          if (ts.isObjectLiteralExpression(obj) && obj.parent && ts.isCallExpression(obj.parent)) {
            const idx = obj.parent.arguments.indexOf(obj)
            const callee = resolveCallee(obj.parent)
            const outKey = ts.isIdentifier(grand.name) ? grand.name.text : undefined
            if (idx >= 0 && callee && callee !== fn && outKey) {
              const list = propForwards.get(key) ?? []
              list.push({ callee, argIndex: idx, propName: outKey })
              propForwards.set(key, list)
              continue
            }
          }
        }
        propOther.add(key)
        continue
      }
      if (ts.isCallExpression(par)) {
        const idx = par.arguments.indexOf(x)
        const callee = resolveCallee(par)
        if (idx >= 0 && callee && callee !== fn) {
          wholeForwards.push({ callee, argIndex: idx })
          continue
        }
      }
      if (
        ts.isSpreadAssignment(par) &&
        par.parent &&
        ts.isObjectLiteralExpression(par.parent) &&
        par.parent.parent &&
        ts.isCallExpression(par.parent.parent)
      ) {
        const idx = par.parent.parent.arguments.indexOf(par.parent)
        const callee = resolveCallee(par.parent.parent)
        if (idx >= 0 && callee && callee !== fn) {
          wholeForwards.push({ callee, argIndex: idx })
          continue
        }
      }
      wholeOther = true
    }
    const line = lineOf(fn)
    for (const key of controlProps) {
      if (propOther.has(key)) continue
      const direct = propForwards.get(key) ?? []
      const viaWhole =
        smallBag && !wholeOther
          ? wholeForwards
              .filter(({ callee, argIndex }) => {
                const targetParam = callee.parameters[argIndex]
                if (!targetParam) return false
                const tType = types.getTypeAtLocation(targetParam)
                return !!tType.getProperty(key)
              })
              .map(({ callee, argIndex }) => ({ callee, argIndex, propName: key }))
          : []
      const all = [...direct, ...viaWhole]
      if (!all.length) continue
      flows.push({
        fn,
        file: index.file,
        line,
        paramIndex,
        paramName: `${paramName}.${key}`,
        propName: key,
        forwards: all,
      })
    }
  }

  for (const index of facts.sources) {
    for (const n of index.functions) {
      for (let pi = 0; pi < n.parameters.length; pi++) {
        const p = n.parameters[pi]
        const pType = types.getTypeAtLocation(p)
        if (ts.isIdentifier(p.name)) {
          const sym = types.getSymbolAtLocation(p.name)
          if (!sym) continue
          if (isControlType(pType)) {
            inspectDirect(n, index, pi, sym, p.name.text)
            continue
          }
          const props = pType.getProperties()
          if (props.length > 0 && props.length <= LIMITS.optionFields) {
            const controlProps = props
              .filter((prop) => isControlType(types.getTypeOfSymbolAtLocation(prop, p)))
              .map((prop) => prop.name)
            if (controlProps.length)
              inspectOptionsObject(n, index, pi, sym, p.name.text, controlProps, props.length <= LIMITS.smallOptions)
          }
          continue
        }
        if (ts.isObjectBindingPattern(p.name)) {
          for (const el of p.name.elements) {
            if (!ts.isIdentifier(el.name)) continue
            const propKey = el.propertyName && ts.isIdentifier(el.propertyName) ? el.propertyName.text : el.name.text
            const propSym = pType.getProperty(propKey)
            const elType = propSym ? types.getTypeOfSymbolAtLocation(propSym, el) : types.getTypeAtLocation(el)
            if (!isControlType(elType)) continue
            const sym = types.getSymbolAtLocation(el.name)
            if (sym) inspectDirect(n, index, pi, sym, el.name.text, propKey)
          }
        }
      }
    }
  }

  const parameters = new Map<FunctionLikeDeclaration, Map<string, ParamFlow>>()
  for (const flow of flows) {
    const byKey = parameters.get(flow.fn) ?? new Map<string, ParamFlow>()
    byKey.set(`${flow.paramIndex}:${flow.propName ?? ""}`, flow)
    parameters.set(flow.fn, byKey)
  }
  for (const flow of flows) {
    if (!scope.has(flow.file)) continue
    for (const forward of flow.forwards) {
      const next = parameters.get(forward.callee)?.get(`${forward.argIndex}:${forward.propName ?? ""}`)
      if (!next) continue
      out.push({
        key: `${flow.file}::passthrough:${flow.paramName}->${next.paramName}`,
        file: flow.file,
        line: flow.line,
        info: `${flow.paramName} -> ${next.paramName}`,
      })
    }
  }
}

function scanUnusedLocalOptions(index: FileFacts, types: StructuralFacts["types"], out: FlowItem[]) {
  const { sf, file } = index
  const locals = new Map<Symbol, { decl: FunctionLikeDeclaration; name: string }>()
  for (const st of sf.statements) {
    if (ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    if (ts.isFunctionDeclaration(st) && st.name && st.body) {
      const sym = types.getSymbolAtLocation(st.name)
      if (sym) locals.set(sym, { decl: st, name: st.name.text })
    }
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && isFunction(d.initializer) && d.initializer.body) {
          const sym = types.getSymbolAtLocation(d.name)
          if (sym) locals.set(sym, { decl: d.initializer, name: d.name.text })
        }
      }
    }
  }
  if (!locals.size) return
  const calls = new Map<Symbol, CallExpression[]>()
  const escaped = new Set<Symbol>()
  for (const n of index.identifiers) {
    const sym = types.getSymbolAtLocation(n)
    if (!sym || !locals.has(sym)) continue
    const decl = locals.get(sym)!.decl
    if (ts.isFunctionDeclaration(decl) && decl.name === n) continue
    if (ts.isVariableDeclaration(n.parent) && n.parent.name === n) continue
    if (!ts.isCallExpression(n.parent) || n.parent.expression !== n) {
      escaped.add(sym)
      continue
    }
    const list = calls.get(sym) ?? []
    list.push(n.parent)
    calls.set(sym, list)
  }
  for (const [sym, { decl, name }] of locals) {
    if (escaped.has(sym)) continue
    const list = calls.get(sym) ?? []
    if (!list.length) continue
    for (let pi = 0; pi < decl.parameters.length; pi++) {
      const p = decl.parameters[pi]
      if (!p.questionToken || !ts.isIdentifier(p.name)) continue
      const args = list.map((c) => c.arguments[pi])
      if (args.some((a) => a && ts.isSpreadElement(a))) continue
      const provided = args.filter((a) => a !== undefined && !(ts.isIdentifier(a) && a.text === "undefined"))
      if (provided.length === 0) {
        out.push({
          key: `${file}::unused-opt:${name}:${p.name.text}`,
          file,
          line: lineOf(p),
          info: `${name}(..., ${p.name.text}?)`,
        })
        continue
      }
      if (list.length >= LIMITS.constantCalls && provided.length === list.length) {
        const lits = provided.map((a) => (a && isLiteral(a) ? a.getText(sf) : undefined))
        if (lits[0] && lits.every((v) => v === lits[0]))
          out.push({
            key: `${file}::const-opt:${name}:${p.name.text}:${lits[0]}`,
            file,
            line: lineOf(p),
            info: `${name}(..., ${p.name.text}=${lits[0]})`,
          })
      }
    }
  }
}

function scanUselessTypes(index: FileFacts, out: FlowItem[]) {
  const { sf, file } = index
  const singleWrappers: { name: string; line: number }[] = []
  const localUnions: { name: string; line: number; members: string[] }[] = []
  const exportedTypeRefs = new Set<string>()

  const collectTypeNames = (node: Node) => {
    if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) exportedTypeRefs.add(node.typeName.text)
    ts.forEachChild(node, collectTypeNames)
  }

  for (const st of sf.statements) {
    const isExported =
      ts.canHaveModifiers(st) && !!ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    if (isExported) {
      if (ts.isFunctionDeclaration(st)) {
        for (const p of st.parameters) if (p.type) collectTypeNames(p.type)
        if (st.type) collectTypeNames(st.type)
        continue
      }
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          if (d.type) collectTypeNames(d.type)
          if (d.initializer && isFunction(d.initializer)) {
            for (const p of d.initializer.parameters) if (p.type) collectTypeNames(p.type)
            if (d.initializer.type) collectTypeNames(d.initializer.type)
          }
        }
        continue
      }
      if (ts.isClassDeclaration(st)) {
        for (const m of st.members) {
          if (ts.isPropertyDeclaration(m) && m.type) collectTypeNames(m.type)
          if (isFunction(m)) {
            for (const p of m.parameters) if (p.type) collectTypeNames(p.type)
            if (m.type) collectTypeNames(m.type)
          }
        }
        continue
      }
      collectTypeNames(st)
      continue
    }
    if (ts.isTypeAliasDeclaration(st)) {
      if (ts.isTypeLiteralNode(st.type) && st.type.members.length === 1) {
        const only = st.type.members[0]
        if (
          ts.isPropertySignature(only) &&
          ts.isIdentifier(only.name) &&
          !only.questionToken &&
          only.type &&
          !ts.isFunctionTypeNode(only.type)
        )
          singleWrappers.push({ name: st.name.text, line: lineOf(st) })
      }
      if (ts.isUnionTypeNode(st.type) && st.type.types.length >= 2 && st.type.types.length <= LIMITS.controlVariants) {
        const lits = st.type.types.map((t) =>
          ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal) ? t.literal.text : undefined,
        )
        if (lits.every((v): v is string => v !== undefined))
          localUnions.push({ name: st.name.text, line: lineOf(st), members: lits })
      }
    }
    if (ts.isInterfaceDeclaration(st) && !st.heritageClauses?.length && st.members.length === 1) {
      const only = st.members[0]
      if (
        ts.isPropertySignature(only) &&
        ts.isIdentifier(only.name) &&
        !only.questionToken &&
        only.type &&
        !ts.isFunctionTypeNode(only.type)
      )
        singleWrappers.push({ name: st.name.text, line: lineOf(st) })
    }
  }

  const wrapperNames = new Set(singleWrappers.map((w) => w.name))
  const usedWrappers = new Set<string>()
  const testedLiterals = new Set<string>()
  const assignedLiterals = new Set<string>()

  for (const n of index.typeUses) {
    if (ts.isTypeReferenceNode(n) && ts.isIdentifier(n.typeName) && wrapperNames.has(n.typeName.text)) {
      if (n.parent && (ts.isParameter(n.parent) || isFunction(n.parent))) usedWrappers.add(n.typeName.text)
    }
    if (ts.isStringLiteral(n)) {
      const val = n.text
      const par = n.parent
      const inComparison =
        (par &&
          ts.isBinaryExpression(par) &&
          [
            ts.SyntaxKind.EqualsEqualsEqualsToken,
            ts.SyntaxKind.ExclamationEqualsEqualsToken,
            ts.SyntaxKind.EqualsEqualsToken,
            ts.SyntaxKind.ExclamationEqualsToken,
          ].includes(par.operatorToken.kind)) ||
        (par && ts.isCaseClause(par)) ||
        (par && ts.isPropertyAssignment(par) && par.name === n) ||
        (par &&
          ts.isCallExpression(par) &&
          ts.isPropertyAccessExpression(par.expression) &&
          par.expression.name.text === "includes")
      if (inComparison) testedLiterals.add(val)
      if (!inComparison && (!par || !ts.isLiteralTypeNode(par))) assignedLiterals.add(val)
    }
    if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name)) testedLiterals.add(n.name.text)
  }

  const internalWrappers = singleWrappers.filter((w) => usedWrappers.has(w.name) && !exportedTypeRefs.has(w.name))
  if (internalWrappers.length >= LIMITS.wrapperTypes) {
    const names = internalWrappers.map((w) => w.name).join(", ")
    out.push({
      key: `${file}::wrapper-types:${names}`,
      file,
      line: internalWrappers[0].line,
      info: `内部单属性包装类型链（${names}）`,
    })
  }

  for (const u of localUnions) {
    if (exportedTypeRefs.has(u.name)) continue
    const constructed = u.members.filter((m) => assignedLiterals.has(m))
    if (!constructed.length) continue
    const tested = u.members.filter((m) => testedLiterals.has(m))
    if (tested.length < u.members.length - 1) {
      const dead = constructed.filter((m) => !testedLiterals.has(m))
      if (dead.length)
        out.push({
          key: `${file}::dead-union:${u.name}:${dead.join(",")}`,
          file,
          line: u.line,
          info: `内部状态联合 ${u.name} 存在未分派变体：${dead.join(", ")}`,
        })
    }
  }
}

function dtoChains(snap: Graph) {
  const mapping = new Map(snap.flows)
  const list: { key: string; file: string; line: number; names: string }[] = []
  for (const [a, b] of snap.flows) {
    const start = snap.nodes.get(a)
    const next = snap.nodes.get(b)
    if (!start || !next) continue
    const chain = new Set([a])
    for (let x: string | undefined = b; x && !chain.has(x) && snap.nodes.get(x)?.dto; x = mapping.get(x)) chain.add(x)
    if (chain.size < LIMITS.dtoLayers) continue
    const names = [...chain].map((k) => snap.nodes.get(k)?.name).join("->")
    list.push({ key: `${start.key}::dto-chain:${names}`, file: start.file, line: start.line, names })
  }
  return list
}

function collectRelayChains(snap: Graph) {
  const chains = new Map<string, { file: string; line: number; chain: string; target: string; files: Set<string> }>()
  for (const start of snap.nodes.values()) {
    if (!start.relay || start.boundary) continue
    const isStartOfChain = [...start.in].every((callerKey) => !snap.nodes.get(callerKey)?.relay)
    if (!isStartOfChain) continue
    const seq: FunctionNode[] = []
    const visited = new Set<string>()
    let cur: FunctionNode | undefined = start
    while (cur && cur.relay && !cur.boundary && !visited.has(cur.key)) {
      visited.add(cur.key)
      seq.push(cur)
      const nextKey: string | undefined = cur.relay.targetKey
      cur = nextKey ? snap.nodes.get(nextKey) : undefined
    }
    if (seq.length < LIMITS.relayLayers) continue
    const last = seq.at(-1)!
    const target = last.relay?.sinkName ?? "target"
    const chainStr = seq.map((x) => x.name).join("->")
    const id = `${start.key}::relay:${chainStr}->${target}`
    chains.set(id, {
      file: start.file,
      line: start.line,
      chain: chainStr,
      target,
      files: new Set(seq.map((x) => x.file)),
    })
  }
  return chains
}
