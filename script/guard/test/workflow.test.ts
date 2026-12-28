import { expect, test } from "bun:test"
import { YAML } from "bun"
import path from "node:path"
import os from "node:os"
import { mkdtemp, rm } from "node:fs/promises"
import { git } from "../core/snapshot"
import { checkJobs } from "../ci"

const bash =
  process.platform === "win32" ? path.resolve(git(import.meta.dir, "--exec-path").out, "../../../bin/bash.exe") : "bash"
const file = path.resolve(import.meta.dir, "../../../.github/workflows/guard.yml")
const workflow = YAML.parse(await Bun.file(file).text()) as {
  jobs: Record<string, { steps: { name?: string; run?: string }[] }>
}

test("PR、push 和 preflight 均执行固定 policy 的规则和基准脚本", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-trusted-workflow-"))
  try {
    expect(git(dir, "init", "-q").ok).toBe(true)
    await Bun.write(
      path.join(dir, "script/guard/check.ts"),
      'console.log(await Bun.file(new URL("../../.oxlintrc.json", import.meta.url)).text()); process.exit(1)',
    )
    await Bun.write(path.join(dir, "script/guard/bench/opencode.ts"), 'console.log("trusted-policy"); process.exit(1)')
    await Bun.write(path.join(dir, ".oxlintrc.json"), "trusted-policy")
    await Bun.write(path.join(dir, ".github/workflows/guard.yml"), "name: fixture")
    await Bun.write(path.join(dir, "node_modules/.keep"), "")
    expect(git(dir, "add", "script", ".github", ".oxlintrc.json").ok).toBe(true)
    expect(git(dir, "-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", "policy").ok).toBe(
      true,
    )
    const policy = git(dir, "rev-parse", "HEAD").out
    await Bun.write(path.join(dir, "script/guard/check.ts"), 'console.log("candidate-policy"); process.exit(0)')
    await Bun.write(
      path.join(dir, "script/guard/bench/opencode.ts"),
      'console.log("candidate-policy"); process.exit(0)',
    )
    await Bun.write(path.join(dir, ".oxlintrc.json"), "candidate-policy")
    for (const [job, name, entry] of [
      ["rules", "准备规则来源", 'bun "$dir/check.ts"'],
      ["bench-parts", "准备基准脚本", 'bun "$dir/bench/opencode.ts"'],
    ]) {
      const step = workflow.jobs[job].steps.find((step) => step.name === name)
      if (!step?.run) throw new Error(`缺少步骤：${name}`)
      const condition = "if" in step ? String(step.if) : undefined
      const script = condition
        ? `if [ ${condition.replace("github.event_name", '"$EVENT"')} ]; then\n${step.run}\nfi`
        : step.run
      for (const mode of ["pr", "push", "preflight"]) {
        const result = Bun.spawnSync([bash, "--noprofile", "--norc", "-e", "-c", `${script}\n${entry}`], {
          cwd: dir,
          env: {
            ...process.env,
            MODE: mode,
            EVENT: mode === "pr" ? "pull_request" : mode === "preflight" ? "workflow_dispatch" : "push",
            BASE: policy,
            PLATFORMS: "linux",
            POLICY: policy,
            GITHUB_WORKSPACE: dir,
            RUNNER_TEMP: path.join(dir, job, mode).replaceAll("\\", "/"),
            GITHUB_OUTPUT: path.join(dir, "output"),
          },
          stdout: "pipe",
          stderr: "pipe",
        })
        expect(result.stdout.toString(), `${job}/${mode}: ${result.stderr.toString()}`).toContain("trusted-policy")
        expect(result.exitCode).toBe(1)
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("macOS 缺机逐项告警，不掩盖同一矩阵的失败或人工取消", () => {
  const queued = {
    name: "build-macos",
    labels: ["macos-latest"],
    runner_id: 0,
    runner_name: "",
    steps: [],
    conclusion: "cancelled",
    check_run_url: "fixture",
  }
  const capacity = () => [
    {
      annotation_level: "failure",
      message: "The job was not acquired by Runner of type hosted even after multiple attempts",
    },
  ]
  const x64 = { ...queued, name: "smoke-macos-x64", labels: ["macos-15-intel"] }
  const arm64 = { ...queued, name: "smoke-macos-arm64" }
  const passed = { ...queued, name: "core", runner_id: 1, steps: [{ conclusion: "success" }], conclusion: "success" }
  expect(checkJobs([{ ...passed, steps: [{ conclusion: "failure" }] }], capacity)).toEqual([])
  const skipped = [x64, arm64].map((job) => ({ ...job, conclusion: "skipped" }))
  expect(checkJobs([queued, ...skipped], capacity)).toEqual(["build-macos"])
  expect(checkJobs([passed, x64, arm64], capacity)).toEqual([x64.name, arm64.name])
  expect(() => checkJobs([passed, ...skipped], capacity)).toThrow(x64.name)
  expect(() => checkJobs([queued], () => [])).toThrow("cancelled")
  for (const job of [
    { ...queued, labels: ["ubuntu-latest"] },
    { ...arm64, runner_id: 1, conclusion: "failure" },
    { ...passed, conclusion: "timed_out" },
    { ...passed, conclusion: "failure" },
  ]) {
    expect(() => checkJobs([x64, job], capacity)).toThrow(job.name)
  }
})

test("工作流汇总拒绝缺失、跳过或失败的必需任务", async () => {
  const script = workflow.jobs.result.steps.find((step) => step.name === "必需任务必须实际通过")?.run
  expect(script).toBeDefined()
  const cases = [
    { WANT_TESTS: "true", WANT_BENCH: "true", BENCH: "success", expected: 0 },
    { WANT_TESTS: "true", WANT_BENCH: "true", BENCH: "skipped", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "true", BENCH: "failure", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "false", expected: 0 },
    { WANT_TESTS: "true", WANT_BENCH: "false", PREFLIGHT: "cancelled", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "false", PREFLIGHT: "cancelled", MAC_UNAVAILABLE: "true", expected: 0 },
    { WANT_TESTS: "true", WANT_BENCH: "false", WANT_CHECKS: "true", CHECKS: "failure", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "false", WANT_CHECKS: "true", CHECKS: "skipped", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "false", WANT_CHECKS: "true", CHECKS: "success", expected: 0 },
    { WANT_TESTS: "true", WANT_BENCH: "false", RULES: "skipped", expected: 1 },
    { WANT_TESTS: "false", WANT_BENCH: "false", PREFLIGHT: "skipped", expected: 0 },
    { WANT_TESTS: "false", WANT_BENCH: "false", PREFLIGHT: "skipped", PLAN: "failure", expected: 1 },
    { WANT_TESTS: "", WANT_BENCH: "true", expected: 1 },
  ]
  for (const { expected, ...values } of cases) {
    const result = Bun.spawnSync([bash, "--noprofile", "--norc", "-e", "-o", "pipefail", "-c", script!], {
      env: {
        ...process.env,
        PLAN: "success",
        RULES: "success",
        WANT_CHECKS: "false",
        CHECKS: "skipped",
        BENCH: "skipped",
        PREFLIGHT: "success",
        ...values,
      },
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(result.exitCode).toBe(expected)
  }
  const candidate = workflow.jobs.rules.steps.find((step) => step.name === "候选规则、自测与基线收紧")?.run
  if (!candidate) throw new Error("缺少候选规则步骤")
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-candidate-"))
  try {
    const run = (...args: string[]) => {
      const result = git(dir, ...args)
      expect(result.ok).toBe(true)
      return result.out
    }
    run("init", "-q")
    await Bun.write(path.join(dir, "input"), "")
    const base = run("write-tree")
    const blob = run("hash-object", "-w", "input")
    const failures = ["full", "", "typecheck", "test", "git"]
    const paths = ["script/guard/test/workflow.test.ts", "script/guard/check.ts", ".oxlintrc.json"]
    for (const [index, file] of paths.entries()) {
      run("read-tree", base)
      run("update-index", "--add", "--cacheinfo", `100644,${blob},${file}`)
      const tree = run("write-tree")
      for (const failure of index === 0 ? failures : ["full"]) {
        const result = Bun.spawnSync(
          [
            bash,
            "-e",
            "-c",
            `
          git() { command git "\${@/HEAD/$TREE}"; }
          bun() {
            name=full
            if [ "$1" = run ]; then
              name="$4"
            fi
            printf '%s\\n' "$name"
            [ "$FAILURE" != "$name" ]
          }
          ${candidate}
        `,
          ],
          {
            cwd: dir,
            env: {
              ...process.env,
              POLICY: failure === "git" ? "missing-policy" : base,
              BASE: base,
              LINUX: index > 0 ? "true" : "false",
              TREE: tree,
              FAILURE: failure,
              DIR: dir,
            },
            stdout: "pipe",
            stderr: "pipe",
          },
        )
        const full = index > 0
        if (failure === "full") expect(result.stdout.toString().split("\n").includes("test")).toBe(index !== 1)
        expect(result.exitCode === 0).toBe(!failure || (!full && failure === "full"))
        if (failure === "" || failure === "full") expect(result.stdout.toString().includes("full")).toBe(full)
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("规则检查复用提交规模理由，规则与清理保留真实退出码", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-workflow-"))
  try {
    for (const step of [
      workflow.jobs.rules.steps.find((step) => step.name === "规则检查"),
      workflow.jobs.cleanup.steps.find((step) => step.run),
    ]) {
      if (!step?.run) throw new Error("缺少规则检查或清理步骤")
      for (const mode of step.name ? ["pr", "push", "preflight"] : ["present", "missing"]) {
        for (const failure of ["0", "7"]) {
          const result = Bun.spawnSync(
            [
              bash,
              "--noprofile",
              "--norc",
              "-e",
              "-c",
              `
          gh() {
            if [[ "$2" == */matching-refs/heads/preflight/fixture ]]; then
              if [ "$MODE" = missing ]; then return "$FAILURE"; fi
              echo "refs/heads/$GITHUB_REF_NAME"
              return
            fi
            printf '%s\\n' "$*"
            return "$FAILURE"
          }
          git() {
            if [ "$1" = show ]; then
              printf '{}\\n'
            fi
          }
          bun() {
            printf '%s\\n' "$*"
            return "$FAILURE"
          }
          ${step.run}
        `,
            ],
            {
              cwd: dir,
              env: {
                ...process.env,
                MODE: mode,
                BASE: "base",
                DIR: dir,
                RUNNER_TEMP: dir,
                GITHUB_STEP_SUMMARY: path.join(dir, "summary.md"),
                GITHUB_REPOSITORY: "fixture/repo",
                GITHUB_REF_NAME: "preflight/fixture",
                FAILURE: failure,
              },
              stdout: "pipe",
              stderr: "pipe",
            },
          )
          expect(result.exitCode).toBe(Number(failure))
          if (mode === "missing") {
            expect(result.stdout.toString()).toBe("")
            continue
          }
          const checks = result.stdout.toString().trim().split("\n")
          expect(checks).toHaveLength(1)
          for (const args of checks) {
            expect(args.includes("--no-trailer")).toBe(false)
            expect(args.includes("--allow-large")).toBe(false)
            expect(args.includes("--previous-baseline")).toBe(step.name === "规则检查")
            if (!step.name) expect(args).toBe("api -X DELETE repos/fixture/repo/git/refs/heads/preflight/fixture")
          }
        }
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
