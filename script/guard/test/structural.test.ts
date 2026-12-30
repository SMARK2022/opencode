import { describe, expect, test } from "bun:test"
import path from "node:path"
import os from "node:os"
import { mkdtemp, rm } from "node:fs/promises"
import { parseSource, sourceFiles } from "../analysis/source"
import { syntax } from "../rules/capability"
import { measure } from "../rules/complexity"
import { compareStructural, type CheckResult } from "../core/compare"
import { scanStructural } from "../check"

const CHECK = path.join(import.meta.dir, "..", "check.ts")

function checkStructural(after: string | Record<string, string>, before: string | Record<string, string> = {}) {
  const toMap = (v: string | Record<string, string>) =>
    new Map(
      Object.entries(typeof v === "string" ? { "packages/core/src/a.ts": v } : v).map(([k, text]) => [
        k.startsWith("packages/") ? k : `packages/core/src/${k}`,
        text,
      ]),
    )
  const afterMap = toMap(after)
  const beforeMap = toMap(before)
  const scope = new Set(afterMap.keys())
  return compareStructural(scanStructural(beforeMap, scope), scanStructural(afterMap, scope), scope)
}

async function fixture(files: Record<string, string> = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-structural-"))
  await Bun.write(path.join(dir, ".gitignore"), "node_modules/\n")
  for (const [name, pkgName] of [
    ["core", "@opencode-ai/core"],
    ["opencode", "opencode"],
  ]) {
    await Bun.write(
      path.join(dir, "packages", name, "package.json"),
      JSON.stringify({ name: pkgName, exports: { "./public": "./src/public.ts" } }),
    )
    await Bun.write(
      path.join(dir, "packages", name, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, noLib: true } }),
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
        notes: json?.notes ?? [],
        stderr: proc.stderr.toString(),
      }
    },
    [Symbol.asyncDispose]: () => rm(dir, { recursive: true, force: true }),
  }
}

describe("低误报直接规则：fallback/swallow 补齐、wrapper、无状态类、间接导出、冗余条件", () => {
  test("结构增量按自包含提交检查，撤回与合并不能隐藏违规", async () => {
    const file = "packages/core/src/value.ts"
    const entry = "export function entry(x: number) { return x }\n"
    await using fx = await fixture({ [file]: entry })
    await fx.write(".gitignore", "node_modules/\n.guard.json\n")
    fx.commit("base")
    const base = fx.git("rev-parse", "HEAD")
    const helper = (name: string) => `function ${name}(x: number) {\n${
      [1, 2, 3, 4, 5, 6, 7].map(n => `  if (x === ${n}) return ${n}`).join("\n")
    }\n  return 0\n}\n`
    await fx.write(file, helper("one") + "export function entry(x: number) { return one(x) }\n")
    fx.commit("first feature")
    const valid = helper("one") + helper("two") +
      "export function entry(x: number) { return one(x) + two(x) }\n"
    await fx.write(file, valid)
    fx.commit("second feature")
    const separate = await fx.run("--commit", "HEAD", "--changed-since", base)
    expect(separate.code, separate.stderr).toBe(0)

    await fx.write(file, helper("one") + helper("two") + helper("three") + helper("four") +
      "export function entry(x: number) { return one(x) + two(x) + three(x) + four(x) }\n")
    fx.commit("atomic excessive wiring")
    const bad = fx.git("rev-parse", "HEAD")
    await fx.write(file, entry)
    fx.commit("revert wiring")
    const reverted = await fx.run("--commit", "HEAD", "--changed-since", base)
    expect(reverted.code).toBe(1)
    expect(reverted.violations).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: "owned-cc-excess", identity: expect.stringContaining(bad) }),
    ]))

    const branch = fx.git("branch", "--show-current")
    fx.git("checkout", "-b", "side")
    await fx.write("side.md", "side\n")
    fx.commit("side")
    fx.git("checkout", branch)
    await fx.write("main.md", "main\n")
    fx.commit("main")
    fx.git("-c", "user.name=guard", "-c", "user.email=guard@example.test", "merge", "--no-ff", "--no-commit", "side")
    await fx.write(file, valid)
    fx.commit("merge excessive wiring")
    const merge = fx.git("rev-parse", "HEAD")
    const merged = await fx.run("--commit", "HEAD", "--changed-since", base)
    expect(merged.code).toBe(1)
    expect(merged.violations).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: "owned-cc-excess", identity: expect.stringContaining(merge) }),
    ]))

    const a = "packages/core/src/a.ts"
    const b = "packages/core/src/b.ts"
    await fx.write(a, 'import { send } from "./b"\nexport function entry(x: number) { return send(x) + 1 }\n')
    await fx.write(b, "export function send(x: number) { return x }\n")
    fx.commit("relay baseline")
    const relayBase = fx.git("rev-parse", "HEAD")
    await fx.write(a, 'import { send } from "./b"\nexport function entry(x: number) { return send(x) }\n')
    fx.commit("caller")
    await fx.write(b, "function sink(x: number) { return x }\nexport function send(x: number) { return sink(x) }\n")
    fx.commit("callee")
    const callee = fx.git("rev-parse", "HEAD")
    const relay = await fx.run("--commit", "HEAD", "--changed-since", relayBase)
    expect(relay.code).toBe(1)
    expect(relay.violations).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: "no-relay-chain", identity: expect.stringContaining(callee) }),
    ]))
  })

  test("fallback 补齐 .then(ok, fallback)，放行仅处理错误句柄；swallow 拦截纯日志 catch", () => {
    const thenFallback = 'const v = fetch(u).then((x) => x, () => "default")'
    expect(syntax(sourceFiles(new Map([["a.ts", thenFallback]])))("a.ts").get("fallback")).toHaveLength(1)

    const thenErrorSink = "run().then(() => ctrl.close(), (err) => { ctrl.error(err) })"
    expect(syntax(sourceFiles(new Map([["a.ts", thenErrorSink]])))("a.ts").get("fallback") ?? []).toHaveLength(0)

    const thenDiscardedToast = "async function go() { await revert().then(() => {}, () => toast.show()) }"
    expect(syntax(sourceFiles(new Map([["a.ts", thenDiscardedToast]])))("a.ts").get("fallback") ?? []).toHaveLength(0)

    const thenEmpty = "run().then(() => 1, () => {})"
    expect(syntax(sourceFiles(new Map([["a.ts", thenEmpty]])))("a.ts").get("swallow")).toHaveLength(1)

    const logCatch = "try { work() } catch (e) { console.warn(e) }"
    expect(syntax(sourceFiles(new Map([["a.ts", logCatch]])))("a.ts").get("swallow")).toHaveLength(1)

    const rethrowCatch = "try { work() } catch (e) { console.warn(e); throw e }"
    expect(syntax(sourceFiles(new Map([["a.ts", rethrowCatch]])))("a.ts").get("swallow") ?? []).toHaveLength(0)
  })

  test("no-single-use-wrapper 拦截零逻辑私有转发函数，放行参数转换与回调值传递", () => {
    const bad = "function resolveSession(id: string) { return session.get(id) }\nexport const x = resolveSession(a)"
    expect(syntax(sourceFiles(new Map([["a.ts", bad]])))("a.ts").get("no-single-use-wrapper")).toHaveLength(1)

    const goodTransform = "function clean(id: string) { return session.get(id.trim()) }\nexport const x = clean(a)"
    expect(
      syntax(sourceFiles(new Map([["a.ts", goodTransform]])))("a.ts").get("no-single-use-wrapper") ?? [],
    ).toHaveLength(0)

    const goodCallback = "function stop() { return ctrl.abort() }\nonCleanup(stop)"
    expect(
      syntax(sourceFiles(new Map([["a.ts", goodCallback]])))("a.ts").get("no-single-use-wrapper") ?? [],
    ).toHaveLength(0)
  })

  test("no-stateless-class 拦截无字段类与纯方法工厂，放行继承类与持有状态的类", () => {
    const badClass = "class Parser { read(x: string) { return x.trim() } }"
    expect(syntax(sourceFiles(new Map([["a.ts", badClass]])))("a.ts").get("no-stateless-class")).toHaveLength(1)

    const badFactory = "function createOps() { return { a() { return 1 }, b() { return 2 } } }"
    expect(syntax(sourceFiles(new Map([["a.ts", badFactory]])))("a.ts").get("no-stateless-class")).toHaveLength(1)

    const badEmptyStop = "class Fake { stop() {} run(x: number) { return x + 1 } }"
    expect(syntax(sourceFiles(new Map([["a.ts", badEmptyStop]])))("a.ts").get("no-stateless-class")).toHaveLength(1)

    const badUnusedPublicField = 'class Fake { phase = "init"; run(x: number) { return x + 1 } }'
    expect(
      syntax(sourceFiles(new Map([["a.ts", badUnusedPublicField]])))("a.ts").get("no-stateless-class"),
    ).toHaveLength(1)

    const goodExtends = "class MyError extends Error { code() { return 1 } }"
    expect(syntax(sourceFiles(new Map([["a.ts", goodExtends]])))("a.ts").get("no-stateless-class") ?? []).toHaveLength(
      0,
    )

    const goodState = "class Store { readonly items = new Map(); add(k: string) { this.items.set(k, 1) } }"
    expect(syntax(sourceFiles(new Map([["a.ts", goodState]])))("a.ts").get("no-stateless-class") ?? []).toHaveLength(0)

    const goodDataHolder = "export class ReadWindow { frames = new Map<string, number>() }"
    expect(
      syntax(sourceFiles(new Map([["a.ts", goodDataHolder]])))("a.ts").get("no-stateless-class") ?? [],
    ).toHaveLength(0)
  })

  test("no-redundant-export 拦截业务文件间接转导出，放行 index、包 exports、自导出与纯类型导出", async () => {
    await using fx = await fixture({
      "packages/core/src/a.ts": "export const run = () => 1\nexport type Item = { id: string }\n",
      "packages/core/src/index.ts": 'export { run } from "./a"\n',
      "packages/core/src/public.ts": 'export { run } from "./a"\n',
      "packages/core/src/self.ts": 'export * as Self from "./self"\nexport const value = 1\n',
      "packages/core/src/types-only.ts": 'export { type Item } from "./a"\nexport const v = 1\n',
      "packages/core/src/bridge.ts": 'export { run } from "./a"\nexport const extra = 1\n',
      "packages/core/src/indirect.ts": 'import { run } from "./a"\nexport { run }\n',
      "packages/core/src/alias.ts": 'import { run } from "./a"\nexport const runAlias = run\n',
    })
    const files = [
      "packages/core/src/index.ts",
      "packages/core/src/public.ts",
      "packages/core/src/self.ts",
      "packages/core/src/types-only.ts",
      "packages/core/src/bridge.ts",
      "packages/core/src/indirect.ts",
      "packages/core/src/alias.ts",
    ]
    const res = await fx.run("--files", files.join(","), "--syntax-only")
    const hits = res.rules.filter((r) => r === "no-redundant-export")
    expect(hits).toHaveLength(3)
  })
})

describe("校准后的结构反膨胀规则：G1/G3/G5/G6 + 透传开关 + 无用可选参数", () => {
  const small = 'export function label(title: string) { return title || "Untitled" }'
  const inflated = `
    type Input = { title: string }
    type Parsed = { text: string }
    type Fault = "empty" | "missing"
    type Phase = "prepared" | "checked" | "finished"
    type Decision = { text: string; fault?: Fault }
    type Output = { value: string }
    class Parser { read(input: Input): Parsed { return { text: input.title } } }
    class Inspector {
      check(parsed: Parsed): Decision {
        if (parsed.text === "") return { text: "", fault: "empty" }
        if (!parsed.text) return { text: "", fault: "missing" }
        return { text: parsed.text }
      }
    }
    class Recovery {
      choose(fault: Fault) {
        switch (fault) {
          case "empty": return "Untitled"
          case "missing": return "Untitled"
        }
      }
    }
    class Formatter { render(d: Decision): Output { return { value: d.fault ? new Recovery().choose(d.fault) : d.text } } }
    class Lifecycle {
      phase: Phase = "prepared"
      advance(next: Phase) {
        if (this.phase === "finished") throw new Error("Already done")
        this.phase = next
      }
    }
    class Pipeline {
      run(input: Input) {
        const life = new Lifecycle()
        const d = new Inspector().check(new Parser().read(input))
        life.advance("checked")
        const out = new Formatter().render(d)
        life.advance("finished")
        return out.value
      }
    }
    export function label(title: string) { return new Pipeline().run({ title }) }
  `
  const flat = `
    function parse(input: { title: string }) { return { text: input.title } }
    function inspect(parsed: { text: string }) {
      if (parsed.text === "") return { text: "", fault: "empty" }
      if (!parsed.text) return { text: "", fault: "missing" }
      return { text: parsed.text, fault: "" }
    }
    function recover(fault: string) {
      switch (fault) {
        case "empty": return "Untitled"
        case "missing": return "Untitled"
      }
      throw new Error()
    }
    function format(d: { text: string; fault: string }) { return { value: d.fault ? recover(d.fault) : d.text } }
    function advance(status: { phase: string }, next: string) {
      if (status.phase === "finished") throw new Error("Already done")
      status.phase = next
    }
    function pipeline(input: { title: string }) {
      const life = { phase: "prepared" }
      const d = inspect(parse(input))
      advance(life, "checked")
      const out = format(d)
      advance(life, "finished")
      return out.value
    }
    export function label(title: string) { return pipeline({ title }) }
  `

  test("owned-cc-excess 拦截 6 类/6 函数/5 小 helper 堆叠及拆分洗白 CC，放行扁平路由与删调用方", () => {
    expect(checkStructural(inflated, small).map((f) => f.rule)).toContain("owned-cc-excess")
    expect(checkStructural(flat, small).map((f) => f.rule)).toContain("owned-cc-excess")

    const fiveTiny = `
      export function entry(x: { title?: string }) { return a(x) || "default" }
      function a(x: { title?: string }) { return b(x) || "" }
      function b(x: { title?: string }) { return c(x) || "" }
      function c(x: { title?: string }) { return d(x) || "" }
      function d(x: { title?: string }) { return e(x) || "" }
      function e(x: { title?: string }) { return x.title }
    `
    expect(checkStructural(fiveTiny).map((f) => f.rule)).toContain("owned-cc-excess")

    const splitLaunder = `
      function h1(x: any) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g }
      function h2(x: any) { return x.h || x.i || x.j || x.k || x.l || x.m || x.n }
      export function entry(x: any) { return h1(x) || h2(x) }
    `
    const splitHits = checkStructural(splitLaunder, "export function entry(x: any) { return x }")
    expect(splitHits.map((f) => f.rule)).toContain("owned-cc-excess")
    expect(splitHits.find((f) => f.rule === "owned-cc-excess")?.message).toContain("entry")

    const cascadeBefore = `
      function inner(x: any) { return x }
      function middle(x: any) { return inner(x) }
      export function outer(x: any) { return middle(x) }
    `
    const cascadeAfter = `
      function h1(x: any) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g }
      function h2(x: any) { return x.h || x.i || x.j || x.k || x.l || x.m || x.n }
      function inner(x: any) { return h1(x) || h2(x) }
      function middle(x: any) { return inner(x) }
      export function outer(x: any) { return middle(x) }
    `
    const cascadeHits = checkStructural(cascadeAfter, cascadeBefore).filter((f) => f.rule === "owned-cc-excess")
    expect(cascadeHits).toHaveLength(1)
    expect(cascadeHits[0].identity).toContain("inner::owned-cc")

    const parallelSix = `
      class A { run(x: any) { return x.a || x } }
      class B { run(x: any) { return x.b || x } }
      class C { run(x: any) { return x.c || x } }
      class D { run(x: any) { return x.d || x } }
      class E { run(x: any) { return x.e || x } }
      class F { run(x: any) { return x.f || x } }
      export function entry(x: any) {
        if (!x) return x
        return new F().run(new E().run(new D().run(new C().run(new B().run(new A().run(x))))))
      }
    `
    expect(checkStructural(parallelSix).map((f) => f.rule)).toContain("owned-cc-excess")

    const callbackLaunder = `
      export function entry(p: Promise<any>, x: any) {
        const send = (v: any) => v.a || v.b || v.c || v.d || v.e || v.f || v.g || v.h
        const onEvent = (v: any) => v.i || v.j || v.k || v.l || v.m || v.n || v.o || v.p
        return p.then(send).then(() => run({ onEvent }))
      }
    `
    expect(checkStructural(callbackLaunder).map((f) => f.rule)).toContain("owned-cc-excess")

    const lightThree = `
      function c(x: any) { return x.a || x.b }
      function b(x: any) { return c(x) || x.c }
      function a(x: any) { return b(x) || x.d }
      export function entry(x: any) { return a(x) || x.e }
    `
    expect(
      checkStructural(lightThree, "export function entry(x: any) { return x.e }").filter(
        (f) => f.rule === "owned-cc-excess",
      ),
    ).toHaveLength(0)

    const router = `
      export function api(r: { method: string; a?: number; b?: number; c?: number; d?: number }) {
        switch (r.method) {
          case "GET": return list(r)
          case "PUT": return put(r)
          case "POST": return add(r)
          case "DELETE": return drop(r)
        }
      }
      function list(r: { a?: number }) { return r.a || 1 }
      function put(r: { b?: number }) { return r.b || 2 }
      function add(r: { c?: number }) { return r.c || 3 }
      function drop(r: { d?: number }) { return r.d || 4 }
    `
    expect(checkStructural(router).filter((f) => f.rule === "owned-cc-excess")).toHaveLength(0)

    const beforeDelete = `
      function shared(x: any) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g || x.h || x.i || x.j }
      export function callerA(x: any) { return shared(x) }
      export function callerB(x: any) { return shared(x) }
    `
    const afterDelete = `
      function shared(x: any) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g || x.h || x.i || x.j }
      export function callerA(x: any) { return shared(x) }
    `
    expect(checkStructural(afterDelete, beforeDelete).filter((f) => f.rule === "owned-cc-excess")).toHaveLength(0)
  })

  test("no-useless-state 拦截 write-only/transit/derived-flag/equivalent-table，放行快照复制与公开错误码", () => {
    expect(checkStructural('export function f() { let s = "a"; s = "b" }').map((f) => f.rule)).toContain(
      "no-useless-state",
    )
    expect(
      checkStructural('export function f() { let s = "a"; s = "b"; s = "c"; return s }').map((f) => f.rule),
    ).toContain("no-useless-state")
    expect(
      checkStructural('export function done(x: any) { x.done = x.phase === "finished" }').map((f) => f.rule),
    ).toContain("no-useless-state")
    expect(checkStructural('export const t = { a: { go: "b" }, b: { go: "a" } }').map((f) => f.rule)).toContain(
      "no-useless-state",
    )
    expect(
      checkStructural('export const t = Object.freeze({ a: { go: "b" }, b: { go: "a" } })').map((f) => f.rule),
    ).toContain("no-useless-state")
    expect(
      checkStructural(
        'export function f() { const ctx = { phase: "new" }; ctx.phase = "queued"; ctx.phase = "prepared"; ctx.phase = "done"; return ctx.phase }',
      ).map((f) => f.rule),
    ).toContain("no-useless-state")
    expect(
      checkStructural(
        'class Holder { phase = "init"; run(x: number) { return x + 1 } } export const y = new Holder().run(1)',
      ).map((f) => f.rule),
    ).toContain("no-useless-state")
    expect(
      checkStructural(
        'type Fault = "empty" | "missing"; export function choose(f: Fault) { switch (f) { case "empty": return "x"; case "missing": return "x" } }',
      ).map((f) => f.rule),
    ).toContain("no-useless-state")

    const snapshotCopy = 'export function mark(x: any) { x.wasOpen = x.phase === "open"; x.phase = "closed" }'
    expect(checkStructural(snapshotCopy).filter((f) => f.rule === "no-useless-state")).toHaveLength(0)

    const publicHttp =
      'export function http(code: string) { switch (code) { case "expired": return 401; case "invalid": return 401 } }'
    expect(checkStructural(publicHttp).filter((f) => f.rule === "no-useless-state")).toHaveLength(0)

    const observed = 'export function f() { let s = "a"; s = "b"; emit(s); s = "c"; return s }'
    expect(checkStructural(observed).filter((f) => f.rule === "no-useless-state")).toHaveLength(0)

    const shorthandRead = "export function f() { let omitted = false; omitted = true; return { omitted } }"
    expect(checkStructural(shorthandRead).filter((f) => f.rule === "no-useless-state")).toHaveLength(0)
  })

  test("no-dto-chain、no-relay-chain、no-pass-through-option 与 no-unused-contract-expansion 正反例", () => {
    const dto =
      "const a = (x: any) => ({ key: x.name }); const b = (y: any) => ({ id: y.key }); const sink = (z: any) => z.id; export function entry(x: any) { const y = a(x); return sink(b(y)) }"
    expect(checkStructural(dto).map((f) => f.rule)).toContain("no-dto-chain")
    expect(
      checkStructural(dto.replace("x.name", "x.name.trim()")).filter((f) => f.rule === "no-dto-chain"),
    ).toHaveLength(0)

    const localDto =
      "export function map(input: any) { const a = { v: input.title }; const b = { text: a.v }; return save(b) }"
    expect(checkStructural(localDto).map((f) => f.rule)).toContain("no-dto-chain")

    const direct = "function send(x: any) { return x }; export function entry(x: any) { return send(x) }"
    const relay =
      "function send(x: any) { return x }; function a(x: any) { return b(x) }; function b(x: any) { return send(x) }; export function entry(x: any) { return a(x) }"
    expect(checkStructural(relay, direct).map((f) => f.rule)).toContain("no-relay-chain")
    const withLogic = relay.replace("return b(x)", "return b(validate(x))")
    expect(checkStructural(withLogic, direct).filter((f) => f.rule === "no-relay-chain")).toHaveLength(0)

    const passThrough = `
      function leaf(x: string, strict?: boolean) { return strict ? x.trim() : x }
      function mid(x: string, strict?: boolean) { return leaf(x, strict) }
      export function entry(x: string, strict?: boolean) { return mid(x, strict) }
    `
    expect(checkStructural(passThrough).map((f) => f.rule)).toContain("no-pass-through-option")

    const unusedOpt = `
      function helper(x: string, strict?: boolean) { return strict ? x.trim() : x }
      export const a = helper("hi")
      export const b = helper("yo")
    `
    expect(checkStructural(unusedOpt).map((f) => f.rule)).toContain("no-unused-contract-expansion")

    const constOpt = `
      function helper(x: string, strict?: boolean) { return strict ? x.trim() : x }
      export const a = helper("hi", true)
      export const b = helper("yo", true)
    `
    expect(checkStructural(constOpt).map((f) => f.rule)).toContain("no-unused-contract-expansion")

    const realOpt = `
      function helper(x: string, strict?: boolean) { return strict ? x.trim() : x }
      export const a = helper("hi", true)
      export const b = helper("yo", false)
    `
    expect(checkStructural(realOpt).filter((f) => f.rule === "no-unused-contract-expansion")).toHaveLength(0)
  })

  test("owned-cc-excess 永不被 Guard-Allow-Large 豁免", async () => {
    await using fx = await fixture({
      "packages/core/src/mod.ts": "export function existing(x: number) { return x }\n",
    })
    fx.commit("add existing")
    await fx.write(
      "packages/core/src/mod.ts",
      `function h1(x: { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number; g?: number }) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g }
function h2(x: { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number; g?: number }) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g }
export function existing(x: { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number; g?: number }) { return h1(x) || h2(x) }
function n1(x: { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number; g?: number }) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g }
function n2(x: { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number; g?: number }) { return x.a || x.b || x.c || x.d || x.e || x.f || x.g }
export function freshEntry(x: { a?: number; b?: number; c?: number; d?: number; e?: number; f?: number; g?: number }) { return n1(x) || n2(x) }
`,
    )
    const msg = path.join(fx.dir, "COMMIT_MSG")
    await Bun.write(msg, "feat(core): big feature\n\nGuard-Allow-Large: new subsystem\n")
    fx.git("add", "packages/core/src/mod.ts")
    const res = await fx.run("--staged", "--message", msg)
    const owned = res.violations.filter((v) => v.rule === "owned-cc-excess")
    expect(owned.length).toBe(2)
    expect(owned.every((v) => v.level === "error")).toBe(true)
    expect(res.code).toBe(1)
  })

  test("红队缺口与新增 P1/P2 规则：透传别名/Options、对象方法与分提交中转、DTO 复制、重复状态源/更新、协调状态、无用内部类型与 shape 折叠", () => {
    const aliasPass = `
      type Flag = boolean
      function leaf(x: string, strict?: Flag) { return strict ? x.trim() : x }
      function mid(x: string, strict?: Flag) { return leaf(x, strict) }
      export function entry(x: string, strict?: Flag) { return mid(x, strict) }
    `
    expect(checkStructural(aliasPass).map((f) => f.rule)).toContain("no-pass-through-option")

    const optionsPass = `
      interface Opts { strict?: boolean; name: string }
      function leaf(o: Opts) { return o.strict ? o.name.trim() : o.name }
      function mid(o: Opts) { return leaf(o) }
      export function entry(o: Opts) { return mid(o) }
    `
    expect(checkStructural(optionsPass).map((f) => f.rule)).toContain("no-pass-through-option")

    const methodRelay = `
      function send(x: string) { return x }
      const b = { run(x: string) { return send(x) } }
      const a = { run(x: string) { return b.run(x) } }
      export function entry(x: string) { return a.run(x) }
    `
    expect(
      checkStructural(
        methodRelay,
        "function send(x: string) { return x }\nexport function entry(x: string) { return send(x) }",
      ).map((f) => f.rule),
    ).toContain("no-relay-chain")

    const splitStep1 = `function send(x: string) { return x }\nfunction b(x: string) { return send(x) }\nexport function entry(x: string) { return b(x) }`
    const splitStep2 = `function send(x: string) { return x }\nfunction b(x: string) { return send(x) }\nfunction a(x: string) { return b(x) }\nexport function entry(x: string) { return a(x) }`
    expect(checkStructural(splitStep2, splitStep1).map((f) => f.rule)).toContain("no-relay-chain")

    const dtoBefore = `export function f1(input: any) { const a = { v: input.title }; const b = { text: a.v }; return save(b) }`
    const dtoCopied = `${dtoBefore}\nexport function f2(input: any) { const a = { v: input.title }; const b = { text: a.v }; return save(b) }`
    expect(checkStructural(dtoCopied, dtoBefore).map((f) => f.rule)).toContain("no-dto-chain")

    const dupSource = `
      const status = new Map<string, string>()
      const busy = new Set<string>()
      export function start(id: string) { status.set(id, "running"); busy.add(id) }
      export function finish(id: string) { status.set(id, "done"); busy.delete(id) }
    `
    expect(checkStructural(dupSource).map((f) => f.rule)).toContain("no-duplicate-state-source")

    const dupUpdate = `
      export function run(entry: any, stream: any) {
        return stream({
          onTerminal() { entry.busy = false; entry.lastUsedAt = Date.now() },
          onError() { entry.busy = false; entry.lastUsedAt = Date.now() },
          onAbort() { entry.busy = false; entry.lastUsedAt = Date.now() },
        })
      }
    `
    expect(checkStructural(dupUpdate).map((f) => f.rule)).toContain("no-duplicate-state-update")

    const coordBloat = `
      export function makeCoord() {
        const waiting = new Map()
        const pending = new Map()
        const active = new Set()
        let closed = false
        return {
          add(id: string) { if (!closed) { waiting.set(id, 1); pending.set(id, 1); active.add(id) } },
          clear(id: string) { closed = true; waiting.delete(id); pending.delete(id); active.delete(id) },
        }
      }
    `
    expect(checkStructural(coordBloat).map((f) => f.rule)).toContain("coordination-state-excess")
    expect(
      checkStructural(`\n\n\n${coordBloat}`, coordBloat).filter((f) => f.rule === "coordination-state-excess"),
    ).toHaveLength(0)

    const uselessTypes = `
      type Input = { title: string }
      type Parsed = { text: string }
      type Phase = "prepared" | "checked" | "finished"
      function parse(i: Input): Parsed { return { text: i.title } }
      export function run(title: string) {
        let p: Phase = "prepared"
        p = "checked"
        if (p === "finished") return ""
        return parse({ title }).text
      }
    `
    const typeHits = checkStructural(uselessTypes).filter((f) => f.rule === "no-useless-type")
    expect(typeHits.length).toBeGreaterThanOrEqual(2)

    const validTwoWayUnion = `
      type Mode = "read" | "write"
      export function go(flag: boolean) {
        const m: Mode = flag ? "read" : "write"
        if (m === "read") return 1
        return 2
      }
    `
    expect(checkStructural(validTwoWayUnion).filter((f) => f.rule === "no-useless-type")).toHaveLength(0)

    const shapeBypass = `
      export function* run(items: any[], job: any) {
        const sub = Effect.gen(function* () {
          if (job.a || job.b || job.c || job.d || job.e || job.f) return 1
          return 0
        })
        const ok = items.filter((x) => x.a && x.b && x.c && x.d).some((y) => y.e || y.f)
        if (ok) return yield* sub
        return 0
      }
    `
    expect(
      measure(parseSource("packages/core/src/a.ts", shapeBypass, true)).findings.some((f) => f.rule === "cc-excess"),
    ).toBe(true)

    const trivialFlatMap = `
      export function run(a: any, b: any, c: any, d: any, e: any, f: any, g: any, h: any, i: any, items: any[], map: Map<string, any[]>) {
        const x = a || b || c || d || e || f || g || h || i
        return items.flatMap((id) => map.get(id) ?? [x])
      }
    `
    expect(
      measure(parseSource("packages/core/src/a.ts", trivialFlatMap, true)).findings.some((f) => f.rule === "cc-excess"),
    ).toBe(false)
  })

  test("泛化结构检查：类内网状方法簇、嵌套状态袋、文件搬移继承与选项回调豁免", () => {
    const meshClass = `
      export class Syncer {
        m1(x: any) { return x.a && x.b && x.c && x.d && x.e && x.f ? this.m2(x) : this.m3(x) }
        m2(x: any) { return x.a || x.b || x.c || x.d || x.e || x.f ? this.m1(x) : this.m4(x) }
        m3(x: any) { return x.a && x.b && x.c && x.d && x.e || x.f ? this.m2(x) : this.m5(x) }
        m4(x: any) { return x.a || x.b && x.c || x.d && x.e || x.f ? this.m3(x) : this.m1(x) }
        m5(x: any) { return x.a && x.b || x.c && x.d || x.e && x.f ? this.m4(x) : this.m2(x) }
      }
    `
    expect(checkStructural(meshClass).map((f) => f.rule)).toContain("owned-cc-excess")

    const movedFiles = checkStructural({ "new.ts": meshClass }, { "old.ts": meshClass })
    expect(movedFiles.filter((f) => f.rule === "owned-cc-excess")).toHaveLength(0)

    const optionCallbacks = `
      export const routes = {
        "GET /a": (x: any) => x.a || x.b || x.c || x.d || x.e || x.f,
        "POST /b": (x: any) => x.a && x.b && x.c && x.d && x.e && x.f,
        "PUT /c": (x: any) => x.a || x.b && x.c || x.d && x.e || x.f,
        "PATCH /d": (x: any) => x.a && x.b || x.c && x.d || x.e && x.f,
        "DELETE /e": (x: any) => x.a || x.b || x.c && x.d || x.e || x.f,
        "HEAD /f": (x: any) => x.a && x.b || x.c || x.d && x.e || x.f,
      }
      export function run(task: any) {
        return retry(task, {
          defaultValue: () => undefined,
          while: (e: any) => !!e.retryable,
          onRetry: () => {},
          onDone: () => {},
          onAbort: () => {},
          onError: () => {},
        })
      }
    `
    expect(checkStructural(optionCallbacks).filter((f) => f.rule === "owned-cc-excess")).toHaveLength(0)

    const nestedBag = `
      class Tracker {
        readonly items = new Map<string, number>()
        add(id: string) { this.items.set(id, 1) }
      }
      export function createEntry(map: Map<string, any>, id: string) {
        const entry = map.get(id) ?? {
          tracker: new Tracker(),
          a: new Map<string, string>(),
          b: new Set<string>(),
          c: new WeakMap<object, string>(),
          d: new Map<string, Set<string>>(),
        }
        map.set(id, entry)
        return entry
      }
    `
    expect(checkStructural(nestedBag).map((f) => f.rule)).toContain("coordination-state-excess")

    const plainDataRecord = `
      export function makeRecord(id: string, raw: string) {
        return { id, created: new Date(), url: new URL(raw), items: new Set<string>() }
      }
    `
    expect(checkStructural(plainDataRecord).filter((f) => f.rule === "coordination-state-excess")).toHaveLength(0)
  })
})
