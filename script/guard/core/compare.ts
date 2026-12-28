import path from "node:path"
import type { FunctionNode } from "../analysis/facts"
import type { ModuleGraph } from "../analysis/graph"
import { codeAndComments, type SourceView } from "../analysis/source"
import type { boundaries } from "../rules/boundary"
import { ownedComplexity } from "../rules/complexity"
import type { flowRules } from "../rules/flow"
import { sizeFindings, tinyModules, type SizeHit, type SizeInput } from "../rules/size"
import type { CoordScope, stateRules } from "../rules/state"
import { inheritedFunctions, movedFunctions, occurrenceKey, type Finding } from "./identity"
import {
  ALLOW_LARGE_TRAILER,
  BOUNDARY_RULES,
  COMMENT_RATIO,
  GUARD_CHANGE_TRAILER,
  LIMITS,
  RATCHETS,
  SEMANTIC_RULES,
  SHAPE_RULES,
  ruleInfo,
  type Level,
} from "./policy"
import { isGuardPath, type CheckScope } from "./scope"
import { flag, rangeDiff, stagedDiff, stagedPaths, worktreeDiff } from "./snapshot"

type Counts = Record<string, Record<string, number>>
type Lines = Record<string, Record<string, number[]>>
export type Baseline = {
  version: 2 | 3
  generatedAt: string
  counts: Counts
  forwarders: string[]
  forwarderTargets?: Record<string, string[]>
  structured?: Counts
}
export type Violation = {
  rule: string
  level: Level
  key: string
  file: string
  count: number
  allowed: number
  lines: number[]
  fix: string
  identity?: string
}
export type CheckResult = {
  mode: string
  sha?: string
  files: number
  baselineFound: boolean
  violations: Violation[]
  totals: Record<string, { current: number; baseline: number }>
  notes: string[]
  findings?: Finding[]
}

const STRUCTURED_RULES = new Set(["B10-dependency-cycle"])
const OCCURRENCE_RULES = new Set([
  ...RATCHETS.map((rule) => rule.id),
  ...Object.keys(SHAPE_RULES),
  ...Object.keys(SEMANTIC_RULES),
  "opencode-layer",
  "no-redundant-export",
  "owned-cc-excess",
  "no-useless-state",
  "no-duplicate-state-source",
  "no-duplicate-state-update",
  "coordination-state-excess",
  "no-useless-type",
  "no-dto-chain",
  "no-relay-chain",
  "no-pass-through-option",
  "no-unused-contract-expansion",
  "ci-soft",
  "ci-timeout",
])
const isOccurrence = (rule: string) => OCCURRENCE_RULES.has(rule) || rule.startsWith("lint/")
const allowances = (baseline: Baseline, rule: string) =>
  baseline.version === 3 && STRUCTURED_RULES.has(rule) ? baseline.structured?.[rule] : baseline.counts[rule]

const sum = (c?: Record<string, number>) => Object.values(c ?? {}).reduce((s, n) => s + n, 0)
const sortCounts = (c: Counts) =>
  Object.fromEntries(
    Object.keys(c)
      .sort()
      .map((r) => [r, Object.fromEntries(Object.entries(c[r]).sort(([a], [b]) => a.localeCompare(b)))]),
  )

type Analysis = ReturnType<typeof boundaries> & {
  current: SourceView
  prior?: SourceView
  inScope: string[]
  before: Finding[]
  findings: Finding[]
  functions: { prior: Map<string, string>; current: Map<string, string> }
  size: ReturnType<typeof compareSize>
}

export async function compare(options: CheckScope, analysis: Analysis): Promise<CheckResult> {
  const { partial, only, inventory, mode } = options
  const { inScope, before, findings, hits, forwarders, size } = analysis
  const snapshot = analysis.current.snapshot
  const notes: string[] = []
  const counts: Counts = {}
  const lines: Lines = {}
  const count = (rule: string, key: string, line: number, n = 1) => {
    ;(counts[rule] ??= {})[key] = (counts[rule][key] ?? 0) + n
    ;((lines[rule] ??= {})[key] ??= []).push(line)
  }
  for (const hit of hits) count(hit.rule, hit.key, hit.line)
  for (const item of findings) count(item.rule, item.file, item.line, item.value)

  const { baseline, baselineFound, previousBaseline } = await loadBaseline(
    options,
    snapshot.root,
    counts,
    forwarders,
    notes,
  )
  for (const f of baseline.forwarders.filter((file) => !partial || only?.includes(file)))
    if (
      !forwarders.has(f) ||
      (baseline.forwarderTargets?.[f] &&
        forwarders.get(f)!.some((spec) => !baseline.forwarderTargets![f].includes(spec)))
    )
      count("F1-forwarder-lock", f, 1)

  const violations: Violation[] = []
  for (const [rule, perKey] of Object.entries(counts))
    for (const [key, n] of Object.entries(perKey)) {
      if (isOccurrence(rule)) continue
      const allowed = Math.min(
        allowances(baseline, rule)?.[key] ?? 0,
        previousBaseline ? (allowances(previousBaseline, rule)?.[key] ?? 0) : Infinity,
      )
      if (n <= allowed) continue
      const info = ruleInfo(rule)
      violations.push({
        rule,
        level: info.level,
        key,
        file: key.split(" -> ")[0],
        count: n,
        allowed,
        lines: lines[rule]?.[key] ?? [1],
        fix: info.fix,
      })
    }

  compareOccurrences(analysis, notes, violations)
  notes.push(...size.notes)
  for (const h of size.hits) {
    const info = ruleInfo(h.rule)
    violations.push({
      rule: h.rule,
      level: h.warn ? "warn" : info.level,
      key: h.key,
      file: h.file,
      count: h.count,
      allowed: h.allowed,
      lines: [1],
      fix: info.fix,
    })
  }
  if (previousBaseline) compareBaseline(previousBaseline, baseline, violations)

  // 局部检查时基线也只统计范围内的文件，否则"当前"偏小、看起来像大幅下降
  const scope = only ? new Set(inScope) : undefined
  const scoped = (perKey: Record<string, number> | undefined) =>
    scope && perKey ? Object.fromEntries(Object.entries(perKey).filter(([k]) => scope.has(k.split(" -> ")[0]))) : perKey
  const totals: CheckResult["totals"] = {}
  for (const rule of new Set([
    ...Object.keys(counts),
    ...before.map((entry) => entry.rule),
    ...Object.keys(baseline.counts),
    ...Object.keys(baseline.structured ?? {}),
  ]))
    totals[rule] = {
      current: sum(counts[rule]),
      baseline: isOccurrence(rule)
        ? before.filter((entry) => entry.rule === rule).reduce((sum, entry) => sum + entry.value, 0)
        : sum(rule.startsWith("B") && !partial ? allowances(baseline, rule) : scoped(allowances(baseline, rule))),
    }

  violations.sort((a, b) =>
    a.level === b.level ? a.rule.localeCompare(b.rule) || a.key.localeCompare(b.key) : a.level === "error" ? -1 : 1,
  )
  return {
    mode,
    sha: snapshot.sha,
    files: inScope.length,
    baselineFound,
    violations,
    totals,
    notes,
    ...(inventory ? { findings } : {}),
  }
}

function compareOccurrences(analysis: Analysis, notes: string[], violations: Violation[]) {
  const { before, findings, functions } = analysis
  const moved = movedFunctions(functions)
  const previousHits = Map.groupBy(before, (finding) => occurrenceKey(finding))
  for (const [key, entries] of Map.groupBy(findings, (finding) => occurrenceKey(finding, moved))) {
    const previous = previousHits.get(key) ?? []
    const allowed = previous.reduce((sum, entry) => sum + entry.value, 0)
    const count = entries.reduce((sum, entry) => sum + entry.value, 0)
    if (count <= allowed) continue
    const comment = entries[0].rule === "comment"
    const groups = [...Map.groupBy(entries, (entry) => entry.file)].map(([file, hits]) => {
      const count = hits.reduce((sum, entry) => sum + entry.value, 0)
      const stock = previous.filter((entry) => entry.file === file).reduce((sum, entry) => sum + entry.value, 0)
      return { file, hits, count, retained: Math.min(count, stock) }
    })
    let movable = comment ? 0 : allowed - groups.reduce((sum, group) => sum + group.retained, 0)
    for (const group of groups) {
      const transfer = Math.min(group.count - group.retained, movable)
      movable -= transfer
      let permitted = group.retained + transfer
      if (group.count <= permitted) continue
      if (comment) {
        const delta = commentChanges(group.file, analysis.current, analysis.prior)
        const limit = Math.floor(delta.lines * COMMENT_RATIO)
        if (delta.comments <= limit) continue
        permitted = Math.max(permitted, group.count - delta.comments + limit)
        notes.push(
          `comment：${group.file} 新增代码 ${delta.lines} 行，新增或改写注释 ${delta.comments} 条，允许 ${limit} 条。`,
        )
      }
      const first = group.hits[0]
      if (first.message) notes.push(first.message)
      violations.push({
        ...ruleInfo(first.rule),
        rule: first.rule,
        file: group.file,
        key: group.file,
        count: group.count,
        allowed: permitted,
        lines: group.hits.map((entry) => entry.line),
        identity: first.identity,
      })
    }
  }
}

function commentChanges(file: string, current: SourceView, prior?: SourceView) {
  const code = new Map<string, number>()
  const comments = new Map<string, number>()
  for (const [view, delta] of [
    [prior, -1],
    [current, 1],
  ] as const) {
    const ranges = view?.commentRanges.get(file)
    if (!view || !ranges) continue
    const parts = codeAndComments(view.read(file)!, ranges)
    for (const line of parts.lines) code.set(line, (code.get(line) ?? 0) + delta)
    for (const text of parts.comments) comments.set(text, (comments.get(text) ?? 0) + delta)
  }
  const added = (counts: Map<string, number>) => {
    let total = 0
    for (const n of counts.values()) if (n > 0) total += n
    return total
  }
  return { lines: added(code), comments: added(comments) }
}

async function loadBaseline(
  options: CheckScope,
  root: string,
  counts: Counts,
  forwarders: Map<string, string[]>,
  notes: string[],
) {
  const { args, repo, only, staged } = options
  const previousPath = flag(args, "--previous-baseline")
  const baselinePath = previousPath
    ? path.join(root, "script/guard/baseline.json")
    : (flag(args, "--baseline") ?? path.join(root, "script/guard/baseline.json"))
  if (args.includes("--write-baseline")) {
    if (only || staged) throw new Error("--write-baseline 只接受完整工作区或提交快照")
    const baseline: Baseline = {
      version: 3,
      generatedAt: new Date().toISOString(),
      counts: sortCounts(
        Object.fromEntries(
          Object.entries(counts).filter(([rule]) => rule in BOUNDARY_RULES && !STRUCTURED_RULES.has(rule)),
        ),
      ),
      forwarders: [...forwarders.keys()].sort(),
      forwarderTargets: Object.fromEntries([...forwarders.keys()].sort().map((file) => [file, forwarders.get(file)!])),
      structured: sortCounts(Object.fromEntries(Object.entries(counts).filter(([rule]) => STRUCTURED_RULES.has(rule)))),
    }
    await Bun.write(
      flag(args, "--baseline") ?? path.join(repo, "script/guard/baseline.json"),
      JSON.stringify(baseline, null, 1) + "\n",
    )
    notes.push(
      `基线已写入：${[baseline.counts, baseline.structured ?? {}].flatMap((rules) => Object.values(rules)).reduce((sum, values) => sum + Object.keys(values).length, 0)} 条存量记录，${forwarders.size} 个纯转发模块`,
    )
  }

  const baselineFile = Bun.file(
    args.includes("--write-baseline")
      ? (flag(args, "--baseline") ?? path.join(repo, "script/guard/baseline.json"))
      : baselinePath,
  )
  const baselineFound = await baselineFile.exists()
  const baseline: Baseline = baselineFound
    ? validateBaseline(await baselineFile.json())
    : { version: 2, generatedAt: "", counts: {}, forwarders: [] }
  const previousBaseline = previousPath ? validateBaseline(await Bun.file(previousPath).json()) : undefined
  if (!baselineFound)
    notes.push(
      "未找到 script/guard/baseline.json：全部存量都会被当作新增。首次接入请运行 bun script/guard/check.ts . --write-baseline",
    )

  return { baseline, baselineFound, previousBaseline }
}

function validateBaseline(value: unknown): Baseline {
  if (!value || typeof value !== "object") throw new Error("基线必须是对象")
  const baseline = value as Baseline
  if (
    ![2, 3].includes(baseline.version) ||
    !Array.isArray(baseline.forwarders) ||
    baseline.forwarders.some((file) => typeof file !== "string")
  )
    throw new Error("基线版本或兼容入口无效")
  for (const counts of [baseline.counts, ...(baseline.version === 3 ? [baseline.structured] : [])]) {
    if (!counts || typeof counts !== "object" || Array.isArray(counts)) throw new Error("基线计数缺失或无效")
    for (const [rule, perKey] of Object.entries(counts)) {
      if (!(rule in BOUNDARY_RULES)) continue
      if (!perKey || typeof perKey !== "object" || Array.isArray(perKey)) throw new Error("基线规则计数无效")
      if (Object.values(perKey).some((count) => !Number.isSafeInteger(count) || count < 0))
        throw new Error("基线计数必须为非负安全整数")
    }
  }
  if (
    baseline.version === 3 &&
    (!baseline.forwarderTargets ||
      baseline.forwarders.some(
        (file) =>
          !Array.isArray(baseline.forwarderTargets?.[file]) ||
          baseline.forwarderTargets[file].some((target) => typeof target !== "string"),
      ))
  )
    throw new Error("结构化基线必须固定每个兼容入口的转发目标")
  return {
    ...baseline,
    counts: Object.fromEntries(Object.entries(baseline.counts).filter(([rule]) => rule in BOUNDARY_RULES)),
    ...(baseline.version === 3
      ? {
          structured: Object.fromEntries(
            Object.entries(baseline.structured ?? {}).filter(([rule]) => STRUCTURED_RULES.has(rule)),
          ),
        }
      : {}),
  }
}

function compareBaseline(prev: Baseline, baseline: Baseline, violations: Violation[]) {
  if (baseline.version < prev.version)
    violations.push({
      rule: "C2-baseline-raised",
      level: "error",
      key: "version",
      file: "script/guard/baseline.json",
      count: prev.version,
      allowed: baseline.version,
      lines: [1],
      fix: "不得降低基线格式版本以删除结构化约束。",
    })
  for (const [rule, perKey] of Object.entries(baseline.counts))
    for (const [key, n] of Object.entries(perKey))
      if (n > (prev.counts[rule]?.[key] ?? 0))
        violations.push({
          rule: "C2-baseline-raised",
          level: "error",
          key: `${rule}: ${key}`,
          file: "script/guard/baseline.json",
          count: n,
          allowed: prev.counts[rule]?.[key] ?? 0,
          lines: [1],
          fix: "基线只能下降。放宽规则必须由维护者在独立 PR 中修改。",
        })
  for (const f of prev.forwarders)
    if (
      !baseline.forwarders.includes(f) ||
      (prev.forwarderTargets?.[f] &&
        (!baseline.forwarderTargets?.[f] ||
          baseline.forwarderTargets[f].some((target) => !prev.forwarderTargets![f].includes(target))))
    )
      violations.push({
        rule: "C2-baseline-raised",
        level: "error",
        key: `forwarder: ${f}`,
        file: "script/guard/baseline.json",
        count: 1,
        allowed: 0,
        lines: [1],
        fix: "已登记兼容入口必须保留转发约束，允许目标只能减少。",
      })
  if (prev.version === 3)
    for (const [rule, perKey] of Object.entries(baseline.structured ?? {}))
      for (const [key, n] of Object.entries(perKey))
        if (n > (prev.structured?.[rule]?.[key] ?? 0))
          violations.push({
            rule: "C2-baseline-raised",
            level: "error",
            key: `${rule}: ${key}`,
            file: "script/guard/baseline.json",
            count: n,
            allowed: prev.structured?.[rule]?.[key] ?? 0,
            lines: [1],
            fix: "结构化存量只能减少，禁止新增例外或转移到其他文件、依赖边。",
          })
}

type StructuralSnapshot = ReturnType<typeof stateRules> &
  ReturnType<typeof flowRules> & {
    nodes: Map<string, FunctionNode>
  }

export function compareStructural(
  before: StructuralSnapshot,
  after: StructuralSnapshot,
  changed?: ReadonlySet<string>,
): Finding[] {
  const findings: Finding[] = []
  const inChanged = (file: string) => !changed || changed.has(file)
  const compareKeys = <T extends { key: string; file: string; line: number }>(
    rule: string,
    prior: T[],
    current: T[],
    describe: (item: T) => string,
    numbered = false,
  ) => {
    const existing = Map.groupBy(prior, (item) => item.key)
    const seen = new Map<string, number>()
    for (const item of current) {
      const ordinal = (seen.get(item.key) ?? 0) + 1
      if (numbered) seen.set(item.key, ordinal)
      if (!inChanged(item.file) || ordinal <= (existing.get(item.key)?.length ?? 0)) continue
      findings.push({
        rule,
        file: item.file,
        line: item.line,
        identity: numbered ? `${item.key}#${ordinal}` : item.key,
        value: 1,
        message: `${item.file}:${item.line} ${describe(item)}`,
      })
    }
  }

  compareKeys("no-useless-state", before.states, after.states, (s) => `无用状态（${s.why}）：${s.info}`)
  compareKeys(
    "no-dto-chain",
    before.localDtos,
    after.localDtos,
    (d) => `局部字段搬运链（${d.depth} 层）：${d.info}`,
    true,
  )
  compareKeys("no-dto-chain", before.chains, after.chains, (chain) => `纯字段搬运链：${chain.names}`, true)
  compareKeys("no-pass-through-option", before.passThroughs, after.passThroughs, (p) => `控制参数透传链：${p.info}`)
  compareKeys(
    "no-unused-contract-expansion",
    before.unusedOpts,
    after.unusedOpts,
    (u) => `无生产调用方的可选参数：${u.info}`,
  )
  compareKeys(
    "no-duplicate-state-source",
    before.dupSources,
    after.dupSources,
    (d) => `重复状态源（可推导）：${d.info}`,
  )
  compareKeys("no-duplicate-state-update", before.dupUpdates, after.dupUpdates, (d) => d.info)
  compareKeys("no-useless-type", before.uselessTypes, after.uselessTypes, (t) => t.info)

  let totalAddedContainers = 0
  let topContainerScope: CoordScope | undefined
  let topContainerDelta = 0
  const beforeByFile = Map.groupBy([...before.coordScopes.values()], (sc) => sc.file)
  const matchPrevCoord = (key: string, sc: CoordScope) => {
    const exact = before.coordScopes.get(key)
    if (exact) return exact
    const inFile = beforeByFile.get(sc.file) ?? []
    const curSet = new Set(sc.names)
    let best: CoordScope | undefined
    let bestOverlap = 0
    for (const cand of inFile) {
      const overlap = cand.names.filter((name) => curSet.has(name)).length
      if (overlap > bestOverlap) {
        bestOverlap = overlap
        best = cand
      }
    }
    return bestOverlap >= LIMITS.matchedNames ? best : undefined
  }
  for (const [key, sc] of after.coordScopes) {
    if (!inChanged(sc.file)) continue
    const prev = matchPrevCoord(key, sc)
    const prevNames = new Set(prev?.names ?? [])
    const addedNames = sc.names.filter((name) => !prevNames.has(name))
    const deltaCount = addedNames.length
    const deltaContainers = Math.max(0, sc.containers - (prev?.containers ?? 0))
    if (deltaCount >= LIMITS.newStates && sc.count >= LIMITS.states) {
      findings.push({
        rule: "coordination-state-excess",
        file: sc.file,
        line: sc.line,
        identity: `${sc.key}::coord-scope`,
        value: sc.count,
        message: `${sc.file}:${sc.line} 跨调用协调状态新增 ${deltaCount} 个（共 ${sc.count} 个：${sc.names.slice(0, 6).join(", ")}）`,
      })
    }
    if (deltaContainers > 0) {
      totalAddedContainers += deltaContainers
      if (deltaContainers > topContainerDelta) {
        topContainerDelta = deltaContainers
        topContainerScope = sc
      }
    }
  }
  if (totalAddedContainers >= LIMITS.containers && topContainerScope) {
    findings.push({
      rule: "coordination-state-excess",
      file: topContainerScope.file,
      line: topContainerScope.line,
      identity: `${topContainerScope.file}::coord-aggregate`,
      value: totalAddedContainers,
      message: `本次改动跨文件净增 ${totalAddedContainers} 个跨回调协调容器（最高位于 ${topContainerScope.file}:${topContainerScope.line}）`,
    })
  }

  const inherited = inheritedFunctions(before.nodes, after.nodes)
  const growth = new Map<string, { added: boolean; cc: number }>()
  for (const node of after.nodes.values()) {
    const base = before.nodes.get(node.key)
    const moved = inherited.has(node.key)
    growth.set(node.key, {
      added: !base && !moved,
      cc: moved ? 0 : Math.max(0, node.cc - (base?.cc ?? 0)),
    })
  }
  findings.push(...ownedComplexity(after.nodes, growth, inChanged))

  for (const [id, r] of after.relays) {
    if (before.relays.has(id)) continue
    if (![...r.files].some(inChanged)) continue
    findings.push({
      rule: "no-relay-chain",
      file: r.file,
      line: r.line,
      identity: id,
      value: 1,
      message: `${r.file}:${r.line} 纯转发链：${r.chain}->${r.target}`,
    })
  }

  return findings
}

type SizeOptions = { allowLarge?: boolean; ignoreTrailer?: boolean; warnOnly?: boolean }
const trailer = new RegExp(`^${ALLOW_LARGE_TRAILER}:\\s*(\\S.*)$`, "m")

export function compareSize(input: SizeInput, opts: SizeOptions, view?: SourceView, graph?: ModuleGraph) {
  const hits: SizeHit[] = []
  const notes: string[] = []
  for (const change of input.changes) {
    const result = sizeFindings(change, view)
    for (const hit of result.hits) hits.push(hit.rule === "plan-size" ? { ...hit, warn: opts.warnOnly } : hit)
    if (!result.budget.length) continue
    const reason = opts.ignoreTrailer ? undefined : change.message?.match(trailer)?.[1]
    if (opts.allowLarge || reason) {
      notes.push(
        `${change.label}：超出改动规模，${reason ? `已按 ${ALLOW_LARGE_TRAILER} 放行（${reason.trim()}）` : "已由审批放行"}`,
      )
      continue
    }
    for (const hit of result.budget) hits.push({ ...hit, warn: opts.warnOnly })
  }
  hits.push(...tinyModules(input.added, input.tree, view, graph))
  return { hits, notes }
}

export async function changeSize(scope: CheckScope, view: SourceView, graph: ModuleGraph) {
  const { repo, args, staged, commitRef, since, only } = scope
  const opts = { allowLarge: args.includes("--allow-large"), ignoreTrailer: args.includes("--no-trailer") }
  if (staged) {
    const msg = flag(args, "--message")
    if (!msg) return { hits: [], notes: ["改动规模在 commit-msg 阶段检查（需要提交信息），本次跳过"] }
    const message = await Bun.file(msg).text()
    const size = compareSize(stagedDiff(repo, message), opts, view, graph)
    if (!new RegExp(`^${GUARD_CHANGE_TRAILER}:[ \\t]*\\S[^\\r\\n]*\\r?$`, "m").test(message)) {
      const file = stagedPaths(repo).find(isGuardPath)
      if (file) size.hits.push({ rule: "guard-change", key: "暂存区", file, count: 1, allowed: 0 })
    }
    return size
  }
  if (commitRef && since) return compareSize(rangeDiff(repo, since, commitRef), opts, view, graph)
  if (flag(args, "--files") && only) return compareSize(worktreeDiff(repo, only), { warnOnly: true }, view, graph)
  return { hits: [], notes: [] }
}
