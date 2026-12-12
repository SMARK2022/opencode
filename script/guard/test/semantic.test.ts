import { expect, test } from "bun:test"
import path from "node:path"
import os from "node:os"
import { mkdtemp, rm } from "node:fs/promises"

const ANALYZER = path.join(import.meta.dir, "..", "unneeded-guards.ts")

test.each([false, true])("完整包的长文件列表经 stdin 使用快照声明，仅检查目标 nullable=%s", async (nullable) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "guard-semantic-package-"))
  const snapshot = await mkdtemp(path.join(os.tmpdir(), "guard-semantic-snapshot-"))
  try {
    const config = path.join(root, "tsconfig.json")
    await Bun.write(config, JSON.stringify({ compilerOptions: { strict: true, noLib: true } }))
    await Bun.write(path.join(snapshot, "tsconfig.json"), Bun.file(config))
    for (const [dir, name, module, suffix] of [
      [root, "dirty.d.ts", "asset:*", nullable ? "" : " | null"],
      [snapshot, "env.d.ts", "asset:*", nullable ? " | null" : ""],
      [snapshot, "unselected.ts", "asset:label", " | undefined"],
    ])
      await Bun.write(
        path.join(dir, name),
        `declare module '${module}' { const value: { label: string }${suffix}; export default value }`,
      )
    const files = Array.from({ length: 420 }, (_, index) =>
      path.join(root, "packages/core/src/session", `long-package-source-name-${index}.ts`),
    )
    for (const file of files)
      await Bun.write(
        path.join(snapshot, path.relative(root, file)),
        "import value from 'asset:label'; export const read = () => value?.label",
      )
    const result = Bun.spawnSync([process.execPath, ANALYZER, root, snapshot, config, "--stdin"], {
      stdin: Buffer.from(JSON.stringify(files)),
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(result.stderr.toString()).toBe("")
    expect(result.exitCode).toBe(0)
    const findings: { file: string; rule: string }[] = JSON.parse(result.stdout.toString())
    expect(findings.filter((finding) => finding.rule === "unneeded-guards")).toHaveLength(nullable ? 0 : 420)
    expect(findings.some((finding) => finding.file.endsWith("long-package-source-name-419.ts"))).toBe(!nullable)
  } finally {
    for (const dir of [root, snapshot]) await rm(dir, { recursive: true, force: true })
  }
})

async function analyze(
  source: string,
  file = "packages/core/src/session/sample.ts",
  extra: Record<string, string> = {},
) {
  const root = await mkdtemp(path.join(os.tmpdir(), "guard-semantic-"))
  try {
    const config = path.join(root, "tsconfig.json")
    await Bun.write(
      config,
      JSON.stringify({
        compilerOptions: {
          strict: true,
          target: "ESNext",
          module: "ESNext",
          moduleResolution: "Bundler",
        },
      }),
    )
    await Bun.write(path.join(root, file), source)
    for (const [name, text] of Object.entries(extra)) await Bun.write(path.join(root, name), text)
    const result = Bun.spawnSync([process.execPath, ANALYZER, root, root, config, path.join(root, file)], {
      stdout: "pipe",
      stderr: "pipe",
    })
    expect(result.stderr.toString()).toBe("")
    expect(result.exitCode).toBe(0)
    const findings: { rule: string; line: number; message: string }[] = JSON.parse(result.stdout.toString())
    return findings
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test("已知类型的重复校验和恒等转换逐项报告", async () => {
  const source = [
    "export const a = (v: string) => typeof v === 'string'",
    "export const b = (v: readonly number[]) => Array.isArray(v)",
    "export const c = (v: string) => String(v)",
    "export const d = (v: number) => Number(v)",
    "export const e = (v: { key: number }) => 'key' in v",
    "export const f = (v: number) => v as number",
    "export const g = (v: { key: number }) => v?.key",
    "export const h = (v: number) => v ?? 0",
    "export const i = (v: string) => v !== undefined",
    "export function j([a]: [number], { key: b }: { key: number }) { return [a ?? 0, b ?? 0] }",
    "export function k({ items: [a], inner: { key: b } }: { items: [number]; inner: { key: number } }) { return [a ?? 0, b ?? 0] }",
    "export function l(a: number[], b: Record<string, number>) { const [x = 0] = a; const { key: y = 0 } = b; return [x ?? 0, y ?? 0] }",
  ].join("\n")
  const findings = await analyze(source)
  expect(findings.filter((finding) => finding.rule === "unneeded-guards").map((finding) => finding.line)).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12,
  ])
})

test("联合判别、下标与索引签名、泛型、const 断言和局部同名函数保持合法", async () => {
  const findings = await analyze(
    [
      "export const a = (v: string | number) => typeof v === 'string'",
      "export const b = (v: Record<string, number>) => v.missing ?? 0",
      "export const c = (v: number[]) => v[0] ?? 0",
      "export function d(v: number[]) { const first = v[0]; return first ?? 0 }",
      "export const e = <T>(v: T) => v ?? 0",
      "export const f = { value: 1 } as const",
      "export const g = (v?: string) => v ?? ''",
      "export const h = (v: number, Number: (v: number) => string) => Number(v)",
      "export const i = (v: number, undefined: number) => v !== undefined",
      "export const j = (v: { key?: number }) => 'key' in v",
      "export function k(v: number[], { items: [nested] }: { items: number[] }) { const [first] = v; const alias = first; return [alias ?? 0, nested ?? 0] }",
      "export function l(v: Record<string, number>, { inner: { missing: nested } }: { inner: Record<string, number> }) { const { missing: value } = v; return [value ?? 0, nested ?? 0] }",
      "export function m([, value]: [number, ...number[]], [optional = null]: (number | null)[]) { return [value ?? 0, optional ?? 0] }",
    ].join("\n"),
    "packages/core/src/util/sample.ts",
  )
  expect(findings).toEqual([])
})

test("内建函数通过别名与解构调用仍检测重复转换", async () => {
  const findings = await analyze(
    [
      "const convert = String; const { isArray: array } = Array",
      "export const a = (v: string) => convert(v)",
      "export const b = (v: number[]) => array(v)",
    ].join("\n"),
  )
  expect(findings.map((finding) => finding.line)).toEqual([2, 3])
})

test("业务 unknown 的收窄、类型谓词和解码必须归边界所有", async () => {
  const source = [
    "import { Schema } from 'effect'",
    "declare function isValue(v: unknown): v is { id: string }",
    "export const a = (v: unknown) => typeof v === 'string'",
    "export const b = (v: unknown) => Array.isArray(v)",
    "export const c = (v: unknown) => isValue(v)",
    "export const d = (v: unknown) => v as { id: string }",
    "export const e = (v: unknown) => Schema.decodeUnknownSync('value')(v)",
    "const decode = Schema.decodeUnknownSync('value')",
    "export const f = (v: unknown) => decode(v)",
    "export function g() { try { work() } catch(e) { if (e instanceof Error) console.log(e.message); if (typeof (e) === 'string') console.log(e) } }",
    "export const h = (err: unknown) => err instanceof Error ? err.message : String(err)",
    "export function i(v: unknown) { try { work() } catch(e) { if (typeof v === 'string') console.log(v) } }",
  ].join("\n")
  const extra = {
    "node_modules/effect/package.json": JSON.stringify({
      name: "effect",
      types: "index.d.ts",
    }),
    "node_modules/effect/index.d.ts":
      "export declare const Schema: { decodeUnknownSync: (schema: unknown) => (value: unknown) => string }",
  }
  const findings = await analyze(source, "packages/core/src/session/sample.ts", extra)
  expect(
    findings.filter((finding) => finding.rule === "boundary-only-validation").map((finding) => finding.line),
  ).toEqual([3, 4, 5, 6, 7, 9, 12])
  expect(await analyze(source, "packages/core/src/config/input.ts", extra)).toEqual([])
})

test("可选配置的默认值只能在配置所有者定义", async () => {
  const extra = {
    "packages/core/src/config/options.ts":
      "export interface Options { timeout?: number }\nexport const normalize = (v: Options) => v.timeout ?? 30",
  }
  const findings = await analyze(
    [
      "import type { Options } from '../config/options'",
      "export const a = (v: Options) => v.timeout ?? 30",
      "export const b = (v: Options) => v.timeout || 30",
      "export function c(v: Options) { const { timeout } = v; return timeout ?? 30 }",
      "export const d = (v: { local?: number }) => v.local ?? 0",
    ].join("\n"),
    "packages/core/src/session/sample.ts",
    extra,
  )
  expect(
    findings.filter((finding) => finding.rule === "normalization-owner-only").map((finding) => finding.line),
  ).toEqual([2, 3, 4])
})

test("提前退出后的同条件重判失败，写入和调用后允许重新判断", async () => {
  const findings = await analyze(
    [
      "export function a(x: boolean, input: { inner: number[] }) { if (x) return 0; const y = 1; const { inner: [value = 1] } = input; if (x) return 2; return y }",
      "export function b(x: boolean) { if (x) throw new Error(); if (x) return 2; return 1 }",
      "export function c(x: boolean) { if (x) return 0; x = true; if (x) return 2; return 1 }",
      "export function d(x: { done: boolean }, update: () => void) { if (x.done) return 0; update(); if (x.done) return 2; return 1 }",
      "export function e(x: number) { if (x === 0) return 0; if (x === 1) return 1; return 2 }",
      "export function f(x: boolean) { if (x) return 0; if (x) console.log('unreachable'); if (x) console.log('also unreachable'); return 1 }",
      "export function g(x: boolean) { if (x) return 0; if (x) console.log('unreachable'); else console.log('reachable'); return 1 }",
      ...[
        "{ value = (x.done = 1) }",
        "{ value = update() }",
        "{ inner: [value = ++x.done] }",
        "{ [update()]: value }",
      ].map(
        (binding, i) =>
          `export function binding${i}(x: { done: number }, input: { value?: number; inner: number[]; [key: number]: number }, update: () => number) { if (x.done) return 0; const ${binding} = input; if (x.done) return 2; return 1 }`,
      ),
    ].join("\n"),
    "packages/core/src/util/sample.ts",
  )
  expect(findings.filter((finding) => finding.rule === "no-impossible-branch").map((finding) => finding.line)).toEqual([
    1, 2, 6, 6, 7,
  ])
})

test("内部展示文本和 JSON 往返失败，外部原始文本解析保留", async () => {
  const findings = await analyze(
    [
      "function format(start: number, end: number) { if (end < start) return undefined; return `${start}-${end}` }",
      "export function a(start: number, end: number) { const range = format(start, end); if (!range) return []; return range.split('-').map(Number) }",
      "export function b(v: object) { const text = JSON.stringify(v); return JSON.parse(text) }",
      "export const c = (raw: string) => raw.split('-').map(Number)",
      "export const d = (raw: string) => JSON.parse(raw)",
      "export function e(start: number, end: number) { const range = `${start}-${end}`; return Number(range.split('-')[1]) }",
      "export const indent = (value: string) => `Header:\\n${value}`.split('\\n').map(line => `  ${line}`).join('\\n')",
      "export function lines(value: string[]) { const text = `\\n\\n${value.join('\\n')}`; return text.split('\\n').length - 1 }",
    ].join("\n"),
    "packages/core/src/util/sample.ts",
  )
  expect(
    findings.filter((finding) => finding.rule === "no-presentation-roundtrip").map((finding) => finding.line),
  ).toEqual([2, 3, 6])
})
