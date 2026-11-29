import { expect, test } from "bun:test"
import { YAML } from "bun"
import path from "node:path"
import os from "node:os"
import { mkdtemp, rm } from "node:fs/promises"
import { git } from "../lib"

test("工作流汇总拒绝缺失、跳过或失败的必需任务", async () => {
  const file = path.resolve(import.meta.dir, "../../../.github/workflows/guard.yml")
  const workflow = YAML.parse(await Bun.file(file).text()) as {
    jobs: Record<string, { steps: { name?: string; run?: string }[] }>
  }
  const script = workflow.jobs.result.steps.find((step) => step.run)?.run
  expect(script).toBeDefined()
  const cases = [
    { WANT_TESTS: "true", WANT_BENCH: "true", BENCH: "success", expected: 0 },
    { WANT_TESTS: "true", WANT_BENCH: "true", BENCH: "skipped", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "true", BENCH: "failure", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "false", expected: 0 },
    { WANT_TESTS: "true", WANT_BENCH: "false", PREFLIGHT: "cancelled", expected: 1 },
    { WANT_TESTS: "true", WANT_BENCH: "false", RULES: "skipped", expected: 1 },
    { WANT_TESTS: "false", WANT_BENCH: "false", PREFLIGHT: "skipped", expected: 0 },
    { WANT_TESTS: "false", WANT_BENCH: "false", PREFLIGHT: "skipped", PLAN: "failure", expected: 1 },
    { WANT_TESTS: "", WANT_BENCH: "true", expected: 1 },
  ]
  for (const { expected, ...values } of cases) {
    const result = Bun.spawnSync(["bash", "--noprofile", "--norc", "-e", "-o", "pipefail", "-c", script!], {
      env: {
        ...process.env,
        PLAN: "success",
        RULES: "success",
        BENCH: "skipped",
        PREFLIGHT: "success",
        ...values,
      },
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(result.exitCode).toBe(expected)
  }
  const candidate = workflow.jobs.rules.steps.find(
    (step) => step.name === "候选规则、自测与基线收紧",
  )?.run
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
    const paths = [
      "script/guard/test/workflow.test.ts",
      "script/guard/check.ts",
    ]
    for (const [index, file] of paths.entries()) {
      run("read-tree", base)
      run("update-index", "--add", "--cacheinfo", `100644,${blob},${file}`)
      const tree = run("write-tree")
      for (const failure of index === 0 ? failures : ["full"]) {
        const result = Bun.spawnSync(["bash", "-e", "-c", `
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
        `], {
          cwd: dir,
          env: {
            ...process.env,
            POLICY: failure === "git" ? "missing-policy" : base,
            TREE: tree,
            FAILURE: failure,
            DIR: dir,
          },
          stdout: "pipe",
          stderr: "pipe",
        })
        const full = index > 0
        expect(result.exitCode === 0).toBe(!failure || (!full && failure === "full"))
        if (failure === "" || failure === "full")
          expect(result.stdout.toString().includes("full")).toBe(full)
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("规则检查复用提交规模理由，不再请求 GitHub 审批", async () => {
  const file = path.resolve(import.meta.dir, "../../../.github/workflows/guard.yml")
  const workflow = YAML.parse(await Bun.file(file).text()) as {
    jobs: { rules: { steps: { name?: string; run?: string }[] } }
  }
  const script = workflow.jobs.rules.steps.find((step) => step.name === "规则检查")?.run
  if (!script) throw new Error("缺少规则检查步骤")
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-workflow-"))
  try {
    for (const mode of ["pr", "push", "preflight"]) {
      for (const failure of ["0", "7"]) {
        const result = Bun.spawnSync(
          [
            "bash",
            "--noprofile",
            "--norc",
            "-e",
            "-c",
            `
          gh() { return 97; }
          git() {
            if [ "$1" = show ]; then
              printf '{}\\n'
            fi
          }
          bun() {
            printf '%s\\n' "$*"
            return "$FAILURE"
          }
          ${script}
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
              FAILURE: failure,
            },
            stdout: "pipe",
            stderr: "pipe",
          },
        )
        expect(result.exitCode).toBe(Number(failure))
        const checks = result.stdout.toString().trim().split("\n")
        expect(checks).toHaveLength(failure === "7" || mode !== "pr" ? 1 : 2)
        for (const args of checks) {
          expect(args.includes("--no-trailer")).toBe(false)
          expect(args.includes("--allow-large")).toBe(false)
          expect(args.includes("--previous-baseline")).toBe(
            mode !== "pr" || args.includes("--quiet"),
          )
        }
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
