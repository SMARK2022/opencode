#!/usr/bin/env bun
// 分层门禁入口。hook、插件、CI 都调用它，层级决定检查对象。
//
//   bun script/guard/gate.ts commit --message <file>    commit-msg：暂存区静态检查 + 改动规模（不碰其他 Agent 未暂存的改动）
//   bun script/guard/gate.ts stop --files a.ts,b.ts     Agent 结束回合：只看本会话改过的文件 + 受影响测试
//   bun script/guard/gate.ts push [--since <ref>]       pre-push：待推送提交的静态检查 + 选中测试 + 契约测试 + 按需 preflight
//   bun script/guard/gate.ts suites --since <ref>       CI 平台任务：执行选中测试
// 多余防御由统一规则任务检查。
//   bun script/guard/gate.ts contracts                  CI 契约任务：只跑 schema 和 protocol
//
// 本地不跑全量测试：选测试的结果是全量、或工作区里有会被测试加载的未提交改动时，转交 preflight，
// 在线上对同一个 SHA 跑，通过后再 push 即放行。
// 环境变量（由人设置）：
//   GUARD_TESTS=off|full                  off 不执行测试，必需任务未完成时阻断；full 在本地也跑全量
//   GUARD_PREFLIGHT=off|auto|required     off 不触发 preflight；必需远端检查未完成时阻断
//   GUARD_PREFLIGHT_PLATFORMS             平台敏感改动的 preflight 平台，默认 macos,linux
//   GUARD_PREFLIGHT_FULL_PLATFORMS        只因全量测试而触发的 preflight 平台，默认 linux
import path from "node:path"
import os from "node:os"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import {
  diffPaths,
  exportCommit,
  flag,
  git,
  gitPath,
  pathList,
  pendingPaths,
  posix,
} from "./core/snapshot"
import { MAIN_BRANCH } from "./core/policy"
import { guardPlan, HTTPAPI, HTTP_MODES, isProtected, ROOT_INPUT } from "./core/scope"
import { coveragePlan, syncMaps, type Plan } from "./testing/coverage"
import { UI } from "./ui"

const args = process.argv.slice(2)
const tier = args[0] ?? "commit"
const repo = git(process.cwd(), "rev-parse", "--show-toplevel").out || process.cwd()
const here = import.meta.dir
const ci = process.env.GITHUB_ACTIONS === "true"
const testsMode = ci ? undefined : process.env.GUARD_TESTS
const started = performance.now()
const failures: UI.Failure[] = []
const notes: string[] = []
let waiting = ""

type StepOptions = { cwd?: string; states?: Record<number, UI.State>; progress?: UI.Progress }

// 运行一个步骤：实时显示，结束后一行结果；失败时保留输出与完整日志
async function step(name: string, detail: string, cmd: string[], opts: StepOptions = {}) {
  const task = UI.task(name, detail, opts.progress?.render)
  const p = Bun.spawn(cmd, {
    cwd: opts.cwd ?? repo,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      ...process.env,
      FORCE_COLOR: "0",
      GUARD_TYPESCRIPT: process.env.GUARD_TYPESCRIPT ?? require.resolve("typescript"),
    },
  })
  let out = ""
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) {
      const text = decoder.decode(chunk, { stream: true })
      out += text
      opts.progress?.feed(text)
    }
  }
  await Promise.all([read(p.stdout), read(p.stderr)])
  const code = await p.exited
  const state = opts.states?.[code] ?? (code === 0 ? "ok" : "fail")
  task.done(state, opts.progress?.result())
  if (state === "fail")
    failures.push({
      title: `${name}  ${detail}`,
      code,
      out,
      log: saveLog(`${name}-${detail}`, out),
      summary: cmd[0] === "bun" && cmd[1] === "test" ? UI.failureSummary(out) : [],
    })
  // 通过时也转出放行记录，让人看到哪些提交是按 Guard-Allow-Large 放行的
  if (state === "ok")
    for (const l of out.split("\n")) if (l.includes("已按 Guard-Allow-Large 放行")) UI.sub(l.replace(/^ℹ\s*/, ""))
  return { state, out, code }
}

async function ruleCheck(detail: string, params: string[], base: string, files: string[]) {
  const paths = ["script/guard", ".oxlintrc.json"]
  const policy = await exportCommit(repo, base, paths)
  try {
    const check = (name: string, root: string) =>
      step(name, detail, [
        "bun",
        path.join(root, "script/guard/check.ts"),
        repo,
        ...params,
        "--previous-baseline",
        path.join(policy.dir, "script/guard/baseline.json"),
      ])
    const result = await check("规则检查", policy.dir)
    if (result.state !== "ok") return

    if (!files.some(isProtected)) return

    // 此处只加载候选规则；受检源码快照由 check.ts 导出。
    const tree = params.includes("--staged") ? git(repo, "write-tree") : undefined
    if (tree && !tree.ok) throw new Error(tree.err)
    const ref = tree?.out ?? flag(params, "--commit")
    const snapshot = ref ? await exportCommit(repo, ref, paths) : undefined
    try {
      await check("候选规则", snapshot?.dir ?? repo)
    } finally {
      await snapshot?.cleanup()
    }
  } finally {
    await policy.cleanup()
  }
}

function saveLog(name: string, text: string) {
  const dir = gitPath(repo, "guard", "logs")
  mkdirSync(dir, { recursive: true })
  const file = path.join(
    dir,
    `${name
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60)}-${failures.length + 1}.log`,
  )
  writeFileSync(file, text)
  return posix(path.relative(repo, file))
}

async function planTests(files: string[]) {
  const cache = gitPath(repo, "guard-cache")
  mkdirSync(cache, { recursive: true })
  const dir = mkdtempSync(path.join(cache, "affected-"))
  try {
    const out = path.join(dir, "plan.json")
    const r = await step("选测试", `静态依赖图 · ${files.length} 个文件`, [
      "bun",
      path.join(here, "affected.ts"),
      repo,
      "--files",
      files.join(","),
      "--json",
      out,
    ])
    if (r.state !== "ok") throw new Error(r.out)
    return coveragePlan(repo, files, await Bun.file(out).json())
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// 并行执行：每个测试命令和契约测试各占一个槽位
const LIMIT = Math.max(2, Math.floor(os.availableParallelism() / 2))
async function parallel(jobs: (() => Promise<unknown>)[]) {
  const queue = [...jobs]
  await Promise.all(
    Array.from({ length: Math.min(LIMIT, queue.length) }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await job()
    }),
  )
}

// 本地不跑全量（转交 preflight，CI 里照跑；GUARD_TESTS=full 时本地也跑）；返回测试任务和被转交的包
function testJobs(plans: Plan[]) {
  const deferred: string[] = []
  const jobs = plans.flatMap((plan) => {
    const scope = plan.full ? "全量" : `${plan.tests.length} 个文件`
    if (plan.full && !ci && testsMode !== "full") {
      UI.line("skip", "测试", `${plan.pkg} · ${scope}`, "本地不跑全量，转交 preflight")
      deferred.push(plan.pkg)
      return []
    }
    const cwd = path.join(repo, plan.pkg)
    const ordinary = plan.tests.filter((t) => !HTTP_MODES.has(t))
    const rel = plan.full ? [] : ordinary.map((t) => `./${posix(path.relative(cwd, path.join(repo, t)))}`)
    const jobs = [
      async () =>
        step(
          "测试",
          `${plan.pkg} · ${scope} · ${plan.via}`,
          [...plan.command, "--dots", "--preload", path.join(here, "testing", "leak-preload.ts"), ...rel],
          { cwd, progress: await UI.testProgress(cwd, rel) },
        ),
    ]
    return [
      ...(plan.full || ordinary.length ? jobs : []),
      ...plan.tests
        .filter((t) => HTTP_MODES.has(t))
        .map(
          (t) => () =>
            step(
              "HTTP API",
              t,
              ["bun", "test", path.join(repo, HTTPAPI), "--test-name-pattern", `^${HTTP_MODES.get(t)}$`],
              { cwd: here },
            ),
        ),
    ]
  })
  return { jobs, deferred }
}

// push 验证固定契约；stop 只验证计划选中的契约包。
const contractJobs = (packages = guardPlan([]).contracts) =>
  packages.map(
    (pkg) => () => step("契约测试", pkg, ["bun", "test", "./test"], { cwd: path.join(repo, "packages", pkg) }),
  )

// 跨平台 / 全量测试交给 GitHub：同一个 SHA 通过后再 push 即放行
async function preflight(sha: string, base: string, plan: ReturnType<typeof guardPlan>, reason: string) {
  const mode = process.env.GUARD_PREFLIGHT ?? "auto"
  if (!["off", "auto", "required"].includes(mode)) throw new Error(`未知 preflight 模式：${mode}`)
  const why = plan.bench ? "性能基准" : reason
  if (mode === "off") {
    waiting = `GUARD_PREFLIGHT=off：${why}尚未验证`
    return
  }

  const r = await step(
    "preflight",
    `${sha.slice(0, 8)} · ${plan.platforms.join(",")} · ${why}`,
    ["bun", path.join(here, "preflight.ts"), "ensure", "--sha", sha, "--base", base],
    { states: { 0: "ok", 10: "wait" } },
  )
  if (r.state !== "fail") for (const l of r.out.trim().split("\n").filter(Boolean)) UI.sub(l)
  if (r.state === "wait") waiting = "通过后再 push 一次即可，本地不用等"
}

async function push() {
  const revision = git(repo, "rev-parse", "--verify", `${flag(args, "--sha") ?? "HEAD"}^{commit}`)
  if (!revision.ok) throw new Error(`无法解析待推送提交：${revision.err}`)
  const sha = revision.out
  const since = flag(args, "--since") ?? `origin/${MAIN_BRANCH}`
  const comparison = git(repo, "rev-parse", "--verify", `${since}^{commit}`)
  if (!comparison.ok) throw new Error(`无法解析比较基准：${comparison.err}`)
  const base = comparison.out
  const diff = diffPaths(repo, base, sha)
  if (!diff.ok) throw new Error(`无法计算待检改动：${diff.err}`)
  const range = pathList(diff.out)
  const testing = testsMode !== "off"
  if (!testing) notes.push("GUARD_TESTS=off：本地未执行测试与契约")

  const plan = guardPlan(range, repo)
  const remote = !ci && range.length > 0 && testsMode === undefined && process.env.GUARD_PREFLIGHT !== "off"
  if (remote) return preflight(sha, base, plan, "主线验证")

  // 规则检查与选测试互不依赖，同时进行
  if (testing) syncMaps(repo, notes)
  const [, selection] = await Promise.all([
    ruleCheck(
      `${since}..${sha.slice(0, 8)} · ${range.length} 个文件`,
      ["--commit", sha, "--changed-since", base],
      base,
      range,
    ),
    testing ? planTests(range) : undefined,
  ])

  const deferred: string[] = []
  if (!testing && range.length) deferred.push("测试与契约")
  if (!failures.length && selection) {
    // 测试跑在工作区上：待推送提交就是 HEAD，且测试会加载的包里没有未提交改动时，本地结果才代表这个提交
    const pending = pendingPaths(repo).filter(
      (file) => ROOT_INPUT.test(file) || selection.inputs.some((dir) => file.startsWith(dir + "/")),
    )
    const head = git(repo, "rev-parse", "HEAD").out
    if (sha === head && !pending.length) {
      const tests = testJobs(selection.plans)
      deferred.push(...tests.deferred)
      await parallel([...tests.jobs, ...contractJobs()])
    } else {
      const why = sha !== head ? "待推送提交不是当前检出" : `${pending.length} 处未提交改动会被测试加载`
      UI.line("wait", "工作区", why, "测试交给 preflight")
      if (pending.length)
        notes.push(`测试会加载这些未提交的改动，本地结果不能代表待推送提交：\n${pending.slice(0, 20).join("\n")}`)
      deferred.push("提交快照的测试与契约")
    }
  }
  if (!failures.length && (plan.sensitive || plan.bench || deferred.length))
    await preflight(sha, base, plan, deferred.join("、") || "主线验证")
}

async function main() {
  if (tier === "commit") {
    const message = flag(args, "--message")
    const changed = diffPaths(repo, "HEAD", undefined, true)
    if (!changed.ok) throw new Error(changed.err)
    await ruleCheck(
      "暂存区",
      ["--staged", ...(message ? ["--message", message] : [])],
      "HEAD",
      changed.out.split("\0").filter(Boolean),
    )
  } else if (tier === "stop") {
    const files = (flag(args, "--files") ?? "").split(",").map(posix).filter(Boolean)
    if (!files.length) return 0
    const [, selection] = await Promise.all([
      ruleCheck(`本会话 ${files.length} 个文件`, ["--files", files.join(",")], "HEAD", files),
      testsMode === "off" ? undefined : planTests(files),
    ])
    if (!failures.length && selection) {
      const tests = testJobs(selection.plans)
      await parallel([...tests.jobs, ...contractJobs(guardPlan(files, repo).stopContracts)])
    }
  } else if (tier === "suites") {
    const range = diffPaths(repo, flag(args, "--since")!, "HEAD")
    if (!range.ok) throw new Error(range.err)
    const files = range.out.split("\0").filter(Boolean)
    if (testsMode !== "off") syncMaps(repo, notes)
    const selection = await planTests(files)
    if (!failures.length) {
      const tests = testJobs(selection.plans)
      await parallel(tests.jobs)
      if (tests.deferred.length) waiting = `${tests.deferred.join("、")} 尚未验证`
    }
  } else if (tier === "push") {
    await push()
  } else if (tier === "contracts") {
    await parallel(contractJobs())
  } else {
    console.error(`未知层级：${tier}（可选 commit | stop | push | suites | contracts）`)
    return 2
  }

  for (const n of notes) UI.note(n)
  for (const failure of failures) UI.showFailure(failure)
  if (tier === "push" || failures.length || waiting) {
    const ms = performance.now() - started
    if (failures.length) {
      UI.line("fail", `未通过（${failures.length} 个步骤）`, "", "", ms)
      if (ci && process.env.GUARD_LOG_ARTIFACT)
        UI.sub(`上传完成后下载完整日志：本次 Actions 运行 → Summary → Artifacts → ${process.env.GUARD_LOG_ARTIFACT}`)
      if (tier === "stop" && failures.every((f) => f.code !== 1)) return 2
      return 1
    }
    if (waiting) {
      UI.line("wait", "等待 preflight", waiting)
      return 1
    }
    UI.line("ok", "全部通过", "", "", ms)
  }
  return 0
}

if (import.meta.main) {
  try {
    process.exit(await main())
  } catch (error) {
    console.error(`[gate] 执行异常：${error instanceof Error ? error.message : error}`)
    process.exit(2)
  }
}
