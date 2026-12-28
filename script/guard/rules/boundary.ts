import { moduleStem, relativeImport } from "../analysis/project"
import type { Edge, ModuleGraph } from "../analysis/graph"
import { lineAt, lineOf, ts, type SourceView } from "../analysis/source"
import { cycleKey, type Finding } from "../core/identity"
import {
  PACKAGE_DEPS,
  UNGOVERNED,
  CORE_ENTRY_ALLOW,
  SERVER_STORAGE_SCOPE,
  STORAGE_SPEC,
  DESKTOP_ZONES,
  TYPE_ONLY_DEPS,
} from "../core/policy"
import { isRuntimeSource, isSrcFile } from "../core/scope"
import { loadTexts, matchingFiles, type Snapshot } from "../core/snapshot"

export function boundaries(view: SourceView, graph: ModuleGraph, partial: boolean) {
  const pkgs = view.pkgs
  const hits: { rule: string; key: string; line: number }[] = []
  const hit = (rule: string, key: string, line: number) => hits.push({ rule, key, line })
  if (!partial) {
    for (const dir of pkgs.byDir.keys())
      if (!(dir in PACKAGE_DEPS) && !UNGOVERNED.includes(dir)) hit("B0-unregistered-package", `packages/${dir}`, 1)
  }
  const forwarders = new Map<string, string[]>()
  for (const file of view.parsed) {
    const refs = graph.imports.get(file) ?? []
    const dir = pkgs.dirOf(file)
    if (dir) boundary(file, dir, refs, pkgs, hit)
    if (!/^packages\/(opencode|cli)\/src\/.*\.tsx?$/.test(file)) continue
    const sf = view.source(file, true)
    if (sf.statements.length && sf.statements.every((s) => ts.isExportDeclaration(s) && !!s.moduleSpecifier))
      forwarders.set(
        file,
        refs.map((ref) => ref.spec),
      )
  }
  if (!partial) for (const edge of graph.cycles) hit("B10-dependency-cycle", cycleKey(edge), edge.line)
  return { hits, forwarders }
}

function boundary(
  file: string,
  dir: string,
  imports: Edge[],
  pkgs: SourceView["pkgs"],
  hit: (r: string, k: string, l: number) => void,
) {
  const src = isSrcFile(file)
  const policy = PACKAGE_DEPS[dir]
  for (const ref of imports) {
    const spec = ref.spec
    const relative = ref.relative !== undefined
    const resolved = ref.target ?? ref.relative
    // B4：相对路径越过包根（所有文件，包括测试、脚本与 .d.ts）
    if (resolved && !ref.named && !resolved.startsWith(`packages/${dir}/`) && (relative || pkgs.dirOf(resolved)))
      hit("B4-relative-escape", `${file} -> ${relative ? ref.relative : resolved}`, ref.line)
    if (!src) continue

    const tdir = ref.packageDir
    if (!ref.type && tdir && TYPE_ONLY_DEPS[dir]?.includes(tdir))
      hit("B8-type-only-dependency", `${file} -> ${spec}`, ref.line)
    if (!relative && tdir && tdir !== dir && Array.isArray(policy) && !policy.includes(tdir))
      hit("B1-package-deps", `${file} -> ${spec}`, ref.line)
    if (!relative && tdir === "core" && dir in CORE_ENTRY_ALLOW && !CORE_ENTRY_ALLOW[dir].includes(ref.subpath))
      hit("B2-core-entry", `${file} -> ${spec}`, ref.line)
    if (dir === "core" && !file.startsWith("packages/core/src/v1/")) {
      const intoV1 = (tdir === "core" && ref.subpath.startsWith("v1/")) || resolved?.startsWith("packages/core/src/v1/")
      if (intoV1) hit("B3-core-v1", `${file} -> ${relative ? ref.relative : spec}`, ref.line)
    }
    if (SERVER_STORAGE_SCOPE.test(file) && (STORAGE_SPEC.test(spec) || /\.sql(\.ts)?$/.test(resolved ?? "")))
      hit("B5-server-storage", `${file} -> ${spec}`, ref.line)
    if (file.startsWith("packages/desktop/src/") && resolved) {
      const z = DESKTOP_ZONES
      const fromRenderer = file.startsWith(z.renderer)
      const intoRenderer = resolved.startsWith(z.renderer)
      const intoMainOrPreload = resolved.startsWith(z.main) || resolved.startsWith(z.preload)
      const preloadTypes = ref.type && /preload\/types(\.ts)?$/.test(resolved)
      if ((fromRenderer && intoMainOrPreload && !preloadTypes) || (!fromRenderer && intoRenderer))
        hit("B6-desktop-zones", `${file} -> ${resolved}`, ref.line)
    }
    if (
      /(^|\/)(test|tests|fixture|fixtures|__tests__)(\/|$)/.test(resolved ?? (spec.startsWith("@test/") ? "test/" : ""))
    )
      hit("B7-prod-imports-test", `${file} -> ${resolved ?? spec}`, ref.line)
  }
}

export function redundantExports(file: string, view: SourceView): Finding[] {
  const pkgs = view.pkgs
  if (!isRuntimeSource(file) || /(^|\/)index\.[cm]?tsx?$/.test(file)) return []
  const dir = pkgs.dirOf(file)
  if (!dir) return []
  const stem = moduleStem(file)
  const relSrc = stem.slice(`packages/${dir}/src/`.length)
  const pkgJson = JSON.stringify(pkgs.byDir.get(dir)?.json ?? {})
  if (pkgJson.includes(`src/${relSrc}`) || pkgJson.includes(`dist/${relSrc}`)) return []
  const sf = view.source(file, true)
  const imported = new Map<string, string>()
  const out: Finding[] = []
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && !st.importClause?.isTypeOnly && ts.isStringLiteralLike(st.moduleSpecifier)) {
      const spec = st.moduleSpecifier.text
      const clause = st.importClause
      if (clause?.name) imported.set(clause.name.text, spec)
      if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings))
        imported.set(clause.namedBindings.name.text, spec)
      if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const el of clause.namedBindings.elements) if (!el.isTypeOnly) imported.set(el.name.text, spec)
      }
      continue
    }
    if (ts.isVariableStatement(st) && st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of st.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
        if (ts.isIdentifier(decl.initializer)) {
          const src = imported.get(decl.initializer.text)
          if (src)
            out.push({
              rule: "no-redundant-export",
              file,
              line: lineOf(decl),
              identity: `${file} -> ${src}:${decl.name.text}`,
              value: 1,
            })
        }
        if (ts.isPropertyAccessExpression(decl.initializer) && ts.isIdentifier(decl.initializer.expression)) {
          const src = imported.get(decl.initializer.expression.text)
          if (src)
            out.push({
              rule: "no-redundant-export",
              file,
              line: lineOf(decl),
              identity: `${file} -> ${src}:${decl.initializer.name.text}:${decl.name.text}`,
              value: 1,
            })
        }
      }
      continue
    }
    if (!ts.isExportDeclaration(st) || st.isTypeOnly) continue
    if (st.exportClause && ts.isNamedExports(st.exportClause) && st.exportClause.elements.every((el) => el.isTypeOnly))
      continue
    if (st.moduleSpecifier && ts.isStringLiteralLike(st.moduleSpecifier)) {
      const spec = st.moduleSpecifier.text
      const relative = relativeImport(file, spec)
      if (relative && moduleStem(relative) === stem) continue
      if (st.exportClause && ts.isNamedExports(st.exportClause)) {
        for (const el of st.exportClause.elements) {
          if (el.isTypeOnly) continue
          out.push({
            rule: "no-redundant-export",
            file,
            line: lineOf(el),
            identity: `${file} -> ${spec}:${el.name.text}`,
            value: 1,
          })
        }
        continue
      }
      out.push({
        rule: "no-redundant-export",
        file,
        line: lineOf(st),
        identity: `${file} -> ${spec}:${st.exportClause?.getText(sf) ?? "*"}`,
        value: 1,
      })
      continue
    }
    if (st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) {
        if (el.isTypeOnly) continue
        const local = (el.propertyName ?? el.name).text
        const src = imported.get(local)
        if (src)
          out.push({
            rule: "no-redundant-export",
            file,
            line: lineOf(el),
            identity: `${file} -> ${src}:${el.name.text}`,
            value: 1,
          })
      }
    }
  }
  return out
}

export function opencodeLayer(file: string, imports: Edge[]): Finding[] {
  if (!isSrcFile(file) || !file.startsWith("packages/opencode/src/")) return []
  const rel = file.slice("packages/opencode/src/".length)
  const isBackend = /^(server|session|permission|tool|provider|cli\/kettu)\//.test(rel)
  const isCore = /^(session|provider|permission|tool)\//.test(rel)
  const isCli = rel.startsWith("cli/cmd/") && !/^cli\/cmd\/(tui|debug)(\/|\.|$)/.test(rel)
  if (!isBackend && !isCore && !isCli) return []
  const out: Finding[] = []
  for (const ref of imports) {
    if (ref.type) continue
    const resolved = ref.target ?? ref.relative
    const internal = resolved?.startsWith("packages/opencode/src/")
      ? resolved.slice("packages/opencode/src/".length)
      : ref.spec.startsWith("@/")
        ? ref.spec.slice(2)
        : undefined
    const clean = internal === undefined ? undefined : moduleStem(internal).replace(/\/+$/, "")
    const toTui =
      ref.spec === "@opencode-ai/tui" ||
      ref.spec.startsWith("@opencode-ai/tui/") ||
      resolved?.startsWith("packages/tui/")
    const toPluginSubpath = !!clean && clean.startsWith("plugin/") && clean !== "plugin/index"
    const toInternalBus = clean === "bus/global" || clean === "session/run-state"
    if ((isBackend && toTui) || (isCore && toPluginSubpath) || (isCli && toInternalBus))
      out.push({
        rule: "opencode-layer",
        file,
        line: ref.line,
        identity: `${file} -> ${ref.target ?? ref.spec}`,
        value: 1,
      })
  }
  return out
}

export async function workflowFindings(snapshot: Snapshot, only?: string[]) {
  const findings: Finding[] = []
  if (only && !only.some((file) => file.startsWith(".github/workflows/"))) return findings
  const pattern = ".github/workflows/*.{yml,yaml}"
  const files = (await matchingFiles(snapshot, pattern)).filter((file) => !only || only.includes(file))
  const texts = await loadTexts(snapshot, files)
  for (const file of files) {
    const text = texts.get(file)
    if (text === undefined) continue
    for (const [rule, pattern] of [
      ["ci-soft", /^\s*continue-on-error:\s*true/gm],
      ["ci-timeout", /--timeout[ =]\d+/g],
    ] as const)
      for (const match of text.matchAll(pattern))
        findings.push({ rule, file, line: lineAt(text, match.index), identity: match[0].trim(), value: 1 })
  }
  return findings
}
