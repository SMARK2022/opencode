#!/usr/bin/env bun
// 机械门禁执行器。退出码：0 通过（可能有 warn）；1 有 error 级新增违规；2 执行异常。
//
//   bun script/guard/check.ts [repo]                 检查工作区
//   bun script/guard/check.ts . --staged             检查 git index（pre-commit：即将提交的内容）
//   bun script/guard/check.ts . --commit HEAD        检查某个提交的树（pre-push / CI）
//   bun script/guard/check.ts . --files a.ts,b.ts    只检查这些文件（插件、Agent 结束闸门）
//   bun script/guard/check.ts . --write-baseline     以当前状态写基线（首次接入、上游同步后）
//
// 改动规模（rules/size.ts，不读基线）：暂存区模式需要 --message <提交信息文件>（commit-msg 阶段）；
// --commit 配合 --changed-since 时逐个提交判定；--files 时只提示。
//   --allow-large  已由审批放行（CI：PR 有维护者 approve）   --no-trailer  不认提交信息里的放行标记（CI 的 PR 模式）
//
// 输出：--json <file>  --markdown <file>（可指向 $GITHUB_STEP_SUMMARY）  --annotate [--diff-base <ref>]
import { structuralFacts } from "./analysis/facts"
import {
  callGraph,
  moduleGraph,
  type ModuleGraph,
} from "./analysis/graph"
import { typedFindings } from "./analysis/project"
import { sourceView, type SourceView } from "./analysis/source"
import {
  changeSize,
  compare,
  compareStructural,
} from "./core/compare"
import type { Finding } from "./core/identity"
import { GENERATED_SOURCES } from "./core/policy"
import {
  checkScope,
  isRuntimeSource,
  structuralScope,
  type CheckScope,
} from "./core/scope"
import {
  prepareLint,
  rangeDiff,
  withSnapshots,
  type Snapshot,
} from "./core/snapshot"
import { reportCheck } from "./report"
import {
  boundaries,
  opencodeLayer,
  redundantExports,
  workflowFindings,
} from "./rules/boundary"
import { syntax, writingFindings } from "./rules/capability"
import { measure } from "./rules/complexity"
import { flowRules } from "./rules/flow"
import { lint } from "./rules/lint"
import { stateRules } from "./rules/state"

async function analyze(scope: CheckScope, snapshot: Snapshot, previous?: Snapshot) {
  const current = await sourceView(snapshot, scope.partial ? scope.selected : undefined)
  const prior = previous ? await sourceView(previous, scope.selected) : undefined
  const dependencies = moduleGraph(current, scope.repo)
  const baseGraph = prior ? moduleGraph(prior, scope.repo) : undefined
  const selected = scope.selected
  const inScope = selected ? current.files.filter((file) => selected.has(file)) : current.files
  const base = prior && baseGraph ? inspectFiles(scope, prior, baseGraph, prior.parsed, true) : undefined
  const before = base?.findings ?? []
  if (prior) before.push(...(await workflowFindings(prior.snapshot, scope.only)))

  const boundary = boundaries(current, dependencies, scope.partial)
  const { findings, functions } = inspectFiles(scope, current, dependencies, inScope, false)
  const inspectStructure = (current: SourceView, prior: SourceView | undefined, files: string[]) => {
    const structure = structuralScope(files, current, prior)
    if (!structure.changed.length) return []
    const changed = new Set(structure.changed)
    const context = [...new Set([...files.filter(isRuntimeSource), ...structure.previous])]
    const after = scanStructural(moduleGraph(current, scope.repo).bundle(context), changed)
    const baseline = scanStructural(
      prior ? moduleGraph(prior, scope.repo).bundle(context) : new Map(),
      new Set(structure.previous),
    )
    return compareStructural(baseline, after, changed)
  }
  if (!scope.inventory && scope.commitRef && scope.since) {
    for (const change of rangeDiff(scope.repo, scope.since, scope.commitRef, true).changes) {
      const selected = new Set([...(scope.only ?? []), ...change.rows.flatMap(row => [row.file, row.old])])
      if (![...selected].some(isRuntimeSource)) continue
      await withSnapshots(
        { ...scope, commitRef: change.commit, since: undefined },
        async (snapshot, previous) => {
          const current = await sourceView(snapshot, selected)
          const prior = previous ? await sourceView(previous, selected) : undefined
          for (const hit of inspectStructure(current, prior, current.files.filter(file => selected.has(file))))
            findings.push({
              ...hit,
              identity: change.commit + "::" + hit.identity,
              message: change.label + ": " + hit.message,
            })
        },
      )
    }
  } else findings.push(...inspectStructure(current, prior, inScope))
  findings.push(...(await workflowFindings(snapshot, scope.only)))
  if (!scope.feedback && !scope.args.includes("--write-baseline")) {
    const files = scope.lintAll ? undefined : scope.only
    if (prior) before.push(...lint(prior, await prepareLint(scope.repo, prior.snapshot, files)))
    findings.push(...lint(current, await prepareLint(scope.repo, snapshot, files)))
  }
  return compare(scope, {
    current,
    prior,
    inScope,
    before,
    findings,
    ...boundary,
    functions: { prior: base?.functions ?? new Map(), current: functions },
    size: await changeSize(scope, current, dependencies),
  })
}

function inspectFiles(
  scope: CheckScope,
  view: SourceView,
  graph: ModuleGraph,
  files: string[],
  prior: boolean,
) {
  const inspect = syntax(view, graph.target)
  const findings: Finding[] = []
  const functions = new Map<string, string>()
  for (const file of files) {
    if (GENERATED_SOURCES.has(file) || (!prior && !view.pkgs.dirOf(file))) continue
    if (file.endsWith(".d.ts")) {
      if (!prior) inspect(file, new Set())
      continue
    }
    findings.push(...opencodeLayer(file, graph.imports.get(file) ?? []))
    findings.push(...redundantExports(file, view))
    findings.push(...writingFindings(file, view.source(file), inspect))
    if (!isRuntimeSource(file)) continue
    const measured = measure(view.source(file, true))
    for (const fn of measured.functions) functions.set(file + "\0" + fn.identity, fn.implementation)
    findings.push(...measured.findings)
  }
  if (!scope.feedback) findings.push(...typedFindings(scope.repo, view.snapshot.root, files))
  return { findings, functions }
}

export function scanStructural(files: Map<string, string>, selected?: ReadonlySet<string>) {
  const facts = structuralFacts(files, selected)
  const calls = callGraph(facts)
  return { nodes: calls.nodes, ...stateRules(facts), ...flowRules(facts, calls) }
}

if (import.meta.main) {
  try {
    const scope = checkScope(process.argv.slice(2))
    const result = await withSnapshots(scope, (current, prior) => analyze(scope, current, prior))
    await reportCheck(result, scope.repo, scope.args)
    process.exit(result.violations.some((v) => v.level === "error") ? 1 : 0)
  } catch (e) {
    console.error(`[guard] 执行异常：${e instanceof Error ? e.message : e}`)
    process.exit(2)
  }
}
