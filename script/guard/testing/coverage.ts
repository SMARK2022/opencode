// 覆盖率图提供候选测试；图不完整、基线不可用或改动没有覆盖时，必须回到静态依赖图。
import path from "node:path"
import os from "node:os"
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { ALWAYS_RUN } from "../core/policy"
import { guardPlan, TEST_FILE, HTTPAPI, HTTP_MODES } from "../core/scope"
import {
  posix,
  pjoin,
  git,
  gitPath,
  originRepo,
  listFiles,
  previousRanges,
  readGit,
  worktreeChanges,
} from "../core/snapshot"
import type { TestPlan } from "./affected"

export type CoverageMap = {
  version: 2
  commit: string
  pkg: string
  tests: Record<string, Record<string, number[]> | null>
}

export async function buildCoverageMap(pkgDir: string, out: string, jobs = 4) {
  if (!Number.isSafeInteger(jobs) || jobs < 1) throw new Error("--jobs 必须是正整数")
  pkgDir = await realpath(pkgDir)
  const repo = readGit(pkgDir, "rev-parse", "--show-toplevel")
  const rel = posix(path.relative(repo, pkgDir))
  const tests = (await listFiles(pkgDir, "**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}")).filter(
    (file) => TEST_FILE.test(file) && !file.split("/").includes("e2e"),
  )
  if (rel === "packages/opencode" && (await Bun.file(path.join(repo, HTTPAPI)).exists()))
    tests.push(...[...HTTP_MODES.keys()].map((test) => posix(path.relative(pkgDir, path.join(repo, test)))))
  if (!tests.length) throw new Error("没有发现可建图的测试：" + rel)
  const map: CoverageMap = { version: 2, commit: readGit(repo, "rev-parse", "HEAD"), pkg: rel, tests: {} }
  const tmp = await mkdtemp(path.join(os.tmpdir(), "guard-covmap-"))
  const failures: string[] = []
  let next = 0
  try {
    const workers = await Promise.allSettled(
      Array.from({ length: Math.min(jobs, tests.length) }, async () => {
        while (next < tests.length) {
          const index = next++
          const test = tests[index]
          const dir = path.join(tmp, String(index))
          const key = pjoin(rel, test)
          const httpapi = HTTP_MODES.get(key)
          const proc = Bun.spawn(
            [
              process.execPath,
              "test",
              "--timeout=30000",
              "--coverage",
              "--coverage-reporter=lcov",
              "--coverage-dir=" + dir,
              ...(httpapi ? [path.join(repo, HTTPAPI), "--test-name-pattern", `^${httpapi}$`] : ["./" + test]),
            ],
            {
              cwd: httpapi ? path.join(repo, "script/guard") : pkgDir,
              stdout: "pipe",
              stderr: "pipe",
            },
          )
          const [code, stdout, stderr] = await Promise.all([
            proc.exited,
            new Response(proc.stdout).text(),
            new Response(proc.stderr).text(),
          ])
          const lcov = Bun.file(path.join(dir, "lcov.info"))
          if (code === 0 && (await lcov.exists())) {
            const text = await lcov.text()
            try {
              map.tests[key] = parseLcov(text, repo, httpapi ? path.join(repo, "script/guard") : pkgDir)
              continue
            } catch (error) {
              console.warn(`${key}: ${error}`)
            }
          }
          map.tests[key] = null
          // 子测试诊断保留在日志中，前缀与外层 Bun reporter 的 (fail) 行区分。
          console.warn(`跳过覆盖记录：${key}（退出码 ${code}）\n${(stdout + "\n" + stderr).replace(/^/gm, "| ")}`)
        }
      }),
    )
    for (const worker of workers) if (worker.status === "rejected") failures.push(String(worker.reason))
    if (failures.length) throw new Error("覆盖率建图进程失败：\n" + failures.join("\n"))
    if (Object.values(map.tests).some(Boolean)) await Bun.write(out, JSON.stringify(map))
    return map
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}

export async function selectTests(pkgDir: string, mapFile: string, restrict?: string[], candidates?: string[]) {
  pkgDir = await realpath(pkgDir)
  const repo = readGit(pkgDir, "rev-parse", "--show-toplevel")
  const pkg = posix(path.relative(repo, pkgDir))
  const exists = (test: string) => Bun.file(path.join(repo, HTTP_MODES.has(test) ? HTTPAPI : test)).exists()
  const map: unknown = await Bun.file(mapFile).json()
  if (!validMap(map, pkg)) return { mode: "stale", reason: "覆盖率图格式或完整性版本不匹配" }
  if (!git(repo, "cat-file", "-e", map.commit + "^{commit}").ok) return { mode: "stale", reason: "本地没有建图提交" }
  if (!git(repo, "merge-base", "--is-ancestor", map.commit, "HEAD").ok)
    return { mode: "stale", reason: "建图提交不在当前历史上" }
  const modified = worktreeChanges(repo, map.commit)
  const changed = restrict ? restrict.filter((f) => modified.has(f)) : [...modified]
  const plan = guardPlan(restrict ?? changed, repo)
  const tests = candidates ?? []
  if (!candidates) {
    for (const file of await listFiles(pkgDir, "**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}")) {
      const test = pjoin(pkg, file)
      if (TEST_FILE.test(test) && plan.suite(test)) tests.push(test)
    }
    if (pkg === "packages/opencode" && (await exists(HTTPAPI))) tests.push(...HTTP_MODES.keys())
  }
  for (const test of tests) {
    const file = HTTP_MODES.has(test) ? HTTPAPI : test
    if (!(test in map.tests) || modified.has(file)) map.tests[test] = null
  }
  if (plan.full(pkg.slice(9)))
    return {
      mode: "full",
      tests: Object.keys(map.tests),
      reason: "包级输入改动",
    }
  const covered = new Set(Object.values(map.tests).flatMap((coverage) => Object.keys(coverage ?? {})))
  const selected = new Set<string>()
  for (const [test, coverage] of Object.entries(map.tests))
    if (coverage === null && (await exists(test))) selected.add(test)
  const unmapped: string[] = []
  for (const file of changed) {
    if (file.startsWith(pkg + "/") && TEST_FILE.test(file)) {
      if (await Bun.file(path.join(repo, file)).exists()) selected.add(file)
      else unmapped.push(file)
      continue
    }
    if (!covered.has(file)) {
      unmapped.push(file)
      continue
    }
    const ranges = previousRanges(repo, map.commit, file)
    const hits = Object.entries(map.tests).filter(([, coverage]) =>
      coverage?.[file]?.some((line) => ranges.some(([start, end]) => line >= start && line <= end)),
    )
    if (!hits.length) unmapped.push(file)
    for (const [test] of hits) {
      if (await exists(test)) selected.add(test)
      else unmapped.push(file)
    }
  }
  return { mode: "files", tests: [...selected].sort(), unmapped: [...new Set(unmapped)].sort() }
}

function parseLcov(text: string, repo: string, cwd: string) {
  const out: Record<string, number[]> = {}
  let file = ""
  for (const line of text.split("\n")) {
    if (line.startsWith("SF:")) {
      file = posix(path.relative(repo, path.resolve(cwd, line.slice(3))))
      if (file.startsWith("../") || path.isAbsolute(file))
        file = "" // 测试运行时写到临时目录的文件不是仓库源码
      else out[file] ??= []
    }
    if (!line.startsWith("DA:") || !file) continue
    const [number, hits] = line.slice(3).split(",").map(Number)
    if (!Number.isSafeInteger(number) || number < 1 || !Number.isFinite(hits) || hits < 0) {
      throw new Error("无效 lcov 行：" + line)
    }
    if (hits > 0) out[file].push(number)
  }
  if (!Object.keys(out).length) throw new Error("lcov 没有任何源文件记录")
  return out
}

function validMap(value: unknown, pkg: string): value is CoverageMap {
  if (!value || typeof value !== "object") return false
  const map = value as Partial<CoverageMap>
  if (map.version !== 2 || map.pkg !== pkg || typeof map.commit !== "string" || !/^[a-f0-9]{40}$/.test(map.commit))
    return false
  if (!map.tests || typeof map.tests !== "object" || Array.isArray(map.tests) || !Object.keys(map.tests).length)
    return false
  return Object.entries(map.tests).every(
    ([test, coverage]) =>
      (test.startsWith(pkg + "/") || (pkg === "packages/opencode" && HTTP_MODES.has(test))) &&
      TEST_FILE.test(HTTP_MODES.has(test) ? HTTPAPI : test) &&
      typeof coverage === "object" &&
      !Array.isArray(coverage) &&
      Object.entries(coverage ?? {}).every(
        ([file, lines]) =>
          file &&
          !file.startsWith("../") &&
          !path.isAbsolute(file) &&
          Array.isArray(lines) &&
          lines.every((line) => Number.isSafeInteger(line) && line > 0),
      ),
  )
}

// 覆盖率图由 nightly 发布到 release「guard-coverage-map」；本地没有或超过一天才去取（GUARD_MAP_SYNC=off 关闭）
export function syncMaps(repo: string, notes: string[]) {
  if (process.env.GUARD_MAP_SYNC === "off") return
  const dir = gitPath(repo, "guard-cache")
  const probe = Bun.file(path.join(dir, "coverage-map-opencode.json"))
  if (probe.size > 0 && Date.now() - probe.lastModified < 86_400_000) return
  const slug = originRepo(repo)
  const cmd = [
    "gh",
    "release",
    "download",
    "guard-coverage-map",
    ...(slug ? ["-R", slug] : []),
    "--pattern",
    "coverage-map-*.json",
    "--dir",
    dir,
    "--clobber",
  ]
  const r = Bun.which("gh") ? Bun.spawnSync(cmd, { cwd: repo, stdout: "pipe", stderr: "pipe" }) : undefined
  if (r?.exitCode !== 0)
    notes.push("没有取到覆盖率图（gh release download guard-coverage-map），本次按静态依赖图选测试")
}

export async function coveragePlan(repo: string, files: string[], selection: { plan: TestPlan[]; inputs: string[] }) {
  const plans = selection.plan.map((p) => ({ ...p, full: p.mode === "full", via: "静态依赖图" }))
  for (const plan of plans) {
    if (plan.pkg === "script/guard" || plan.full) continue
    const map = gitPath(repo, "guard-cache", `coverage-map-${plan.pkg.split("/").slice(1).join("-")}.json`)
    if (!Bun.file(map).size) continue

    // 覆盖率图是可选输入；读取或比较失败时保留已经算好的静态计划。
    const dir = path.join(repo, plan.pkg)
    const pick = await selectTests(dir, map, files, plan.tests).catch(() => undefined)
    if (!pick || pick.mode === "stale") continue
    if (pick.unmapped?.length) {
      plan.tests = [...new Set([...plan.tests, ...(pick.tests ?? [])])]
      continue
    }
    plan.full = pick.mode === "full"
    plan.tests = [...new Set([...(pick.tests ?? []), ...plan.tests.filter((f) => ALWAYS_RUN.some((re) => re.test(f)))])]
    plan.via = "覆盖率图"
  }
  return { plans: plans.filter((p) => p.full || p.tests.length), inputs: selection.inputs }
}
export type Plan = Awaited<ReturnType<typeof coveragePlan>>["plans"][number]
