import { describe, expect, test } from "bun:test"
import { Glob } from "bun"
import path from "node:path"
import os from "node:os"
import { mkdir, mkdtemp, readdir, rm, symlink } from "node:fs/promises"
import { GATE_STEP, environmentFailure, preflightRuns, preflightState, type PreflightRun } from "../preflight"
import { preflightPlatforms } from "../core/scope"

const base = "1".repeat(40)

function run(platforms: string[], changes: Partial<PreflightRun> = {}): PreflightRun {
  return {
    databaseId: 1,
    status: "completed",
    conclusion: "success",
    event: "workflow_dispatch",
    displayTitle: `preflight base=${base} · preflight/fixture · ${platforms.join(",")}`,
    url: "https://github.com/example/repo/actions/runs/1",
    createdAt: "2026-01-01T00:00:00Z",
    jobs: platforms.map((platform) => ({
      name: `preflight / ${platform} / ${base}`,
      status: "completed",
      conclusion: "success",
    })),
    ...changes,
  }
}

describe("preflight platform coverage", () => {
  test("requires every requested platform and accepts additional successful platforms", () => {
    expect(preflightState([run(["linux"])], ["linux", "macos"], base).kind).toBe("none")
    expect(preflightState([run(["linux", "macos", "windows"])], ["linux", "macos"], base).kind).toBe("green")
  })

  test("a skipped or failed required job cannot be accepted as green", () => {
    for (const conclusion of ["skipped", "failure", "cancelled", null]) {
      const current = run(["linux"])
      current.jobs[0].conclusion = conclusion
      expect(preflightState([current], ["linux"], base).kind).toBe("failed")
    }
  })

  test("只有汇总确认的 macOS 缺机才放行，其他平台仍须成功", () => {
    const current = run(["macos", "linux"], { conclusion: "failure" })
    current.jobs[0].conclusion = "failure"
    const state = () => preflightState([current], ["macos", "linux"], base).kind
    expect(state()).toBe("failed")
    current.jobs[0].conclusion = "cancelled"
    current.jobs.push({
      name: "guard-required",
      status: "completed",
      conclusion: "success",
      steps: [{ name: "macOS runner unavailable", conclusion: "success" }],
    })
    expect(state()).toBe("warning")
    current.conclusion = "cancelled"
    current.jobs.push({ name: "optional", status: "completed", conclusion: "failure" })
    expect(state()).toBe("warning")
    current.jobs[1].conclusion = "failure"
    expect(state()).toBe("failed")
    current.jobs[1].conclusion = "success"
    current.conclusion = "failure"
    expect(state()).toBe("failed")
  })

  test("a newer failure or pending execution supersedes an older success", () => {
    const old = run(["linux"])
    const failed = run(["linux"], { databaseId: 2, conclusion: "failure", createdAt: "2026-01-02T00:00:00Z" })
    expect(preflightState([old, failed], ["linux"], base).kind).toBe("failed")
    expect(preflightState([old, { ...failed, status: "in_progress", jobs: [] }], ["linux"], base).kind).toBe("running")
    expect(preflightState([old, { ...failed, jobs: [] }], ["linux"], base).kind).toBe("failed")
    expect(preflightState([failed, { ...old, updatedAt: "2026-01-03T00:00:00Z" }], ["linux"], base).kind).toBe("green")
  })

  test("a different comparison base and mismatched executed jobs cannot certify the requested range", () => {
    expect(preflightState([run(["linux"])], ["linux"], "2".repeat(40)).kind).toBe("none")
    const current = run(["linux"])
    current.jobs[0].name = `preflight / linux / ${"2".repeat(40)}`
    expect(preflightState([current], ["linux"], base).kind).toBe("failed")
  })

  test("push and PR workflows do not certify preflight", () => {
    expect(
      preflightState([run(["linux"], { event: "push" }), run(["linux"], { event: "pull_request" })], ["linux"], base)
        .kind,
    ).toBe("none")
  })

  test("platform input is normalized and rejects empty or unknown matrices", () => {
    expect(preflightPlatforms("Linux,macos linux")).toEqual(["linux", "macos"])
    expect(() => preflightPlatforms("")).toThrow("未知平台")
    expect(() => preflightPlatforms("linux,freebsd")).toThrow("未知平台")
  })
})

test("failed GitHub queries throw instead of becoming an empty or successful run", () => {
  expect(() => preflightRuns(() => ({ ok: false, out: "", err: "query denied" }), "example/repo", "HEAD")).toThrow(
    "查询 preflight 运行失败",
  )
  expect(() =>
    preflightRuns(
      (...args) =>
        args[1] === "list"
          ? { ok: true, out: JSON.stringify([run(["linux"])]), err: "" }
          : { ok: false, out: "", err: "jobs unavailable" },
      "example/repo",
      "HEAD",
    ),
  ).toThrow("查询 preflight 平台结果失败")
})

test("a missing comparison base returns an execution error before remote dispatch", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-preflight-test-"))
  try {
    const git = (...args: string[]) => Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "pipe", stderr: "pipe" })
    expect(git("init", "-q").exitCode).toBe(0)
    expect(
      git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "--allow-empty", "-qm", "fixture")
        .exitCode,
    ).toBe(0)
    const result = Bun.spawnSync(
      [
        process.execPath,
        path.resolve(import.meta.dir, "../preflight.ts"),
        "ensure",
        "--base",
        "missing",
        "--platforms",
        "linux",
      ],
      {
        cwd: dir,
        stdout: "pipe",
        stderr: "pipe",
      },
    )
    expect(result.exitCode).toBe(2)
    expect(result.stderr.toString()).toContain("无法解析比较基准")
    expect(result.stdout.toString()).not.toContain("已启动")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("CI classification uses the same exact comparison commits as push validation", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-plan-test-"))
  try {
    const git = (...args: string[]) => Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "pipe", stderr: "pipe" })
    const commit = () => {
      expect(git("add", ".").exitCode).toBe(0)
      expect(
        git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "--allow-empty", "-qm", "fixture")
          .exitCode,
      ).toBe(0)
      return git("rev-parse", "HEAD").stdout.toString().trim()
    }
    expect(git("init", "-q").exitCode).toBe(0)
    const original = commit()
    await Bun.write(path.join(dir, "packages/core/src/中文.ts"), "export const value = 1\n")
    const comparison = commit()
    expect(git("checkout", "-q", "--detach", original).exitCode).toBe(0)
    await Bun.write(path.join(dir, "README.md"), "fixture\n")
    commit()
    const result = Bun.spawnSync(
      [process.execPath, path.resolve(import.meta.dir, "../ci.ts"), "plan", "--base", comparison],
      {
        cwd: dir,
        env: { ...process.env, GITHUB_OUTPUT: "" },
        stdout: "pipe",
        stderr: "pipe",
      },
    )
    expect(result.exitCode).toBe(0)
    expect(result.stdout.toString()).toContain("files=2")
    expect(result.stdout.toString()).toContain("runtime=true")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("主线 Bun 测试仍然执行资源泄漏门禁", async () => {
  await using repo = await gateRepo({
    "packages/llm/package.json": JSON.stringify({ name: "@fixture/llm", scripts: { test: "bun test" } }),
    "packages/llm/test/leak.test.ts": `
      import { test } from "bun:test"
      test("child", () => {
        Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 60_000)"], {
          stdout: "ignore",
          stderr: "ignore",
        })
      })`,
  })
  const r = Bun.spawnSync(
    [
      process.execPath,
      path.resolve(import.meta.dir, "../gate.ts"),
      "stop",
      "--files",
      "packages/llm/test/leak.test.ts",
    ],
    { cwd: repo.dir, env: { ...process.env, GITHUB_ACTIONS: "true" } },
  )
  expect(r.exitCode).toBe(1)
  expect(r.stdout.toString()).toContain("leakedChildren")
})

test("gate reports early failures before the output tail and keeps each suite log", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-failure-summary-"))
  try {
    expect(Bun.spawnSync(["git", "init", "-q", dir]).exitCode).toBe(0)
    await installPolicy(dir)
    expect(Bun.spawnSync(["git", "-C", dir, "add", "script/guard", ".oxlintrc.json"]).exitCode).toBe(0)
    expect(
      Bun.spawnSync([
        "git",
        "-C",
        dir,
        "-c",
        "user.name=guard",
        "-c",
        "user.email=guard@example.test",
        "commit",
        "-qm",
        "policy",
      ]).exitCode,
    ).toBe(0)
    const pkg = path.join(dir, "packages/llm")
    const other = path.join(dir, "packages/plugin")
    await Bun.write(
      path.join(other, "package.json"),
      JSON.stringify({ name: "@fixture/plugin", scripts: { test: "bun test" } }),
    )
    await Bun.write(
      path.join(pkg, "package.json"),
      JSON.stringify({
        name: "@fixture/llm",
        scripts: { test: "bun test" },
      }),
    )
    await Bun.write(
      path.join(pkg, "unit/sample.test.ts"),
      `import { test, expect } from "bun:test"
      test("early case", () => expect(12).toBe(34))
      test("late case", () => { console.error("x".repeat(9000)); throw new Error("late diagnostic") })`,
    )
    await Bun.write(
      path.join(other, "test/sample.test.ts"),
      'import { test } from "bun:test"; test("other suite", () => { throw new Error("other diagnostic") })',
    )
    const result = Bun.spawnSync(
      [
        process.execPath,
        path.resolve(import.meta.dir, "../gate.ts"),
        "stop",
        "--files",
        "packages/llm/package.json,packages/plugin/package.json",
      ],
      { cwd: dir, env: { ...process.env, GITHUB_ACTIONS: "true", GUARD_LOG_ARTIFACT: "guard-logs-linux" } },
    )
    expect(result.exitCode).toBe(1)
    const output = result.stdout.toString()
    const summary = output.match(/失败摘要（2 条[^\n]*\n([\s\S]*?)\n原始输出（仅显示末尾 8000 字符）/)?.[1]
    expect(summary).toMatch(/\(fail\)[^\n]*early case[\s\S]*Expected: 34[\s\S]*Received: 12/)
    expect(summary).toMatch(/\(fail\)[^\n]*late case[\s\S]*error: late diagnostic/)
    expect(output).toContain("Artifacts → guard-logs-linux")
    const logs = Array.from(output.matchAll(/完整日志：([^\r\n]+\.log)/g), (m) => path.resolve(dir, m[1]))
    expect(new Set(logs).size).toBe(2)
    const contents = await Promise.all(logs.map((file) => Bun.file(file).text()))
    expect(contents.some((s) => s.includes("Expected: 34") && s.includes("x".repeat(9000)))).toBe(true)
    expect(contents.some((s) => s.includes("other diagnostic"))).toBe(true)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("parallel gates keep their selected test plans isolated and remove temporary plans", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-parallel-test-"))
  try {
    const git = (...args: string[]) => Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "pipe", stderr: "pipe" })
    expect(git("init", "-q").exitCode).toBe(0)
    await installPolicy(dir)
    expect(git("add", "script/guard", ".oxlintrc.json").exitCode).toBe(0)
    expect(
      git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "--allow-empty", "-qm", "fixture")
        .exitCode,
    ).toBe(0)
    await Bun.write(
      path.join(dir, "packages/llm/package.json"),
      JSON.stringify({ name: "@opencode-ai/llm", scripts: { test: "bun test" } }),
    )
    await Bun.write(
      path.join(dir, "packages/llm/test/pass.test.ts"),
      'import { test, expect } from "bun:test"\ntest("passing suite", () => expect(true).toBe(true))\n',
    )
    await Bun.write(
      path.join(dir, "packages/llm/test/fail.test.ts"),
      'import { test, expect } from "bun:test"\ntest("failing suite", () => expect(true).toBe(false))\n',
    )
    const results = await Promise.all(
      ["pass", "fail"].map(async (name) => {
        const proc = Bun.spawn(
          [
            process.execPath,
            path.resolve(import.meta.dir, "../gate.ts"),
            "stop",
            "--files",
            `packages/llm/test/${name}.test.ts`,
          ],
          {
            cwd: dir,
            env: { ...process.env, GITHUB_ACTIONS: "false", GUARD_TESTS: "full", GUARD_MAP_SYNC: "off" },
            stdout: "pipe",
            stderr: "pipe",
          },
        )
        const [code, out] = await Promise.all([
          proc.exited,
          new Response(proc.stdout).text(),
          new Response(proc.stderr).text(),
        ])
        return { code, out }
      }),
    )
    expect(results.map((result) => result.code)).toEqual([0, 1])
    expect(results[0].out).toContain("1 通过")
    expect(results[1].out).toContain("expect(received)")
    expect(
      (await readdir(path.join(dir, ".git", "guard-cache"))).filter((file) => file.startsWith("affected")),
    ).toEqual([])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("leak checks respect suite ownership and concurrent cleanup", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-lifetime-test-"))
  try {
    const file = path.join(dir, "lifetime.test.ts")
    await Bun.write(
      file,
      `
      import { beforeAll, afterAll, test } from "bun:test"
      let shared
      beforeAll(() => { shared = setInterval(() => {}, 60_000) })
      afterAll(() => clearInterval(shared))
      test.concurrent("first", async () => {
        const timer = setInterval(() => {}, 60_000)
        await Bun.sleep(3)
        clearInterval(timer)
      })
      test.concurrent("second", async () => {
        const timer = setInterval(() => {}, 60_000)
        await Bun.sleep(1)
        clearInterval(timer)
      })
    `,
    )
    const result = Bun.spawnSync(
      [process.execPath, "test", "--preload", path.resolve(import.meta.dir, "../testing/leak-preload.ts"), file],
      { cwd: dir, stdout: "pipe", stderr: "pipe" },
    )
    expect(result.exitCode).toBe(0)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

async function leakRun(source: string) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-leak-test-"))
  try {
    await Bun.write(path.join(dir, "case.test.ts"), source)
    const result = Bun.spawnSync(
      [
        process.execPath,
        "test",
        "--preload",
        path.resolve(import.meta.dir, "../testing/leak-preload.ts"),
        "./case.test.ts",
      ],
      { cwd: dir, stdout: "pipe", stderr: "pipe" },
    )
    return { code: result.exitCode, output: result.stderr.toString() }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

describe("资源泄漏在整轮测试结束时判定", () => {
  test("第一个测试里启动、afterAll 关闭的共享计时器不算泄漏", async () => {
    const result = await leakRun(`
      import { afterAll, expect, test } from "bun:test"
      let shared: ReturnType<typeof setInterval> | undefined
      const runtime = () => (shared ??= setInterval(() => {}, 1000))
      test("first", () => { runtime(); expect(1).toBe(1) })
      test("second", () => { runtime(); expect(1).toBe(1) })
      afterAll(() => clearInterval(shared))
    `)
    expect(result.code).toBe(0)
  })

  test("结束时仍在运行的计时器判为泄漏并给出创建位置；unref 的不算", async () => {
    const leaked = await leakRun(`
      import { expect, test } from "bun:test"
      test("leak", () => { setInterval(() => {}, 1000); expect(1).toBe(1) })
    `)
    expect(leaked.code).toBe(1)
    expect(leaked.output).toContain("case.test.ts")
    const unref = await leakRun(`
      import { expect, test } from "bun:test"
      test("unref", () => { setInterval(() => {}, 1000).unref(); expect(1).toBe(1) })
    `)
    expect(unref.code).toBe(0)
  })

  test("结束时仍在运行的子进程判为泄漏", async () => {
    const result = await leakRun(`
      import { expect, test } from "bun:test"
      test("leak", () => {
        Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 60_000)"], { stdout: "ignore", stderr: "ignore" })
        expect(1).toBe(1)
      })
    `)
    expect(result.code).toBe(1)
    expect(result.output).toContain("leakedChildren")
  })
})

async function installPolicy(dir: string) {
  const source = path.resolve(import.meta.dir, "..")
  await Bun.write(path.join(dir, ".oxlintrc.json"), Bun.file(path.resolve(source, "../../.oxlintrc.json")))
  for await (const file of new Glob("**/*.ts").scan(source)) {
    if (file.replaceAll("\\", "/").startsWith("test/")) continue
    await Bun.write(path.join(dir, "script/guard", file), Bun.file(path.join(source, file)))
  }
  await Bun.write(
    path.join(dir, "script/guard/baseline.json"),
    JSON.stringify({
      version: 3,
      generatedAt: "",
      counts: {},
      structured: {},
      forwarders: [],
      forwarderTargets: {},
    }),
  )
}

async function gateRepo(files: Record<string, string>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-push-test-"))
  const git = (...args: string[]) => Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "pipe", stderr: "pipe" })
  const commit = async (changes: Record<string, string>) => {
    for (const [file, text] of Object.entries(changes)) await Bun.write(path.join(dir, file), text)
    git("add", ".")
    git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "--allow-empty", "-qm", "fixture")
    return git("rev-parse", "HEAD").stdout.toString().trim()
  }
  git("init", "-q")
  await installPolicy(dir)
  for (const pkg of new Set(Object.keys(files).flatMap((file) => file.match(/^packages\/([^/]+)\//)?.[1] ?? [])))
    await Bun.write(
      path.join(dir, "packages", pkg, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, noLib: true } }),
    )
  await commit(files)
  const bin = path.resolve(import.meta.dir, "../../../node_modules/.bin")
  const gate = (tier: string, env: Record<string, string>, ...args: string[]) => {
    const result = Bun.spawnSync([process.execPath, path.join(dir, "script/guard/gate.ts"), tier, ...args], {
      cwd: dir,
      env: {
        ...process.env,
        PATH: bin + path.delimiter + (process.env.PATH ?? ""),
        GITHUB_ACTIONS: "false",
        GUARD_MAP_SYNC: "off",
        GUARD_TYPESCRIPT: require.resolve("typescript"),
        ...env,
      },
      stdout: "pipe",
      stderr: "pipe",
    })
    return {
      code: result.exitCode,
      output: result.stdout.toString() + result.stderr.toString(),
    }
  }
  return {
    dir,
    git,
    commit,
    gateCommit: gate.bind(null, "commit"),
    push: gate.bind(null, "push"),
    stop: gate.bind(null, "stop"),
    [Symbol.asyncDispose]: () => rm(dir, { recursive: true, force: true }),
  }
}

test("本地回合只验收本阶段任务，延期全量仍由 push 拦截", async () => {
  const file = "packages/core/test/value.test.ts"
  const pass = 'import { test } from "bun:test"; test("ok", () => {})'
  await using repo = await gateRepo({
    "packages/core/package.json": JSON.stringify({
      name: "@fixture/core",
      scripts: { test: "bun test" },
    }),
    "packages/schema/test/pass.test.ts": pass,
    "packages/protocol/test/pass.test.ts": pass,
    [file]: pass,
  })
  await repo.commit({ [file]: pass.replace('"ok"', '"changed"') })

  const local = repo.stop({}, "--files", file)
  expect(local.output).toContain("转交 preflight")
  expect(local.code).toBe(0)

  const rules = repo.stop({ GUARD_TESTS: "off" }, "--files", file)
  expect(rules.code).toBe(0)
  expect(rules.output).not.toContain("选测试")

  const push = repo.push({ GUARD_PREFLIGHT: "off" }, "--since", "HEAD~1")
  expect(push.code, push.output).toBe(1)
  expect(push.output).toContain("GUARD_PREFLIGHT=off")
})

test("静态回合区分新增违规与检查器执行失败", async () => {
  const file = "packages/core/src/value.ts"
  await using repo = await gateRepo({
    "packages/core/package.json": JSON.stringify({ name: "@fixture/core" }),
    [file]: "export const value = 1",
  })
  const stop = () => repo.stop({ GUARD_TESTS: "off" }, "--files", file)
  await Bun.write(path.join(repo.dir, file), "export const value = setTimeout(work, 1)")
  expect(stop().code).toBe(1)
  await Bun.write(path.join(repo.dir, "script/guard/baseline.json"), "{}")
  expect(stop().code).toBe(2)
})

test("候选检查脚本不能为同一提交里的违规放行", async () => {
  await using repo = await gateRepo({
    "packages/core/package.json": JSON.stringify({ name: "@opencode-ai/core" }),
    "packages/core/src/value.ts": "export const value = 1",
  })
  await repo.commit({
    "script/guard/check.ts": "process.exit(0)",
    "packages/core/src/value.ts": "export const value = () => setTimeout(work, 1)",
  })
  const result = repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", "HEAD~1")
  expect(result.code).toBe(1)
  expect(result.output).toContain("raw-timer")
})

test("自包含 Guard 提交先经双重检查，后续提交使用已发布策略", async () => {
  await using repo = await gateRepo({
    "packages/core/package.json": JSON.stringify({ name: "@opencode-ai/core" }),
    "packages/core/src/value.ts": "export const value = 1",
  })
  const base = repo.git("rev-parse", "HEAD").stdout.toString().trim()
  const file = path.join(repo.dir, "script/guard/check.ts")
  const policy = await repo.commit({
    "script/guard/check.ts": (await Bun.file(file).text()).replace(
      "\n",
      '\nconsole.log("policy-version-marker")\n',
    ),
  })
  const first = repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", base)
  expect(first.output).toContain("规则检查")
  expect(first.output).toContain("候选规则")
  expect(first.output).toContain("GUARD_PREFLIGHT=off")
  expect(first.code).toBe(1)
  const helper = (name: string) => `function ${name}(x: number) {\n${
    [1, 2, 3, 4, 5, 6, 7].map(n => `  if (x === ${n}) return ${n}`).join("\n")
  }\n  return 0\n}\n`
  await repo.commit({
    "packages/core/src/value.ts": helper("one") + "export function entry(x: number) { return one(x) }\n",
  })
  await repo.commit({
    "packages/core/src/value.ts": helper("one") + helper("two") +
      "export function entry(x: number) { return one(x) + two(x) }\n",
  })
  const separate = repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", policy)
  expect(separate.output).toContain("GUARD_PREFLIGHT=off")
  expect(separate.output).not.toContain("owned-cc-excess")
  expect(separate.code).toBe(1)
  await repo.commit({ "packages/core/src/value.ts": "export const value = () => setTimeout(work, 1)" })
  const next = repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", policy)
  expect(next.code).toBe(1)
  expect(next.output).toContain("policy-version-marker")
  expect(next.output).toContain("raw-timer")
})

test("空计划可通过但重复 push 不使用本地绿色缓存", async () => {
  await using repo = await gateRepo({ "README.md": "fixture\n" })
  const first = repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", "HEAD")
  expect(first.code).toBe(0)
  expect(first.output).toContain("GUARD_TESTS=off")
  const second = repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", "HEAD")
  expect(second.code).toBe(0)
  expect(second.output).not.toContain("此前已通过")
})

test("测试会加载的包里有未提交改动时，测试交给 preflight", async () => {
  await using repo = await gateRepo({
    "packages/core/package.json": JSON.stringify({ name: "@fixture/core", scripts: { test: "bun test" } }),
    "packages/core/src/value.ts": "export const value = 1\n",
    "packages/core/test/value.test.ts":
      'import { expect, test } from "bun:test"\nimport { value } from "../src/value"\ntest("value", () => expect(value).toBe(1))\n',
  })
  await repo.commit({ "packages/core/src/value.ts": "export const value = 1 as const\n" })
  await Bun.write(path.join(repo.dir, "packages/core/src/value.ts"), "export const value = 2\n")
  const result = repo.push({ GUARD_PREFLIGHT: "off" }, "--since", "HEAD~1")
  expect(result.output).toContain("1 处未提交改动会被测试加载")
  expect(result.output).toContain("测试交给 preflight")
  expect(result.output).toContain("GUARD_PREFLIGHT=off")
  expect(result.output).not.toContain("1 通过")
  expect(result.code).toBe(1)
  expect(repo.push({ GUARD_TESTS: "off", GUARD_PREFLIGHT: "off" }, "--since", "HEAD~1").code).toBe(1)
})

test("只有门禁那一步之外的失败才按线上环境问题自动重跑，且只重跑一次", () => {
  const failed = (step: string, attempt = 1) =>
    run(["linux"], {
      conclusion: "failure",
      attempt,
      jobs: [
        {
          name: `preflight / linux / ${base}`,
          status: "completed",
          conclusion: "failure",
          steps: [
            { name: "Run actions/checkout", conclusion: "success" },
            { name: step, conclusion: "failure" },
          ],
        },
      ],
    })
  expect(environmentFailure(failed("Run ./.github/actions/setup-bun"))).toBe("Run ./.github/actions/setup-bun")
  expect(environmentFailure(failed(`${GATE_STEP}（linux）`))).toBeUndefined()
  expect(environmentFailure(failed("Run typecheck"))).toBeUndefined()
  expect(environmentFailure(failed("Check generated files"))).toBeUndefined()
  expect(environmentFailure(failed("Run ./.github/actions/setup-bun", 2))).toBeUndefined()
})

test("commit 隔离校验暂存区类型，拦住跨包半成品", async () => {
  await using repo = await gateRepo({
    ".gitignore": "node_modules/\n",
    "packages/core/package.json": JSON.stringify({
      name: "@fixture/core",
      exports: { "./api": "./src/api.ts" },
      scripts: { typecheck: "tsgo --noEmit" },
    }),
    "packages/core/src/api.ts": "export function run(value: number) { return value }\n",
    "packages/opencode/package.json": JSON.stringify({
      name: "@fixture/opencode",
      dependencies: { "@fixture/core": "workspace:*" },
      scripts: { typecheck: "tsgo --noEmit" },
    }),
    "packages/opencode/src/use.ts": 'import { run } from "@fixture/core/api"\nexport const out = run(1)\n',
  })
  const tsconfig = JSON.stringify({
    compilerOptions: { strict: true, module: "ESNext", moduleResolution: "bundler" },
  })
  await Bun.write(path.join(repo.dir, "packages/core/tsconfig.json"), tsconfig)
  await Bun.write(path.join(repo.dir, "packages/opencode/tsconfig.json"), tsconfig)
  await mkdir(path.join(repo.dir, "node_modules/@fixture"), { recursive: true })
  await symlink(
    path.join(repo.dir, "packages/core"),
    path.join(repo.dir, "node_modules/@fixture/core"),
    process.platform === "win32" ? "junction" : "dir",
  )
  await repo.commit({})

  await Bun.write(
    path.join(repo.dir, "packages/core/src/api.ts"),
    "export function run(value: { n: number }) { return value.n }\n",
  )
  await Bun.write(
    path.join(repo.dir, "packages/opencode/src/use.ts"),
    'import { run } from "@fixture/core/api"\nexport const out = run({ n: 1 })\n',
  )
  expect(repo.git("add", "packages/core/src/api.ts").exitCode).toBe(0)

  const partial = repo.gateCommit({ GUARD_TESTS: "off" })
  expect(partial.code, partial.output).toBe(1)
  expect(partial.output).toContain("TS2345")

  expect(repo.git("add", "packages/opencode/src/use.ts").exitCode).toBe(0)
  const complete = repo.gateCommit({ GUARD_TESTS: "off" })
  expect(complete.code, complete.output).toBe(0)
})

test("commit 运行少量受影响单测，脏工作区或超限转交 pre-push", async () => {
  await using repo = await gateRepo({
    "packages/llm/package.json": JSON.stringify({ name: "@fixture/llm", scripts: { test: "bun test" } }),
    "packages/llm/src/calc.ts": "export const inc = (n: number) => n + 1\n",
    "packages/llm/test/calc.test.ts":
      'import { expect, test } from "bun:test"\nimport { inc } from "../src/calc"\ntest("inc", () => expect(inc(1)).toBe(2))\n',
    "packages/llm/test/other-1.test.ts": 'import { test } from "bun:test"; test("1", () => {})\n',
    "packages/llm/test/other-2.test.ts": 'import { test } from "bun:test"; test("2", () => {})\n',
    "packages/llm/test/other-3.test.ts": 'import { test } from "bun:test"; test("3", () => {})\n',
  })

  const file = path.join(repo.dir, "packages/llm/src/calc.ts")
  await Bun.write(file, "export const inc = (n: number) => n + 2\n")
  expect(repo.git("add", file).exitCode).toBe(0)
  const failed = repo.gateCommit({})
  expect(failed.code, failed.output).toBe(1)
  expect(failed.output).toContain("Expected: 2")

  await Bun.write(file, "export const inc = (n: number) => n + 1 + 0\n")
  expect(repo.git("add", file).exitCode).toBe(0)
  await Bun.write(file, "export const inc = (n: number) => n + 99\n")
  const dirty = repo.gateCommit({})
  expect(dirty.code, dirty.output).toBe(0)
  expect(dirty.output).toContain("工作区含未暂存改动")
  expect(dirty.output).toContain("转交 pre-push")

  await Bun.write(file, "export const inc = (n: number) => n + 1 + 0\n")
  const pass = repo.gateCommit({})
  expect(pass.code, pass.output).toBe(0)
  expect(pass.output).toContain("1 通过")

  await Bun.write(file, "export const inc = (n: number) => n + 1\n")
  const extra: Record<string, string> = {}
  for (let i = 1; i <= 6; i++) {
    extra[`packages/llm/test/fan-${i}.test.ts`] =
      `import { expect, test } from "bun:test"\nimport { inc } from "../src/calc"\ntest("f${i}", () => expect(inc(1)).toBe(2))\n`
    extra[`packages/llm/test/pad-${i}.test.ts`] = `import { test } from "bun:test"; test("p${i}", () => {})\n`
  }
  await repo.commit(extra)
  await Bun.write(file, "export const inc = (n: number) => (n + 1)\n")
  expect(repo.git("add", file).exitCode).toBe(0)
  const overLimit = repo.gateCommit({})
  expect(overLimit.code, overLimit.output).toBe(0)
  expect(overLimit.output).toContain("转交 pre-push")
})
