import { describe, expect, test } from "bun:test"
import path from "node:path"
import os from "node:os"
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { bind } from "../analysis/project"
import { sourceFiles } from "../analysis/source"
import { listFiles } from "../core/snapshot"
import { syntax } from "../rules/capability"

const CHECK = path.join(import.meta.dir, "..", "check.ts")

test("相同快照复用语法树和绑定，不同快照独立", () => {
  const file = "packages/core/src/a.ts"
  const old = sourceFiles(new Map([[file, "const x = 0"]]))
  const current = sourceFiles(new Map([[file, "const x = 1"]]))
  const source = current.source(file)
  expect(current.source(file, true)).toBe(source)
  expect(bind(source)).toBe(bind(current.source(file)))
  expect(old.source(file)).not.toBe(source)
  expect(old.source(file).text).toBe("const x = 0")
})

test("Guard 解析、编译、建图及外部 lint 各自只有一个入口", async () => {
  const root = path.resolve(import.meta.dir, "..")
  const owners = [
    ["analysis/source.ts", /\b(?:createSourceFile|createScanner)\s*\(/],
    [
      "analysis/project.ts",
      /\b(?:createProgram|createCompilerHost|resolveModuleName|parseJsonConfigFileContent|getParsedCommandLineOfConfigFile)\s*\(/,
    ],
    ["analysis/graph.ts", /\bnew Bun\.Transpiler\b/],
    ["rules/lint.ts", /oxlint\/package\.json/],
    ["core/snapshot.ts", /["'](?:cat-file["'],\s*["']--batch|checkout-index|ls-tree|archive)["']/],
  ] as const
  const found = new Set<string>()
  for (const name of await listFiles(root, "**/*.ts")) {
    if (name.startsWith("test/") || name.startsWith("bench/")) continue
    const text = await Bun.file(path.join(root, name)).text()
    for (const [owner, operation] of owners) {
      if (!operation.test(text)) continue
      expect(name, operation.source).toBe(owner)
      found.add(owner)
    }
    if (name.startsWith("rules/")) expect(text, name).not.toMatch(/\b(?:git|readFileSync|Bun\.file)\s*\(/)
  }
  expect(found.size).toBe(owners.length)
})

async function fixture(files: Record<string, string>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-architecture-"))
  for (const name of ["schema", "core", "app", "tui", "opencode", "sdk/js"])
    await Bun.write(
      path.join(dir, "packages", name, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, noLib: true } }),
    )
  for (const name of ["schema", "core", "app", "tui", "opencode", "sdk/js"])
    await Bun.write(
      path.join(dir, "packages", name, "package.json"),
      JSON.stringify({
        name: name === "sdk/js" ? "@opencode-ai/sdk" : `@opencode-ai/${name}`,
        exports: { "./*": "./src/*.ts" },
      }),
    )
  const git = (...args: string[]) => {
    const result = Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "pipe", stderr: "pipe" })
    if (result.exitCode) throw new Error(result.stderr.toString())
    return result.stdout.toString().trim()
  }
  git("init", "-q")
  git("add", "-A")
  git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", "base")
  for (const [file, source] of Object.entries(files)) await Bun.write(path.join(dir, file), source)
  return {
    dir,
    git,
    write: (file: string, text: string) => Bun.write(path.join(dir, file), text),
    run: async (...args: string[]) => {
      const output = path.join(dir, "result.json")
      await rm(output, { force: true })
      const process = Bun.spawnSync([Bun.argv[0], CHECK, dir, "--json", output, "--quiet", ...args], {
        stdout: "pipe",
        stderr: "pipe",
      })
      const report: { violations: { rule: string }[]; files?: number } = (await Bun.file(output).exists())
        ? await Bun.file(output).json()
        : { violations: [] }
      if (args.includes("--write-baseline")) {
        git("add", "packages", "script/guard/baseline.json")
        git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", "stock")
      }
      return {
        code: process.exitCode,
        files: report.files,
        rules: report.violations.map((entry) => entry.rule),
        error: process.stderr.toString(),
      }
    },
    [Symbol.asyncDispose]: () => rm(dir, { recursive: true, force: true }),
  }
}

describe("能力规则按绑定和语法结构判定", () => {
  test("进程、环境、同步调用和模块状态使用真实绑定", () => {
    for (const [rule, source] of [
      ["raw-process", 'const { spawn: launch } = await import("bun"); launch([])'],
      ...[
        'import { exec } from "node:child_process"; exec(cmd)',
        'import { exec } from "node:child_process"; export const run = exec',
        'const child = require("node:child_process"); child.exec(cmd)',
        'const { exec } = require("node:child_process"); exec(cmd)',
        'const { exec } = await import("node:child_process"); exec(cmd)',
        'require("node:child_process").exec(cmd)',
        "const spawn = Bun.spawn; spawn([])",
      ].map((code) => ["raw-process", code]),
      ["raw-process", 'const p = require("node:process"); p["kill"](1)'],
      ["raw-process", 'const W = Worker; new W("worker.js")'],
      ["raw-process", 'export * from "node:child_process"'],
      ["env-read", 'import p from "node:process"; const { ["env"]: vars } = p; vars["MODE"]'],
      ["env-read", 'import { default as p } from "node:process"; const { env: { MODE } } = p'],
      ["env-read", "const { env } = process; consume(env)"],
      ["env-read", 'import proc from "node:process"; proc.env[key]'],
      ["env-read", "process.env[key]"],
      ["fork-detach", 'const { forkDetach: launch } = require("effect/Effect"); launch(task)'],
      ["fork-detach", 'import { forkDetach } from "effect/Effect"; forkDetach(task)'],
      ["sync-blocking", 'import fs from "node:fs"; const { readFileSync: read } = fs; read("a")'],
      ["sync-blocking", 'const fs = await import("fs"); fs["writeFileSync"]("a", "b")'],
      ["sync-blocking", 'const wait = Atomics["wait"]; wait(buffer, 0, 1)'],
      ["module-state", "const value = 1, cache = new Map(); export let ready = false, mode = 0"],
    ]) {
      const hits = syntax(sourceFiles(new Map([["a.ts", source]])))("a.ts")
      expect(hits.get(rule), source).toHaveLength(rule === "module-state" ? 3 : 1)
    }
    const twice = new Map([["a.ts", "const { spawn } = Bun; spawn([]); spawn([])"]])
    const hits = syntax(sourceFiles(twice))("a.ts")
    expect(hits.get("raw-process")).toHaveLength(2)
    const source =
      'import type { forkDetach } from "effect/Effect"; forkDetach(task); const api = { readFileSync() {}, spawn() {} }; api.readFileSync(); api.spawn(); function local(process, Worker, Map) { let x = 0; const cache = new Map(); process.kill(1); new Worker() }; const env = "pid"; const { [env]: pid } = process; export const value = pid'
    expect(syntax(sourceFiles(new Map([["a.ts", source]])))("a.ts").size).toBe(0)
  })

  test("Effect 恢复的别名、转发和具名回调不能隐藏替代成功", async () => {
    await using fx = await fixture({
      "packages/core/src/bridge.ts":
        'export { orElseSucceed as recover, catchTag as catchFailure, succeed as ok, fail as reject } from "effect/Effect"; import { sync } from "effect/Effect"; export function handler() { return sync(() => 0) }; export default function () { return sync(() => 1) }',
      "packages/core/src/a.ts":
        'import defaultHandler, { recover, catchFailure, ok, reject, handler } from "./bridge"; const fallback = () => ok(0); export const a = recover(task, () => 0); export const b = catchFailure(task, "Failure", fallback); export const c = catchFailure(task, "Failure", error => isTimeout(error) ? ok(0) : reject(error)); export const d = catchFailure(task, "Failure", error => isTimeout(error) ? reject(error) : reject(error)); export const e = catchFailure(task, "Failure", handler); export const f = catchFailure(task, "Failure", defaultHandler)',
    })
    const result = await fx.run("--files", "packages/core/src/a.ts", "--syntax-only")
    expect(result.rules.filter((rule) => rule === "fallback")).toHaveLength(5)
    expect(result.code).toBe(1)
  })

  test("Effect 恢复按构造器和组合后的最终通道判定", () => {
    const handlers = [
      'import { Effect } from "effect"',
      "Effect.catch(Effect.succeed)",
      "Effect.catchDefect(Effect.succeed)",
      "Effect.catch(Effect.fail)",
    ]
    const hits = syntax(sourceFiles(new Map([["a.ts", handlers.join("\n")]])))("a.ts")
    expect(hits.get("fallback")?.map((hit) => hit.line)).toEqual([2, 3])
    for (const [expression, expected] of [
      ...[
        "sync(() => 0)",
        "try(() => 0)",
        "promise(load)",
        "tryPromise(load)",
        "async(register)",
        "void",
        "gen(function* () { yield* task; return 0 })",
        "suspend(() => Effect.sync(() => 0))",
        'logWithLevel("Warn")("x")',
        'logWarning("x").pipe(Effect.as(undefined))',
      ].map((value) => [`Effect.${value}`, true] as const),
      ['Effect.succeed(0).pipe(Effect.flatMap(() => Effect.fail("x")))', false],
      ['Effect.logWarning("x").pipe(Effect.andThen(Effect.fail("x")))', false],
      ['Effect.tap(Effect.succeed(0), () => Effect.fail("x"))', false],
      ['Effect.fail("x").pipe(Effect.map(() => 0), Effect.as(1), Effect.asVoid, Effect.mapError(e => e))', false],
      ['Effect.gen(function* () { yield* Effect.fail("x"); return 0 })', false],
      ['Effect.gen(function* () { (yield* Effect.fail("x")); return 0 })', false],
      ['Effect.gen(function* () { { yield* Effect.fail("x") }; return 0 })', false],
      ['Effect.gen(function* () { if (flag) { yield* Effect.fail("x"); return 0 }; yield* Effect.fail("x") })', false],
      ["Effect.gen(function* () { const error = new Failure(); yield* error; return 0 })", false],
      ['Effect.suspend(() => Effect.fail("x"))', false],
      ["Effect.fail(1).pipe(Effect.ignore)", true],
      ["Effect.fail(1).pipe(Effect.flip)", true],
      ["Effect.succeed(1).pipe(Effect.flip)", false],
      ["Effect.die(1).pipe(Effect.flip)", false],
    ] as const) {
      const source = `import { Effect } from "effect"; Effect.catch(task, () => ${expression})`
      const hits = syntax(sourceFiles(new Map([["a.ts", source]])))("a.ts")
      expect(hits.has("fallback"), expression).toBe(expected)
    }
  })

  test("catch 内重新抛错和返回失败通道不属于替代成功", async () => {
    await using fx = await fixture({
      "packages/core/src/a.ts": [
        'import { Effect, Schema } from "effect"; export async function a() { try { await work() } catch (error) { return Promise.reject(error) } }; export const b = task.catch(error => Promise.reject(error)); export const c = Effect.catch(task, error => Effect.fail(error))',
        'class XxxError extends Schema.TaggedErrorClass<XxxError>()("XxxError", {}) {}',
        "export function* d() { try { work() } catch (error) { return yield* Effect.fail(error) } }",
        "export function* e() { try { work() } catch (error) { return yield* new XxxError({}) } }",
      ].join("\n"),
    })
    expect((await fx.run()).rules).not.toContain("fallback")
    await fx.write(
      "packages/core/src/a.ts",
      'import { Effect } from "effect"; export function* f() { try { work() } catch { return yield* Effect.succeed(0) } }',
    )
    expect((await fx.run()).rules).toContain("fallback")
  })

  const cases = [
    ["packages/core/src/tool/a.ts", 'import { Effect as Fx } from "effect"; Fx["catchCause"](() => 1)', "tool-cause"],
    [
      "packages/core/src/tool/a.ts",
      'import * as Fx from "effect/Effect"; const { ignoreCause: hide } = Fx; hide(task)',
      "tool-cause",
    ],
    [
      "packages/schema/src/a.ts",
      'import { Any as Unsafe } from "effect/Schema"; export const Data = Unsafe',
      "schema-any",
    ],
    [
      "packages/tui/src/a.tsx",
      'import { createEffect as watch } from "solid-js"; const load = async () => 1; watch(load)',
      "solid-async-effect",
    ],
    [
      "packages/tui/src/a.tsx",
      'import { createEffect, on } from "solid-js"; createEffect(on(() => value, async () => 1))',
      "solid-async-effect",
    ],
    [
      "packages/core/src/a.ts",
      'const later = globalThis["setTimeout"]; export const start = () => later(work, 1)',
      "raw-timer",
    ],
    [
      "packages/core/src/a.ts",
      'import { setTimeout as later } from "node:timers"; export const start = () => later(work, 1)',
      "raw-timer",
    ],
    [
      "packages/core/src/a.ts",
      "export async function load() { try { await work() } catch { /* ignored */ } }",
      "swallow",
    ],
    [
      "packages/core/src/a.ts",
      'import { ManagedRuntime as Runtime } from "effect"; export const value = Runtime.make(layer)',
      "runtime-create",
    ],
  ]
  for (const [file, source, rule] of cases)
    test(`${rule}: ${source}`, async () => {
      await using fx = await fixture({ [file]: source })
      const result = await fx.run()
      expect(result.rules).toContain(rule)
      expect(result.code).toBe(1)
    })

  test("字符串、注释和局部同名参数不持有受限能力", async () => {
    await using fx = await fixture({
      "packages/core/src/tool/a.ts":
        'import { Effect } from "effect"; export const imported = { Effect }; export function explain(Effect: { catchCause: () => number }) { return Effect.catchCause() }\nexport const text = "setTimeout(() => {}, 1); Effect.catchCause(work)"',
    })
    expect((await fx.run()).code).toBe(0)
  })

  test("错误上报中的 void 表达式保留执行语义，空回调仍失败", async () => {
    await using fx = await fixture({
      "packages/core/src/a.ts":
        "export const recover = (task: Promise<unknown>) => task.catch(error => void console.error(error))",
    })
    expect((await fx.run()).code).toBe(0)
    await fx.write(
      "packages/core/src/a.ts",
      "export const recover = (task: Promise<unknown>) => task.catch(() => void 0)",
    )
    expect((await fx.run()).rules).toContain("swallow")
  })

  test("局部 require 参数保持普通调用", async () => {
    await using fx = await fixture({
      "packages/app/src/a.ts": 'export function load(require: (name: string) => string) { return require("node:fs") }',
    })
    expect((await fx.run()).code).toBe(0)
  })

  test("其他文件的同名变量不会遮蔽当前模块的全局能力", async () => {
    await using fx = await fixture({
      "packages/core/src/local.ts": "const setTimeout = () => 1; setTimeout()",
      "packages/core/src/global.ts": "setTimeout(work, 1)",
    })
    expect((await fx.run()).rules).toContain("raw-timer")
  })

  test("Promise 返回值和本地异步函数进入响应式计算时失败", async () => {
    await using fx = await fixture({
      "packages/app/src/a.ts": 'import { createEffect } from "solid-js"; createEffect(() => Promise.resolve(1))',
    })
    expect((await fx.run()).rules).toContain("solid-async-effect")
    await fx.write(
      "packages/app/src/a.ts",
      'import { createEffect } from "solid-js"; async function load() { return 1 }; createEffect(() => { return load() })',
    )
    expect((await fx.run()).rules).toContain("solid-async-effect")
    await fx.write(
      "packages/app/src/a.ts",
      'import { createEffect } from "solid-js"; export function mount(Promise: { resolve: () => number }) { createEffect(() => Promise.resolve()) }',
    )
    expect((await fx.run()).code).toBe(0)
  })

  test("工具通过本地转发和别名取得 catchCause 仍失败", async () => {
    await using fx = await fixture({
      "packages/core/src/bridge/index.ts":
        'export { catchCause as absorb } from "effect/Effect"; export { readFileSync as read } from "node:fs"',
      "packages/core/src/public.ts":
        'import { absorb } from "./bridge"; export const recover = absorb; export { read } from "./bridge"',
      "packages/core/src/tool/a.ts":
        'import { recover, read } from "../public"; export const task = recover(() => 1); read("a")',
    })
    const result = await fx.run()
    expect(result.rules).toContain("tool-cause")
    expect(result.rules).toContain("sync-blocking")
    await fx.write("packages/core/src/public.ts", "export const recover = (value: () => number) => value()")
    expect((await fx.run()).code).toBe(0)
  })

  test("转发环超过绑定缓存容量时仍终止并识别受限能力", async () => {
    await using fx = await fixture({
      ...Object.fromEntries(
        Array.from({ length: 40 }, (_, index) => [
          `packages/core/src/bridge${index}.ts`,
          `export * from "./bridge${(index + 1) % 40}";` +
            (index === 0 ? ' export { catchCause as absorb } from "effect/Effect"' : ""),
        ]),
      ),
      "packages/core/src/tool/a.ts": 'import { absorb } from "../bridge0"; export const value = absorb(() => 1)',
    })
    expect((await fx.run()).rules).toContain("tool-cause")
  })

  test("子进程源码字符串允许定时器，测试自身固定等待仍失败", async () => {
    await using fx = await fixture({
      "packages/core/test/wait.test.ts":
        'import { test } from "bun:test"; test("fixture", () => Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 60000)"]))',
    })
    expect((await fx.run()).code).toBe(0)
    await fx.write("packages/core/test/wait.test.ts", 'import { sleep as delay } from "bun"; await delay(1)')
    expect((await fx.run()).rules).toContain("test-sleep")
  })
})

test("tsconfig 变化保持完整架构图，语义选区仍只含改动源码", async () => {
  await using fx = await fixture({
    "packages/schema/tsconfig.json": JSON.stringify({ compilerOptions: { paths: { "@shared/*": ["./src/*"] } } }),
    "packages/schema/src/a.ts": 'export { value } from "@shared/value"',
    "packages/schema/src/value.ts": "export const value = 1",
    "packages/core/src/value.ts": "export const value = 2",
  })
  await fx.run("--write-baseline")
  await fx.write(
    "packages/schema/tsconfig.json",
    JSON.stringify({ compilerOptions: { paths: { "@shared/*": ["../core/src/*"] } } }),
  )
  fx.git("add", "-A")
  const result = await fx.run("--staged")
  expect(result.files).toBe(0)
  expect(result.rules).toContain("B4-relative-escape")
  expect(result.code).toBe(1)
})

test("暂存区只检查改动文件，选中消费者仍使用暂存类型", async () => {
  const file = "packages/core/src/types.ts"
  const before = "export type Value = { label: string } | undefined"
  await using fx = await fixture({
    [file]: before,
    "packages/core/src/session/read.ts":
      'import type { Value } from "../types"; export const read = (value: Value) => value?.label',
  })
  await fx.run("--write-baseline")
  await fx.write(file, "export type Value = { label: string }")
  fx.git("add", file)
  await fx.write(file, before)
  const result = await fx.run("--staged")
  expect(result.files).toBe(1)
  expect(result.rules).not.toContain("unneeded-guards")
  await fx.write(
    "packages/core/src/session/read.ts",
    'import type { Value } from "../types"; export const read = (value: Value) => value?.label; export const extra = 1',
  )
  fx.git("add", "packages/core/src/session/read.ts")
  expect((await fx.run("--staged")).rules).toContain("unneeded-guards")
})

test("JavaScript 源码同样执行定时器限制", async () => {
  await using fx = await fixture({ "packages/core/src/a.js": "export const load = () => setTimeout(work, 1)" })
  expect((await fx.run()).rules).toContain("raw-timer")
})

test("Core 的旧 SDK 依赖只允许类型，禁止改为运行时导出", async () => {
  await using fx = await fixture({ "packages/core/src/a.ts": 'export { type Value } from "@opencode-ai/sdk/v2/types"' })
  expect((await fx.run()).code).toBe(0)
  await fx.write("packages/core/src/a.ts", 'export { Value } from "@opencode-ai/sdk/v2/types"')
  expect((await fx.run()).rules).toContain("B8-type-only-dependency")
})

test("兼容入口的允许目标固定，删除约束也会失败", async () => {
  await using fx = await fixture({ "packages/opencode/src/compat.ts": 'export { value } from "@opencode-ai/core/a"' })
  await fx.run("--write-baseline")
  const previous = await Bun.file(path.join(fx.dir, "script/guard/baseline.json")).text()
  await fx.write("previous.json", previous)
  await fx.write("packages/opencode/src/compat.ts", 'export { value } from "@opencode-ai/core/b"')
  expect((await fx.run()).rules).toContain("F1-forwarder-lock")
  await fx.write(
    "script/guard/baseline.json",
    JSON.stringify({ ...JSON.parse(previous), forwarders: [], forwarderTargets: {} }),
  )
  await fx.write("packages/opencode/src/compat.ts", "export const value = 1")
  expect((await fx.run("--previous-baseline", path.join(fx.dir, "previous.json"))).rules).toContain(
    "C2-baseline-raised",
  )
})

test("历史依赖环逐边冻结，新增闭环失败", async () => {
  await using fx = await fixture({
    "packages/core/src/a.ts": 'import { b } from "./b"; export const a = () => b',
    "packages/core/src/b.ts": "export const b = 1",
  })
  await fx.run("--write-baseline")
  await fx.write("packages/core/src/b.ts", 'import { a } from "./a"; export const b = () => a')
  expect((await fx.run("--changed-since", "HEAD")).rules).toContain("B10-dependency-cycle")
})

test("无效比较引用和语法错误使分析失败", async () => {
  await using fx = await fixture({ "packages/core/src/a.ts": "export const value = 1" })
  expect((await fx.run("--changed-since", "does-not-exist")).code).toBe(2)
  await fx.write("packages/core/src/a.ts", "export const =")
  expect((await fx.run()).code).toBe(2)
})

test("结构化基线禁止移除、降版或用无效计数放行", async () => {
  await using fx = await fixture({ "packages/core/src/a.ts": "export const value = 1" })
  await fx.run("--write-baseline")
  const original = await Bun.file(path.join(fx.dir, "script/guard/baseline.json")).json()
  await fx.write("previous.json", JSON.stringify(original))
  await fx.write("script/guard/baseline.json", JSON.stringify({ ...original, structured: null }))
  expect((await fx.run()).code).toBe(2)
  await fx.write(
    "script/guard/baseline.json",
    JSON.stringify({ ...original, counts: { "B1-package-deps": { file: "1" } } }),
  )
  expect((await fx.run()).code).toBe(2)
  await fx.write("script/guard/baseline.json", JSON.stringify({ ...original, version: 2 }))
  expect((await fx.run("--previous-baseline", path.join(fx.dir, "previous.json"))).rules).toContain(
    "C2-baseline-raised",
  )
})

test("提交快照复用已安装的外部 tsconfig，源码仍取自提交", async () => {
  await using fx = await fixture({
    ".gitignore": "node_modules\n",
    "packages/core/tsconfig.json": JSON.stringify({ extends: "@tsconfig/bun/tsconfig.json" }),
    "packages/core/src/a.ts": 'import { value } from "./b"; export const result = value + 1',
    "packages/core/src/b.ts": "export const value = 1",
  })
  await fx.write("node_modules/@tsconfig/bun/package.json", JSON.stringify({ name: "@tsconfig/bun" }))
  await fx.write(
    "node_modules/@tsconfig/bun/tsconfig.json",
    JSON.stringify({ compilerOptions: { verbatimModuleSyntax: true } }),
  )
  fx.git("add", "-A")
  fx.git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", "snapshot")
  expect((await fx.run()).code).toBe(0)
  expect((await fx.run("--staged")).code).toBe(0)
  expect((await fx.run("--commit", "HEAD")).code).toBe(0)
})
