// 门禁自身的正反例：违规样例必须失败，合法样例必须通过。
//   bun test script/guard/test
import { describe, expect, test } from "bun:test"
import path from "node:path"
import os from "node:os"
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises"
import { posix } from "../core/snapshot"

const CHECK = path.join(import.meta.dir, "..", "check.ts")
const PKGS: Record<string, string> = {
  schema: "@opencode-ai/schema",
  protocol: "@opencode-ai/protocol",
  core: "@opencode-ai/core",
  server: "@opencode-ai/server",
  app: "@opencode-ai/app",
  tui: "@opencode-ai/tui",
  desktop: "@opencode-ai/desktop",
  opencode: "opencode",
}

async function fixture(files: Record<string, string>, opts: { extraPkgs?: Record<string, string> } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-fixture-"))
  await Bun.write(path.join(dir, ".gitignore"), "node_modules/\n")
  for (const [d, name] of Object.entries({ ...PKGS, ...opts.extraPkgs })) {
    await Bun.write(path.join(dir, "packages", d, "package.json"), JSON.stringify({ name }))
    await Bun.write(
      path.join(dir, "packages", d, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true, noLib: true } }),
    )
  }
  const git = (...a: string[]) => Bun.spawnSync(["git", "-C", dir, ...a], { stdout: "pipe", stderr: "pipe" })
  git("init", "-q")
  git("-c", "user.email=t@t", "-c", "user.name=t", "add", "-A")
  git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "init")
  for (const [f, text] of Object.entries(files)) await Bun.write(path.join(dir, f), text)
  return {
    dir,
    git,
    write: (f: string, text: string) => Bun.write(path.join(dir, f), text),
    run: async (...extra: string[]) => {
      const out = path.join(dir, ".guard.json")
      const p = Bun.spawnSync(["bun", CHECK, dir, "--json", out, "--quiet", ...extra], {
        stdout: "pipe",
        stderr: "pipe",
      })
      const json = (await Bun.file(out).exists()) ? await Bun.file(out).json() : undefined
      if (extra.includes("--write-baseline")) {
        git("add", "packages", "script/guard/baseline.json")
        git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "stock")
      }
      return {
        code: p.exitCode,
        rules: (json?.violations ?? []).map((v: { rule: string }) => v.rule) as string[],
        json,
        stderr: p.stderr.toString(),
      }
    },
    cleanup: () => rm(dir, { recursive: true, force: true }),
    [Symbol.asyncDispose]: () => rm(dir, { recursive: true, force: true }),
  }
}

async function expectRules(
  files: Record<string, string>,
  rules: string[],
  opts?: { extraPkgs?: Record<string, string> },
) {
  const fx = await fixture(files, opts)
  const r = await fx.run()
  await fx.cleanup()
  expect(r.stderr).toBe("")
  for (const rule of rules) expect(r.rules).toContain(rule)
  if (rules.length) expect(r.code).toBe(1)
  if (!rules.length) expect(r.rules).toEqual([])
  return r
}

describe("依赖矩阵 B1：值、类型、动态、re-export、require、import() 类型都受约束", () => {
  test("新增循环 await 硬阻断，存量保持继承", async () => {
    const file = "packages/core/src/a.ts"
    await using fx = await fixture({
      [file]: "export async function run() { for (const item of items) await work(item) }",
    })
    const added = await fx.run("--files", file, "--syntax-only")
    expect(added.rules).toContain("await-in-loop")
    expect(added.code).toBe(1)
    await fx.run("--write-baseline")
    expect((await fx.run("--files", file, "--syntax-only")).code).toBe(0)
  })

  test("正式 lint 完整读取大份存量报告，拦截工程文件中的新增副本", async () => {
    const file = "packages/core/test/lint.test.ts"
    await using fx = await fixture({ [file]: "debugger\n".repeat(3000) })
    await fx.run("--write-baseline")
    expect((await fx.run("--files", file)).code).toBe(0)
    await fx.write("script/example.ts", "debugger")
    const result = await fx.run("--files", `${file},script/example.ts`)
    expect(result.rules).toContain("lint/eslint(no-debugger)")
    expect(result.code).toBe(1)
  })

  test("有定位的 parser 诊断继承存量并阻断新增副本", async () => {
    const file = "script/parser.tsx"
    const source = String.raw`export const node = <div class="before:content-['\200B']" />`
    await using fx = await fixture({ [file]: source })
    fx.git("add", file)
    await fx.run("--write-baseline")
    expect((await fx.run("--files", file)).code).toBe(0)
    await fx.write("script/copy.tsx", source)
    const result = await fx.run("--files", `${file},script/copy.tsx`)
    expect(result.rules).toContain("lint/parser")
    expect(result.code).toBe(1)
  })

  test("lint 按 Gitlink 版本继承存量并阻断新增，未初始化时保持空范围", async () => {
    await using fx = await fixture({})
    const child = "thirdparty/source"
    const git = (...args: string[]) => fx.git("-C", path.join(fx.dir, child), ...args)
    const commit = () => {
      git("add", "-A")
      git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "source")
    }
    await fx.write(`${child}/src/value.ts`, "debugger")
    git("init", "-q")
    commit()
    fx.git("add", child)
    await fx.run("--write-baseline")
    expect((await fx.run("--files", child)).code).toBe(0)
    await fx.write(`${child}/src/value.ts`, "debugger\ndebugger")
    commit()
    fx.git("add", child)
    expect((await fx.run("--staged", "--files", child)).code).toBe(1)
    await rm(path.join(fx.dir, child), { recursive: true, force: true })
    expect((await fx.run("--staged", "--files", child)).code).toBe(0)
  })

  test.each([
    { failing: true, vendor: false },
    { failing: false, vendor: false },
    { failing: false, vendor: true },
  ])("lint 使用实际安装来源与暂存 workspace 类型：%j", async (input) => {
    const core = "packages/core/src/data.ts"
    const file = "packages/opencode/src/main.ts"
    const clean = "export function pull(): void {}"
    await using fx = await fixture({
      [core]: clean,
      [file]: 'import { pull } from "@opencode-ai/core/data"; export function run() { pull(); return 1 }',
    })
    const pkg = JSON.stringify({ name: "@opencode-ai/core", exports: { "./*": "./src/*.ts" } })
    await fx.write("packages/core/package.json", pkg)
    if (input.vendor) {
      await fx.write("node_modules/vendor-core/package.json", pkg)
      await fx.write("node_modules/vendor-core/src/data.ts", clean)
    }
    const scope = path.join(fx.dir, "packages/opencode/node_modules/@opencode-ai")
    await mkdir(scope, { recursive: true })
    await symlink(
      path.join(fx.dir, input.vendor ? "node_modules/vendor-core" : "packages/core"),
      path.join(scope, "core"),
      process.platform === "win32" ? "junction" : "dir",
    )
    for (const pkg of ["core", "opencode"])
      await fx.write(
        `packages/${pkg}/tsconfig.json`,
        JSON.stringify({
          compilerOptions: { strict: true, target: "ESNext", moduleResolution: "Bundler", module: "ESNext" },
        }),
      )
    await fx.run("--write-baseline")
    const promised = "export function pull(): Promise<void> { return Promise.resolve() }"
    await fx.write(core, input.failing || input.vendor ? promised : clean)
    await fx.write(file, 'import { pull } from "@opencode-ai/core/data"; export function run() { pull(); return 1; }')
    fx.git("add", "packages")
    await fx.write(core, input.failing ? clean : promised)
    const result = await fx.run("--staged")
    expect(result.rules.includes("lint/typescript-eslint(no-floating-promises)")).toBe(input.failing)
    expect(result.code).toBe(input.failing ? 1 : 0)
  })

  const cases: [string, string][] = [
    ["值导入", `import { a } from "@opencode-ai/core/x"\nexport const b = a`],
    ["类型导入", `import type { A } from "@opencode-ai/core/x"\nexport type B = A`],
    ["动态导入", `export const m = () => import("@opencode-ai/core/x")`],
    ["re-export", `export { a } from "@opencode-ai/core/x"`],
    ["require", `export const m = require("@opencode-ai/core/x")`],
    ["import() 类型", `export type T = import("@opencode-ai/core/x").A`],
  ]
  for (const [name, code] of cases)
    test(`schema 通过${name}依赖 core → 失败`, async () => {
      const r = await expectRules({ "packages/schema/src/a.ts": code }, ["B1-package-deps"])
      expect(r.code).toBe(1)
    })
  test("protocol 依赖 schema → 通过", async () => {
    const r = await expectRules(
      { "packages/protocol/src/a.ts": `import { s } from "@opencode-ai/schema/x"\nexport const p = s` },
      [],
    )
    expect(r.code).toBe(0)
  })
})

describe("B2 界面包只能使用 core 的登记叶子入口", () => {
  test("app → core/util/flock（同目录的宿主能力）→ 失败", () =>
    expectRules(
      { "packages/app/src/a.ts": `import { lock } from "@opencode-ai/core/util/flock"\nexport const l = lock` },
      ["B2-core-entry"],
    ))
  test("app → core/util/path → 通过", () =>
    expectRules({ "packages/app/src/a.ts": `import { p } from "@opencode-ai/core/util/path"\nexport const q = p` }, []))
  test("tui → core/session/part-view → 失败", () =>
    expectRules(
      { "packages/tui/src/a.ts": `import { v } from "@opencode-ai/core/session/part-view"\nexport const w = v` },
      ["B2-core-entry"],
    ))
})

describe("B3–B7 包内边界", () => {
  test("core 新代码引用 ./v1 → 失败", () =>
    expectRules({ "packages/core/src/session/a.ts": `import { x } from "../v1/session/x"\nexport const y = x` }, [
      "B3-core-v1",
    ]))
  test("相对路径读取另一个包的 txt 资产 → 失败", () =>
    expectRules({ "packages/tui/src/a.ts": `import p from "../../core/src/prompt.txt"\nexport const q = p` }, [
      "B4-relative-escape",
    ]))
  test("server handler 导入 drizzle-orm → 失败", () =>
    expectRules({ "packages/server/src/handlers/a.ts": `import { eq } from "drizzle-orm"\nexport const e = eq` }, [
      "B5-server-storage",
    ]))
  test("renderer 引用 main 实现 → 失败", () =>
    expectRules({ "packages/desktop/src/renderer/a.ts": `import { w } from "../main/windows"\nexport const v = w` }, [
      "B6-desktop-zones",
    ]))
  test("renderer 以类型方式引用 preload/types → 通过", () =>
    expectRules(
      { "packages/desktop/src/renderer/a.ts": `import type { Api } from "../preload/types"\nexport type A = Api` },
      [],
    ))
  test("生产代码引用测试 fixture → 失败", () =>
    expectRules({ "packages/core/src/a.ts": `import { f } from "../test/fixture/f"\nexport const g = f` }, [
      "B7-prod-imports-test",
    ]))
  test("未登记的新包 → 失败", () =>
    expectRules({ "packages/newpkg/src/a.ts": `export const a = 1` }, ["B0-unregistered-package"], {
      extraPkgs: { newpkg: "@opencode-ai/newpkg" },
    }))
})

describe("能力与写法棘轮", () => {
  test("core 业务代码里的裸 setTimeout → 失败", () =>
    expectRules({ "packages/core/src/a.ts": `export const t = () => setTimeout(() => {}, 10)` }, ["raw-timer"]))
  test("tui/src/util/signal.ts 是登记的调度入口 → 通过", () =>
    expectRules({ "packages/tui/src/util/signal.ts": `export const t = (f: () => void) => setTimeout(f, 10)` }, []))
  test("Solid async effect → 失败", () =>
    expectRules({ "packages/tui/src/a.tsx": `import { createEffect } from "solid-js"\ncreateEffect(async () => {})` }, [
      "solid-async-effect",
    ]))
  test("测试里 new Function 执行源码 → 失败", () =>
    expectRules({ "packages/tui/test/a.test.ts": `const f = new Function("return 1")\nf()` }, ["test-source-exec"]))
  test("注释允许跨文件等量改写，暂存区只增注释时失败", async () => {
    const a = "packages/core/src/a.ts"
    const b = "packages/core/test/b.test.tsx"
    await using fx = await fixture({ [a]: "// #517\nexport const a = 1" })
    await fx.run("--write-baseline")
    await fx.write(a, "export const a = 1")
    const text = 'export const url = "https://example.com" // 普通说明'
    await fx.write(b, text)
    expect((await fx.run("--files", `${a},${b}`, "--syntax-only")).code).toBe(0)
    await fx.write(b, `/** doc */\n${text}\nexport const el = <span>// text{/* JSX */}</span>`)
    fx.git("add", a, b)
    await fx.write(b, text)
    const result = await fx.run("--staged")
    expect(result.rules).toEqual(["comment"])
    expect(result.json.totals.comment).toEqual({ current: 3, baseline: 1 })
  })
  test("注释净增时，每个文件按自身新增代码行数计算 5% 额度", async () => {
    const a = "packages/core/src/a.ts"
    const b = "packages/core/test/b.test.ts"
    const doc = "packages/core/README.md"
    const code = (n: number) => Array.from({ length: n }, (_, i) => `export const value${i} = ${i}`).join("\n")
    const original = "// original\nexport const url = 'https://example.com'"
    await using fx = await fixture({ [a]: original })
    await fx.run("--write-baseline")
    const check = () => fx.run("--files", `${a},${b},${doc}`, "--syntax-only")
    await fx.write(doc, "text\n".repeat(100))
    await fx.write(a, `${original}\n\n/* added */\n`)
    await fx.write(b, code(100))
    const borrowed = await check()
    expect(borrowed.rules).toEqual(["comment"])
    expect(borrowed.json.violations[0].file).toBe(a)
    await fx.write(a, `${original}\n/* added */\n${code(19)}`)
    expect((await check()).rules).toEqual(["comment"])
    await fx.write(a, `${original}\n/* added */\n${code(20)}`)
    expect((await check()).code).toBe(0)
    const revised = "// revised\nexport const url = 'https://example.com' // added"
    await fx.write(a, `${revised}\n${code(39)}`)
    const excess = await check()
    expect(excess.rules).toEqual(["comment"])
    expect(excess.json.notes.join()).toContain(`${a} 新增代码 39 行，新增或改写注释 2 条，允许 1 条`)
    await fx.write(a, `${revised}\n${code(40)}`)
    await fx.write(b, `// other\n${code(19)}`)
    const other = await check()
    expect(other.rules).toEqual(["comment"])
    expect(other.json.violations[0].file).toBe(b)
    await fx.write(b, `// other\n${code(20)}`)
    fx.git("add", a, b, doc)
    await fx.write(b, `// other\n${code(19)}`)
    const staged = await fx.run("--staged")
    expect(staged.code).toBe(0)
    expect(staged.json.totals.comment).toEqual({ current: 3, baseline: 1 })
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "code and comments")
    expect((await fx.run("--commit", "HEAD", "--changed-since", "HEAD^")).code).toBe(0)
  })
  test("新增合法的可选值检查通过", async () => {
    const r = await expectRules({ "packages/core/src/a.ts": `export const f = (a?: { b?: number }) => a?.b ?? 0` }, [])
    expect(r.code).toBe(0)
  })
  test("fallback 默认阻断", () =>
    expectRules(
      {
        "packages/core/src/a.ts": "export function a() { try { return 1 } catch { return 0 } }",
      },
      ["fallback"],
    ))
  test("没有判空语法的恒等断言也进入类型硬门禁", () =>
    expectRules(
      {
        "packages/core/src/a.ts": "export const value = (n: number) => n as number",
      },
      ["unneeded-guards"],
    ))
})

test("暂存区的类型变化默认触发 unneeded-guards，未暂存修复不影响结果", async () => {
  const file = "packages/core/src/a.ts"
  const source = "export const a = (x: { value: number } | undefined) => x?.value\n"
  await using fx = await fixture({ [file]: source })
  await fx.write(
    "script/guard/baseline.json",
    JSON.stringify({
      version: 2,
      generatedAt: "",
      counts: {},
      forwarders: [],
    }),
  )
  await fx.write(file, source.replace(" | undefined", ""))
  fx.git("add", "-A")
  await fx.write(file, source)
  const result = await fx.run("--staged")
  expect(result.rules).toContain("unneeded-guards")
  expect(result.code).toBe(1)
  expect(result.json.notes.join()).toContain("?.  类型为 { value: number; }")
})

describe("基线：按边登记，只减不增", () => {
  test("保护路径提交需要独立 Guard-Change 理由，规模理由不代替规则理由", async () => {
    await using fx = await fixture({})
    await fx.run("--write-baseline")
    await fx.write("script/guard/rules.ts", "export const rules = []")
    fx.git("add", "script/guard/rules.ts")
    const message = path.join(fx.dir, "message.txt")
    await Bun.write(message, "chore: rules\n\nGuard-Allow-Large: approved size")
    expect((await fx.run("--staged", "--message", message)).rules).toContain("guard-change")
    await Bun.write(message, "chore: rules\n\nGuard-Change: approved rules")
    expect((await fx.run("--staged", "--message", message)).code).toBe(0)
    fx.git("reset", "--", "script/guard/rules.ts")
    await fx.write(".opencode/skills/example/SKILL.md", "# Example")
    fx.git("add", ".opencode/skills/example/SKILL.md")
    await Bun.write(message, "chore: prompt")
    expect((await fx.run("--staged", "--message", message)).code).toBe(0)
  })

  test("提交范围不追溯历史规则声明", async () => {
    await using fx = await fixture({})
    await fx.run("--write-baseline")
    await fx.write("script/guard/rules.ts", "export const rules = []")
    fx.git("add", "script/guard/rules.ts")
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "rules\n\nGuard-Change: initial rules")
    const base = fx.git("rev-parse", "HEAD").stdout.toString().trim()
    fx.git("mv", "script/guard/rules.ts", "rules.ts")
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "move")
    expect((await fx.run("--commit", "HEAD", "--changed-since", base)).rules).not.toContain("guard-change")
  })

  test("存量类型违规继承，inventory 展示原始发现，轻量反馈不能冒充暂存检查", async () => {
    const file = "packages/core/src/a.ts"
    await using fx = await fixture({ [file]: "export const read = (value: { label: string }) => value?.label" })
    await fx.run("--write-baseline")
    expect((await fx.run()).code).toBe(0)
    const inventory = await fx.run("--inventory")
    expect(inventory.json.mode).toBe("inventory")
    expect(inventory.rules).toContain("unneeded-guards")
    expect((await fx.run("--files", file, "--syntax-only")).json.mode).toBe("feedback")
    expect((await fx.run("--staged", "--files", file, "--syntax-only")).code).toBe(2)
  })

  test("违规表达式格式与行偏移不变身份，新增副本仍失败", async () => {
    const file = "packages/core/src/a.ts"
    await using fx = await fixture({ [file]: "/* schedule */ export const start = () => setTimeout(work, 1)" })
    await fx.run("--write-baseline")
    await fx.write(file, "\nexport const start = () => setTimeout(\n/* schedule */ work, 1\n)")
    expect((await fx.run()).code).toBe(0)
    await fx.write(file, "export const start = () => { setTimeout(work, 1); setTimeout(work, 1) }")
    expect((await fx.run()).rules).toContain("raw-timer")
  })

  test("错误处理的日志编辑与跨文件搬移保留额度，复制仍失败", async () => {
    const from = "packages/core/src/z.ts"
    const to = "packages/core/src/a.ts"
    const source =
      'export function run() { try { work() } catch(e) { console.log("old"); return 0 } }; export const ignore = () => task.catch(() => {})'
    await using fx = await fixture({ [from]: source })
    await fx.run("--write-baseline")
    await fx.write(from, source.replace('"old"', '"new"'))
    expect((await fx.run("--files", from, "--syntax-only")).code).toBe(0)
    fx.git("mv", from, to)
    expect((await fx.run("--files", `${from},${to}`, "--syntax-only")).code).toBe(0)
    await fx.write(from, source)
    const result = await fx.run("--files", `${from},${to}`, "--syntax-only")
    expect(result.rules).toContain("fallback")
    expect(result.rules).toContain("swallow")
    expect(
      result.json.violations
        .filter((v: { rule: string }) => ["fallback", "swallow"].includes(v.rule))
        .map((v: { file: string }) => v.file),
    ).toEqual([to, to])
  })

  test("等量改写注释仍单独检查类型禁用指令", async () => {
    const file = "packages/core/src/a.ts"
    await using fx = await fixture({
      [file]: "export const before = 1\n// #517 old\n// @ts-ignore old\nexport const value = 1",
    })
    await fx.run("--write-baseline")
    await fx.write(file, "export const before = 1\r\n// #517 old\r\n// @ts-ignore old\r\nexport const value = 1")
    expect((await fx.run("--files", file, "--syntax-only")).code).toBe(0)
    await fx.write(file, "export const before = 1\n// #518 new\n// @ts-ignore new\nexport const value = 1")
    const result = await fx.run()
    expect(result.rules).toEqual(["type-escape"])
  })

  test("工作流正则违规也不能等量替换", async () => {
    const file = ".github/workflows/fixture.yml"
    await using fx = await fixture({ [file]: "steps:\n  - run: bun test --timeout 30000\n" })
    await fx.run("--write-baseline")
    fx.git("add", file)
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "workflow")
    await fx.write(file, "steps:\n  - run: bun test --timeout 40000\n")
    expect((await fx.run()).rules).toContain("ci-timeout")
  })

  test("一个函数减少复杂度不能抵消另一个函数增加", async () => {
    const file = "packages/core/src/a.ts"
    const fn = (name: string, n: number) =>
      `export function ${name}(x: number) { ${Array.from({ length: n }, (_, i) => `if (x === ${i}) return ${i};`).join("\n")} }`
    await using fx = await fixture({ [file]: fn("a", 11) + "\n" + fn("b", 9) })
    await fx.run("--write-baseline")
    await fx.write(file, fn("a", 9) + "\n" + fn("b", 11))
    const result = await fx.run()
    expect(result.rules).toContain("cc-excess")
    expect(result.code).toBe(1)
  })

  test("跨文件同名函数额度独立，完整搬移继承而复制不继承", async () => {
    const a = "packages/core/src/a.ts"
    const b = "packages/core/src/b.ts"
    const moved = "packages/core/src/moved.ts"
    const fn = (n: number) =>
      `export function run(x: number) { ${Array.from({ length: n }, (_, i) => `if (x === ${i}) return ${i};`).join("\n")} }`
    await using fx = await fixture({ [a]: fn(22), [b]: fn(13) })
    await fx.run("--write-baseline")
    await fx.write(a, "export const value = 1")
    await fx.write(b, fn(23))
    expect((await fx.run()).rules).toContain("cc-excess")
    await fx.write(a, fn(22))
    await fx.write(b, fn(13))
    await fx.write(moved, fn(22))
    expect((await fx.run()).rules).toContain("cc-excess")
    await fx.write(a, "export const value = 1")
    expect((await fx.run()).rules).not.toContain("cc-excess")
  })

  test("删除另一个类的方法不能转移函数复杂度额度", async () => {
    const file = "packages/core/src/a.ts"
    const method = (name: string, n: number) =>
      `export class ${name} { run(x: number) { ${Array.from({ length: n }, (_, i) => `if (x === ${i}) return ${i};`).join("\n")} } }`
    await using fx = await fixture({ [file]: method("A", 11) + "\n" + method("B", 9) })
    await fx.run("--write-baseline")
    await fx.write(file, method("B", 11))
    expect((await fx.run()).rules).toContain("cc-excess")
  })

  test("同文件删除旧违规不能兑换另一处新增违规", async () => {
    const file = "packages/core/src/a.ts"
    await using fx = await fixture({ [file]: "export const start = () => setTimeout(work, 1)" })
    await fx.run("--write-baseline")
    await fx.write(file, "export const start = () => setInterval(work, 1)")
    const result = await fx.run("--changed-since", "HEAD")
    expect(result.code).toBe(1)
    expect(result.rules).toContain("raw-timer")
  })

  test("基线只持久化架构允许项，不保存发生类计数", async () => {
    await using fx = await fixture({
      "packages/schema/src/a.ts": 'export { a } from "@opencode-ai/core/x"',
      "packages/core/src/a.ts": "export const start = () => setTimeout(work, 1)",
    })
    await fx.run("--write-baseline")
    const baseline = await Bun.file(path.join(fx.dir, "script/guard/baseline.json")).json()
    expect(baseline.counts["B1-package-deps"]).toBeDefined()
    expect(baseline.counts["unneeded-guards"]).toBeUndefined()
    expect(baseline.counts["defensive-check"]).toBeUndefined()
    expect(baseline.structured["raw-timer"]).toBeUndefined()
  })
  test("已登记的违规放行；同一文件换个目标新增违规 → 失败", async () => {
    const fx = await fixture({
      "packages/schema/src/a.ts": `import { a } from "@opencode-ai/core/x"\nexport const b = a`,
    })
    await fx.run("--write-baseline")
    expect((await fx.run()).code).toBe(0)
    await fx.write(
      "packages/schema/src/a.ts",
      `import { a } from "@opencode-ai/core/x"\nimport { c } from "@opencode-ai/core/y"\nexport const b = [a, c]`,
    )
    const r = await fx.run()
    expect(r.code).toBe(1)
    expect(r.json.violations[0].key).toContain("@opencode-ai/core/y")
    await fx.cleanup()
  })
  test("已登记的纯转发模块长出实现 → 失败", async () => {
    const fx = await fixture({ "packages/opencode/src/compat.ts": `export { a } from "@opencode-ai/core/x"\n` })
    await fx.run("--write-baseline")
    await fx.write(
      "packages/opencode/src/compat.ts",
      `export { a } from "@opencode-ai/core/x"\nexport const patched = 1\n`,
    )
    expect((await fx.run()).rules).toContain("F1-forwarder-lock")
    await fx.cleanup()
  })
  test("候选基线收紧立即生效，抬高由 C2 阻断", async () => {
    const file = "packages/schema/src/a.ts"
    const fx = await fixture({ [file]: 'export { a } from "@opencode-ai/core/x"' })
    await fx.run("--write-baseline")
    const prev = path.join(fx.dir, "prev.json")
    await Bun.write(prev, await Bun.file(path.join(fx.dir, "script/guard/baseline.json")).text())
    const baseline = await Bun.file(prev).json()
    await fx.write(
      "script/guard/baseline.json",
      JSON.stringify({ ...baseline, counts: { ...baseline.counts, "B1-package-deps": {} } }),
    )
    expect((await fx.run("--baseline", prev, "--previous-baseline", prev)).rules).toContain("B1-package-deps")
    await fx.write(file, 'export { a } from "@opencode-ai/core/x"; export { b } from "@opencode-ai/core/y"')
    await fx.run("--write-baseline")
    expect((await fx.run("--previous-baseline", prev)).rules).toContain("C2-baseline-raised")
    await fx.cleanup()
  })
})

describe("暂存区模式检查即将提交的内容", () => {
  test("暂存区违规、工作区已修正 → 仍然失败；暂存区合法、工作区违规 → 通过", async () => {
    const fx = await fixture({ "packages/core/src/a.ts": `export const a = 1` })
    await fx.run("--write-baseline")
    fx.git("add", "-A")
    await fx.write("packages/core/src/b.ts", `export const t = () => setTimeout(() => {}, 1)`)
    fx.git("add", "packages/core/src/b.ts")
    await fx.write("packages/core/src/b.ts", `export const t = 1`)
    expect((await fx.run("--staged")).code).toBe(1)
    fx.git("add", "packages/core/src/b.ts")
    await fx.write("packages/core/src/b.ts", `export const t = () => setTimeout(() => {}, 1)`)
    expect((await fx.run("--staged")).code).toBe(0)
    await fx.cleanup()
  })
})

describe("改动规模：按提交计，不读基线", () => {
  const body = (n: number, tag = "v") =>
    Array.from({ length: n }, (_, i) => `export const ${tag}${i} = ${i}`).join("\n") + "\n"
  const msg = async (fx: { dir: string }, text: string) => {
    const f = path.join(fx.dir, ".msg")
    await Bun.write(f, text)
    return f
  }

  const line = (length: number) => `export const s = "${"x".repeat(length - 19)}"`

  test("新增行均长：TS 和 TSX 分别向上取整，按暂存内容检查，规模理由不放行", async () => {
    await using fx = await fixture({})
    await fx.run("--write-baseline")
    const ts = "script/long.ts"
    const tsx = "packages/core/test/long.test.tsx"
    await fx.write(ts, line(48).replace("xxxx", "\u2028@@ "))
    await fx.write(tsx, line(43))
    await fx.write("script/unicode.ts", line(47).replace("xx", "x𠮷"))
    await fx.write("script/blank.tsx", `${line(84)}\n\n`)
    // 将 NUL 放在足够长的文本前缀之后，让 Git 生成包含 NUL 的文本补丁。
    const prefix = `//${"x".repeat(45)}\n`.repeat(175)
    await fx.write("script/z.ts", prefix + line(48).replace("xx", "\0\0"))
    for (const file of ["doc.md", "types.d.ts", "generated/a.ts", "generated-effect/b.tsx", "c.gen.ts"])
      await fx.write(file, line(90))
    fx.git("add", "-A")
    await fx.write(ts, line(20))
    const message = await msg(fx, "feat\n\nGuard-Allow-Large: 大改动")
    const result = await fx.run("--staged", "--message", message)
    expect(result.json.violations).toMatchObject([
      { rule: "added-line-length", file: tsx, count: 43, allowed: 42 },
      { rule: "added-line-length", file: ts, count: 48, allowed: 47 },
      { rule: "added-line-length", file: "script/z.ts", allowed: 47 },
    ])
    expect(result.code).toBe(1)
  })

  test("新增行均长：按旧路径读完整文件，合并各段增删并允许等于上限", async () => {
    const old = [line(60), "//" + "a".repeat(48), "//" + "b".repeat(53), "", ""].join("\n")
    const moved = "script/文件 moved.ts"
    const multi = "script/multi.ts"
    const longer = "script/over.ts"
    const compact = "script/compact.ts"
    const replace = "script/replace.ts"
    await using fx = await fixture({
      "a.md": "target",
      "script/before.ts": old,
      [multi]: `${line(100)}\n\n//${"m".repeat(38)}\n`,
      [longer]: old,
      [compact]: "export const a = 12345678\nexport const b = 12345678\n",
      [replace]: line(100) + "\n\nexport {}\n",
    })
    fx.git("add", "a.md", "script")
    await fx.run("--write-baseline")
    const blob = fx.git("rev-parse", "HEAD:a.md").stdout.toString().trim()
    fx.git("mv", "script/before.ts", moved)
    await fx.write(moved, old + "//" + "y".repeat(46))
    await fx.write(multi, `${line(110)}\n\n//${"n".repeat(51)}\n`)
    await fx.write(longer, old + "//" + "y".repeat(47))
    await fx.write(compact, "export const a = 12345678; export const b = 12345678")
    await fx.write(replace, line(115) + "\n\nexport {}\n")
    fx.git("add", "script")
    fx.git("update-index", "--cacheinfo", `120000,${blob},a.md`)
    const result = await fx.run("--staged", "--message", await msg(fx, "fix"))
    expect(result.json.violations).toMatchObject([
      { file: compact, rule: "added-line-length", allowed: 47 },
      { file: multi, rule: "added-line-length", count: 81.5, allowed: 81 },
      { file: longer, rule: "added-line-length", allowed: 48 },
    ])
  })

  test("新增行均长：逐提交检查，后续缩短和规模放行都不能抵消前次超限", async () => {
    await using fx = await fixture({})
    await fx.run("--write-baseline")
    const file = "script/value.ts"
    const commit = async (content: string) => {
      await fx.write(file, content)
      fx.git("add", file)
      fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "feat\n\nGuard-Allow-Large: 批处理")
      return fx.git("rev-parse", "HEAD").stdout.toString().trim()
    }
    const base = await commit(line(20))
    const first = await commit(line(48))
    await commit(line(20))
    const r = await fx.run("--commit", "HEAD", "--changed-since", base, "--allow-large")
    expect(r.json.violations).toMatchObject([
      { rule: "added-line-length", file, key: expect.stringContaining(first.slice(0, 8)), allowed: 47 },
    ])
    expect(r.code).toBe(1)
  })

  test("暂存区净增超过预算 → 失败；提交信息带放行标记 → 通过；没有提交信息（pre-commit）→ 跳过", async () => {
    const fx = await fixture({ "packages/core/src/a.ts": `export const a = 1\n` })
    await fx.run("--write-baseline")
    await fx.write("packages/core/src/feature.ts", body(350))
    fx.git("add", "-A")
    const blocked = await fx.run("--staged", "--message", await msg(fx, "feat: 大功能"))
    expect(blocked.rules).toContain("change-size")
    expect(blocked.code).toBe(1)
    const allowed = await fx.run(
      "--staged",
      "--message",
      await msg(fx, "feat: 大功能\n\nGuard-Allow-Large: 会话分组是一个整体"),
    )
    expect(allowed.code).toBe(0)
    expect(allowed.json.notes.join()).toContain("会话分组是一个整体")
    expect((await fx.run("--staged")).rules).not.toContain("change-size")
    await fx.cleanup()
  })

  test("超过 2000 行的文件：单次净增 150 行 → 失败；50 行 → 通过", async () => {
    const fx = await fixture({ "packages/core/src/big.ts": body(2100) })
    await fx.run("--write-baseline")
    fx.git("add", "-A")
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base")
    await fx.write("packages/core/src/big.ts", body(2100) + body(150, "w"))
    fx.git("add", "-A")
    expect((await fx.run("--staged", "--message", await msg(fx, "fix"))).rules).toContain("file-lines")
    await fx.write("packages/core/src/big.ts", body(2100) + body(50, "w"))
    fx.git("add", "-A")
    expect((await fx.run("--staged", "--message", await msg(fx, "fix"))).rules).not.toContain("file-lines")
    await fx.cleanup()
  })

  test("只有一个导入方的小新文件 → 失败；两个导入方 → 通过", async () => {
    const fx = await fixture({
      "packages/core/src/a.ts": `export const a = 1\n`,
      "packages/core/src/b.ts": `export const b = 2\n`,
    })
    await fx.run("--write-baseline")
    await fx.write("packages/core/src/helper.ts", `export const twice = (n: number) => n * 2\n`)
    await fx.write("packages/core/src/a.ts", `import { twice } from "./helper"\nexport const a = twice(1)\n`)
    fx.git("add", "-A")
    const one = await fx.run("--staged", "--message", await msg(fx, "refactor"))
    expect(one.rules).toContain("tiny-module")
    expect(one.json.violations.find((v: { rule: string }) => v.rule === "tiny-module").key).toContain(
      "packages/core/src/a.ts",
    )
    await fx.write("packages/core/src/b.ts", `import { twice } from "./helper"\nexport const b = twice(2)\n`)
    fx.git("add", "-A")
    expect((await fx.run("--staged", "--message", await msg(fx, "refactor"))).rules).not.toContain("tiny-module")
    await fx.cleanup()
  })

  test("小新文件只被目录入口转出 → 通过", async () => {
    const barrel = await fixture({ "packages/core/src/a.ts": `export const a = 1\n` })
    await barrel.run("--write-baseline")
    await barrel.write("packages/core/src/util/helper.ts", `export const twice = (n: number) => n * 2\n`)
    await barrel.write("packages/core/src/util/index.ts", `export * from "./helper"\n`)
    barrel.git("add", "-A")
    expect((await barrel.run("--staged", "--message", await msg(barrel, "feat"))).rules).not.toContain("tiny-module")
    await barrel.cleanup()
  })

  test("目录聚合器登记同类小新文件 → 通过", async () => {
    const registry = await fixture({
      "packages/server/src/handlers.ts": `import { a } from "./handlers/a"\nexport const all = [a]\n`,
      "packages/server/src/handlers/a.ts": body(50),
    })
    await registry.run("--write-baseline")
    await registry.write("packages/server/src/handlers/b.ts", `export const b = 1\n`)
    await registry.write(
      "packages/server/src/handlers.ts",
      `import { a } from "./handlers/a"\nimport { b } from "./handlers/b"\nexport const all = [a, b]\n`,
    )
    registry.git("add", "-A")
    expect((await registry.run("--staged", "--message", await msg(registry, "feat"))).rules).not.toContain(
      "tiny-module",
    )
    await registry.cleanup()
  })

  test("推送范围逐个提交判定：带标记的大提交放行，另一个大提交失败；--no-trailer 时都不认标记", async () => {
    const fx = await fixture({ "packages/core/src/a.ts": `export const a = 1\n` })
    await fx.run("--write-baseline")
    fx.git("add", "-A")
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base")
    const base = fx.git("rev-parse", "HEAD").stdout.toString().trim()
    const commit = async (file: string, text: string, message: string) => {
      await fx.write(file, text)
      fx.git("add", "-A")
      fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", message)
    }
    await commit("packages/core/src/f1.ts", body(320, "x"), "feat: 一\n\nGuard-Allow-Large: 已确认")
    await commit("packages/core/src/f2.ts", body(320, "y"), "feat: 二")
    const r = await fx.run("--commit", "HEAD", "--changed-since", base)
    expect(
      r.json.violations
        .filter((v: { rule: string }) => v.rule === "change-size")
        .map((v: { key: string }) => v.key.split(" ")[1]),
    ).toEqual(["feat:"])
    expect(r.json.violations.find((v: { rule: string }) => v.rule === "change-size").key).toContain("二")
    const strict = await fx.run("--commit", "HEAD", "--changed-since", base, "--no-trailer")
    expect(strict.json.violations.filter((v: { rule: string }) => v.rule === "change-size").length).toBe(2)
    expect((await fx.run("--commit", "HEAD", "--changed-since", base, "--no-trailer", "--allow-large")).code).toBe(0)
    await fx.cleanup()
  })

  test("Agent 回合结束（--files）：规模超出只提示，不阻断", async () => {
    const fx = await fixture({ "packages/core/src/a.ts": `export const a = 1\n` })
    await fx.run("--write-baseline")
    fx.git("add", "-A")
    fx.git("-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "base")
    await fx.write("packages/core/src/feature.ts", body(350))
    const r = await fx.run("--files", "packages/core/src/feature.ts")
    expect(r.json.violations.find((v: { rule: string }) => v.rule === "change-size")?.level).toBe("warn")
    expect(r.code).toBe(0)
    await fx.cleanup()
  })
})

test("Windows 路径统一转为正斜杠", () => {
  expect(posix("packages\\core\\src\\a.ts")).toBe("packages/core/src/a.ts")
})
