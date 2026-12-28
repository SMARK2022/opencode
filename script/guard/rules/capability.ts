import type { Node, SourceFile } from "typescript"
import { memberKey, moduleName, symbolFacts, unwrap } from "../analysis/facts"
import type { ModuleGraph } from "../analysis/graph"
import { bind, checker } from "../analysis/project"
import { checkSyntax, commentPositions, lineNumber, ts, type SourceFiles } from "../analysis/source"
import { syntaxIdentity, functionIdentity, identifyMatch, isFunction, type Hit, type Finding } from "../core/identity"
import { applicable } from "../core/scope"
import { isStatelessClass, isStatelessMethodBagFactory } from "./complexity"
import { failureRecovery, findPrivateWrappers } from "./flow"
import { moduleState } from "./state"

export function syntax(view: SourceFiles, resolve?: ModuleGraph["target"]) {
  const facts = symbolFacts(view, resolve)
  const { origin, importedOrigin, asynchronous, reference } = facts
  const recovery = failureRecovery(facts)

  function timeoutSignal(value: Node | undefined, seen = new Set<Node>()): boolean {
    const node = unwrap(value)
    if (!node || seen.has(node)) return false
    const visited = new Set(seen).add(node)
    if (ts.isCallExpression(node)) return origin(node.expression)?.join("/") === "global/AbortSignal/timeout"
    if (ts.isConditionalExpression(node))
      return timeoutSignal(node.whenTrue, visited) || timeoutSignal(node.whenFalse, visited)
    if (ts.isIdentifier(node))
      return (checker(node).getSymbolAtLocation(node)?.declarations ?? []).some(
        (declaration) => ts.isVariableDeclaration(declaration) && timeoutSignal(declaration.initializer, visited),
      )
    return false
  }

  function isWellKnownSymbol(value: Node | undefined): boolean {
    const node = unwrap(value)
    return (
      !!node &&
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "Symbol" &&
      !["for", "keyFor"].includes(node.name.text)
    )
  }

  function isCustomSymbol(value: Node | undefined, seen = new Set<Node>()): boolean {
    const node = unwrap(value)
    if (!node || seen.has(node) || isWellKnownSymbol(node)) return false
    const visited = new Set(seen).add(node)
    if (ts.isCallExpression(node)) {
      const name = origin(node.expression)?.join("/")
      if (name === "global/Symbol" || name === "global/Symbol/for") return true
    }
    const flags = checker(node).getTypeAtLocation(node).flags
    if (flags & (ts.TypeFlags.ESSymbol | ts.TypeFlags.UniqueESSymbol)) return true
    const ref = reference(node, visited)
    if (ref && !Array.isArray(ref)) return isCustomSymbol(ref, visited)
    return false
  }

  function hasCustomSymbolProperty(value: Node | undefined, seen = new Set<Node>()): boolean {
    const node = unwrap(value)
    if (!node || seen.has(node)) return false
    const visited = new Set(seen).add(node)
    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.some((prop) => {
        if (ts.isSpreadAssignment(prop)) return hasCustomSymbolProperty(prop.expression, visited)
        return !!prop.name && ts.isComputedPropertyName(prop.name) && isCustomSymbol(prop.name.expression, visited)
      })
    }
    const ref = reference(node, visited)
    if (ref && !Array.isArray(ref)) return hasCustomSymbolProperty(ref, visited)
    return false
  }

  function protocolFromSuffix(
    value: Node | undefined,
    seen = new Set<Node>(),
  ): { ns?: string; kind: string } | undefined {
    const node = unwrap(value)
    if (!node || seen.has(node)) return undefined
    const visited = new Set(seen).add(node)
    if (ts.isCallExpression(node)) {
      if (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "pipe")
        return protocolFromSuffix(node.expression.expression, visited)
      if (ts.isIdentifier(node.expression) && node.expression.text === "pipe" && node.arguments[0])
        return protocolFromSuffix(node.arguments[0], visited)
      const key = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : undefined
      const match = key?.match(/^from([A-Z]\w+)$/)
      if (match) {
        const ns =
          ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression)
            ? node.expression.expression.text
            : undefined
        return { ns, kind: match[1] }
      }
    }
    const ref = reference(node, visited)
    if (ref && !Array.isArray(ref)) return protocolFromSuffix(ref, visited)
    return undefined
  }

  function isEmptyEffectRunShell(arg: Node | undefined): boolean {
    if (!arg) return false
    let hasJsBridge = false
    let hasRealEffect = false
    const scan = (n: Node) => {
      if (hasRealEffect) return
      if (ts.isYieldExpression(n)) {
        hasRealEffect = true
        return
      }
      if (ts.isCallExpression(n)) {
        const name = origin(n.expression)?.join("/") ?? ""
        if (/^effect\/(?:Effect\/(?:promise|tryPromise|sync)|Stream\/from[A-Z]\w*)$/.test(name)) hasJsBridge = true
        if (
          /^effect\/(?:Effect\/(?:provide\w*|scoped|acquire\w*|fork\w*|retry|repeat|timeout\w*|race\w*|sleep)|(?:Layer|Scope|Fiber|Deferred|Schedule|Clock|Config|Context|ServiceMap|Ref|Queue|PubSub|Semaphore)\/)/.test(
            name,
          )
        ) {
          hasRealEffect = true
          return
        }
        if (
          /^effect\/Effect\/(?:forEach|all)$/.test(name) &&
          n.arguments.some(
            (a) =>
              ts.isObjectLiteralExpression(a) &&
              a.properties.some((p) => p.name && ts.isIdentifier(p.name) && p.name.text === "concurrency"),
          )
        ) {
          hasRealEffect = true
          return
        }
      }
      ts.forEachChild(n, scan)
    }
    scan(arg)
    return hasJsBridge && !hasRealEffect
  }

  return (file: string, enabled?: ReadonlySet<string>) => {
    const source = view.source(file)
    checkSyntax(bind(source).program, source)
    const hits = new Map<string, Hit[]>()
    if (enabled?.size === 0) return hits
    const ranges: [number, number][] = []
    const add = (start: number, end: number) => {
      ranges.push([start, end])
    }
    const names = new Map<string, number>()
    const positions = new Map<string, number>()
    let owner = ""
    const hit = (rule: string, node: Node) => {
      if (enabled && !enabled.has(rule)) return
      const entries = hits.get(rule) ?? []
      entries.push(syntaxIdentity(rule, node, owner, positions))
      hits.set(rule, entries)
    }
    // 有实际使用时只报使用点；仅取得或转交能力时保留绑定处。
    const operations = new Map<Node, string>()
    const operation = (rule: string, node: Node) => {
      let target = ts.isCallExpression(node) || ts.isNewExpression(node) ? node.expression : node
      while (ts.isPropertyAccessExpression(target) || ts.isElementAccessExpression(target)) target = target.expression
      if (ts.isIdentifier(target)) {
        const decl = checker(target).getSymbolAtLocation(target)?.declarations?.[0]
        if (decl) operations.delete(ts.isVariableDeclaration(decl) && decl.initializer ? decl.initializer : decl)
      }
      operations.set(node, rule)
    }
    const capability = (name: string | undefined, node: Node) => {
      if (!name) return
      if (
        /^(child_process|cross-spawn)(\/|$)|^(bun|global\/Bun)\/spawn(Sync)?$|^global\/(process\/(kill|on)|Worker)$/.test(
          name,
        )
      )
        operation("raw-process", node)
      if (/^global\/process\/env(\/|$)/.test(name)) operation("env-read", node)
      if (name === "effect/Effect/forkDetach") operation("fork-detach", node)
      if (/^(async_hooks\/AsyncLocalStorage|effect\/(Context|ServiceMap)\/Reference)$/.test(name))
        operation("ambient-context", node)
      if (
        (ts.isCallExpression(node) || ts.isNewExpression(node)) &&
        /^(fs\/(readFileSync|writeFileSync|appendFileSync|existsSync|statSync|lstatSync|readdirSync|mkdirSync|rmSync|copyFileSync|renameSync|realpathSync|accessSync)|child_process\/(execSync|execFileSync|spawnSync)|(bun|global\/Bun)\/spawnSync|global\/Atomics\/wait)$/.test(
          name,
        )
      )
        hit("sync-blocking", node)
      if (!ts.isCallExpression(node) && !ts.isExportSpecifier(node)) return
      if (
        /^(global|timers-promises)\/(setTimeout|setInterval|setImmediate|queueMicrotask|requestAnimationFrame|requestIdleCallback)$/.test(
          name,
        )
      )
        hit("raw-timer", node)
      if (name === "effect/ManagedRuntime/make") hit("runtime-create", node)
      if (/^effect\/Effect\/run(Promise|Fork|Sync|PromiseExit|SyncExit|Callback)$/.test(name))
        hit("effect-run-business", node)
      if (/^effect\/Effect\/(catchCause|catchCauseIf|catchAllCause|ignoreCause)$/.test(name)) hit("tool-cause", node)
      if (name === "effect/Schema/mutable") hit("schema-any", node)
      if (name === "effect/Effect/ignore") hit("swallow", node)
      if (
        /^(effect\/Effect|bun|global\/Bun|global)\/sleep$|^(global|timers-promises)\/(setTimeout|setInterval)$/.test(
          name,
        )
      )
        hit("test-sleep", node)
    }
    const visit = (node: Node) => {
      if (ts.isJSDoc(node) || ts.isJsxText(node)) return
      if (ts.isToken(node) && (!enabled || enabled.has("comment"))) commentPositions(source, node, add)
      const parent = owner
      if (node === source || isFunction(node)) owner = functionIdentity(node, owner, names)
      if (moduleState(node, source, origin)) hit("module-state", node)
      if (ts.isNewExpression(node)) capability(origin(node.expression)?.join("/"), node)
      if (
        ts.isBindingElement(node) ||
        ts.isImportSpecifier(node) ||
        ts.isNamespaceImport(node) ||
        ts.isImportClause(node)
      )
        capability(origin(node.name)?.join("/"), node)
      if (
        (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
        !(
          (ts.isCallExpression(node.parent) ||
            ts.isNewExpression(node.parent) ||
            ts.isPropertyAccessExpression(node.parent) ||
            (ts.isElementAccessExpression(node.parent) && ts.isStringLiteralLike(node.parent.argumentExpression))) &&
          node.parent.expression === node
        )
      )
        capability(origin(node)?.join("/"), node)
      if (ts.isImportDeclaration(node) && !node.importClause) capability(importedOrigin(node)?.join("/"), node)
      if (ts.isCallExpression(node)) {
        const name = origin(node.expression)?.join("/")
        const parent = ts.isAwaitExpression(node.parent) ? node.parent.parent : node.parent
        const consumed =
          ts.isPropertyAccessExpression(parent) ||
          ts.isElementAccessExpression(parent) ||
          (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name))
        capability(name ?? (consumed ? undefined : origin(node)?.join("/")), node)
        if (/^solid-js\/create(Effect|RenderEffect|Memo|Computed)$/.test(name ?? "") && asynchronous(node.arguments[0]))
          hit("solid-async-effect", node)
        if (
          (ts.isPropertyAccessExpression(node.expression) || ts.isElementAccessExpression(node.expression)) &&
          memberKey(node.expression) === "addEventListener" &&
          timeoutSignal(node.expression.expression)
        )
          hit("raw-timer", node)
        recovery(node, hit, name)
        if (
          (!enabled || enabled.has("ambient-context")) &&
          name === "global/Object/assign" &&
          node.arguments.length >= 2
        ) {
          const target = unwrap(node.arguments[0])
          if (
            target &&
            !ts.isObjectLiteralExpression(target) &&
            node.arguments.slice(1).some((arg) => hasCustomSymbolProperty(arg))
          )
            hit("ambient-context", node)
        }
        if (
          (!enabled || enabled.has("ambient-context")) &&
          (name === "global/Object/defineProperty" ||
            name === "global/Reflect/defineProperty" ||
            name === "global/Reflect/set") &&
          node.arguments.length >= 2
        ) {
          const target = unwrap(node.arguments[0])
          if (target && !ts.isObjectLiteralExpression(target) && isCustomSymbol(node.arguments[1]))
            hit("ambient-context", node)
        }
        if (!enabled || enabled.has("no-paradigm-roundtrip")) {
          if (ts.isPropertyAccessExpression(node.expression) && node.arguments.length >= 1) {
            const toMatch = node.expression.name.text.match(/^to([A-Z]\w+)$/)
            if (toMatch) {
              const fromInfo = protocolFromSuffix(node.arguments[0])
              const toNs = ts.isIdentifier(node.expression.expression) ? node.expression.expression.text : undefined
              if (fromInfo && fromInfo.kind === toMatch[1] && (!fromInfo.ns || !toNs || fromInfo.ns === toNs))
                hit("no-paradigm-roundtrip", node)
            }
          }
          if (/^effect\/Effect\/run(?:Promise|Sync|Fork)$/.test(name ?? "") && isEmptyEffectRunShell(node.arguments[0]))
            hit("no-paradigm-roundtrip", node)
        }
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isElementAccessExpression(node.left) &&
        (!enabled || enabled.has("ambient-context")) &&
        isCustomSymbol(node.left.argumentExpression)
      )
        hit("ambient-context", node)
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        (ts.isPropertyAccessExpression(node.left) || ts.isElementAccessExpression(node.left)) &&
        memberKey(node.left) === "onabort" &&
        timeoutSignal(node.left.expression)
      )
        hit("raw-timer", node)
      if (ts.isCatchClause(node)) recovery(node, hit)
      if (
        (!enabled || enabled.has("no-stateless-class")) &&
        (ts.isClassDeclaration(node) || ts.isClassExpression(node)) &&
        isStatelessClass(node)
      )
        hit("no-stateless-class", node)
      if (
        (!enabled || enabled.has("no-stateless-class")) &&
        (ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
        isStatelessMethodBagFactory(node)
      )
        hit("no-stateless-class", node)
      if (
        (!enabled || enabled.has("schema-any")) &&
        (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))
      ) {
        if (origin(node)?.join("/") === "effect/Schema/Any") hit("schema-any", node)
      }
      if (
        (!enabled || enabled.has("schema-any")) &&
        ts.isIdentifier(node) &&
        !ts.isImportSpecifier(node.parent) &&
        origin(node)?.join("/") === "effect/Schema/Any"
      )
        hit("schema-any", node)
      if (
        ts.isExportDeclaration(node) &&
        !node.isTypeOnly &&
        node.moduleSpecifier &&
        ts.isStringLiteralLike(node.moduleSpecifier)
      ) {
        const base = moduleName(node.moduleSpecifier.text)
        if (!node.exportClause || ts.isNamespaceExport(node.exportClause)) capability(base.join("/"), node)
        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          for (const entry of node.exportClause.elements) {
            if (entry.isTypeOnly) continue
            const name = [...base, (entry.propertyName ?? entry.name).text].join("/")
            capability(name, entry)
            if (name === "effect/Schema/Any") hit("schema-any", entry)
          }
        }
      }
      node.getChildren(source).forEach(visit)
      owner = parent
    }
    visit(source)
    if (!enabled || enabled.has("no-single-use-wrapper")) {
      for (const wrapper of findPrivateWrappers(source)) hit("no-single-use-wrapper", wrapper)
    }
    view.commentRanges.set(file, ranges)
    if (ranges.length)
      hits.set(
        "comment",
        ranges.map(([start]) => ({ line: lineNumber(source, start), identity: "comment" })),
      )
    for (const [node, rule] of operations) hit(rule, node)
    return hits
  }
}

export function writingFindings(file: string, source: SourceFile, inspect: ReturnType<typeof syntax>) {
  const rules = applicable(file)
  const parsed = inspect(file, new Set(rules.filter((rule) => !rule.pattern).map((rule) => rule.id)))
  const findings: Finding[] = []
  for (const rule of rules) {
    if (!rule.pattern) {
      for (const hit of parsed.get(rule.id) ?? []) findings.push({ ...hit, rule: rule.id, file, value: 1 })
      continue
    }
    for (const match of source.text.matchAll(rule.pattern)) {
      const hit = identifyMatch(source, match.index, match[0].length, /@ts-|(ox|es)lint-disable/.test(match[0]))
      findings.push({ ...hit, rule: rule.id, file, value: 1 })
    }
  }
  return findings
}
