import path from "node:path"
import type { Node, SourceFile } from "typescript"
import { matchingImporters, type ModuleGraph } from "../analysis/graph"
import { moduleStem } from "../analysis/project"
import { changedSource, ts, type SourceView } from "../analysis/source"
import { countedSource, GENERATED, PATCH, PLAN } from "../core/scope"
import { lineCount, parseHunks, patchNet, planLength, type Change, type PatchChange, type Tree } from "../core/snapshot"
import {
  BIG_FILE_GROWTH,
  BIG_FILE_LINES,
  CHANGE_BUDGET,
  CHURN_BUDGET,
  LINE_LENGTH_BASE,
  LINE_LENGTH_FACTOR,
  LIMITS,
  MAX_LINE_LENGTH,
  MAX_PROD_FILES,
  PATCH_BUDGET,
  PLAN_MAX_CHARS,
  PLAN_MAX_LINES,
  TINY_MODULE_LINES,
} from "../core/policy"

export type SizeHit = { rule: string; key: string; file: string; count: number; allowed: number; warn?: boolean }
export type SizeInput = { tree: Tree; added: string[]; changes: Iterable<Change | PatchChange> }

export function planSize(text: string) {
  const { lines, chars } = planLength(text)
  return { lines, chars, overLines: lines > PLAN_MAX_LINES, overChars: chars > PLAN_MAX_CHARS }
}

const newFileMode = /^new file mode /m
const exceedsPatchBudget = (net: number) => net > PATCH_BUDGET

export function patchSize(text: string) {
  const net = patchNet(text)
  return { net, newFile: newFileMode.test(text), overBudget: exceedsPatchBudget(net) }
}

export function sizeFindings(change: Change | PatchChange, view?: SourceView) {
  const hits: SizeHit[] = []
  if ("groups" in change) lineLimits(change, hits, view)
  planLimits(change, hits)
  return { hits, budget: budgetLimits(change) }
}

function average(rows: string[]) {
  if (!rows.length) return 0
  return rows.reduce((sum, row) => sum + Array.from(row).length, 0) / rows.length
}

function isExemptLongLine(content: string, sf: SourceFile, lineNo: number, text: string, total: number) {
  const trimmed = text.trim()
  if (/^(\/\/|\/\*|\*)/.test(trimmed)) return true
  if (/^(import|export)\b.*\bfrom\s+["'`]/.test(trimmed) || /^import\s+["'`]/.test(trimmed)) return true
  const starts = sf.getLineStarts()
  const idx = lineNo - 1
  if (idx < 0 || idx >= starts.length) return false
  const lineStart = starts[idx]
  const rawEnd = idx + 1 < starts.length ? starts[idx + 1] : content.length
  const lineEnd = content.slice(lineStart, rawEnd).replace(/\r?\n$/, "").length + lineStart
  const lead = text.length - text.trimStart().length
  const trail = text.length - text.trimEnd().length
  const trimStart = lineStart + lead
  const trimEnd = lineEnd - trail
  let exempt = false
  const scan = (node: Node) => {
    if (exempt || node.end < lineStart || node.pos > lineEnd) return
    if (node.pos <= trimStart && trimEnd <= node.getStart(sf)) {
      exempt = true
      return
    }
    const overlap = (part: Node) => {
      const start = Math.max(part.getStart(sf), lineStart)
      const end = Math.min(part.end, lineEnd)
      return end > start ? Array.from(content.slice(start, end)).length : 0
    }
    if (ts.isTemplateExpression(node)) {
      const literalChars = overlap(node.head) + node.templateSpans.reduce((sum, span) => sum + overlap(span.literal), 0)
      if (literalChars > total * LIMITS.literalRatio) {
        exempt = true
        return
      }
    }
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      if (overlap(node) > total * LIMITS.literalRatio) {
        exempt = true
        return
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(sf)
  return exempt
}

function lineLimits(change: PatchChange, out: SizeHit[], view?: SourceView) {
  const { rows, groups, commit } = change
  const files = rows.filter(
    ({ file, added }) =>
      added && (/\.tsx?$/.test(file) || countedSource(file)) && !file.endsWith(".d.ts") && !GENERATED.test(file),
  )
  const patchFiles = rows.filter(({ file, added }) => added && PATCH.test(file))
  if (!files.length && !patchFiles.length) return
  const previous = files.length ? change.previous(files) : undefined
  const tag = commit ? commit.slice(0, 8) : "暂存区"

  for (const { file, index } of patchFiles) {
    const { additions } = parseHunks(groups[index])
    const newFiles = additions.filter((entry) => newFileMode.test(entry.text)).length
    if (newFiles) out.push({ rule: "patch-new-file", file, key: `${file}（${tag}）`, count: newFiles, allowed: 0 })
  }

  for (const { file, old, added, net, index } of files) {
    const { additions, deletions } = parseHunks(groups[index])
    if (additions.length !== added || deletions.length !== added - net) throw new Error(`Git 补丁与行数不符：${file}`)
    if (/\.tsx?$/.test(file)) {
      const count = average(additions.map((s) => s.text))
      const deleted = average(deletions)
      const original = previous?.get(old)
      const before = original ? average(original.replace(/\r?\n$/, "").split(/\r?\n/)) : 0
      const project = file.endsWith(".tsx") ? LINE_LENGTH_BASE.tsx : LINE_LENGTH_BASE.ts
      const allowed = Math.ceil(Math.max(project, before, deleted) * LINE_LENGTH_FACTOR)
      if (count > allowed) out.push({ rule: "added-line-length", file, key: `${file}（${tag}）`, count, allowed })
    }
    if (!countedSource(file)) continue
    const candidates = additions
      .map((entry) => ({ ...entry, length: Array.from(entry.text).length }))
      .filter((entry) => entry.length > MAX_LINE_LENGTH)
    if (!candidates.length) continue
    const content = change.read(file)
    const sf = content === undefined ? undefined : changedSource(view, file, content)
    const offending = candidates.filter((entry) =>
      sf && content !== undefined ? !isExemptLongLine(content, sf, entry.line, entry.text, entry.length) : true,
    )
    if (!offending.length) continue
    const worst = offending.reduce((a, b) => (b.length > a.length ? b : a))
    out.push({
      rule: "added-line-max",
      file,
      key: `${file}（${tag}，第 ${worst.line} 行）`,
      count: worst.length,
      allowed: MAX_LINE_LENGTH,
    })
  }
}

function planLimits(change: Change, out: SizeHit[]) {
  for (const r of change.rows) {
    if (!PLAN.test(r.file) || !r.added) continue
    const text = change.read(r.file)
    if (text === undefined) continue
    const plan = planSize(text)
    if (plan.overLines)
      out.push({
        rule: "plan-size",
        key: `${r.file}（${change.label}，行数）`,
        file: r.file,
        count: plan.lines,
        allowed: PLAN_MAX_LINES,
      })
    if (plan.overChars)
      out.push({
        rule: "plan-size",
        key: `${r.file}（${change.label}，字符数）`,
        file: r.file,
        count: plan.chars,
        allowed: PLAN_MAX_CHARS,
      })
  }
}

function budgetLimits(change: Change) {
  const rows = change.rows.filter((r) => countedSource(r.file))
  const net = rows.reduce((s, r) => s + r.net, 0)
  const churn = rows.reduce((s, r) => s + r.added + r.deleted, 0)
  const touched = rows.filter((r) => r.added > 0 || r.deleted > 0)
  const patchRows = change.rows.filter((r) => PATCH.test(r.file))
  const patchGrowth = patchRows.reduce((s, r) => s + r.net, 0)
  const found: SizeHit[] = []
  if (net > CHANGE_BUDGET) {
    const top = [...rows].sort((a, b) => b.net - a.net)[0]
    found.push({ rule: "change-size", key: change.label, file: top.file, count: net, allowed: CHANGE_BUDGET })
  }
  if (churn > CHURN_BUDGET) {
    const top = [...rows].sort((a, b) => b.added + b.deleted - (a.added + a.deleted))[0]
    found.push({ rule: "change-churn", key: change.label, file: top.file, count: churn, allowed: CHURN_BUDGET })
  }
  if (touched.length > MAX_PROD_FILES) {
    const top = [...touched].sort((a, b) => b.added + b.deleted - (a.added + a.deleted))[0]
    found.push({
      rule: "change-files",
      key: change.label,
      file: top.file,
      count: touched.length,
      allowed: MAX_PROD_FILES,
    })
  }
  if (exceedsPatchBudget(patchGrowth)) {
    const top = [...patchRows].sort((a, b) => b.net - a.net)[0]
    found.push({ rule: "patch-size", key: change.label, file: top.file, count: patchGrowth, allowed: PATCH_BUDGET })
  }
  for (const r of rows)
    if (r.net > BIG_FILE_GROWTH && lineCount(change.read(r.file)) > BIG_FILE_LINES)
      found.push({
        rule: "file-lines",
        key: `${r.file}（${change.label}）`,
        file: r.file,
        count: r.net,
        allowed: BIG_FILE_GROWTH,
      })
  return found
}

// 新文件少于 N 行有效代码、恰好一个导入方、且该导入方不是转出它的入口 → 合并回去
export function tinyModules(added: string[], tree: Tree, view?: SourceView, graph?: ModuleGraph) {
  const out: SizeHit[] = []
  for (const file of added.filter((f) => countedSource(f) && !/(^|\/)index\.[cm]?tsx?$/.test(f))) {
    const text = tree.read(file)
    const effective = (text ?? "").split("\n").filter((l) => l.trim() && !/^\s*(\/\/|\/\*|\*)/.test(l)).length
    if (!text || effective >= TINY_MODULE_LINES) continue
    const pkgDir = file.match(/^packages\/(.+?)\/src\//)?.[1]
    if (!pkgDir) continue
    const stem = moduleStem(file)
    const inSrc = stem.slice(`packages/${pkgDir}/src/`.length)
    // package.json exports 里登记的是对外入口，不算“只有一个调用方”
    if ((tree.read(`packages/${pkgDir}/package.json`) ?? "").includes(`src/${inSrc}`)) continue
    const importers = matchingImporters(tree, file, stem, inSrc, view, graph)
    if (importers.size !== 1) continue
    const [only] = [...importers.keys()]
    // 不算拆碎的情况：唯一导入方只是转出它；导入方是生成的注册表（迁移清单等）；
    // 导入方是按目录登记同类模块的聚合文件（handlers.ts ↔ handlers/*、目录自己的 index.ts），新文件在沿用这个约定
    const dir = path.posix.dirname(stem)
    const aggregator =
      moduleStem(only) === dir || (path.posix.dirname(only) === dir && /\/index\.[cm]?[jt]sx?$/.test(only))
    if (!importers.get(only) && !GENERATED.test(only) && !aggregator)
      out.push({ rule: "tiny-module", key: `${file} -> ${only}`, file, count: effective, allowed: TINY_MODULE_LINES })
  }
  return out
}
