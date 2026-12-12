import { afterEach, expect, test } from "bun:test"
import path from "node:path"
import os from "node:os"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { planAffected } from "../affected"
import { buildCoverageMap, selectTests, type CoverageMap } from "../select-tests"
import { guardPlan } from "../affected-rules"

const fixtures: string[] = []
afterEach(async () => {
  await Promise.all(fixtures.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

test("包配置变化升级所属包的全量，不扩散到消费者；嵌套包同样生效", async () => {
  const repo = await fixture({
    ...modules(),
    "packages/sdk/js/package.json": pkg("sdk"),
    "packages/sdk/js/src/view.test.ts": "",
    "packages/sdk/js/tsconfig.test.json": "{}",
  })
  const result = await planAffected(repo, ["packages/core/package.json"])
  expect(result.plan.map((plan) => [plan.pkg, plan.mode])).toEqual([["packages/core", "full"]])
  expect((await planAffected(repo, ["packages/sdk/js/tsconfig.test.json"])).plan).toHaveLength(1)
})

test("静态闭包识别跨包源码、spec/JS 测试，并保留包自己的测试参数", async () => {
  const repo = await fixture(modules())
  const result = await planAffected(repo, ["packages/core/src/value.ts"])
  const consumer = result.plan.find((plan) => plan.pkg === "packages/opencode")!
  expect(consumer.mode).toBe("files")
  expect(consumer.tests).toEqual(["packages/opencode/test/read.spec.js"])
  expect(consumer.command).toEqual(["bun", "test", "--timeout", "30000", "--only-failures"])
})

test("删除被引用的源码仍然能找到消费者", async () => {
  const repo = await fixture(modules())
  await rm(path.join(repo, "packages/core/src/value.ts"))
  const result = await planAffected(repo, ["packages/core/src/value.ts"])
  expect(result.plan.find((plan) => plan.pkg === "packages/opencode")?.tests).toContain(
    "packages/opencode/test/read.spec.js",
  )
})

test("没有测试可达的源码不升级全量；图外资源升级所属包", async () => {
  const repo = await fixture({
    ...modules(),
    "packages/core/src/new.ts": "export const newValue = 1\n",
    "packages/core/src/prompt.txt": "hello\n",
  })
  expect((await planAffected(repo, ["packages/core/src/new.ts"])).plan).toEqual([])
  const asset = await planAffected(repo, ["packages/core/src/prompt.txt"])
  expect(asset.plan.map((plan) => [plan.pkg, plan.mode])).toEqual([["packages/core", "full"]])
})

test("always 套件并入计划，新增测试包缺少执行入口时失败", async () => {
  const repo = await fixture({
    ...modules(),
    "packages/plugin/package.json": pkg("plugin"),
    "packages/plugin/test/smoke/ready.test.ts": "",
  })
  const result = await planAffected(repo, ["packages/core/src/value.ts"])
  expect(result.plan.find((p) => p.pkg === "packages/plugin")?.tests).toEqual([
    "packages/plugin/test/smoke/ready.test.ts",
  ])
  await Bun.write(path.join(repo, "packages/server/package.json"), JSON.stringify({ name: "@fixture/server" }))
  await Bun.write(path.join(repo, "packages/server/test/a.test.ts"), "")
  await expect(planAffected(repo, ["packages/server/test/a.test.ts"])).rejects.toThrow("bun test")
})

test("主线补丁、包级输入与全局输入共用一个计划", () => {
  const repo = path.resolve(import.meta.dir, "../../..")
  const patch = guardPlan(["patches/@opentui%2Fcore@0.4.3-smark.13.patch"], repo)
  expect(patch.bench).toBe(true)
  expect(guardPlan(["script/guard/bench/harness.ts"]).bench).toBe(true)
  expect(guardPlan(["script/guard/README.md"]).bench).toBe(false)
  for (const file of [
    "packages/tui/test/fixture/tui-runtime.ts",
    "packages/opencode/test/tool/fixtures/models-api.json",
  ])
    expect(guardPlan([file]).bench).toBe(true)
  expect(patch.full("tui")).toBe(true)
  expect(patch.suite("packages/app/x.test.ts")).toBe(false)
  const preload = guardPlan(["packages/opencode/test/preload.ts"])
  expect(preload.full("opencode")).toBe(true)
  expect(preload.full("core")).toBe(false)
  for (const file of ["package.json", "bun.lock", "bunfig.toml", "tsconfig.json", "tsconfig.test.json", "turbo.json"])
    expect(guardPlan([file], repo).bench).toBe(true)
  for (const pkg of guardPlan([]).main) {
    for (const file of ["package.json", "bunfig.toml", "tsconfig.json", "tsconfig.test.json"])
      expect(guardPlan([`packages/${pkg}/${file}`], repo).bench).toBe(true)
    expect(guardPlan([`packages/${pkg}/test/fixture/package.json`], repo).bench).toBe(false)
  }
})

test("仓库全局输入也不会调度 app 或 sdk-next", async () => {
  const repo = await fixture({ ...modules(), "packages/app/package.json": pkg("app"), "packages/app/a.test.ts": "" })
  expect((await planAffected(repo, ["bun.lock"])).plan.map((p) => p.pkg).sort()).toEqual([
    "packages/core",
    "packages/opencode",
  ])
})

test("Guard 改动选择自身测试，不把非主线包加入选测", async () => {
  const repo = await fixture({
    ...modules(),
    "packages/schema/package.json": JSON.stringify({ name: "@fixture/schema" }),
    "packages/client/package.json": pkg("client"),
    "packages/client/test/import-boundaries.test.ts": "",
    "packages/sdk-next/package.json": pkg("sdk-next", { "@fixture/core": "workspace:*" }),
    "packages/sdk-next/test/import-boundaries.test.ts": 'import "@fixture/core"',
    "packages/schema/test/schema.test.ts": "",
    "script/guard/package.json": JSON.stringify({
      scripts: { test: "bun test --timeout 37000 --only-failures ./test" },
    }),
    "script/guard/test/rule.test.ts": "",
  })
  const result = await planAffected(repo, ["script/guard/affected.ts"])
  expect(result.plan.map((p) => p.pkg)).toEqual(["script/guard"])
  expect(result.plan.at(-1)?.tests).toEqual(["script/guard/test/rule.test.ts"])
  expect(result.plan.at(-1)?.command).toEqual(["bun", "test", "--timeout", "37000", "--only-failures"])
  for (const changed of [
    "packages/core/src/value.ts",
    "packages/sdk-next/test/import-boundaries.test.ts",
    "bun.lock",
  ]) {
    const { plan } = await planAffected(repo, [changed])
    expect(plan.map((p) => p.pkg)).not.toContain("packages/sdk-next")
  }
})

test("实际 tsconfig paths 参与反向依赖选择", async () => {
  const repo = await fixture({
    ...modules(),
    "packages/opencode/tsconfig.json": JSON.stringify({
      compilerOptions: { baseUrl: ".", paths: { "~shared/*": ["../core/src/*"] } },
    }),
    "packages/opencode/src/read.ts": 'import { value } from "~shared/value"\nexport const read = () => value\n',
  })
  const result = await planAffected(repo, ["packages/core/src/value.ts"])
  expect(result.plan.find((plan) => plan.pkg === "packages/opencode")?.tests).toEqual([
    "packages/opencode/test/read.spec.js",
  ])
})

test("CLI 显式 base 按两个提交直接比较，包含基线独有文件", async () => {
  const repo = await fixture(modules())
  const head = run(repo, "rev-parse", "HEAD")
  await Bun.write(path.join(repo, "packages/core/src/base-only.ts"), "export const value = 1")
  run(repo, "add", ".")
  run(repo, "-c", "user.name=Guard Test", "-c", "user.email=guard@example.invalid", "commit", "-qm", "base change")
  const base = run(repo, "rev-parse", "HEAD")
  run(repo, "checkout", "--detach", head)
  const output = path.join(repo, ".git", "plan.json")
  const result = Bun.spawnSync(
    [Bun.argv[0], path.join(import.meta.dir, "../affected.ts"), repo, "--base", base, "--json", output],
    {
      stdout: "pipe",
      stderr: "pipe",
    },
  )
  expect(result.exitCode).toBe(0)
  const plan = await Bun.file(output).json()
  expect(plan.changed).toBe(1)
  expect(plan.plan).toEqual([])
})

test("测试入口拒绝仅编译、循环引用和遗漏发现文件的目录过滤", async () => {
  const repo = await fixture(modules())
  for (const scripts of [
    { test: "echo passed" },
    { test: "bun run compile", compile: "tsgo --noEmit" },
    { test: "bun run cycle", cycle: "bun run test" },
    { test: "bun test ./test/other.test.ts" },
  ]) {
    await Bun.write(path.join(repo, "packages/core/package.json"), JSON.stringify({ name: "@fixture/core", scripts }))
    await expect(planAffected(repo, ["packages/core/package.json"])).rejects.toThrow()
  }
})

test("覆盖率选择保留跨包源文件的消费测试", async () => {
  const repo = await fixture(modules())
  const map = await coverage(repo, { "packages/core/src/value.ts": [1] })
  await Bun.write(path.join(repo, "packages/core/src/value.ts"), "export const value = 2\n")
  expect(await selectTests(path.join(repo, "packages/opencode"), map, ["packages/core/src/value.ts"])).toEqual({
    mode: "files",
    tests: ["packages/opencode/test/read.spec.js"],
    unmapped: [],
  })
})

test("旧图只补静态选中的新增或修改测试", async () => {
  const repo = await fixture(modules())
  const file = "packages/core/src/value.ts"
  const map = await coverage(repo, { [file]: [20] })
  const pkg = "packages/opencode"
  const dir = `${pkg}/test`
  const changed = `${dir}/read.spec.js`
  const added = `${dir}/new.test.ts`

  await Bun.write(path.join(repo, changed), 'import "../src/read.js"')
  await Bun.write(path.join(repo, added), 'import "../src/read"')
  await Bun.write(path.join(repo, dir, "unrelated.test.ts"), "")
  await Bun.write(path.join(repo, dir, "other.test.ts"), "export const other = 1")

  const { plan } = await planAffected(repo, [file])
  const tests = plan.find((p) => p.pkg === pkg)?.tests
  const pick = await selectTests(path.join(repo, pkg), map, [file], tests)
  expect(pick.tests).toEqual([added, changed].sort())
})

test("覆盖图存在文件但未覆盖改动行时交给静态图", async () => {
  const repo = await fixture({
    ...modules(),
    "packages/core/src/value.ts":
      Array.from({ length: 20 }, (_, i) => "export const value" + i + " = 1").join("\n") + "\n",
  })
  const map = await coverage(repo, { "packages/core/src/value.ts": [1] })
  const file = path.join(repo, "packages/core/src/value.ts")
  await Bun.write(file, (await Bun.file(file).text()).replace("value19 = 1", "value19 = 2"))
  expect(await selectTests(path.join(repo, "packages/opencode"), map, ["packages/core/src/value.ts"])).toEqual({
    mode: "files",
    tests: [],
    unmapped: ["packages/core/src/value.ts"],
  })
})

test("旧格式覆盖图和其他包的图必须退回静态图", async () => {
  const repo = await fixture(modules())
  const map = await coverage(repo, { "packages/core/src/value.ts": [1] })
  const value = await Bun.file(map).json()
  delete value.version
  await Bun.write(map, JSON.stringify(value))
  expect((await selectTests(path.join(repo, "packages/opencode"), map)).mode).toBe("stale")
  await coverage(repo, { "packages/core/src/value.ts": [1] })
  expect((await selectTests(path.join(repo, "packages/core"), map)).mode).toBe("stale")
})

test("跳过失败覆盖记录，保留成功记录；没有成功记录时不覆盖旧图", async () => {
  const repo = await fixture({
    "packages/core/package.json": pkg("core"),
    "packages/core/src/value.ts": "export const value = 1\n",
    "packages/core/test/value.test.ts":
      'import { test, expect } from "bun:test"\nimport { value } from "../src/value"\ntest("value", () => expect(value).toBe(2))\n',
  })
  const out = path.join(repo, ".git", "coverage.json")
  const pkgDir = path.join(repo, "packages/core")
  const input = process.platform === "win32" ? pkgDir : path.join(repo, ".git", "linked-core")
  if (input !== pkgDir) await symlink(pkgDir, input)
  await Bun.write(out, "previous map")
  await buildCoverageMap(path.join(repo, "packages/core"), out, 1)
  expect(await Bun.file(out).text()).toBe("previous map")
  await expect(buildCoverageMap(path.join(repo, "packages/core"), out, 0)).rejects.toThrow("正整数")
  await Bun.write(
    path.join(repo, "packages/core/test/pass.test.ts"),
    'import { test, expect } from "bun:test"\nimport { value } from "../src/value"\ntest("value", () => expect(value).toBe(1))\n',
  )
  run(repo, "add", ".")
  run(repo, "-c", "user.name=guard", "-c", "user.email=guard@example.test", "commit", "-qm", "pass test")
  const map = await buildCoverageMap(input, out, 1)
  expect(map.version).toBe(2)
  expect(map.tests["packages/core/test/pass.test.ts"]?.["packages/core/src/value.ts"]).toContain(1)
  expect(map.tests["packages/core/test/value.test.ts"]).toBeNull()
  expect((await selectTests(input, out, [])).tests).toEqual(["packages/core/test/value.test.ts"])
})

async function fixture(files: Record<string, string>) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-selection-"))
  fixtures.push(dir)
  for (const [file, text] of Object.entries(files)) await Bun.write(path.join(dir, file), text)
  run(dir, "init", "-q")
  run(dir, "add", ".")
  run(dir, "-c", "user.name=Guard Test", "-c", "user.email=guard@example.invalid", "commit", "-qm", "fixture")
  return dir
}

function run(repo: string, ...args: string[]) {
  const result = Bun.spawnSync(["git", "-C", repo, ...args], { stdout: "pipe", stderr: "pipe" })
  if (result.exitCode !== 0) throw new Error(result.stderr.toString())
  return result.stdout.toString().trim()
}

function pkg(name: string, dependencies: Record<string, string> = {}) {
  return JSON.stringify({
    name: "@fixture/" + name,
    exports: { ".": "./src/value.ts", "./*": "./src/*.ts" },
    dependencies,
    scripts: { test: "bun test --timeout 30000 --only-failures" },
  })
}

function modules() {
  return {
    "packages/core/package.json": pkg("core"),
    "packages/core/src/value.ts": "export const value = 1\n",
    "packages/core/test/value.test.ts": 'import "../src/value"\n',
    "packages/core/test/other.test.ts": "",
    "packages/core/test/third.test.ts": "",
    "packages/opencode/package.json": pkg("opencode", { "@fixture/core": "workspace:*" }),
    "packages/opencode/src/read.ts": 'import { value } from "@fixture/core"\nexport const read = () => value\n',
    "packages/opencode/test/read.spec.js": 'import "../src/read.js"\n',
    "packages/opencode/test/other.test.ts": "",
    "packages/opencode/test/third.test.ts": "",
  }
}

async function coverage(repo: string, source: Record<string, number[]>) {
  const file = path.join(repo, ".git", "coverage.json")
  const map: CoverageMap = {
    version: 2,
    commit: run(repo, "rev-parse", "HEAD"),
    pkg: "packages/opencode",
    tests: {
      "packages/opencode/test/read.spec.js": source,
      "packages/opencode/test/other.test.ts": {},
      "packages/opencode/test/third.test.ts": {},
    },
  }
  await Bun.write(file, JSON.stringify(map))
  return file
}

test("测试输入包含计划内的包和它们加载到的包", async () => {
  const repo = await fixture(modules())
  const result = await planAffected(repo, ["packages/core/src/value.ts"])
  expect(result.inputs).toEqual(expect.arrayContaining(["packages/core", "packages/opencode"]))
})

test("HTTP API 三模式参与发现、建图和按变更行选测", async () => {
  const dir = "packages/opencode"
  const entry = "script/guard/httpapi.test.js"
  const modes = ["auth", "coverage", "effect"]
  const ids = modes.map((mode) => `${entry}#${mode}`)
  const source = `${dir}/src/value.ts`
  const repo = await fixture({
    [`${dir}/package.json`]: pkg("opencode"),
    [source]: "export const value = 1\n",
    [entry]: `import { test, expect } from 'bun:test'
import { value } from '../../${source}'
for (const mode of ['auth', 'coverage', 'effect'])
  test(mode, () => expect(value).toBe(mode === 'auth' ? 2 : 1))`,
  })
  const folder = path.join(repo, dir)
  const planned = await planAffected(repo, [source])
  expect(planned.plan[0].tests).toEqual(ids)
  expect(planned.inputs).toContain("script/guard")
  const out = path.join(repo, ".git", "coverage.json")
  const map = await buildCoverageMap(folder, out, 1)
  expect(Object.keys(map.tests).sort()).toEqual(ids)
  expect(Object.values(map.tests).filter(Boolean)).toHaveLength(2)
  const selected = await selectTests(folder, out, [])
  expect(selected.tests).toEqual([`${entry}#auth`])
  await Bun.write(path.join(repo, source), "export const value = 2\n")
  const changed = await selectTests(folder, out, [source])
  expect(changed.tests).toEqual(ids)
  map.tests = { [ids[2]]: map.tests[ids[2]] }
  await Bun.write(out, JSON.stringify(map))
  expect((await selectTests(folder, out, [])).tests).toEqual(ids.slice(0, 2))
})
