// 静态依赖图的测试选择（覆盖率图不可用或不完整时使用）：反向 import 闭包选中测试；
// 全局输入升级全部包，包内全局输入或图外文件只升级所属包。
import path from "node:path"
import { consumers, type ModuleGraph } from "../analysis/graph"
import type { SourceView } from "../analysis/source"
import { ALWAYS_RUN, FULL_RATIO } from "../core/policy"
import { guardPlan, closure, TEST_FILE, HTTPAPI, HTTP_MODES } from "../core/scope"
import { listFiles } from "../core/snapshot"

export type TestPlan = {
  pkg: string
  mode: "full" | "files"
  tests: string[]
  reason: string
  command: string[]
}

export async function affectedTests(view: SourceView, graph: ModuleGraph, changed: string[]) {
  const repo = view.snapshot.root
  const policy = guardPlan(changed, repo)
  const { pkgs, files, available } = view
  const { reverse, dependencies, link } = consumers(graph, pkgs)

  // 独立 sdk-next 套件与 Playwright E2E 不进主线门禁；它们的源码仍参与依赖分析。
  for (const test of HTTP_MODES.keys()) link(reverse, HTTPAPI, test)
  const tests = [
    ...files.filter((f) => TEST_FILE.test(f) && policy.suite(f)),
    ...(available.has(HTTPAPI) ? HTTP_MODES.keys() : []),
  ]
  const testSet = new Set(tests)
  const always = tests.filter((f) => ALWAYS_RUN.some((re) => re.test(f)))
  const selected = new Set(always)
  const guardChanged = changed.some((file) => file.startsWith("script/guard/"))

  // 升级全量只看改动本身：根配置影响全部主线包，包内全局输入或图外文件只升级所属包。
  const full = new Map<string, string>()
  for (const file of changed) {
    const owner = pkgs.dirOf(file)
    for (const test of closure(reverse, [file])) if (testSet.has(test)) selected.add(test)
    // 依赖图之外仍存在的文件（资源、提示词等运行时读取的输入）无法定位测试；已删除且无人引用的文件不影响测试
    const outside = owner && !available.has(file) && !reverse.has(file) && !TEST_FILE.test(file)
    if (outside && (await Bun.file(path.join(repo, file)).exists())) full.set(owner, "改动文件不在依赖图中：" + file)
  }

  const suites = Map.groupBy(tests, (test) => {
    const dir = HTTP_MODES.has(test) ? "opencode" : pkgs.dirOf(test)
    if (!dir) throw new Error("测试没有所属工作区包：" + test)
    return dir
  })
  const plan: TestPlan[] = []
  for (const [dir, all] of suites) {
    const picked = all.filter((test) => selected.has(test))
    const whole = policy.full(dir) || full.has(dir) || picked.length > all.length * FULL_RATIO
    if (!whole && !picked.length) continue

    // 主线按文件选测，保留包的 bun test 参数。cli 已有 Bun 测试，但没有声明 test 脚本。
    const script = pkgs.byDir.get(dir)?.json.scripts?.test ?? (dir === "cli" ? "bun test" : "")
    plan.push({
      pkg: "packages/" + dir,
      mode: whole ? "full" : "files",
      tests: whole ? all.sort() : picked.sort(),
      reason: full.get(dir) ?? (whole ? "包级输入或全量" : "import 图反向闭包"),
      command: testCommand("packages/" + dir, script),
    })
  }

  if (guardChanged) {
    const tests = (await listFiles(repo, "script/guard/test/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}")).filter((file) =>
      TEST_FILE.test(file),
    )
    if (!tests.length) throw new Error("Guard 改动缺少规则自身的执行测试")
    plan.push({
      pkg: "script/guard",
      mode: "files",
      tests,
      reason: "Guard 规则自身测试",
      command: testCommand(
        "script/guard",
        (await Bun.file(path.join(repo, "script/guard/package.json")).json()).scripts.test,
      ),
    })
  }

  // 本次测试实际会加载的包：计划内的包与契约包，加上它们依赖的全部包（工作区有改动时据此判断能否在本地验证）
  const inputs = [...closure(dependencies, [...plan.map((p) => p.pkg.replace(/^packages\//, "")), ...policy.contracts])]
    .filter((dir) => pkgs.byDir.has(dir))
    .map((dir) => "packages/" + dir)
  if (plan.flatMap((p) => p.tests).some((t) => HTTP_MODES.has(t))) inputs.push("script/guard")
  return { changed: changed.length, plan, always, inputs: inputs.sort() }
}

function testCommand(pkg: string, script: string) {
  if (!/^bun test(?: --(?:only-failures|timeout(?:=| )\d+))*(?: \.\/test)?$/.test(script))
    throw new Error("需要可按文件执行的 bun test 入口：" + pkg)
  return script.replace(/ \.\/test$/, "").split(/\s+/)
}
