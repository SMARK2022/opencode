import path from "node:path"
import type { SourceView } from "../analysis/source"
import { changedPaths, flag, loadLock, posix, type DependencyFields } from "./snapshot"
import {
  CONTRACT_PACKAGES,
  GENERATED_SOURCES,
  PROTECTED_PATHS,
  PROTECTED_GLOBS,
  RATCHETS,
  RUNTIME,
  RUNTIME_PACKAGES,
  RUNTIME_SOURCE,
} from "./policy"

export const isTestFile = (f: string) =>
  /(^|\/)(test|tests|e2e|test-browser|__tests__|storybook|\.storybook)\//.test(f) ||
  /\.(test|spec|stories)\.[cm]?[jt]sx?$/.test(f)
export const isSrcFile = (f: string) => /^packages\/.+\/src\//.test(f) && !isTestFile(f)

export const TEST_FILE = /[._](test|spec)\.[cm]?[jt]sx?$/
export const HTTPAPI = "script/guard/httpapi.test.js"
export const HTTP_MODES = new Map(["coverage", "auth", "effect"].map((mode) => [`${HTTPAPI}#${mode}`, mode]))

export const isGuardPath = (file: string) =>
  file.startsWith("script/guard/") ||
  file === ".opencode/plugins/guard.ts" ||
  file.startsWith(".husky/") ||
  /^\.github\/workflows\/guard[^/]*\.yml$/.test(file)

export const isProtected = (file: string) =>
  PROTECTED_PATHS.some((prefix) => file.startsWith(prefix)) || PROTECTED_GLOBS.some((pattern) => pattern.test(file))

export const ROOT_INPUT = /^(package\.json|bun\.lock|bunfig\.toml|tsconfig[^/]*\.json|patches\/)/
export const EDIT_SOURCE = /^packages\/.*\.[cm]?[jt]sx?$/
export const PACKAGE_SOURCE = "packages/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"
export const SOURCE = /\.(ts|tsx|mts|cts|js|jsx)$/
export const GENERATED = /(^|\/)(generated|generated-effect)\/|\.gen\./
export const PATCH = /^patches\/.+\.patch$/
export const PLAN = /^docs\/plans\/.+\.md$/
export const countedSource = (f: string) => isSrcFile(f) && SOURCE.test(f) && !f.endsWith(".d.ts") && !GENERATED.test(f)
export const isRuntimeSource = (file: string) => isSrcFile(file) && RUNTIME.test(file)
export const isTypedSource = (file: string) =>
  isRuntimeSource(file) && /(?<!\.d)\.[cm]?tsx?$/.test(file) && !GENERATED_SOURCES.has(file)
export const isStructuralFile = (file: string) =>
  isRuntimeSource(file) && /\.[cm]?[jt]sx?$/.test(file) && !file.endsWith(".d.ts") && !GENERATED_SOURCES.has(file)

export function structuralScope(files: string[], current: SourceView, prior?: SourceView) {
  const changed = files.filter((file) => isRuntimeSource(file) && (!prior || current.read(file) !== prior.read(file)))
  if (!prior || !changed.length) return { changed, previous: [] }
  return {
    changed,
    previous: [
      ...changed.filter((file) => prior.read(file) !== undefined),
      ...prior.parsed.filter((file) => isRuntimeSource(file) && !current.available.has(file)),
    ],
  }
}

export function applicable(file: string) {
  const test = isTestFile(file)
  const src = isSrcFile(file)
  return RATCHETS.filter(
    (rule) =>
      (rule.scope !== "src" || src) &&
      (rule.scope !== "test" || test) &&
      (!rule.packages || rule.packages.test(file)) &&
      (!rule.only || rule.only.test(file)) &&
      !rule.exclude?.test(file),
  )
}

const METADATA = /(^|\/)(package\.json|tsconfig(\.[^/]+)?\.json|bunfig\.toml)$/
export function checkScope(args: string[]) {
  const repo = path.resolve(args[0] && !args[0].startsWith("--") ? args[0] : ".")
  const commitRef = flag(args, "--commit")
  const staged = args.includes("--staged")
  const since = flag(args, "--changed-since")
  const inventory = args.includes("--inventory")
  const feedback = args.includes("--syntax-only")
  const only: string[] | undefined =
    flag(args, "--files")
      ?.split(",")
      .map((f) => posix(f.trim()))
      .filter(Boolean) ?? changedPaths(repo, staged, since, commitRef)
  const full = !feedback && (inventory || !only)
  const lintAll =
    !only ||
    inventory ||
    only.some(
      (file) =>
        METADATA.test(file) || /(^|\/)(\.oxlintrc\.json|\.eslintignore|\.gitignore|bun\.lock|turbo\.json)$/.test(file),
    )
  const partial = feedback || (!full && !since && !only?.some((file) => METADATA.test(file)))
  const mode = inventory
    ? "inventory"
    : feedback
      ? "feedback"
      : staged
        ? "staged"
        : commitRef
          ? `commit ${commitRef}`
          : since
            ? `changed-since ${since}`
            : only
              ? "files"
              : "worktree"
  const selected = !full && only ? new Set(only) : undefined
  return { repo, args, commitRef, staged, since, inventory, feedback, only, selected, full, partial, lintAll, mode }
}

export type CheckScope = ReturnType<typeof checkScope>

export function preflightPlatforms(value: string) {
  const names = [
    ...new Set(
      value
        .split(/[\s,]+/)
        .map((name) => name.toLowerCase())
        .filter(Boolean),
    ),
  ]
  if (!names.length || names.some((name) => !["linux", "macos", "windows"].includes(name)))
    throw new Error(`未知平台：${value || "（空）"}。可选 linux, macos, windows`)
  return names
}

// 从起点沿边加入所有可达项。Set 迭代会访问新加入的项，每个节点只展开一次。
export function closure(edges: Map<string, Set<string>>, start: string[]) {
  const seen = new Set(start)
  for (const item of seen) {
    for (const next of edges.get(item) ?? []) seen.add(next)
  }
  return seen
}

export function guardPlan(files: string[], repo = process.cwd(), requested?: string) {
  // 根配置不经过 import 图；改动它们时，所有主线测试包都要跑全量。
  const global = files.some((f) =>
    /^(?:package\.json|bun\.lock|bunfig\.toml|tsconfig(?:\.[^/]+)?\.json|turbo\.json)$/.test(f),
  )
  const config = /^(package\.json|bunfig\.toml|tsconfig(?:\.[^/]+)?\.json)$/

  const patches = files.filter((f) => f.startsWith("patches/"))
  const affected = new Set<string>()
  if (patches.length) {
    const lock = loadLock(repo)
    const owners = new Map<string, Set<string>>()
    const add = (name: string, m: DependencyFields, workspace = false) => {
      const dependencies = {
        ...m.dependencies,
        ...m.optionalDependencies,
        ...m.peerDependencies,
        ...(workspace && m.devDependencies),
      }
      for (const dep of Object.keys(dependencies)) {
        const parents = owners.get(dep) ?? new Set<string>()
        parents.add(name)
        owners.set(dep, parents)
      }
    }

    const nameOf = (key: string) => key.slice(0, key.indexOf("@", 1))
    for (const [spec, ...rest] of Object.values(lock.packages))
      add(nameOf(spec), rest.find((v): v is DependencyFields => !!v && typeof v === "object") ?? {})
    for (const [dir, m] of Object.entries(lock.workspaces)) {
      if (dir) add(m.name, m, true)
    }

    for (const file of patches) {
      const keys = Object.keys(lock.patchedDependencies).filter((k) => lock.patchedDependencies[k] === file)
      // 删除或重命名补丁时，当前锁文件可能已没有旧映射；此时只在主线范围内升级。
      if (!keys.length) {
        for (const pkg of RUNTIME_PACKAGES) affected.add(pkg)
        continue
      }
      const seen = closure(owners, keys.map(nameOf))
      for (const p of RUNTIME_PACKAGES) {
        if (seen.has(lock.workspaces["packages/" + p]?.name)) affected.add(p)
      }
    }
  }

  // 包配置、共享测试夹具和迁移都可能影响 import 图无法定位的用例；只升级所属包。
  const full = (pkg: string) => {
    if (!RUNTIME_PACKAGES.includes(pkg)) return false
    if (global || affected.has(pkg)) return true
    return files.some((file) => {
      if (!file.startsWith("packages/" + pkg + "/")) return false
      const relative = path.posix.relative("packages/" + pkg, file)
      return (
        [config, /^tests?\/(preload\.[cm]?[jt]s$|fixture\/|lib\/|fake\/)/, /\.sql\.ts$/].some((rule) =>
          rule.test(relative),
        ) || /^packages\/core\/(migration|drizzle)\//.test(file)
      )
    })
  }

  // 平台敏感路径决定 preflight 是否需要跨平台，不扩大测试包的范围。
  const sensitive =
    global ||
    affected.size > 0 ||
    files.some(
      (f) =>
        (RUNTIME.test(f) && f.endsWith("/package.json")) ||
        (RUNTIME_SOURCE.test(f) &&
          /shell|pty|process|spawn|win32|windows|flock|which|glob|watcher|clipboard|terminal|editor|fs-util|filesystem|path|encoding|decoding/i.test(
            f,
          )),
    )

  const platforms = preflightPlatforms(
    requested ||
      (sensitive
        ? process.env.GUARD_PREFLIGHT_PLATFORMS || "macos,linux"
        : process.env.GUARD_PREFLIGHT_FULL_PLATFORMS || "linux"),
  )

  return {
    main: RUNTIME_PACKAGES,
    contracts: CONTRACT_PACKAGES,
    full,
    sensitive,
    platforms,
    // 基准自身、主线运行时输入和影响它的依赖补丁触发性能基准。
    bench:
      global ||
      affected.size > 0 ||
      files.some(
        (f) =>
          f.startsWith("script/guard/bench/") ||
          RUNTIME_SOURCE.test(f) ||
          f === "packages/tui/test/fixture/tui-runtime.ts" ||
          f === "packages/opencode/test/tool/fixtures/models-api.json" ||
          RUNTIME_PACKAGES.some((pkg) => config.test(path.posix.relative("packages/" + pkg, f))),
      ),
    suite: (f: string) => RUNTIME.test(f) && !f.includes("/e2e/"),
    stopContracts: CONTRACT_PACKAGES.filter((p) =>
      files.some((f) => f.startsWith("script/guard/") || f.startsWith("packages/" + p + "/")),
    ),
  }
}
