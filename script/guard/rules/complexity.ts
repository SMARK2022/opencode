import type {
  ArrowFunction,
  CallExpression,
  ClassDeclaration,
  ClassExpression,
  FunctionDeclaration,
  FunctionExpression,
  Node,
  SourceFile,
} from "typescript"
import { isDecision, unwrap, type FunctionNode } from "../analysis/facts"
import { maxAddedDepth, ownedClosure } from "../analysis/graph"
import { lineOf, ts } from "../analysis/source"
import { identify, functionIdentity, isFunction, type Finding } from "../core/identity"
import { LIMITS } from "../core/policy"

export type Shape = {
  "cc-excess": number
  "depth-excess": number
  "await-in-loop": number
  "poll-loop": number
}

export function measure(sf: SourceFile) {
  const fileName = sf.fileName
  const counts: Shape = { "cc-excess": 0, "depth-excess": 0, "await-in-loop": 0, "poll-loop": 0 }
  const findings: Finding[] = []
  const functions: { identity: string; implementation: string }[] = []
  const names = new Map<string, number>()
  const at = (rule: keyof Shape, n: Node) => {
    const hit = identify(n)
    findings.push({ ...hit, rule, file: fileName, value: 1 })
  }

  const isLoop = (node: Node) => ts.isIterationStatement(node, false)
  const isForAwait = (n: Node) => ts.isForOfStatement(n) && !!n.awaitModifier
  const isNest = (n: Node) =>
    isLoop(n) || ts.isIfStatement(n) || ts.isTryStatement(n) || ts.isSwitchStatement(n) || ts.isCatchClause(n)

  function measureFunction(root: Node, owner = "", initialEffectLoop = false) {
    const identity = functionIdentity(root, owner, names)
    functions.push({ identity, implementation: identify(root).identity })
    const yieldedEffects = root !== sf ? findYieldedLocalEffects(root) : new Set<Node>()
    let cc = 1
    let maxDepth = 0
    const walk = (
      n: Node,
      depth: number,
      syncLoop: boolean,
      anyLoop: boolean,
      effectLoop: boolean,
      foldDepth = true,
    ) => {
      if (n !== root && isFunction(n)) {
        if (root !== sf && (isIIFE(n) || isYieldedEffectInline(n) || yieldedEffects.has(n))) {
          ts.forEachChild(n, (c) => walk(c, depth, syncLoop, anyLoop, effectLoop, foldDepth))
          return
        }
        if (root !== sf && isInlineCallback(n, !foldDepth)) {
          ts.forEachChild(n, (c) => walk(c, depth, syncLoop, anyLoop, effectLoop, false))
          return
        }
        return measureFunction(n, identity, effectLoop && isEffectBody(n))
      }
      if (isDecision(n)) cc++
      if (ts.isAwaitExpression(n) && syncLoop) {
        counts["await-in-loop"]++
        at("await-in-loop", n)
      }
      if (ts.isAwaitExpression(n) && anyLoop && /\b(sleep|setTimeout|Bun\.sleep)\b/.test(n.expression.getText(sf))) {
        counts["poll-loop"]++
        at("poll-loop", n)
      }
      if (
        ts.isYieldExpression(n) &&
        (anyLoop || effectLoop) &&
        n.expression &&
        /Effect\.sleep\(/.test(n.expression.getText(sf))
      ) {
        counts["poll-loop"]++
        at("poll-loop", n)
      }
      const d = foldDepth && isNest(n) ? depth + 1 : depth
      if (foldDepth && d > maxDepth) maxDepth = d
      const nextEffectLoop = effectLoop || isEffectRepeat(n)
      const nextSyncLoop = syncLoop || (isLoop(n) && !isForAwait(n))
      const nextAnyLoop = anyLoop || isLoop(n)
      ts.forEachChild(n, (c) => walk(c, d, nextSyncLoop, nextAnyLoop, nextEffectLoop, foldDepth))
    }
    ts.forEachChild(root, (c) => walk(c, 0, false, false, initialEffectLoop))
    const line = root === sf ? 1 : lineOf(root, sf)
    if (cc > LIMITS.cc) {
      counts["cc-excess"] += cc - LIMITS.cc
      findings.push({
        rule: "cc-excess",
        file: fileName,
        line,
        identity,
        value: cc - LIMITS.cc,
      })
    }
    if (maxDepth > LIMITS.depth) {
      counts["depth-excess"] += maxDepth - LIMITS.depth
      findings.push({
        rule: "depth-excess",
        file: fileName,
        line,
        identity,
        value: maxDepth - LIMITS.depth,
      })
    }
  }

  measureFunction(sf)
  return { counts, findings, functions }
}

function unwrapParen(node: Node): Node {
  let current = node
  while (ts.isParenthesizedExpression(current)) current = current.expression
  return current
}

function effectMember(node: Node): string | undefined {
  const expr = unwrapParen(node)
  if (ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression) && expr.expression.text === "Effect")
    return expr.name.text
  return undefined
}

function isRepeatStage(arg: Node) {
  const name = effectMember(ts.isCallExpression(arg) ? arg.expression : arg)
  return name === "forever" || name === "repeat"
}

function isEffectRepeat(node: Node) {
  if (!ts.isCallExpression(node)) return false
  const direct = effectMember(node.expression)
  if (direct === "forever" || direct === "repeat") return true
  const piped =
    (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "pipe") ||
    (ts.isIdentifier(node.expression) && node.expression.text === "pipe")
  return piped && node.arguments.some(isRepeatStage)
}

function isEffectBody(node: Node) {
  const parent = node.parent
  if (!parent || !ts.isCallExpression(parent) || !parent.arguments.some((arg) => arg === node)) return false
  const name = effectMember(parent.expression)
  return !!name && ["gen", "suspend", "flatMap", "andThen", "tap"].includes(name)
}

function isIIFE(node: Node) {
  let parent = node.parent
  while (parent && ts.isParenthesizedExpression(parent)) parent = parent.parent
  return !!parent && ts.isCallExpression(parent) && unwrapParen(parent.expression) === node
}

function isYieldedEffectInline(node: Node) {
  const call = node.parent
  if (!call || !ts.isCallExpression(call) || !call.arguments.some((arg) => arg === node)) return false
  const name = effectMember(call.expression)
  if (name !== "gen" && name !== "suspend") return false
  let current: Node = call
  while (current.parent) {
    if (ts.isParenthesizedExpression(current.parent)) {
      current = current.parent
      continue
    }
    if (
      ts.isPropertyAccessExpression(current.parent) &&
      current.parent.expression === current &&
      current.parent.name.text === "pipe" &&
      current.parent.parent &&
      ts.isCallExpression(current.parent.parent) &&
      current.parent.parent.expression === current.parent
    ) {
      current = current.parent.parent
      continue
    }
    if (
      ts.isCallExpression(current.parent) &&
      current.parent.arguments[0] === current &&
      ((ts.isIdentifier(current.parent.expression) && current.parent.expression.text === "pipe") ||
        effectMember(current.parent.expression) === "pipe")
    ) {
      current = current.parent
      continue
    }
    return ts.isYieldExpression(current.parent) && current.parent.expression === current
  }
  return false
}

const REGISTRATION_CALLEE =
  /^(?:addEventListener|removeEventListener|on|once|off|subscribe|listen|watch|register|use|get|post|put|patch|delete|route|handle|define|onCleanup|onMount|addObserver|createEffect|createMemo|createResource|createRenderEffect|createComputed|describe|it|test|beforeEach|afterEach|beforeAll|afterAll)$/
const FACTORY_OWNER = /^(?:Layer|InstanceState|Context|ServiceMap)$/
const STANDALONE_EFFECT = new Set(["gen", "suspend", "fn", "fnUntraced"])

function unwrapParentArg(node: Node): Node {
  let cur = node
  while (
    cur.parent &&
    (ts.isParenthesizedExpression(cur.parent) ||
      ts.isAsExpression(cur.parent) ||
      ts.isTypeAssertionExpression(cur.parent) ||
      ts.isNonNullExpression(cur.parent))
  ) {
    cur = cur.parent
  }
  return cur
}

function isCallArg(node: Node): CallExpression | undefined {
  const cur = unwrapParentArg(node)
  if (!cur.parent || !ts.isCallExpression(cur.parent)) return undefined
  return cur.parent.arguments.some((arg) => arg === cur) ? cur.parent : undefined
}

function calleeParts(call: CallExpression): { owner?: string; name?: string } {
  const expr = unwrapParen(call.expression)
  if (ts.isIdentifier(expr)) return { name: expr.text }
  if (ts.isPropertyAccessExpression(expr)) {
    const owner = ts.isIdentifier(expr.expression) ? expr.expression.text : undefined
    return { owner, name: expr.name.text }
  }
  if (ts.isCallExpression(expr)) return calleeParts(expr)
  return {}
}

function isInlineControlFlowSite(node: Node, insideFolded: boolean): boolean {
  if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return false
  if (ts.isFunctionExpression(node) && node.name) return false
  let call = isCallArg(node)
  if (!call) return false
  const first = calleeParts(call)
  if (first.owner === "Effect" && first.name && STANDALONE_EFFECT.has(first.name)) {
    const outer = isCallArg(call)
    if (!outer) return insideFolded
    call = outer
  }
  const site = calleeParts(call)
  if (site.owner && FACTORY_OWNER.test(site.owner)) return false
  if (site.name && REGISTRATION_CALLEE.test(site.name)) return false
  return true
}

function isInlineCallback(node: Node, insideFolded: boolean) {
  if (!isInlineControlFlowSite(node, insideFolded)) return false
  if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node)) return false
  let decisions = 0
  const count = (x: Node) => {
    if (decisions >= 3) return
    if (x !== node && isFunction(x)) {
      if (isInlineControlFlowSite(x, true)) ts.forEachChild(x, count)
      return
    }
    if (
      ts.isIfStatement(x) ||
      ts.isConditionalExpression(x) ||
      ts.isCaseClause(x) ||
      ts.isCatchClause(x) ||
      ts.isIterationStatement(x, false)
    )
      decisions++
    if (
      ts.isBinaryExpression(x) &&
      [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        x.operatorToken.kind,
      )
    )
      decisions++
    if (
      (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isCallExpression(x)) &&
      x.questionDotToken
    )
      decisions++
    ts.forEachChild(x, count)
  }
  count(node.body)
  return decisions >= 3
}

function effectGenBody(expr: Node | undefined): Node | undefined {
  let cur = expr ? unwrapParen(expr) : undefined
  while (cur && ts.isCallExpression(cur)) {
    if (ts.isPropertyAccessExpression(cur.expression) && cur.expression.name.text === "pipe") {
      cur = unwrapParen(cur.expression.expression)
      continue
    }
    const name = effectMember(cur.expression)
    if (name === "gen" || name === "suspend") {
      const arg = cur.arguments.at(-1)
      return arg && isFunction(arg) ? arg : undefined
    }
    return undefined
  }
  return undefined
}

function findYieldedLocalEffects(root: Node) {
  const candidates = new Map<string, { fn: Node; yielded: number; other: number }>()
  const collect = (n: Node) => {
    if (n !== root && isFunction(n)) return
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
      const body = effectGenBody(n.initializer)
      if (body) candidates.set(n.name.text, { fn: body, yielded: 0, other: 0 })
    }
    ts.forEachChild(n, collect)
  }
  ts.forEachChild(root, collect)
  if (!candidates.size) return new Set<Node>()
  const check = (n: Node) => {
    if (n !== root && isFunction(n) && ![...candidates.values()].some((c) => c.fn === n)) return
    if (ts.isIdentifier(n) && candidates.has(n.text)) {
      const entry = candidates.get(n.text)!
      const isDecl = n.parent && ts.isVariableDeclaration(n.parent) && n.parent.name === n
      if (!isDecl) {
        if (n.parent && ts.isYieldExpression(n.parent) && n.parent.expression === n) entry.yielded++
        if (!n.parent || !ts.isYieldExpression(n.parent) || n.parent.expression !== n) entry.other++
      }
    }
    ts.forEachChild(n, check)
  }
  ts.forEachChild(root, check)
  return new Set([...candidates.values()].filter((c) => c.yielded > 0 && c.other === 0).map((c) => c.fn))
}

export function isStatelessClass(node: ClassDeclaration | ClassExpression) {
  if (node.heritageClauses?.some((h) => h.token === ts.SyntaxKind.ExtendsKeyword)) return false
  const sf = node.getSourceFile()
  const declared = new Set<string>()
  let hasRealLifecycle = false
  let methodCount = 0
  for (const member of node.members) {
    if (
      ts.isPropertyDeclaration(member) &&
      !member.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword) &&
      (ts.isIdentifier(member.name) || ts.isPrivateIdentifier(member.name))
    ) {
      declared.add(member.name.text)
    }
    if (ts.isConstructorDeclaration(member)) {
      for (const p of member.parameters) {
        const isParamProp = p.modifiers?.some((m) =>
          [
            ts.SyntaxKind.PublicKeyword,
            ts.SyntaxKind.PrivateKeyword,
            ts.SyntaxKind.ProtectedKeyword,
            ts.SyntaxKind.ReadonlyKeyword,
          ].includes(m.kind),
        )
        if (isParamProp && ts.isIdentifier(p.name)) declared.add(p.name.text)
      }
    }
    if (ts.isMethodDeclaration(member)) {
      methodCount++
      if (member.name && member.body && member.body.statements.length > 0) {
        const text = member.name.getText(sf)
        if (/^(dispose|close|destroy|shutdown|stop)$/.test(text) || /Symbol\.(async)?Dispose/.test(text)) {
          let active = false
          const checkBody = (c: Node) => {
            if (active) return
            if (c.kind === ts.SyntaxKind.ThisKeyword || ts.isCallExpression(c) || ts.isThrowStatement(c)) {
              active = true
              return
            }
            ts.forEachChild(c, checkBody)
          }
          checkBody(member.body)
          if (active) hasRealLifecycle = true
        }
      }
    }
  }
  if (methodCount === 0 || hasRealLifecycle) return false
  const readFields = new Set<string>()
  const writtenFields = new Set<string>()
  const scan = (child: Node) => {
    if (
      ts.isPropertyAccessExpression(child) &&
      child.expression.kind === ts.SyntaxKind.ThisKeyword &&
      (ts.isIdentifier(child.name) || ts.isPrivateIdentifier(child.name))
    ) {
      const field = child.name.text
      const isSimpleWrite =
        child.parent &&
        ts.isBinaryExpression(child.parent) &&
        child.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        child.parent.left === child
      if (isSimpleWrite) writtenFields.add(field)
      if (!isSimpleWrite) readFields.add(field)
    }
    ts.forEachChild(child, scan)
  }
  for (const member of node.members) {
    if (
      ts.isMethodDeclaration(member) ||
      ts.isConstructorDeclaration(member) ||
      ts.isGetAccessorDeclaration(member) ||
      ts.isSetAccessorDeclaration(member)
    )
      scan(member)
  }
  if ([...readFields].some((f) => declared.has(f) || writtenFields.has(f))) return false
  return true
}

export function isStatelessMethodBagFactory(node: FunctionDeclaration | ArrowFunction | FunctionExpression) {
  if (node.parameters.length > 0 || !node.body) return false
  let ret: Node | undefined
  if (!ts.isBlock(node.body)) ret = node.body
  else if (node.body.statements.length === 1 && ts.isReturnStatement(node.body.statements[0]))
    ret = node.body.statements[0].expression
  if (!ret) return false
  const obj = unwrap(ret)
  if (!obj || !ts.isObjectLiteralExpression(obj) || obj.properties.length < LIMITS.methodBag) return false
  return obj.properties.every(
    (prop) =>
      ts.isMethodDeclaration(prop) ||
      (ts.isPropertyAssignment(prop) &&
        (ts.isArrowFunction(prop.initializer) || ts.isFunctionExpression(prop.initializer))),
  )
}

export function ownedComplexity(
  nodes: Map<string, FunctionNode>,
  growth: ReadonlyMap<string, { added: boolean; cc: number }>,
  inChanged: (file: string) => boolean,
): Finding[] {
  const findings: Finding[] = []
  const candidates = [...nodes.values()]
    .filter((n) => inChanged(n.file))
    .map((n) => ({ n, closure: ownedClosure(nodes, n.key) }))
    .sort((a, b) => a.closure.size - b.closure.size)

  const claimed = new Set<string>()
  for (const { n, closure } of candidates) {
    const added = [...closure].filter((key) => key !== n.key && growth.get(key)?.added && !claimed.has(key))
    if (added.length < LIMITS.helpers) continue
    const addedSet = new Set(added)
    const addedCC = added.reduce((sum, k) => sum + (nodes.get(k)?.cc ?? 0), 0)
    const totalNewCC = growth.get(n.key)!.cc + addedCC
    const serialDepth = maxAddedDepth(nodes, n.key, addedSet)
    const hitSpread =
      added.length >= LIMITS.spread &&
      totalNewCC > LIMITS.cc &&
      (!n.switchDispatch || serialDepth >= LIMITS.serialDepth || added.length >= LIMITS.dispatch)
    const hitSerial =
      added.length >= LIMITS.serial && totalNewCC >= LIMITS.serialCC && serialDepth >= LIMITS.serialDepth
    const hitHeavy = addedCC >= LIMITS.heavyCC
    if (!hitSpread && !hitSerial && !hitHeavy) continue
    for (const k of added) claimed.add(k)
    if (growth.get(n.key)!.added) claimed.add(n.key)
    const helpers = added
      .map((k) => nodes.get(k))
      .filter((x): x is FunctionNode => !!x)
      .sort((a, b) => b.cc - a.cc)
      .slice(0, 5)
      .map((x) => `${x.name}(CC=${x.cc})`)
      .join(", ")
    findings.push({
      rule: "owned-cc-excess",
      file: n.file,
      line: n.line,
      identity: `${n.key}::owned-cc`,
      value: totalNewCC,
      message: `${n.file}:${n.line} ${n.name} 新增 ${added.length} 个独占辅助函数（${helpers}${added.length > 5 ? " 等" : ""}，新增 CC=${addedCC}，合计 ${totalNewCC}）`,
    })
  }

  const unclaimedNew = [...nodes.values()].filter(
    (n) =>
      n.key !== n.file &&
      inChanged(n.file) &&
      growth.get(n.key)?.added &&
      !claimed.has(n.key) &&
      !n.exported &&
      !n.switchDispatch &&
      !n.isOptionCallback &&
      n.cc >= LIMITS.clusterMinCC,
  )
  const cluster = (key: string, items: FunctionNode[], kind: "class" | "module") => {
    const minimum = kind === "class" ? LIMITS.classMethods : LIMITS.moduleFunctions
    if (items.length < minimum) return
    const clusterCC = items.reduce((sum, item) => sum + item.cc, 0)
    if (clusterCC < LIMITS.clusterCC) return
    if (kind === "class") for (const item of items) claimed.add(item.key)
    const top = items.sort((a, b) => b.cc - a.cc)
    const lead = top[0]
    const summary = top
      .slice(0, 5)
      .map((item) => `${item.name}(CC=${item.cc})`)
      .join(", ")
    const label = kind === "class" ? `类内新增 ${items.length} 个方法簇` : `模块新增 ${items.length} 个内部函数/方法簇`
    findings.push({
      rule: "owned-cc-excess",
      file: lead.file,
      line: lead.line,
      identity: kind === "class" ? `${key}::cluster-cc` : `${key}::module-cluster-cc`,
      value: clusterCC,
      message: `${lead.file}:${lead.line} ${label}（${summary}${items.length > 5 ? " 等" : ""}，累计 CC=${clusterCC}）`,
    })
  }
  for (const [key, items] of Map.groupBy(unclaimedNew, (item) => item.classKey)) if (key) cluster(key, items, "class")
  for (const [file, items] of Map.groupBy(
    unclaimedNew.filter((item) => !claimed.has(item.key)),
    (item) => item.file,
  ))
    cluster(file, items, "module")
  return findings
}
