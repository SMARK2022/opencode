import path from "node:path"
import { realpathSync } from "node:fs"
import type { CompilerOptions, Node, Program, SourceFile, TypeChecker } from "typescript"
import { pjoin, posix, type loadPackages } from "../core/snapshot"
import { isTypedSource } from "../core/scope"
import type { Finding } from "../core/identity"
import { checkSyntax, parseSource, ts } from "./source"

export type ImportRef = {
  spec: string
  line: number
  type: boolean
  kind: "import" | "export" | "dynamic" | "require" | "import-type"
}

export const moduleStem = (file: string) => file.replace(/\.[cm]?[jt]sx?$/, "")

export const relativeImport = (file: string, spec: string) =>
  spec.startsWith(".") ? pjoin(path.posix.dirname(file), spec) : undefined

function moduleFile(files: Set<string> | Map<string, string>, file: string, structural = false) {
  if (files.has(file)) return file
  const stem = file.replace(/\.[cm]?jsx?$/, "")
  const extensions = structural
    ? ["ts", "tsx", "js", "jsx", "mts", "cts"]
    : ["ts", "tsx", "mts", "cts", "js", "jsx", "mjs", "cjs"]
  for (const ext of extensions) {
    const direct = `${stem}.${ext}`
    if (files.has(direct)) return direct
    const index = `${structural ? stem : file}/index.${ext}`
    if (files.has(index)) return index
  }
  return undefined
}

export function moduleResolver(
  root: string,
  packages: Awaited<ReturnType<typeof loadPackages>>,
  files: Set<string>,
  dependencies: string,
) {
  const configurations = new Map<string, CompilerOptions>()
  const cache = ts.createModuleResolutionCache(root, (file) => file)
  const sys = { ...ts.sys }
  for (const key of ["fileExists", "directoryExists"] as const) {
    const seen: Record<string, boolean> = Object.create(null)
    sys[key] = (file) => (seen[file] ??= ts.sys[key](file))
  }
  const dependencyPath = (file: string) => {
    const name = posix(file)
    const marker = name.lastIndexOf("/node_modules")
    return marker < 0 || !["", "/"].includes(name.slice(marker + 13, marker + 14))
      ? file
      : path.join(dependencies, name.slice(marker + 1))
  }
  const configHost = {
    ...ts.sys,
    fileExists: (file: string) => sys.fileExists(file) || sys.fileExists(dependencyPath(file)),
    directoryExists: (file: string) => sys.directoryExists(file) || sys.directoryExists(dependencyPath(file)),
    readFile: (file: string) => ts.sys.readFile(file) ?? ts.sys.readFile(dependencyPath(file)),
  }
  const options = (file: string) => {
    const config = ts.findConfigFile(path.dirname(path.join(root, file)), (file) => sys.fileExists(file))
    if (!config) return { moduleResolution: ts.ModuleResolutionKind.Bundler, resolveJsonModule: true }
    const saved = configurations.get(config)
    if (saved) return saved
    const read = ts.readConfigFile(config, configHost.readFile)
    if (read.error) throw new Error(ts.flattenDiagnosticMessageText(read.error.messageText, " "))
    const parsed = ts.parseJsonConfigFileContent(read.config, configHost, path.dirname(config), {}, config)
    const error = parsed.errors.find((error) => error.code !== 18003)
    if (error) throw new Error(`${config}: ${ts.flattenDiagnosticMessageText(error.messageText, " ")}`)
    configurations.set(config, parsed.options)
    return parsed.options
  }
  const names = [...packages.byName.values()].sort((a, b) => b.name.length - a.name.length)
  const resolve = (file: string, ref: Pick<ImportRef, "spec" | "type" | "kind">) => {
    const config = options(file)
    const aliases = Object.entries(config.paths ?? {})
      .filter(([key]) => patternValue(key, ref.spec) !== undefined)
      .sort(([a], [b]) => patternOrder(a, b))
    const pkg = names.find((pkg) => ref.spec === pkg.name || ref.spec.startsWith(`${pkg.name}/`))
    const relative = relativeImport(file, ref.spec)
    const local = relative !== undefined || ref.spec.startsWith("#") || aliases.length > 0 || !!pkg
    const target = () => {
      for (const [key, values] of aliases) {
        const base = config.baseUrl ?? (typeof config.pathsBasePath === "string" ? config.pathsBasePath : root)
        for (const value of values) {
          const candidate = posix(
            path.relative(root, path.resolve(base, value.replaceAll("*", patternValue(key, ref.spec)!))),
          )
          const target = moduleFile(files, candidate)
          if (target) return target
        }
      }
      if (pkg && pkg.json.exports !== undefined) {
        const subpath = ref.spec === pkg.name ? "." : `./${ref.spec.slice(pkg.name.length + 1)}`
        const value = pkg.json.exports
        const nested =
          value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          Object.keys(value).some((key) => key.startsWith("."))
        const entries: [string, unknown][] = nested ? Object.entries(value) : [[".", value]]
        const match = entries
          .filter(([key]) => patternValue(key, subpath) !== undefined)
          .sort(([a], [b]) => patternOrder(a, b))[0]
        if (!match) return undefined
        const conditions = new Set([
          ...(ref.type ? ["types"] : []),
          "bun",
          "node",
          ...(config.customConditions ?? []),
          ref.kind === "require" ? "require" : "import",
        ])
        const target = exportTarget(match[1], conditions)
        if (!target) return undefined
        const candidate = pjoin("packages", pkg.dir, target.replaceAll("*", patternValue(match[0], subpath)!))
        return moduleFile(files, candidate) ?? candidate
      }
      const found = ts.resolveModuleName(ref.spec, path.join(root, file), config, sys, cache).resolvedModule
      if (found) return posix(path.relative(root, found.resolvedFileName))
      return relative ? (moduleFile(files, relative) ?? relative) : undefined
    }
    const resolved = target()
    const fileTarget = resolved ?? relative
    const packageDir =
      pkg?.dir ?? (fileTarget ? (packages.dirOf(fileTarget + "/") ?? packages.dirOf(fileTarget)) : undefined)
    const subpath = pkg && ref.spec !== pkg.name ? ref.spec.slice(pkg.name.length + 1) : ""
    return { local, target: resolved, relative, packageDir, subpath, named: !!pkg }
  }
  return { options, resolve }
}

function patternValue(key: string, value: string) {
  if (key === value) return ""
  const parts = key.split("*")
  if (parts.length === 2 && value.startsWith(parts[0]) && value.endsWith(parts[1]))
    return value.slice(parts[0].length, value.length - parts[1].length)
  return undefined
}

function patternOrder(a: string, b: string) {
  if (!a.includes("*")) return -1
  if (!b.includes("*")) return 1
  return b.indexOf("*") - a.indexOf("*") || b.length - a.length
}

function exportTarget(value: unknown, conditions: Set<string>): string | undefined {
  if (typeof value === "string") return value
  if (!value || typeof value !== "object") return undefined
  if (Array.isArray(value)) return value.map((entry) => exportTarget(entry, conditions)).find(Boolean)
  for (const [key, entry] of Object.entries(value))
    if (key === "default" || conditions.has(key)) {
      const result = exportTarget(entry, conditions)
      if (result) return result
    }
  return undefined
}

const bindings = new WeakMap<SourceFile, { source: SourceFile; program: Program; checker: TypeChecker }>()

export function bind(source: SourceFile) {
  const saved = bindings.get(source)
  if (saved) return saved
  const file = source.fileName
  const options = {
    noResolve: true,
    noLib: true,
    types: [],
    noEmit: true,
    allowJs: true,
    target: ts.ScriptTarget.Latest,
    moduleDetection: ts.ModuleDetectionKind.Force,
  }
  const host = ts.createCompilerHost(options, true)
  host.fileExists = (name) => name === file
  host.readFile = (name) => (name === file ? source.text : undefined)
  host.getSourceFile = (name, settings) => {
    if (name !== file) return undefined
    if (typeof settings !== "number") settings.setExternalModuleIndicator?.(source)
    return source
  }
  const program = ts.createProgram([file], options, host)
  const value = { source, program, checker: program.getTypeChecker() }
  bindings.set(source, value)
  return value
}

export function checker(node: Node) {
  return bind(node.getSourceFile()).checker
}

export function structuralProgram(files: Map<string, string>) {
  const opts: CompilerOptions = {
    noLib: true,
    types: [],
    strict: true,
    allowJs: true,
    jsx: ts.JsxEmit.Preserve,
    target: ts.ScriptTarget.Latest,
    module: ts.ModuleKind.ESNext,
    moduleDetection: ts.ModuleDetectionKind.Force,
  }
  const cache = new Map<string, SourceFile>()
  const host = ts.createCompilerHost(opts, true)
  host.getCurrentDirectory = () => "/"
  host.getSourceFile = (fileName) => {
    const clean = fileName.replace(/^\//, "")
    const text = files.get(clean)
    if (text === undefined) return undefined
    const saved = cache.get(clean)
    if (saved) return saved
    const sf = parseSource(clean, text, true)
    cache.set(clean, sf)
    return sf
  }
  host.fileExists = (fileName) => files.has(fileName.replace(/^\//, ""))
  host.readFile = (fileName) => files.get(fileName.replace(/^\//, ""))
  host.resolveModuleNames = (names, from) =>
    names.map((name) => {
      const cleanFrom = from.replace(/^\//, "")
      const root = cleanFrom.split("/src/")[0] + "/src/"
      const base = name.startsWith(".")
        ? path.posix.join(path.posix.dirname(cleanFrom), name)
        : name.startsWith("@/")
          ? root + name.slice(2)
          : name
              .replace(/^@opencode-ai\/([^/]+)(?:\/|$)/, "packages/$1/src/")
              .replace("packages/sdk/src/", "packages/sdk/js/src/")
      const found = moduleFile(files, base, true)
      if (!found) return undefined
      const extension = found.endsWith(".tsx")
        ? ts.Extension.Tsx
        : found.endsWith(".jsx")
          ? ts.Extension.Jsx
          : /\.[cm]?js$/.test(found)
            ? ts.Extension.Js
            : ts.Extension.Ts
      return { resolvedFileName: "/" + found, extension }
    })
  const program = ts.createProgram([...files.keys()], opts, host)
  return { sources: program.getSourceFiles(), types: program.getTypeChecker() }
}

export function packageProgram(dir: string, root: string, tsconfig: string, input: string[]) {
  const repo = realpathSync(dir)
  // 只解析仓库根目录，目标文件可能仅存在于快照中。
  const resolve = (file: string) => path.resolve(repo, path.relative(dir, file))
  const targets = input.map(resolve)
  const view = (file: string) => {
    const rel = posix(path.relative(repo, ts.sys.realpath?.(file) ?? file))
    return rel === ".." || rel.startsWith("../") || path.isAbsolute(rel) || rel.split("/").includes("node_modules")
      ? file
      : path.join(root, rel)
  }
  const system = {
    ...ts.sys,
    readFile: (file: string) => ts.sys.readFile(view(file)),
    fileExists: (file: string) => ts.sys.fileExists(view(file)),
    directoryExists: (file: string) => ts.sys.directoryExists(view(file)),
    readDirectory: (...[file, ...options]: Parameters<typeof ts.sys.readDirectory>) =>
      ts.sys.readDirectory(view(file), ...options).map((entry) => path.resolve(file, path.relative(view(file), entry))),
  }
  const diagnostic = (error: import("typescript").Diagnostic): never => {
    throw new Error(ts.flattenDiagnosticMessageText(error.messageText, " "))
  }
  const cfg = ts.getParsedCommandLineOfConfigFile(
    resolve(tsconfig),
    {},
    { ...system, onUnRecoverableConfigFileDiagnostic: diagnostic },
  )
  if (!cfg) throw new Error(`无法解析配置：${tsconfig}`)
  for (const error of cfg.errors) if (error.code !== 18003) diagnostic(error)
  const host = Object.assign(ts.createCompilerHost(cfg.options), {
    readFile: system.readFile,
    fileExists: system.fileExists,
    directoryExists: system.directoryExists,
    readDirectory: system.readDirectory,
  })
  const program = ts.createProgram({
    rootNames: [...targets, ...cfg.fileNames.filter((file) => file.endsWith(".d.ts"))],
    options: { ...cfg.options, noEmit: true },
    host,
  })
  const sources = targets.map((file) => {
    const source = program.getSourceFile(file)
    if (!source) throw new Error(`未载入源码：${file}`)
    checkSyntax(program, source, false)
    return { source, file: posix(path.relative(repo, file)) }
  })
  return { sources, checker: program.getTypeChecker() }
}

export function typedFindings(repo: string, root: string, scope: string[]) {
  const findings: Finding[] = []
  for (const [pkg, files] of Map.groupBy(scope.filter(isTypedSource), (file) => file.split("/src/")[0])) {
    const result = Bun.spawnSync(
      [
        process.execPath,
        path.join(import.meta.dir, "..", "unneeded-guards.ts"),
        repo,
        root,
        path.join(repo, pkg, "tsconfig.json"),
        "--stdin",
      ],
      {
        stdin: Buffer.from(JSON.stringify(files.map((file) => path.join(repo, file)))),
        stdout: "pipe",
        stderr: "pipe",
      },
    )
    if (result.exitCode !== 0) throw new Error(result.stderr.toString())
    const entries: Finding[] = JSON.parse(result.stdout.toString())
    findings.push(...entries)
  }
  return findings
}
