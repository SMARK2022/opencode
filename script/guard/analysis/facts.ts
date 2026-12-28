import type {
  BinaryExpression,
  Block,
  CallExpression,
  FunctionLikeDeclaration,
  Identifier,
  NewExpression,
  Node,
  PropertyAccessExpression,
  SourceFile,
  Symbol,
} from "typescript"
import { bindingOf, declarationIdentity, isFunction } from "../core/identity"
import { isStructuralFile } from "../core/scope"
import type { ModuleGraph } from "./graph"
import { bind, checker, structuralProgram } from "./project"
import { lineOf, ts, type SourceFiles } from "./source"

export type FunctionNode = {
  key: string
  name: string
  file: string
  line: number
  cc: number
  in: Set<string>
  out: Set<string>
  dto: boolean
  boundary: boolean
  switchDispatch: boolean
  relay: RelaySpec | undefined
  classKey?: string
  exported: boolean
  isOptionCallback: boolean
  fingerprint: string
}

type RelaySpec = { call: CallExpression; sinkName: string; targetKey?: string }

export const isLiteral = (n: Node | undefined): boolean =>
  !!n &&
  (ts.isStringLiteralLike(n) ||
    ts.isNumericLiteral(n) ||
    n.kind === ts.SyntaxKind.TrueKeyword ||
    n.kind === ts.SyntaxKind.FalseKeyword)

const isWrite = (n: Node): n is BinaryExpression =>
  ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken

export const isDecision = (n: Node) =>
  ts.isIfStatement(n) ||
  ts.isConditionalExpression(n) ||
  ts.isCaseClause(n) ||
  ts.isCatchClause(n) ||
  ts.isIterationStatement(n, false) ||
  ((ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isCallExpression(n)) &&
    !!n.questionDotToken) ||
  (ts.isBinaryExpression(n) &&
    [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
      n.operatorToken.kind,
    ))

const BOUNDARY_CALL =
  /(?:^|\.)(?:acquireRelease|addFinalizer|subscribe|transaction|listen|readFile|writeFile|fetch|spawn|publish|emit|query|ask)$/

export function memberKey(node: Node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text
  if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression))
    return node.argumentExpression.text
  return undefined
}

export function unwrap(node: Node | undefined): Node | undefined {
  if (
    node &&
    (ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isTypeAssertionExpression(node) ||
      ts.isNonNullExpression(node) ||
      ts.isAwaitExpression(node))
  )
    return unwrap(node.expression)
  return node
}

export function moduleName(name: string) {
  if (name === "node:timers" || name === "timers") return ["global"]
  if (name === "node:timers/promises" || name === "timers/promises") return ["timers-promises"]
  if (name === "node:process" || name === "process") return ["global", "process"]
  return name.replace(/^node:/, "").split("/")
}

export function symbolFacts(view: SourceFiles, resolve?: ModuleGraph["target"]) {
  function moduleOrigin(node: Node, spec: string) {
    const file = node.getSourceFile().fileName
    const kind =
      ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require"
        ? "require"
        : "import"
    const target = resolve?.(file, spec, kind)
    return target && view.read(target) !== undefined ? ["local", target] : moduleName(spec)
  }

  function member(base: string[] | undefined, name: string, seen: Set<Node>): string[] | Node | undefined {
    if (!base) return undefined
    if (base[0] !== "local") return name === "default" ? base : [...base, name]
    const source = bind(view.source(base[1])).source
    const previous = [...seen].filter((node) => node.getSourceFile().fileName === source.fileName)
    for (const statement of source.statements) {
      if (seen.has(statement) || previous.some((node) => node.pos === statement.pos && node.kind === statement.kind))
        continue
      const visited = new Set(seen).add(statement)
      if (ts.isExportAssignment(statement) && name === "default") return statement.expression
      if (
        ts.isFunctionDeclaration(statement) &&
        (statement.name?.text === name ||
          (name === "default" &&
            statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword))) &&
        statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      )
        return statement
      if (
        ts.isVariableStatement(statement) &&
        statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
      ) {
        for (const declaration of statement.declarationList.declarations)
          if (ts.isIdentifier(declaration.name) && declaration.name.text === name) return declaration.initializer
      }
      if (!ts.isExportDeclaration(statement) || statement.isTypeOnly) continue
      const external =
        statement.moduleSpecifier && ts.isStringLiteralLike(statement.moduleSpecifier)
          ? moduleOrigin(statement, statement.moduleSpecifier.text)
          : undefined
      if (!statement.exportClause) {
        const value = member(external, name, visited)
        if (value) return value
        continue
      }
      if (ts.isNamespaceExport(statement.exportClause)) {
        if (statement.exportClause.name.text === name) return external
        continue
      }
      const entry = statement.exportClause.elements.find((entry) => !entry.isTypeOnly && entry.name.text === name)
      if (!entry) continue
      if (external) return member(external, (entry.propertyName ?? entry.name).text, visited)
      for (const declaration of checker(entry).getExportSpecifierLocalTargetSymbol(entry)?.declarations ?? []) {
        const value = binding(declaration, visited)
        if (value) return value
      }
    }
    return undefined
  }

  function importedOrigin(node: Node): string[] | undefined {
    if (ts.isImportDeclaration(node) && ts.isStringLiteralLike(node.moduleSpecifier))
      return moduleOrigin(node, node.moduleSpecifier.text)
    return node.parent ? importedOrigin(node.parent) : undefined
  }

  function binding(declaration: Node, visited: Set<Node>): string[] | Node | undefined {
    if (ts.isImportSpecifier(declaration) && !declaration.isTypeOnly && !declaration.parent.parent.isTypeOnly)
      return member(importedOrigin(declaration), (declaration.propertyName ?? declaration.name).text, visited)
    if (ts.isNamespaceImport(declaration) && !declaration.parent.isTypeOnly) return importedOrigin(declaration)
    if (ts.isImportClause(declaration) && !declaration.isTypeOnly) {
      const base = importedOrigin(declaration)
      return base?.[0] === "local" ? member(base, "default", visited) : base
    }
    if (ts.isVariableDeclaration(declaration) && declaration.initializer) return declaration.initializer
    if (ts.isFunctionDeclaration(declaration)) return declaration
    if (ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
      const container = declaration.parent.parent
      const base = ts.isBindingElement(container)
        ? binding(container, visited)
        : ts.isVariableDeclaration(container)
          ? container.initializer
          : undefined
      const property = declaration.propertyName ?? declaration.name
      if (ts.isComputedPropertyName(property) && !ts.isStringLiteralLike(property.expression)) return undefined
      const key = ts.isComputedPropertyName(property) ? property.expression : property
      if (ts.isIdentifier(key) || ts.isStringLiteralLike(key))
        return member(Array.isArray(base) ? base : origin(base, visited), key.text, visited)
    }
    return undefined
  }

  function reference(node: Node, visited: Set<Node>): string[] | Node | undefined {
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const key = ts.isPropertyAccessExpression(node)
        ? node.name.text
        : ts.isStringLiteralLike(node.argumentExpression)
          ? node.argumentExpression.text
          : undefined
      return key ? member(origin(node.expression, visited), key, visited) : undefined
    }
    if (ts.isIdentifier(node))
      for (const declaration of checker(node).getSymbolAtLocation(node)?.declarations ?? []) {
        const value = binding(declaration, visited)
        if (value) return value
      }
    return undefined
  }

  function origin(value: Node | undefined, seen = new Set<Node>()): string[] | undefined {
    const node = unwrap(value)
    if (!node || seen.has(node)) return undefined
    const visited = new Set(seen).add(node)
    if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      if (
        node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require" &&
          !checker(node.expression).getSymbolAtLocation(node.expression))
      )
        return moduleOrigin(node, node.arguments[0].text)
    }
    if (ts.isIdentifier(node) && !checker(node).getSymbolAtLocation(node)?.declarations?.length) {
      if (["globalThis", "window"].includes(node.text)) return ["global"]
      if (node.text === "Bun") return ["bun"]
      if (
        [
          "Promise",
          "fetch",
          "undefined",
          "sleep",
          "process",
          "Worker",
          "Atomics",
          "Map",
          "Set",
          "WeakMap",
          "WeakSet",
          "AbortSignal",
          "Symbol",
          "Object",
          "Reflect",
        ].includes(node.text)
      )
        return ["global", node.text]
      if (
        /^(setTimeout|setInterval|setImmediate|queueMicrotask|requestAnimationFrame|requestIdleCallback)$/.test(
          node.text,
        )
      )
        return ["global", node.text]
    }
    const resolved = reference(node, visited)
    return Array.isArray(resolved) ? resolved : origin(resolved, visited)
  }

  function asynchronous(value: Node | undefined, seen = new Set<Node>()): boolean {
    const node = unwrap(value)
    if (!node || seen.has(node)) return false
    const visited = new Set(seen).add(node)
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) {
      if (node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)) return true
      const owner = checker(node)
      const signature = owner.getSignatureFromDeclaration(node)
      if (signature && owner.getPropertyOfType(owner.getReturnTypeOfSignature(signature), "then")) return true
      if (node.body && !ts.isBlock(node.body)) return promised(node.body, visited)
      if (node.body) {
        const returns: Node[] = []
        const scan = (child: Node) => {
          if (ts.isFunctionLike(child)) return
          if (ts.isReturnStatement(child) && child.expression) returns.push(child.expression)
          ts.forEachChild(child, scan)
        }
        scan(node.body)
        if (returns.some((value) => promised(value, visited))) return true
      }
    }
    if (ts.isIdentifier(node))
      return (checker(node).getSymbolAtLocation(node)?.declarations ?? []).some((declaration) =>
        ts.isVariableDeclaration(declaration)
          ? asynchronous(declaration.initializer, visited)
          : ts.isFunctionDeclaration(declaration) && asynchronous(declaration, visited),
      )
    if (ts.isCallExpression(node) && origin(node.expression)?.join("/") === "solid-js/on")
      return asynchronous(node.arguments[1], visited)
    return false
  }

  function promised(value: Node | undefined, seen: Set<Node>): boolean {
    const node = unwrap(value)
    if (!node || seen.has(node)) return false
    const visited = new Set(seen).add(node)
    const owner = checker(node)
    if (owner.getPropertyOfType(owner.getTypeAtLocation(node), "then")) return true
    if (ts.isNewExpression(node)) return origin(node.expression)?.join("/") === "global/Promise"
    if (ts.isCallExpression(node)) {
      const name = origin(node.expression)?.join("/")
      if (/^global\/Promise\/(resolve|reject|all|allSettled|race|any)$/.test(name ?? "") || name === "global/fetch")
        return true
      if (asynchronous(node.expression, visited)) return true
      if (ts.isPropertyAccessExpression(node.expression) && /^(then|catch|finally)$/.test(node.expression.name.text))
        return promised(node.expression.expression, visited)
    }
    if (ts.isIdentifier(node))
      return (checker(node).getSymbolAtLocation(node)?.declarations ?? []).some(
        (declaration) => ts.isVariableDeclaration(declaration) && promised(declaration.initializer, visited),
      )
    if (ts.isConditionalExpression(node)) return promised(node.whenTrue, visited) || promised(node.whenFalse, visited)
    return false
  }

  // 成功与类型化失败可同时可达；缺陷和中断不进入这两个通道。
  const success = 1
  const failure = 2

  function exits(node: Node | undefined, effect: boolean, seen: Set<Node>, generator = false): number | undefined {
    const value = unwrap(node)
    if (!value || seen.has(value)) return undefined
    const visited = new Set(seen).add(value)
    if (
      ts.isArrowFunction(value) ||
      ts.isFunctionExpression(value) ||
      ts.isFunctionDeclaration(value) ||
      ts.isMethodDeclaration(value)
    ) {
      if (!value.body) return undefined
      return ts.isBlock(value.body)
        ? exits(value.body, effect, visited, generator)
        : result(value.body, effect, visited)
    }
    if (ts.isBlock(value)) {
      let out = 0
      const scan = (child: Node): boolean => {
        if (ts.isFunctionLike(child)) return false
        if (ts.isBlock(child)) return child.statements.some(scan)
        if (ts.isIfStatement(child)) {
          const yes = scan(child.thenStatement)
          const no = child.elseStatement && scan(child.elseStatement)
          return yes && !!no
        }
        if (ts.isReturnStatement(child)) {
          out |= child.expression ? (result(child.expression, effect, visited) ?? 0) : generator ? success : 0
          return true
        }
        if (ts.isThrowStatement(child)) return true
        if (generator && ts.isYieldExpression(child)) {
          const yielded = result(child.expression, true, visited)
          if (yielded === undefined) return false
          out |= yielded & failure
          return !(yielded & success)
        }
        const stop = ts.forEachChild(child, scan)
        return !!stop && !ts.isIterationStatement(child, false)
      }
      if (!scan(value) && generator) out |= success
      return out
    }
    if (ts.isObjectLiteralExpression(value))
      return value.properties.reduce(
        (out, p) => out | (exits(ts.isPropertyAssignment(p) ? p.initializer : p, effect, visited) ?? 0),
        0,
      )
    const ref = reference(value, visited)
    if (Array.isArray(ref)) return effect ? result(value, true, seen) : undefined
    return exits(ref, effect, visited, generator)
  }

  function result(value: Node | undefined, effect: boolean, seen: Set<Node>): number | undefined {
    const node = unwrap(value)
    if (!node || seen.has(node)) return undefined
    const visited = new Set(seen).add(node)
    const ref = reference(node, visited)
    if (ref && !Array.isArray(ref)) return result(ref, effect, visited)
    if (ts.isYieldExpression(node)) return result(node.expression, true, visited)
    if (ts.isConditionalExpression(node))
      return (result(node.whenTrue, effect, visited) ?? 0) | (result(node.whenFalse, effect, visited) ?? 0)
    if (ts.isVoidExpression(node)) return 0
    const name = origin(ts.isCallExpression(node) ? node.expression : node)?.join("/") ?? ""
    if (/^effect\/Effect\/(die\w*|interrupt|never)$/.test(name)) return 0
    if (/^(global\/Promise\/reject|effect\/Effect\/fail\w*)$/.test(name)) return failure
    if (!effect) return checker(node).getTypeAtLocation(node).flags & ts.TypeFlags.Never ? 0 : success
    if (ts.isNewExpression(node)) return failure
    if (
      /^effect\/Effect\/(succeed|void|promise|log|logFatal|logError|logWarning|logInfo|logDebug|logTrace)$/.test(name)
    )
      return success
    if (/^effect\/Effect\/(try|tryPromise|async)$/.test(name)) return success | failure
    if (!ts.isCallExpression(node)) return undefined
    if (name === "effect/Effect/sync") {
      const type = checker(node).getTypeAtLocation(node.arguments[0])
      return type.getCallSignatures().some((sig) => sig.getReturnType().flags & ts.TypeFlags.Never) ? 0 : success
    }
    if (name === "effect/Effect/suspend") return exits(node.arguments[0], true, visited)
    if (name === "effect/Effect/gen") return exits(node.arguments.at(-1), false, visited, true)
    if (
      ts.isCallExpression(node.expression) &&
      origin(node.expression.expression)?.join("/") === "effect/Effect/logWithLevel"
    )
      return success
    const receiver = ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "pipe"
    const input = receiver ? node.expression.expression : node.arguments[0]
    const stages = receiver
      ? node.arguments
      : /^(effect\/pipe|effect\/Function\/pipe)$/.test(name)
        ? node.arguments.slice(1)
        : [node]
    let out = result(input, true, visited)
    for (const stage of stages) {
      const op = origin(ts.isCallExpression(stage) ? stage.expression : stage)?.join("/") ?? ""
      if (out === undefined) return undefined
      if (op === "effect/Effect/ignore") out = out === 0 ? 0 : success
      else if (op === "effect/Effect/flip") out = (out & success ? failure : 0) | (out & failure ? success : 0)
      else if (/^effect\/Effect\/(flatMap|andThen|tap)$/.test(op) && ts.isCallExpression(stage)) {
        if (!(out & success)) continue
        const next = stage.arguments.at(-1)
        out = (out & failure) | (exits(next, true, visited) ?? result(next, true, visited) ?? 0)
      } else if (!/^effect\/Effect\/(map|as|asVoid|mapError)$/.test(op)) return undefined
    }
    return out
  }

  function returnsSuccess(handler: Node | undefined, effect = false) {
    return !!((exits(handler, effect, new Set()) ?? 0) & success)
  }

  return { origin, importedOrigin, reference, asynchronous, returnsSuccess }
}

export type SymbolFacts = ReturnType<typeof symbolFacts>

export function unwrapExpr(n: Node, sf?: SourceFile): Node {
  let c = n
  while (true) {
    if (
      ts.isParenthesizedExpression(c) ||
      ts.isAsExpression(c) ||
      ts.isSatisfiesExpression(c) ||
      ts.isNonNullExpression(c)
    ) {
      c = c.expression
      continue
    }
    if (
      ts.isCallExpression(c) &&
      c.arguments.length === 1 &&
      ts.isPropertyAccessExpression(c.expression) &&
      ts.isIdentifier(c.expression.expression) &&
      c.expression.expression.text === "Object" &&
      c.expression.name.text === "freeze"
    ) {
      c = c.arguments[0]
      continue
    }
    if (sf && ts.isCallExpression(c) && c.arguments.length === 1 && c.expression.getText(sf) === "Object.seal") {
      c = c.arguments[0]
      continue
    }
    return c
  }
}

function isPureSwitchDispatch(fn: FunctionLikeDeclaration): boolean {
  if (!fn.body || !ts.isBlock(fn.body) || fn.body.statements.length !== 1) return false
  const only = fn.body.statements[0]
  if (!ts.isSwitchStatement(only)) return false
  return only.caseBlock.clauses.every((cl) => {
    let calls = 0
    const count = (x: Node) => {
      if (isFunction(x)) return
      if (ts.isCallExpression(x) || ts.isNewExpression(x)) calls++
      ts.forEachChild(x, count)
    }
    for (const st of cl.statements) count(st)
    return calls <= 1
  })
}

function isPureProjection(fn: FunctionLikeDeclaration, sf: SourceFile): boolean {
  if (!fn.body) return false
  const alias = new Set<string>()
  const objects = new Set<string>()
  const bind = (x: Node) => {
    if (ts.isIdentifier(x)) {
      alias.add(x.text)
      return
    }
    if (ts.isObjectBindingPattern(x) || ts.isArrayBindingPattern(x)) {
      for (const e of x.elements) {
        if (ts.isBindingElement(e) && !e.initializer) bind(e.name)
      }
    }
  }
  for (const p of fn.parameters) bind(p.name)
  const copy = (n: Node | undefined): boolean => {
    if (!n) return false
    const c = unwrapExpr(n, sf)
    if (ts.isIdentifier(c)) return alias.has(c.text)
    if (ts.isPropertyAccessExpression(c)) return copy(c.expression)
    if (ts.isElementAccessExpression(c)) return isLiteral(c.argumentExpression) && copy(c.expression)
    return false
  }
  const object = (n: Node | undefined): boolean => {
    if (!n) return false
    const c = unwrapExpr(n, sf)
    if (ts.isIdentifier(c)) return objects.has(c.text)
    if (ts.isArrayLiteralExpression(c)) return c.elements.length > 0 && c.elements.every(copy)
    if (!ts.isObjectLiteralExpression(c) || !c.properties.length) return false
    return c.properties.every((p) =>
      ts.isPropertyAssignment(p)
        ? copy(p.initializer) || object(p.initializer)
        : ts.isSpreadAssignment(p)
          ? copy(p.expression)
          : ts.isShorthandPropertyAssignment(p) && copy(p.name),
    )
  }
  if (!ts.isBlock(fn.body)) return object(fn.body)
  if (ts.isConstructorDeclaration(fn))
    return (
      fn.body.statements.length > 0 &&
      fn.body.statements.every(
        (s) =>
          ts.isExpressionStatement(s) &&
          isWrite(s.expression) &&
          s.expression.left.getText(sf).startsWith("this.") &&
          copy(s.expression.right),
      )
    )
  for (const s of fn.body.statements) {
    if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (d.initializer && copy(d.initializer)) {
          bind(d.name)
          continue
        }
        if (d.initializer && object(d.initializer) && ts.isIdentifier(d.name)) {
          objects.add(d.name.text)
          continue
        }
        return false
      }
      continue
    }
    if (ts.isReturnStatement(s)) return object(s.expression)
    return false
  }
  return false
}

function relayCallSpec(fn: FunctionLikeDeclaration, sf: SourceFile): RelaySpec | undefined {
  if (!fn.body) return undefined
  let expr: Node | undefined
  if (!ts.isBlock(fn.body)) expr = fn.body
  if (ts.isBlock(fn.body) && fn.body.statements.length === 1) {
    const only = fn.body.statements[0]
    if (ts.isReturnStatement(only)) expr = only.expression
    if (ts.isExpressionStatement(only)) expr = only.expression
  }
  if (!expr) return undefined
  let c = unwrapExpr(expr, sf)
  if (ts.isAwaitExpression(c)) c = unwrapExpr(c.expression, sf)
  if (!ts.isCallExpression(c)) return undefined
  if (!ts.isIdentifier(c.expression) && !ts.isPropertyAccessExpression(c.expression)) return undefined
  if (fn.parameters.length !== c.arguments.length) return undefined
  const ok = fn.parameters.every((p, i) => {
    const arg = c.arguments[i]
    return (
      !p.initializer && !p.dotDotDotToken && ts.isIdentifier(p.name) && ts.isIdentifier(arg) && p.name.text === arg.text
    )
  })
  if (!ok) return undefined
  return { call: c, sinkName: c.expression.getText(sf) }
}

export function isDurableContainerInit(init: Node | undefined, sf: SourceFile): boolean {
  if (!init) return false
  const t = unwrapExpr(init, sf).getText(sf)
  return /^(?:new\s+(?:Map|Set|WeakMap|WeakSet)\b|(?:Deferred|SynchronizedRef|Ref|Latch|Queue|PubSub|Semaphore|Mailbox)\.(?:make|unbounded|bounded|dropping|sliding)\b|Queue\.|Promise\.withResolvers\b)/.test(
    t,
  )
}

export function isCoordInit(init: Node | undefined, sf: SourceFile): boolean {
  if (!init) return false
  if (isDurableContainerInit(init, sf)) return true
  return /^new\s+AbortController\b/.test(unwrapExpr(init, sf).getText(sf))
}

export const hasExport = (n: Node) =>
  ts.canHaveModifiers(n) && !!ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)

export type FileFacts = {
  file: string
  sf: SourceFile
  functions: FunctionLikeDeclaration[]
  scopes: Node[]
  references: Map<FunctionLikeDeclaration, Identifier[]>
  propertyWrites: Map<FunctionLikeDeclaration, Set<string>>
  blocks: Block[]
  identifiers: Identifier[]
  owners: Map<Node, string>
  typeUses: Node[]
  maps: Set<string>
  sets: Set<string>
}

export function structuralFacts(files: Map<string, string>, selected?: ReadonlySet<string>) {
  const input = new Map([...files].filter(([file]) => isStructuralFile(file)))
  const scope = selected ? new Set([...selected].filter((file) => input.has(file))) : new Set(input.keys())
  const program = structuralProgram(input)
  const types = program.types
  const sources: FileFacts[] = []
  const nodes = new Map<string, FunctionNode>()
  const owners = new Map<Node, FunctionNode>()
  const calls: [FunctionNode, CallExpression | NewExpression][] = []
  const propReads: [FunctionNode, PropertyAccessExpression][] = []
  const callbackRefs: [FunctionNode, Node][] = []
  const yieldRefs: [FunctionNode, Node][] = []
  const classMembers = new Map<string, Map<string, FunctionNode>>()
  const fileMembers = new Map<string, Map<string, FunctionNode[]>>()
  const idUses = new Map<Symbol, number>()
  const localVars = new Map<Symbol, { node: Node; owner: FunctionNode; writes: number; reads: number }>()
  const blocks: [Block, FunctionNode, SourceFile][] = []
  const branches: [Node, FunctionNode, SourceFile][] = []
  const statefulClasses = new Set<string>()

  const referenceSymbol = (n: Node) =>
    ts.isIdentifier(n) && n.parent && ts.isShorthandPropertyAssignment(n.parent) && n.parent.name === n
      ? types.getShorthandAssignmentValueSymbol(n.parent)
      : types.getSymbolAtLocation(n)
  const symbolOf = (node: Node) => {
    const symbol = referenceSymbol(node)
    return symbol && symbol.flags & ts.SymbolFlags.Alias ? types.getAliasedSymbol(symbol) : symbol
  }

  for (const sf of program.sources) {
    const file = sf.fileName.replace(/^\//, "")
    if (!input.has(file)) continue
    const index: FileFacts = {
      file,
      sf,
      functions: [],
      scopes: [],
      references: new Map(),
      propertyWrites: new Map(),
      blocks: [],
      identifiers: [],
      owners: new Map(),
      typeUses: [],
      maps: new Set(),
      sets: new Set(),
    }
    sources.push(index)
    const modNode: FunctionNode = {
      key: file,
      name: "<module>",
      file,
      line: 1,
      cc: 1,
      in: new Set(),
      out: new Set(),
      dto: false,
      boundary: false,
      switchDispatch: false,
      relay: undefined,
      exported: false,
      isOptionCallback: false,
      fingerprint: "",
    }
    nodes.set(file, modNode)

    const record = (n: FunctionLikeDeclaration, parent: FunctionNode, decl: Node) => {
      const { cls, base, name, key, classKey, fingerprint } = declarationIdentity(n, decl, parent.key, sf, file)
      const exported =
        !cls &&
        parent.key === file &&
        (hasExport(decl) ||
          (ts.isVariableDeclaration(decl) &&
            ts.isVariableDeclarationList(decl.parent) &&
            ts.isVariableStatement(decl.parent.parent) &&
            hasExport(decl.parent.parent)))
      const isObjProp =
        (ts.isPropertyAssignment(decl) || ts.isMethodDeclaration(decl)) &&
        !!decl.parent &&
        ts.isObjectLiteralExpression(decl.parent)
      const isLiteralKey = isObjProp && !!decl.name && ts.isStringLiteralLike(decl.name)
      const isCallArgObj =
        isObjProp &&
        !!decl.parent.parent &&
        ts.isCallExpression(decl.parent.parent) &&
        decl.parent.parent.arguments.some((arg) => arg === decl.parent)
      const fn: FunctionNode = {
        key,
        name,
        file,
        line: lineOf(n),
        cc: 1,
        in: new Set(),
        out: new Set(),
        dto: isPureProjection(n, sf),
        boundary: false,
        switchDispatch: isPureSwitchDispatch(n),
        relay: relayCallSpec(n, sf),
        classKey,
        exported,
        isOptionCallback: isCallArgObj || isLiteralKey,
        fingerprint,
      }
      nodes.set(key, fn)
      owners.set(n, fn)
      owners.set(decl, fn)
      if (classKey) {
        const members = classMembers.get(classKey) ?? new Map<string, FunctionNode>()
        members.set(base, fn)
        classMembers.set(classKey, members)
      }
      if (classKey || parent.key !== file) {
        const byName = fileMembers.get(file) ?? new Map<string, FunctionNode[]>()
        const list = byName.get(base) ?? []
        list.push(fn)
        byName.set(base, list)
        fileMembers.set(file, byName)
      }
      return fn
    }

    const enclosing: FunctionLikeDeclaration[] = []
    const visit = (n: Node, owner: FunctionNode, runtime: boolean, body?: FunctionLikeDeclaration): void => {
      const executable = runtime && !ts.isTypeNode(n)
      let current = owner
      if (isFunction(n) && n.body) {
        index.functions.push(n)
        index.scopes.push(n)
        index.references.set(n, [])
        if (executable) {
          const decl = bindingOf(n, sf)
          if (decl) current = record(n, owner, decl)
          if (!decl) current.cc++
        }
        index.owners.set(n, current.key)
      }
      if (ts.isClassDeclaration(n) || ts.isClassExpression(n)) {
        index.scopes.push(n)
        if (n.name) {
          const hasCoord = n.members.some(
            (m) =>
              ts.isPropertyDeclaration(m) &&
              !m.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.StaticKeyword) &&
              (isCoordInit(m.initializer, sf) ||
                !m.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ReadonlyKeyword)),
          )
          if (hasCoord) statefulClasses.add(n.name.text)
        }
      }
      if (ts.isObjectLiteralExpression(n)) {
        index.scopes.push(n)
        index.owners.set(n, current.key)
      }
      if (ts.isBlock(n)) index.blocks.push(n)
      if (ts.isIdentifier(n)) {
        index.identifiers.push(n)
        for (const fn of enclosing) index.references.get(fn)!.push(n)
      }
      if (body && isWrite(n) && ts.isPropertyAccessExpression(n.left)) {
        const writes = index.propertyWrites.get(body) ?? new Set<string>()
        writes.add(n.left.getText(sf))
        index.propertyWrites.set(body, writes)
      }
      if (ts.isTypeReferenceNode(n) || ts.isStringLiteral(n) || ts.isPropertyAssignment(n)) index.typeUses.push(n)
      if (
        (ts.isVariableDeclaration(n) || ts.isPropertyDeclaration(n)) &&
        n.initializer &&
        ts.isNewExpression(n.initializer)
      ) {
        const label =
          ts.isPropertyDeclaration(n) && (ts.isIdentifier(n.name) || ts.isPrivateIdentifier(n.name))
            ? `this.${n.name.text}`
            : ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)
              ? n.name.text
              : undefined
        const ctor = n.initializer.expression.getText(sf)
        if (label && ctor === "Map") index.maps.add(label)
        if (label && ctor === "Set") index.sets.add(label)
      }
      const children = () =>
        ts.forEachChild(n, (child) => {
          if (!isFunction(n)) return visit(child, current, executable, body)
          if (n.body !== child) return visit(child, current, executable)
          enclosing.push(n)
          visit(child, current, executable, n)
          enclosing.pop()
        })
      if (!executable) return children()
      if (isDecision(n)) current.cc++
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        calls.push([current, n])
        if (BOUNDARY_CALL.test(n.expression.getText(sf))) current.boundary = true
        if (ts.isCallExpression(n)) {
          for (const arg of n.arguments) {
            if (ts.isIdentifier(arg)) callbackRefs.push([current, arg])
            if (ts.isObjectLiteralExpression(arg)) {
              for (const prop of arg.properties) {
                if (ts.isShorthandPropertyAssignment(prop)) callbackRefs.push([current, prop.name])
                if (ts.isPropertyAssignment(prop)) {
                  if (ts.isIdentifier(prop.initializer)) callbackRefs.push([current, prop.initializer])
                  if (isFunction(prop.initializer)) callbackRefs.push([current, prop])
                }
                if (ts.isMethodDeclaration(prop)) callbackRefs.push([current, prop])
              }
            }
          }
        }
      }
      if (ts.isPropertyAccessExpression(n) && !(ts.isCallExpression(n.parent) && n.parent.expression === n)) {
        propReads.push([current, n])
      }
      if (ts.isYieldExpression(n) && n.expression && ts.isIdentifier(n.expression)) {
        yieldRefs.push([current, n.expression])
      }
      if (scope.has(file) && (ts.isSwitchStatement(n) || ts.isVariableDeclaration(n))) branches.push([n, current, sf])
      if (
        scope.has(file) &&
        ts.isVariableDeclaration(n) &&
        ts.isIdentifier(n.name) &&
        ts.isVariableDeclarationList(n.parent) &&
        !(n.parent.flags & ts.NodeFlags.Const) &&
        !ts.isForStatement(n.parent.parent) &&
        !ts.isForOfStatement(n.parent.parent) &&
        !ts.isForInStatement(n.parent.parent)
      ) {
        const sym = symbolOf(n.name)
        if (sym) localVars.set(sym, { node: n, owner: current, writes: n.initializer ? 1 : 0, reads: 0 })
      }
      if (
        scope.has(file) &&
        ts.isPropertyDeclaration(n) &&
        !n.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword) &&
        (ts.isClassDeclaration(n.parent) || ts.isClassExpression(n.parent))
      ) {
        const isPrivate =
          ts.isPrivateIdentifier(n.name) || !!n.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword)
        const isInternalClass = !hasExport(n.parent)
        if (isPrivate || isInternalClass) {
          const sym = symbolOf(n.name)
          if (sym) localVars.set(sym, { node: n, owner: current, writes: n.initializer ? 1 : 0, reads: 0 })
        }
      }
      if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
        const sym = symbolOf(n)
        if (sym) {
          const tracked = localVars.get(sym)
          if (
            tracked &&
            (!ts.isVariableDeclaration(tracked.node) || tracked.node.name !== n) &&
            (!ts.isPropertyDeclaration(tracked.node) || tracked.node.name !== n)
          ) {
            const target = n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.name === n ? n.parent : n
            const write = isWrite(target.parent) && target.parent.left === target
            tracked[write ? "writes" : "reads"]++
          }
          if (!(n.parent && ts.isVariableDeclaration(n.parent) && n.parent.name === n))
            idUses.set(sym, (idUses.get(sym) ?? 0) + 1)
        }
      }
      if (scope.has(file) && ts.isBlock(n)) blocks.push([n, current, sf])
      children()
    }

    visit(sf, modNode, true)
  }
  return {
    types,
    scope,
    sources,
    nodes,
    owners,
    calls,
    propReads,
    callbackRefs,
    yieldRefs,
    classMembers,
    fileMembers,
    idUses,
    localVars,
    blocks,
    branches,
    statefulClasses,
    symbolOf,
    referenceSymbol,
  }
}

export type StructuralFacts = ReturnType<typeof structuralFacts>
