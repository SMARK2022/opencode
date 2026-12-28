import { describe, expect, test } from "bun:test"
import path from "node:path"
import os from "node:os"
import { mkdtemp, rm } from "node:fs/promises"
import { parseSource, sourceFiles } from "../analysis/source"
import { syntax } from "../rules/capability"
import { measure } from "../rules/complexity"
import { guardPlan } from "../core/scope"
import { rangeDiff, stagedDiff, worktreeDiff } from "../core/snapshot"
import { compareSize, type CheckResult } from "../core/compare"

const CHECK = path.join(import.meta.dir, "..", "check.ts")

async function fixture(files: Record<string, string> = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-hardening-"))
  await Bun.write(path.join(dir, ".gitignore"), "node_modules/\n")
  for (const [name, pkgName] of [
    ["schema", "@opencode-ai/schema"],
    ["protocol", "@opencode-ai/protocol"],
    ["core", "@opencode-ai/core"],
    ["tui", "@opencode-ai/tui"],
    ["codemode", "@opencode-ai/codemode"],
    ["opencode", "opencode"],
  ]) {
    await Bun.write(
      path.join(dir, "packages", name, "package.json"),
      JSON.stringify({ name: pkgName, exports: { "./*": "./src/*.ts" } }),
    )
    const paths = name === "opencode" ? { "@/*": ["./src/*"] } : undefined
    await Bun.write(
      path.join(dir, "packages", name, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, noLib: true, ...(paths ? { paths } : {}) } }),
    )
  }
  const git = (...args: string[]) => {
    const res = Bun.spawnSync(["git", "-C", dir, ...args], { stdout: "pipe", stderr: "pipe" })
    if (res.exitCode !== 0) throw new Error(res.stderr.toString())
    return res.stdout.toString().trim()
  }
  git("init", "-q")
  git("add", "-A")
  git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", "init")
  for (const [file, text] of Object.entries(files)) await Bun.write(path.join(dir, file), text)
  return {
    dir,
    git,
    write: (file: string, text: string) => Bun.write(path.join(dir, file), text),
    commit: (msg: string) => {
      git("add", "-A")
      git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", msg)
      return git("rev-parse", "HEAD")
    },
    run: async (...extra: string[]) => {
      const out = path.join(dir, ".guard.json")
      await rm(out, { force: true })
      const proc = Bun.spawnSync([Bun.argv[0], CHECK, dir, "--json", out, "--quiet", ...extra], {
        stdout: "pipe",
        stderr: "pipe",
      })
      const json: CheckResult | undefined = (await Bun.file(out).exists()) ? await Bun.file(out).json() : undefined
      return {
        code: proc.exitCode,
        rules: (json?.violations ?? []).map((v) => v.rule),
        violations: json?.violations ?? [],
        stderr: proc.stderr.toString(),
      }
    },
    [Symbol.asyncDispose]: () => rm(dir, { recursive: true, force: true }),
  }
}

describe("AST 旁路补洞", () => {
  test("raw-timer 拦截 AbortSignal.timeout 绑回调，放行 fetch 与 AbortSignal.any", () => {
    const bad = [
      'AbortSignal.timeout(100).addEventListener("abort", fn)',
      'const s = AbortSignal.timeout(100); s.addEventListener("abort", fn)',
      "const s = flag ? AbortSignal.timeout(100) : other; s.onabort = fn",
      "AbortSignal.timeout(100).onabort = fn",
      'const { timeout } = AbortSignal; timeout(50)["addEventListener"]("abort", fn)',
    ]
    for (const code of bad) {
      const hits = syntax(sourceFiles(new Map([["a.ts", code]])))("a.ts")
      expect(hits.get("raw-timer"), code).toHaveLength(1)
    }
    const good = [
      "fetch(url, { signal: AbortSignal.timeout(5000) })",
      "const signal = AbortSignal.timeout(5000); fetch(url, { signal })",
      'const combined = AbortSignal.any([userSignal, AbortSignal.timeout(5000)]); combined.addEventListener("abort", fn)',
      'const ac = new AbortController(); ac.signal.addEventListener("abort", fn)',
    ]
    for (const code of good) {
      const hits = syntax(sourceFiles(new Map([["a.ts", code]])))("a.ts")
      expect(hits.get("raw-timer") ?? [], code).toHaveLength(0)
    }
  })

  test("poll-loop 拦截 Effect.forever/repeat 内的 Effect.sleep，放行 Schedule.spaced", () => {
    const bad = [
      'Effect.gen(function* () { yield* Effect.sleep("1 second") }).pipe(Effect.forever({ disableYield: true }))',
      "Effect.forever(Effect.gen(function* () { yield* Effect.sleep(100) }))",
      "Effect.gen(function* () { yield* Effect.sleep(100) }).pipe(Effect.repeat(Schedule.forever))",
      "Effect.repeat(Effect.gen(function* () { yield* Effect.sleep(100) }), Schedule.recurs(3))",
    ]
    for (const code of bad) {
      const res = measure(parseSource("packages/opencode/src/a.ts", code, true))
      expect(res.counts["poll-loop"], code).toBe(1)
    }
    const good = [
      'Effect.repeat(task, Schedule.spaced("100 millis"))',
      'Effect.retry(task, Schedule.exponential("100 millis"))',
      "Effect.gen(function* () { yield* Effect.sleep(100) })",
    ]
    for (const code of good) {
      const res = measure(parseSource("packages/opencode/src/a.ts", code, true))
      expect(res.counts["poll-loop"], code).toBe(0)
    }
  })

  test("cc-excess 与 depth-excess 折叠函数内联 IIFE 和 yield* Effect.gen/suspend，保留独立函数", () => {
    const inlineGen = `
      export function run(a: boolean, b: boolean, c: boolean, d: boolean) {
        return Effect.gen(function* () {
          if (a) {
            if (b) {
              yield* Effect.gen(function* () {
                if (c) {
                  if (d) return 1
                }
              }).pipe(Effect.withSpan("x"))
            }
          }
          if (a && b && c && d) return 2
          if (a || b || c || d) return 3
        })
      }
    `
    const inlineRes = measure(parseSource("packages/opencode/src/a.ts", inlineGen, true))
    expect(inlineRes.counts["depth-excess"]).toBeGreaterThan(0)
    expect(inlineRes.counts["cc-excess"]).toBeGreaterThan(0)

    const iifeCode = `
      export function run(a: boolean, b: boolean, c: boolean, d: boolean) {
        if (a) {
          if (b) {
            return (() => {
              if (c) {
                if (d) return 1
              }
              return 0
            })()
          }
        }
        return 0
      }
    `
    expect(measure(parseSource("packages/opencode/src/a.ts", iifeCode, true)).counts["depth-excess"]).toBe(1)

    const separateHelper = `
      export const layer = Layer.effect(Svc, Effect.gen(function* () {
        function helper(c: boolean, d: boolean) {
          if (c) {
            if (d) return 1
          }
          return 0
        }
        if (a) {
          if (b) return helper(c, d)
        }
        return items.map((x) => {
          if (x) {
            if (b) return 1
          }
          return 0
        })
      }))
    `
    const sepRes = measure(parseSource("packages/opencode/src/a.ts", separateHelper, true))
    expect(sepRes.counts["depth-excess"]).toBe(0)
    expect(sepRes.counts["cc-excess"]).toBe(0)
  })

  test("fallback 拦截 Effect.match* 替代成功，放行失败传播与 Effect.exit/option", () => {
    const bad = [
      'import { Effect } from "effect"; Effect.matchCauseEffect(task, { onFailure: () => Effect.logWarning("x").pipe(Effect.as(null)), onSuccess: Effect.succeed })',
      'import { Effect } from "effect"; task.pipe(Effect.matchEffect({ onFailure: () => Effect.succeed(0), onSuccess: Effect.succeed }))',
      'import { Effect } from "effect"; task.pipe(Effect.match({ onFailure: () => "fallback", onSuccess: (x) => x }))',
      'import { Effect } from "effect"; task.pipe(Effect.matchCause({ onFailure: () => 0, onSuccess: (x) => x }))',
    ]
    for (const code of bad) {
      const hits = syntax(sourceFiles(new Map([["a.ts", code]])))("a.ts")
      expect(hits.get("fallback"), code).toHaveLength(1)
    }
    const good = [
      'import { Effect } from "effect"; task.pipe(Effect.matchCauseEffect({ onFailure: (c) => Effect.logError("x").pipe(Effect.andThen(Effect.failCause(c))), onSuccess: Effect.succeed }))',
      'import { Effect } from "effect"; task.pipe(Effect.matchEffect({ onFailure: Effect.fail, onSuccess: Effect.succeed }))',
      'import { Effect } from "effect"; Effect.exit(task); Effect.option(task)',
    ]
    for (const code of good) {
      const hits = syntax(sourceFiles(new Map([["a.ts", code]])))("a.ts")
      expect(hits.get("fallback") ?? [], code).toHaveLength(0)
    }
  })

  test("module-state 拦截顶层 WeakSet；ambient-context 拦截业务层私建隐式上下文并放行 src/effect 与 Context.Service", async () => {
    const wsHits = syntax(sourceFiles(new Map([["a.ts", "const seen = new WeakSet()"]])))("a.ts")
    expect(wsHits.get("module-state")).toHaveLength(1)

    await using fx = await fixture({
      "packages/opencode/src/session/bad-als.ts":
        'import { AsyncLocalStorage } from "node:async_hooks"\nexport const ctx = new AsyncLocalStorage<string>()\n',
      "packages/opencode/src/session/bad-ref.ts":
        'import { Context } from "effect"\nexport const Ref = Context.Reference<number>("x", { defaultValue: () => 0 })\n',
      "packages/opencode/src/effect/allowed-ref.ts":
        'import { AsyncLocalStorage } from "node:async_hooks"\nimport { Context } from "effect"\nexport const ctx = new AsyncLocalStorage<string>()\nexport const Ref = Context.Reference<number>("x", { defaultValue: () => 0 })\n',
      "packages/opencode/src/session/good-svc.ts":
        'import { Context } from "effect"\nexport class Svc extends Context.Service<Svc, { run(): void }>()("Svc") {}\n',
    })
    const res = await fx.run(
      "--files",
      "packages/opencode/src/session/bad-als.ts,packages/opencode/src/session/bad-ref.ts,packages/opencode/src/effect/allowed-ref.ts,packages/opencode/src/session/good-svc.ts",
      "--syntax-only",
    )
    const amb = res.violations.filter((v) => v.rule === "ambient-context")
    expect(amb.map((v) => v.key).sort()).toEqual([
      "packages/opencode/src/session/bad-als.ts",
      "packages/opencode/src/session/bad-ref.ts",
    ])
  })

  test("for await 豁免 await-in-loop 但保留 poll-loop 与内层同步循环检查；通用内联回调折叠 CC 不折叠深度", () => {
    const orderedStream = `
      export async function drain(stream: AsyncIterable<string>) {
        for await (const item of stream) {
          await handle(item)
        }
      }
    `
    expect(measure(parseSource("packages/core/src/a.ts", orderedStream, true)).counts["await-in-loop"]).toBe(0)
    expect(measure(parseSource("packages/core/src/a.ts", orderedStream, true)).counts["poll-loop"]).toBe(0)

    const pollingForAwait = `
      export async function drain(stream: AsyncIterable<string>) {
        for await (const item of stream) {
          await Bun.sleep(50)
          await handle(item)
        }
      }
    `
    expect(measure(parseSource("packages/core/src/a.ts", pollingForAwait, true)).counts["await-in-loop"]).toBe(0)
    expect(measure(parseSource("packages/core/src/a.ts", pollingForAwait, true)).counts["poll-loop"]).toBe(1)

    const nestedSyncLoop = `
      export async function drain(batches: AsyncIterable<string[]>) {
        for await (const batch of batches) {
          for (const item of batch) {
            await handle(item)
          }
        }
      }
    `
    expect(measure(parseSource("packages/core/src/a.ts", nestedSyncLoop, true)).counts["await-in-loop"]).toBe(1)

    const callbackSmuggle = `
      export function run(db: any, src: any, x: any) {
        if (x.a || x.b || x.c || x.d || x.e || x.f) return 1
        return db.transaction(() => {
          if (src.a && src.b && src.c && src.d) return 2
          return 0
        })
      }
    `
    const smuggleRes = measure(parseSource("packages/core/src/a.ts", callbackSmuggle, true))
    expect(smuggleRes.counts["cc-excess"]).toBeGreaterThan(0)
    expect(smuggleRes.counts["depth-excess"]).toBe(0)

    const nestedWrapperSmuggle = `
      export async function listen(source: any, x: any) {
        if (x.a || x.b || x.c || x.d || x.e) return
        await Effect.runPromise(
          Stream.fromAsyncIterable(source).pipe(
            Stream.runForEach((e: any) =>
              Effect.promise(async () => {
                if (e.a) return
                if (e.b && e.c) return
                if (e.d || e.e) return
              }),
            ),
          ),
        )
      }
    `
    expect(
      measure(parseSource("packages/core/src/a.ts", nestedWrapperSmuggle, true)).counts["cc-excess"],
    ).toBeGreaterThan(0)

    const listenerRegistration = `
      export function bind(bus: any, x: any) {
        if (x.a || x.b || x.c || x.d || x.e || x.f) return
        bus.subscribe((e: any) => {
          if (e.a && e.b && e.c && e.d && e.e) return
        })
      }
    `
    expect(measure(parseSource("packages/core/src/a.ts", listenerRegistration, true)).counts["cc-excess"]).toBe(0)
  })

  test("no-paradigm-roundtrip 拦截通用协议往返与空 Effect.run 包装，放行真实并发与领域调用", () => {
    const roundtripDirect = `
      import { Stream } from "effect"
      export function pass(src: AsyncIterable<number>) {
        const s = Stream.fromAsyncIterable(src, (e) => e).pipe(Stream.filter((x) => x > 0))
        return Stream.toAsyncIterable(s)
      }
    `
    expect(syntax(sourceFiles(new Map([["a.ts", roundtripDirect]])))("a.ts").get("no-paradigm-roundtrip")).toHaveLength(
      1,
    )

    const genericRoundtrip = `
      export function pass(raw: unknown) {
        const mid = Adapter.fromFrames(raw)
        return Adapter.toFrames(mid)
      }
    `
    expect(
      syntax(sourceFiles(new Map([["a.ts", genericRoundtrip]])))("a.ts").get("no-paradigm-roundtrip"),
    ).toHaveLength(1)

    const emptyRunShell = `
      import { Effect, Stream } from "effect"
      export async function listen(src: AsyncIterable<number>) {
        await Effect.runPromise(
          Stream.fromAsyncIterable(src, (e) => e).pipe(
            Stream.runForEach((x) => Effect.promise(async () => handle(x))),
          ),
        )
      }
    `
    expect(syntax(sourceFiles(new Map([["a.ts", emptyRunShell]])))("a.ts").get("no-paradigm-roundtrip")).toHaveLength(1)

    const legitConcurrent = `
      import { Effect } from "effect"
      export function batch(items: number[]) {
        return Effect.runPromise(Effect.forEach(items, (x) => Effect.promise(() => fetch(String(x))), { concurrency: 4 }))
      }
    `
    expect(
      syntax(sourceFiles(new Map([["a.ts", legitConcurrent]])))("a.ts").get("no-paradigm-roundtrip") ?? [],
    ).toHaveLength(0)

    const legitDomainRun = `
      import { Effect } from "effect"
      export function load() {
        return Effect.runPromise(readConfig())
      }
    `
    expect(
      syntax(sourceFiles(new Map([["a.ts", legitDomainRun]])))("a.ts").get("no-paradigm-roundtrip") ?? [],
    ).toHaveLength(0)
  })

  test("ambient-context 拦截跨层自定义 Symbol 侧信道附着，放行标准 Symbol 协议与字符串键", () => {
    const crossFileSym = new Map([
      ["sym.ts", 'export const tag = Symbol("tag")\n'],
      [
        "a.ts",
        `
          import { tag } from "./sym"
          export function attach(carrier: object, opts: Record<string, unknown>, row: any) {
            const meta = { [tag]: true }
            Object.assign(carrier, meta)
            Object.defineProperty(opts, tag, { value: 1 })
            Reflect.set(row, tag, "x")
            row[tag] = "y"
          }
        `,
      ],
    ])
    const hits = syntax(sourceFiles(crossFileSym), (file, spec) =>
      file === "a.ts" && spec === "./sym" ? "sym.ts" : undefined,
    )("a.ts").get("ambient-context")
    expect(hits).toHaveLength(4)

    const safeCases = `
      const KEY = "x-internal-key"
      const localSym = Symbol("local")
      export function safe(headers: Record<string, string>, obj: Record<string, unknown>) {
        Object.assign(headers, { [KEY]: "1" })
        Object.assign(obj, { [Symbol.dispose]: () => {} })
        const fresh = { [localSym]: 1 }
        return Object.assign({}, fresh)
      }
    `
    expect(syntax(sourceFiles(new Map([["a.ts", safeCases]])))("a.ts").get("ambient-context") ?? []).toHaveLength(0)
  })
})

describe("边界与主线包范围", () => {
  test("codemode 纳入主线 RUNTIME 与选测范围", () => {
    expect(guardPlan([]).main).toContain("codemode")
    expect(guardPlan(["packages/codemode/package.json"]).full("codemode")).toBe(true)
  })

  test("opencode-layer 拦截 3 条反向运行时依赖，放行 import type、@/plugin 与存量继承", async () => {
    await using fx = await fixture({
      "packages/opencode/src/plugin/index.ts": "export const trigger = () => {}\n",
      "packages/opencode/src/plugin/openai/ws-pool.ts": "export const pool = 1\n",
      "packages/opencode/src/bus/global.ts": "export const bus = 1\n",
      "packages/opencode/src/session/run-state.ts": "export const state = 1\n",
      "packages/tui/src/util/parse.ts": "export const parse = () => 1\nexport type Parsed = number\n",
      "packages/opencode/src/session/stock.ts":
        'import { pool } from "@/plugin/openai/ws-pool"\nexport const s = pool\n',
    })
    fx.commit("stock")

    await fx.write(
      "packages/opencode/src/cli/kettu/bad.ts",
      'import { parse } from "@opencode-ai/tui/util/parse"\nexport const v = parse()\n',
    )
    await fx.write(
      "packages/opencode/src/session/bad.ts",
      'import { pool } from "@/plugin/openai/ws-pool"\nexport const v = pool\n',
    )
    await fx.write(
      "packages/opencode/src/cli/cmd/run.ts",
      'import { bus } from "@/bus/global"\nimport { state } from "@/session/run-state"\nexport const v = bus + state\n',
    )
    await fx.write(
      "packages/opencode/src/session/good.ts",
      'import type { Parsed } from "@opencode-ai/tui/util/parse"\nimport { trigger } from "@/plugin"\nexport const ok = (x: Parsed) => { trigger(); return x }\n',
    )
    await fx.write(
      "packages/opencode/src/cli/cmd/tui/good.ts",
      'import { bus } from "@/bus/global"\nexport const v = bus\n',
    )

    const files = [
      "packages/opencode/src/session/stock.ts",
      "packages/opencode/src/cli/kettu/bad.ts",
      "packages/opencode/src/session/bad.ts",
      "packages/opencode/src/cli/cmd/run.ts",
      "packages/opencode/src/session/good.ts",
      "packages/opencode/src/cli/cmd/tui/good.ts",
    ]
    const res = await fx.run("--files", files.join(","), "--syntax-only")
    const hits = res.violations.filter((v) => v.rule === "opencode-layer")
    expect(hits.map((v) => v.key).sort()).toEqual([
      "packages/opencode/src/cli/cmd/run.ts",
      "packages/opencode/src/cli/cmd/run.ts",
      "packages/opencode/src/cli/kettu/bad.ts",
      "packages/opencode/src/session/bad.ts",
    ])
  })
})

describe("规模、Plan、Patch 与单行长度门禁", () => {
  test("plan-size 按行数 1200 和字符数 75000 双重限制且不可 Guard-Allow-Large 放行", async () => {
    await using fx = await fixture()
    await fx.write("docs/plans/ok.md", "short line\n".repeat(1200))
    fx.git("add", "docs/plans/ok.md")
    expect(compareSize(stagedDiff(fx.dir, "docs: ok"), {}).hits.filter((h) => h.rule === "plan-size")).toHaveLength(0)

    await fx.write("docs/plans/too-long.md", "a\n".repeat(1201))
    await fx.write("docs/plans/crammed.md", `${"x".repeat(800)}\n`.repeat(100))
    fx.git("add", "docs/plans/too-long.md", "docs/plans/crammed.md")
    const res = compareSize(stagedDiff(fx.dir, "docs: big\n\nGuard-Allow-Large: trying to bypass"), {})
    const hits = res.hits.filter((h) => h.rule === "plan-size")
    expect(hits).toHaveLength(2)
    expect(hits.every((h) => !h.warn)).toBe(true)

    const wt = compareSize(worktreeDiff(fx.dir, ["docs/plans/too-long.md", "docs/plans/crammed.md"]), {
      warnOnly: true,
    })
    expect(wt.hits.filter((h) => h.rule === "plan-size").every((h) => h.warn)).toBe(true)
  })

  test("patch-new-file 不可放行，patch-size 超 150 可放行且重命名升级不误拦", async () => {
    await using fx = await fixture({
      "patches/pkg@1.0.0.patch": `diff --git a/index.js b/index.js\n--- a/index.js\n+++ b/index.js\n@@ -1 +1 @@\n-a\n+b\n${"+x\n".repeat(200)}`,
    })
    const base = fx.commit("existing large patch")

    fx.git("mv", "patches/pkg@1.0.0.patch", "patches/pkg@1.0.1.patch")
    const renamed = fx.commit("bump patch")
    expect(
      compareSize(rangeDiff(fx.dir, base, renamed), {}).hits.filter((h) => h.rule.startsWith("patch-")),
    ).toHaveLength(0)

    await fx.write(
      "patches/newfile.patch",
      "diff --git a/added.js b/added.js\nnew file mode 100644\n--- /dev/null\n+++ b/added.js\n@@ -0,0 +1 @@\n+export const x = 1\n",
    )
    fx.git("add", "patches/newfile.patch")
    const newFileRes = compareSize(stagedDiff(fx.dir, "chore: patch\n\nGuard-Allow-Large: bypass attempt"), {})
    expect(newFileRes.hits.map((h) => h.rule)).toContain("patch-new-file")

    fx.git("reset", "HEAD", "patches/newfile.patch")
    await rm(path.join(fx.dir, "patches/newfile.patch"))
    await fx.write("patches/big.patch", `diff --git a/a.js b/a.js\n@@ -1 +1 @@\n${"+line\n".repeat(160)}`)
    fx.git("add", "patches/big.patch")
    expect(compareSize(stagedDiff(fx.dir, "chore: big patch"), {}).hits.map((h) => h.rule)).toContain("patch-size")
    expect(
      compareSize(stagedDiff(fx.dir, "chore: big patch\n\nGuard-Allow-Large: upstream bugfix"), {}).hits.map(
        (h) => h.rule,
      ),
    ).not.toContain("patch-size")
  })

  test("added-line-max 拦截 >200 字符压缩代码，跳过注释、import 与长字符串/模板", async () => {
    await using fx = await fixture()
    const longComment = `// ${"c".repeat(220)}`
    const longImport = `import { ${Array.from({ length: 25 }, (_, i) => `symbolName${i}`).join(", ")} } from "@opencode-ai/core/very/long/module/path"`
    const longString = `export const msg = "${"s".repeat(210)}"`
    const longTemplate = `export const prompt = \`\n${"p".repeat(220)}\n\``
    const longInterpolated = `export const err = (a: string, b: string) => \`Failed to open session \${a} in workspace \${b} because the upstream endpoint returned an unexpected status while processing this long request payload with extra detail\``
    await fx.write(
      "packages/core/src/exempt.ts",
      [longComment, longImport, longString, longTemplate, longInterpolated].join("\n") + "\n",
    )
    fx.git("add", "packages/core/src/exempt.ts")
    expect(
      compareSize(stagedDiff(fx.dir, "feat: exempt"), {}).hits.filter((h) => h.rule === "added-line-max"),
    ).toHaveLength(0)

    const crammedCode = `export const x = ${Array.from({ length: 20 }, (_, i) => `fn${i}(arg${i})`).join(" + ")}`
    await fx.write("packages/core/src/crammed.ts", `${crammedCode}\n`)
    fx.git("add", "packages/core/src/crammed.ts")
    const hits = compareSize(stagedDiff(fx.dir, "feat: crammed\n\nGuard-Allow-Large: bypass"), {}).hits
    expect(hits.filter((h) => h.rule === "added-line-max")).toHaveLength(1)
  })

  test("change-churn (>650) 与 change-files (>12) 拦截且可由 Guard-Allow-Large 放行", async () => {
    const initial: Record<string, string> = {
      "packages/core/src/big.ts": `${Array.from({ length: 400 }, (_, i) => `export const a${i} = ${i}`).join("\n")}\n`,
    }
    for (let i = 0; i < 13; i++) initial[`packages/core/src/f${i}.ts`] = `export const v${i} = 1\n`
    await using fx = await fixture(initial)
    fx.commit("base files")

    await fx.write(
      "packages/core/src/big.ts",
      `${Array.from({ length: 400 }, (_, i) => `export const b${i} = ${i}`).join("\n")}\n`,
    )
    fx.git("add", "packages/core/src/big.ts")
    const churnHits = compareSize(stagedDiff(fx.dir, "refactor: rewrite"), {}).hits.map((h) => h.rule)
    expect(churnHits).toContain("change-churn")
    expect(churnHits).not.toContain("change-size")
    expect(
      compareSize(stagedDiff(fx.dir, "refactor: rewrite\n\nGuard-Allow-Large: full rewrite"), {}).hits.filter(
        (h) => h.rule === "change-churn",
      ),
    ).toHaveLength(0)

    fx.git("checkout", "--", "packages/core/src/big.ts")
    fx.git("reset", "HEAD", "packages/core/src/big.ts")
    for (let i = 0; i < 13; i++) {
      await fx.write(`packages/core/src/f${i}.ts`, `export const v${i} = 2\n`)
      fx.git("add", `packages/core/src/f${i}.ts`)
    }
    expect(compareSize(stagedDiff(fx.dir, "refactor: 13 files"), {}).hits.map((h) => h.rule)).toContain("change-files")
    expect(
      compareSize(stagedDiff(fx.dir, "refactor: 13 files\n\nGuard-Allow-Large: sweep"), {}).hits.filter(
        (h) => h.rule === "change-files",
      ),
    ).toHaveLength(0)
  })
})
