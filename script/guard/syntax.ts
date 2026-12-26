import type { Node, Program, SourceFile, TypeChecker } from "typescript"
import { ts } from "./lib"
import { identify, functionIdentity, isFunction, type Hit } from "./identity"

export function syntax(
  sources: Map<string, string>,
  edges: { file: string; spec: string; target?: string }[] = [],
  access?: {
    read(file: string): string | undefined
    resolve(file: string, spec: string, kind: "import" | "require"): string | undefined
  },
) {
  const options = {
    noResolve: true,
    noLib: true,
    types: [],
    noEmit: true,
    allowJs: true,
    target: ts.ScriptTarget.Latest,
    moduleDetection: ts.ModuleDetectionKind.Force,
  }
  const contexts = new Map<string, { source: SourceFile; program: Program; checker: TypeChecker }>()
  const owners = new WeakMap<SourceFile, TypeChecker>()
  const targets = new Map(
    edges.filter((edge) => edge.target).map((edge) => [edge.file + "\0" + edge.spec, edge.target!]),
  )
  const text = (file: string) => sources.get(file) ?? access?.read(file)

  function context(file: string) {
    const saved = contexts.get(file)
    if (saved) {
      contexts.delete(file)
      contexts.set(file, saved)
      return saved
    }
    const content = text(file)
    if (content === undefined) throw new Error(`未载入源码：${file}`)
    const host = ts.createCompilerHost(options, true)
    host.fileExists = (name) => name === file
    host.readFile = (name) => (name === file ? content : undefined)
    const program = ts.createProgram([file], options, host)
    const source = program.getSourceFile(file)
    if (!source) throw new Error(`未载入源码：${file}`)
    const checker = program.getTypeChecker()
    const value = { source, program, checker }
    contexts.set(file, value)
    owners.set(source, checker)
    if (contexts.size > 32) contexts.delete(contexts.keys().next().value!)
    return value
  }

  function checker(node: Node) {
    const value = owners.get(node.getSourceFile())
    if (!value) throw new Error(`语法节点缺少绑定上下文：${node.getSourceFile().fileName}`)
    return value
  }

  function moduleOrigin(node: Node, spec: string) {
    const file = node.getSourceFile().fileName
    const kind =
      ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require"
        ? "require"
        : "import"
    const target = targets.get(file + "\0" + spec) ?? access?.resolve(file, spec, kind)
    return target && text(target) !== undefined ? ["local", target] : moduleName(spec)
  }

  function member(base: string[] | undefined, name: string, seen: Set<Node>): string[] | Node | undefined {
    if (!base) return undefined
    if (base[0] !== "local") return name === "default" ? base : [...base, name]
    const source = context(base[1]).source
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
    if (node.parent) return importedOrigin(node.parent)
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
        ["Promise", "fetch", "undefined", "sleep", "process", "Worker", "Atomics", "Map", "Set", "WeakMap"].includes(
          node.text,
        )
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

  return (file: string, enabled?: ReadonlySet<string>) => {
    const current = context(file)
    const source = current.source
    const diagnostic = current.program.getSyntacticDiagnostics(source)[0]
    if (diagnostic) throw new Error(`${file}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`)
    const hits = new Map<string, Hit[]>()
    if (enabled?.size === 0) return hits
    const comments: Hit[] = []
    const add = (pos: number) => {
      const line = source.getLineAndCharacterOfPosition(pos).line + 1
      comments.push({ line, identity: "comment" })
    }
    const names = new Map<string, number>()
    const positions = new Map<string, number>()
    let owner = ""
    const hit = (rule: string, node: Node) => {
      if (enabled && !enabled.has(rule)) return
      const lines = hits.get(rule) ?? []
      if (rule === "fallback" || rule === "swallow") {
        const key = `${rule}/${owner}`
        const ordinal = positions.get(key) ?? 0
        positions.set(key, ordinal + 1)
        lines.push({
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
          identity: `${owner}/${ordinal}`,
        })
        hits.set(rule, lines)
        return
      }
      lines.push(identify(node))
      hits.set(rule, lines)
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
      if (ts.isToken(node) && (!enabled || enabled.has("comment"))) {
        if (node.pos) ts.forEachTrailingCommentRange(source.text, node.pos, add)
        ts.forEachLeadingCommentRange(source.text, node.pos, add)
      }
      const parent = owner
      if (node === source || isFunction(node)) owner = functionIdentity(node, owner, names)
      if (
        ts.isVariableDeclaration(node) &&
        ts.isVariableDeclarationList(node.parent) &&
        ts.isVariableStatement(node.parent.parent) &&
        node.parent.parent.parent === source &&
        (!(node.parent.flags & ts.NodeFlags.Const) ||
          (node.initializer &&
            ts.isNewExpression(node.initializer) &&
            /^global\/(Map|Set|WeakMap)$/.test(origin(node.initializer.expression)?.join("/") ?? "")))
      )
        hit("module-state", node)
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
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === "catch" &&
          emptyCallback(node.arguments[0], origin)
        )
          hit("swallow", node)
        if (/^effect\/Effect\/catch\w*$/.test(name ?? "") && emptyEffectCallback(node.arguments[0], origin))
          hit("swallow", node)
        if (
          name === "effect/Effect/orElseSucceed" ||
          (/^effect\/Effect\/(catch\w*|orElse\w*)$/.test(name ?? "") && returnsSuccess(node.arguments.at(-1), true)) ||
          (ts.isPropertyAccessExpression(node.expression) &&
            node.expression.name.text === "catch" &&
            returnsSuccess(node.arguments[0]))
        )
          hit("fallback", node)
      }
      if (ts.isCatchClause(node) && node.block.statements.length === 0) hit("swallow", node)
      if (ts.isCatchClause(node) && returnsSuccess(node.block)) hit("fallback", node)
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
    if (comments.length) hits.set("comment", comments)
    for (const [node, rule] of operations) hit(rule, node)
    return hits
  }
}

function unwrap(node: Node | undefined): Node | undefined {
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

function moduleName(name: string) {
  if (name === "node:timers" || name === "timers") return ["global"]
  if (name === "node:timers/promises" || name === "timers/promises") return ["timers-promises"]
  if (name === "node:process" || name === "process") return ["global", "process"]
  return name.replace(/^node:/, "").split("/")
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
