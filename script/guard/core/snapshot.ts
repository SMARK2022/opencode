import path from "node:path"
import os from "node:os"
import { existsSync, readFileSync } from "node:fs"
import { cp, mkdir, mkdtemp, readdir, realpath, rm, symlink } from "node:fs/promises"
import { Glob } from "bun"
import type { CheckScope } from "./scope"

// Windows 上 Glob 与 path.* 返回反斜杠；规则一律按正斜杠书写，所有相对路径先经过这里。
export const posix = (p: string) => p.replaceAll("\\", "/")
export const pjoin = (...parts: string[]) => path.posix.normalize(path.posix.join(...parts.map(posix)))

export function git(repo: string, ...args: string[]) {
  const p = Bun.spawnSync(["git", "-C", repo, ...args], { stdout: "pipe", stderr: "pipe" })
  return { ok: p.exitCode === 0, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() }
}

export function gitPath(repo: string, ...parts: string[]) {
  const result = git(repo, "rev-parse", "--git-path", path.join(...parts))
  if (!result.ok) throw new Error(`Git 工作区路径读取失败：${result.err}`)
  return path.resolve(repo, result.out)
}

// gh 不加 -R 时会优先选 upstream 远端（fork 里它指向官方仓库）；门禁调用 gh 一律指定 origin 对应的仓库
export function originRepo(repo: string) {
  return git(repo, "remote", "get-url", "origin").out.match(/github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/)?.[1]
}

export function flag(args: string[], name: string) {
  const i = args.indexOf(name)
  return i === -1 ? undefined : args[i + 1]
}

const IGNORED_DIR = /(^|\/)(node_modules|dist|\.build|\.sst|\.turbo|generated|generated-effect|\.git)(\/|$)/

export async function listFiles(root: string, pattern: string) {
  const out: string[] = []
  for await (const f of new Glob(pattern).scan({ cwd: root, dot: false })) {
    const rel = posix(f)
    if (!IGNORED_DIR.test(rel)) out.push(rel)
  }
  return out.sort()
}

export type DependencyFields = {
  dependencies?: object
  optionalDependencies?: object
  peerDependencies?: object
  devDependencies?: object
}

export function loadLock(repo: string) {
  type Lock = {
    patchedDependencies: Record<string, string>
    packages: Record<string, [string, ...unknown[]]>
    workspaces: Record<string, DependencyFields & { name: string }>
  }
  const lock = Bun.JSONC.parse(readFileSync(path.join(repo, "bun.lock"), "utf8")) as Lock
  return lock
}

type Pkg = {
  name: string
  dir: string
  json: DependencyFields & { name: string; exports?: unknown; scripts?: { test?: string; typecheck?: string } }
}

// 包目录 → 包信息；嵌套包（console/app、sdk/js）按最长前缀归属
export async function loadPackages(root: string) {
  const byDir = new Map<string, Pkg>()
  const byName = new Map<string, Pkg>()
  for (const rel of await listFiles(root, "packages/**/package.json")) {
    const json: Pkg["json"] = await Bun.file(path.join(root, rel)).json()
    if (!json?.name) continue
    const dir = path.posix.dirname(rel).replace(/^packages\//, "")
    const pkg = { name: json.name, dir, json }
    byDir.set(dir, pkg)
    byName.set(pkg.name, pkg)
  }
  const dirs = [...byDir.keys()].sort((a, b) => b.length - a.length)
  const dirOf = (file: string) => dirs.find((d) => file.startsWith(`packages/${d}/`))
  return { byDir, byName, dirOf }
}

// 把 git index（即将提交的内容）导出到临时目录；检查对象与提交内容逐字节一致。
// 完整快照保留未改动的消费者，供别名解析、传递依赖和循环检查使用。
export async function exportIndex(repo: string) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-index-"))
  const cleanup = () => rm(dir, { recursive: true, force: true })
  try {
    const conflicts = git(repo, "ls-files", "--unmerged")
    if (!conflicts.ok || conflicts.out) throw new Error(`Git 暂存区包含未解决冲突：${conflicts.err || conflicts.out}`)
    const r = git(repo, "checkout-index", "-a", "-f", `--prefix=${posix(dir)}/`)
    if (!r.ok) throw new Error(`git checkout-index 失败：${r.err}`)
    return { dir, cleanup }
  } catch (error) {
    await cleanup()
    throw error
  }
}

export function commitSources(repo: string, ref: string) {
  const tree = git(repo, "ls-tree", "-r", "-z", ref)
  if (!tree.ok) throw new Error(`git ls-tree ${ref} 失败：${tree.err}`)
  const objects = new Map(
    tree.out
      .split("\0")
      .filter(Boolean)
      .flatMap((entry) => {
        const at = entry.indexOf("\t")
        const metadata = entry.slice(0, at).split(" ")
        return metadata[1] === "blob" ? [[entry.slice(at + 1), metadata[2]] as const] : []
      }),
  )
  const sources = new Map<string, string>()
  return {
    files: [...objects.keys()].filter((file) => !IGNORED_DIR.test(file)),
    read(files: string[]) {
      const pending = [...new Set(files)].filter((file) => objects.has(file) && !sources.has(file))
      if (!pending.length) return sources
      const result = Bun.spawnSync(["git", "-C", repo, "cat-file", "--batch"], {
        stdin: Buffer.from(pending.map((file) => objects.get(file)).join("\n") + "\n"),
        stdout: "pipe",
        stderr: "pipe",
      })
      if (result.exitCode !== 0) throw new Error(`git cat-file 失败：${result.stderr.toString()}`)
      let offset = 0
      for (const file of pending) {
        const end = result.stdout.indexOf(10, offset)
        const size = Number(result.stdout.subarray(offset, end).toString().split(" ")[2])
        // Git 的长度按字节计算，源码可能包含多字节字符。
        sources.set(file, result.stdout.subarray(end + 1, end + 1 + size).toString())
        offset = end + size + 2
      }
      return sources
    },
  }
}

// 把某个提交的树导出到临时目录（pre-push 检查 HEAD，而不是可能混有其他 Agent 改动的工作区）
export async function exportCommit(repo: string, ref: string, paths: string[] = []) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "guard-commit-"))
  const cleanup = () => rm(dir, { recursive: true, force: true })
  try {
    const archive = Bun.spawnSync(["git", "-C", repo, "archive", "--format=tar", ref, ...paths], {
      stdout: "pipe",
      stderr: "pipe",
    })
    if (archive.exitCode !== 0) throw new Error(`git archive ${ref} 失败：${archive.stderr.toString()}`)
    const tarArgs = ["tar", "-x"]
    if (process.platform === "win32") {
      const version = Bun.spawnSync(["tar", "--version"]).stdout.toString()
      if (version.startsWith("bsdtar ")) tarArgs.push("--options", "hdrcharset=UTF-8")
    }
    const tar = Bun.spawnSync([...tarArgs, "-C", dir], { stdin: archive.stdout, stderr: "pipe" })
    if (tar.exitCode !== 0) throw new Error(`tar 解包失败：${tar.stderr.toString()}`)
    return { dir, cleanup }
  } catch (error) {
    await cleanup()
    throw error
  }
}

export type Snapshot = {
  root: string
  reference?: string
  sha?: string
  commit?: ReturnType<typeof commitSources>
}

export async function withSnapshots<T>(
  scope: CheckScope,
  inspect: (current: Snapshot, prior?: Snapshot) => Promise<T>,
) {
  const { repo, feedback, staged, commitRef, since, only, inventory } = scope
  if (feedback && (staged || commitRef || since || !only)) throw new Error("--syntax-only 仅用于 --files 编辑反馈")
  for (const ref of [since, commitRef].filter((ref): ref is string => !!ref)) {
    const result = git(repo, "rev-parse", "--verify", `${ref}^{commit}`)
    if (!result.ok) throw new Error(`比较引用无效：${ref}：${result.err}`)
  }
  const snap = staged ? await exportIndex(repo) : commitRef ? await exportCommit(repo, commitRef) : undefined
  const root = snap?.dir ?? repo
  try {
    const base = since ?? (commitRef ? `${commitRef}^` : "HEAD")
    const reference =
      !inventory && git(repo, "rev-parse", "--verify", "--quiet", `${base}^{commit}`).ok ? base : undefined
    const previous = reference && !feedback ? await exportCommit(repo, reference) : undefined
    try {
      const prior = reference
        ? { root: previous?.dir ?? repo, reference, commit: previous ? undefined : commitSources(repo, reference) }
        : undefined
      const sha = commitRef ? git(repo, "rev-parse", commitRef).out : undefined
      return await inspect({ root, reference: commitRef, sha }, prior)
    } finally {
      await previous?.cleanup()
    }
  } finally {
    await snap?.cleanup()
  }
}

export async function loadTexts(snapshot: Snapshot, paths: string[]) {
  if (snapshot.commit) return snapshot.commit.read(paths)
  return new Map(
    await Promise.all(
      paths.map(async (file) => [file, await Bun.file(path.join(snapshot.root, file)).text()] as const),
    ),
  )
}

export async function matchingFiles(snapshot: Snapshot, pattern: string) {
  if (!snapshot.commit) return listFiles(snapshot.root, pattern)
  const glob = new Glob(pattern)
  return snapshot.commit.files.filter((file) => glob.match(file))
}

export function readSource(snapshot: Snapshot, file: string) {
  return snapshot.commit ? snapshot.commit.read([file]).get(file) : readFileSync(path.join(snapshot.root, file), "utf8")
}

export async function prepareLint(repo: string, snapshot: Snapshot, scope?: string[]) {
  const { root, reference } = snapshot
  if (scope?.length === 0) return []
  if (root !== repo) await submodules(repo, root, reference)
  const paths = scope?.filter((file) => existsSync(path.join(root, file)))
  if (root !== repo && paths?.length !== 0) await dependencies(await realpath(repo), root)
  return paths
}

async function submodules(repo: string, root: string, reference?: string) {
  const links = reference ? git(repo, "ls-tree", "-r", "-z", reference) : git(repo, "ls-files", "--stage", "-z")
  if (!links.ok) throw new Error(links.err)
  for (const entry of links.out.split("\0").filter((entry) => entry.startsWith("160000 "))) {
    const offset = entry.indexOf("\t")
    const file = entry.slice(offset + 1)
    const subrepo = path.join(repo, file)
    if (!existsSync(path.join(subrepo, ".git"))) continue
    const snapshot = await exportCommit(subrepo, entry.slice(0, offset).split(" ")[reference ? 2 : 1])
    try {
      await cp(snapshot.dir, path.join(root, file), { recursive: true })
    } finally {
      await snapshot.cleanup()
    }
  }
}

async function dependencies(repo: string, root: string) {
  const manifests = await Array.fromAsync(new Bun.Glob("**/package.json").scan({ cwd: root, dot: true }))
  const project = async (source: string, target: string) => {
    if (!existsSync(source)) return
    await mkdir(target, { recursive: true })
    const link = async (from: string, to: string) => {
      const actual = await realpath(from)
      const relative = posix(path.relative(repo, actual))
      const external =
        relative === ".." ||
        relative.startsWith("../") ||
        path.isAbsolute(relative) ||
        relative.split("/").includes("node_modules")
      await symlink(
        external ? actual : path.join(root, relative),
        to,
        process.platform === "win32" ? "junction" : "dir",
      )
    }
    for (const item of await readdir(source, { withFileTypes: true })) {
      if (item.name.startsWith(".")) continue
      const from = path.join(source, item.name)
      const to = path.join(target, item.name)
      if (item.name.startsWith("@")) {
        await mkdir(to, { recursive: true })
        for (const name of await readdir(from)) await link(path.join(from, name), path.join(to, name))
        continue
      }
      await link(from, to)
    }
  }
  for (const dir of new Set([".", ...manifests.map((manifest) => path.dirname(manifest))]))
    await project(path.join(repo, dir, "node_modules"), path.join(root, dir, "node_modules"))
}

export function addedLines(repo: string, base: string) {
  const out = new Map<string, Set<number>>()
  let file = ""
  for (const l of git(repo, "diff", "-U0", base, "--").out.split("\n")) {
    if (l.startsWith("+++ ")) file = l.slice(6)
    const m = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/)
    if (m && file) {
      const set = out.get(file) ?? out.set(file, new Set()).get(file)!
      for (let i = 0; i < Number(m[2] ?? 1); i++) set.add(Number(m[1]) + i)
    }
  }
  return out
}

// 一次“改动”：暂存区、范围内的一个提交，或工作区里的一组文件
export type Change = {
  label: string
  message?: string
  rows: Row[]
  read: (file: string) => string | undefined
}
export type Row = { file: string; old: string; net: number; added: number; deleted: number; index: number }
// 读取改动后的树：暂存区（:path）、某个提交（sha:path）或工作区
export type Tree = { read: (file: string) => string | undefined; grep: (word: string) => string[] }
export const lineCount = (text: string | undefined) => (text === undefined ? 0 : text.split("\n").length)
const grepOut = (out: string, prefix = "") =>
  out
    .split("\n")
    .filter(Boolean)
    .map((l) => posix(prefix && l.startsWith(prefix) ? l.slice(prefix.length) : l))

function showRaw(repo: string, spec: string) {
  const res = Bun.spawnSync(["git", "-C", repo, "show", spec], { stdout: "pipe", stderr: "pipe" })
  return res.exitCode === 0 ? res.stdout.toString() : undefined
}

// `git diff --numstat -z -M`：重命名记为一行（旧路径、新路径），否则改名会被算成整文件新增
function parseNumstat(out: string) {
  const rows: Row[] = []
  const t = out.split("\0")
  for (let i = 0, index = 0; i < t.length; i++, index++) {
    if (!t[i]) continue
    const [add, del, ...name] = t[i].split("\t")
    const file = name.join("\t")
    const old = file || t[++i]
    const target = file || t[++i]
    if (add === "-" || !target) continue
    rows.push({
      file: posix(target),
      old,
      net: Number(add) - Number(del),
      added: Number(add),
      deleted: Number(del),
      index,
    })
  }
  return rows
}

export function parseHunks(parts: string[]) {
  const additions: { text: string; line: number }[] = []
  const deletions: string[] = []
  for (const part of parts) {
    for (const hunk of part.split(/\r?\n(?=@@ )/).slice(1)) {
      const hunkLines = hunk.split(/\r?\n/)
      const match = hunkLines[0].match(/^@@ -\d+(?:,\d+)? \+(\d+)/)
      let lineNo = match ? Number(match[1]) : 1
      for (const line of hunkLines.slice(1)) {
        if (line.startsWith("+")) additions.push({ text: line.slice(1), line: lineNo++ })
        if (line.startsWith("-")) deletions.push(line.slice(1))
      }
    }
  }
  return { additions, deletions }
}

function readDiff(repo: string, base: string, commit?: string) {
  const diff = Bun.spawnSync([
    "git",
    "-C",
    repo,
    "diff",
    "-M",
    "--numstat",
    "-z",
    "--patch",
    "-U0",
    "--no-color",
    "--no-ext-diff",
    "--no-textconv",
    "--submodule=short",
    ...(commit ? [base, commit] : ["--cached", base]),
  ])
  if (diff.exitCode !== 0) throw new Error(diff.stderr.toString())
  const raw = diff.stdout.toString()
  const boundary = raw.indexOf("\0\0")
  const rows = parseNumstat(raw.slice(0, boundary))
  // 类型切换时 Git 为同一条统计输出删除、新增两段补丁。用完整文件头归并，路径仍取自 -z。
  const parts = raw.slice(boundary + 2).split(/\r?\n(?=diff --git )/)
  const groups = [...Map.groupBy(parts, (part) => part.slice(0, part.indexOf("\n"))).values()]
  const previous = (targets: Row[]) => commitSources(repo, base).read(targets.map((row) => row.old))
  return { rows, groups, previous, commit }
}

export function stagedDiff(repo: string, message: string) {
  const head = git(repo, "rev-parse", "--verify", "--quiet", "HEAD").ok
    ? "HEAD"
    : "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
  const tree: Tree = {
    read: (f) => showRaw(repo, `:${f}`),
    grep: (w) => grepOut(git(repo, "grep", "--cached", "-l", "-F", "-e", w, "--", "packages").out),
  }
  const added = grepOut(git(repo, "diff", "--cached", "--name-only", "-M", "--diff-filter=A", head).out)
  return { tree, added, changes: [{ ...readDiff(repo, head), label: "暂存区", message, read: tree.read }] }
}

export function rangeDiff(repo: string, since: string, sha: string, merges = false) {
  function* changes() {
    for (const c of git(
      repo,
      "rev-list",
      ...(merges ? [] : ["--no-merges"]),
      "--reverse",
      `${since}..${sha}`,
    )
      .out.split("\n")
      .filter(Boolean)) {
      const parent = git(repo, "rev-parse", "--verify", "--quiet", `${c}^`).ok
        ? `${c}^`
        : "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
      const subject = git(repo, "log", "-1", "--format=%s", c).out
      const read = (f: string) => showRaw(repo, `${c}:${f}`)
      yield {
        label: `${c.slice(0, 8)} ${subject.slice(0, 50)}`,
        message: git(repo, "log", "-1", "--format=%B", c).out,
        ...readDiff(repo, parent, c),
        commit: c,
        read,
      }
    }
  }
  const tree: Tree = {
    read: (f) => showRaw(repo, `${sha}:${f}`),
    grep: (w) => grepOut(git(repo, "grep", "-l", "-F", "-e", w, sha, "--", "packages").out, `${sha}:`),
  }
  const added = grepOut(git(repo, "diff", "--name-only", "-M", "--diff-filter=A", since, sha).out)
  return { tree, added, changes: changes() }
}

export function worktreeDiff(repo: string, files: string[]) {
  const read = (f: string) => (existsSync(path.join(repo, f)) ? readFileSync(path.join(repo, f), "utf8") : undefined)
  const untracked = new Set(grepOut(git(repo, "ls-files", "--others", "--exclude-standard", "--", ...files).out))
  const numstat =
    git(repo, "diff", "--numstat", "-z", "-M", "HEAD", "--", ...files).out +
    [...untracked].map((f) => `${lineCount(read(f))}\t0\t${f}\0`).join("")
  const rows = parseNumstat(numstat)
  const added = [
    ...untracked,
    ...grepOut(git(repo, "diff", "--name-only", "-M", "--diff-filter=A", "HEAD", "--", ...files).out),
  ]
  const tree: Tree = {
    read,
    grep: (w) => grepOut(git(repo, "grep", "--untracked", "-l", "-F", "-e", w, "--", "packages").out),
  }
  return { tree, added, changes: [{ label: "本会话改动", rows, read }] }
}

export function changedPaths(repo: string, staged: boolean, since?: string, commitRef?: string) {
  if (staged && git(repo, "rev-parse", "--verify", "--quiet", "HEAD").ok)
    return pathList(diffPaths(repo, "HEAD", undefined, true).out)
  return since ? pathList(diffPaths(repo, since, commitRef).out) : undefined
}

export function stagedPaths(repo: string) {
  return pathList(git(repo, "diff", "--cached", "--name-only", "--no-renames", "-z").out)
}

export type PatchChange = Change & ReturnType<typeof readDiff>

export function planLength(text: string) {
  const lines = text.length ? text.replace(/\r?\n$/, "").split(/\r?\n/).length : 0
  const chars = Array.from(text.replace(/\r?\n/g, "")).length
  return { lines, chars }
}

export function patchNet(text: string) {
  return text
    .split(/\r?\n/)
    .reduce(
      (sum, line) =>
        line.startsWith("+") && !line.startsWith("+++")
          ? sum + 1
          : line.startsWith("-") && !line.startsWith("---")
            ? sum - 1
            : sum,
      0,
    )
}

export function readGit(repo: string, ...args: string[]) {
  const result = git(repo, ...args)
  if (!result.ok) throw new Error("git " + args[0] + " 失败：" + result.err)
  return result.out
}

export function diffPaths(repo: string, base: string, head?: string, staged = false) {
  return git(
    repo,
    "diff",
    "--name-only",
    "-z",
    "--no-renames",
    ...(staged ? ["--cached"] : []),
    base,
    ...(head ? [head] : []),
  )
}

export const pathList = (out: string) => out.split("\0").map(posix).filter(Boolean)

export function worktreeChanges(repo: string, base: string) {
  return new Set([
    ...pathList(readGit(repo, "diff", "--name-only", "-z", "--no-renames", base, "--")),
    ...pathList(readGit(repo, "ls-files", "-z", "--others", "--exclude-standard")),
  ])
}

export function affectedPaths(repo: string, base: string) {
  const range = readGit(repo, "diff", "--name-only", "-z", "--no-renames", base, "HEAD")
  return [...new Set([...pathList(range), ...worktreeChanges(repo, "HEAD")])]
}

export function previousRanges(repo: string, base: string, file: string) {
  return readGit(repo, "diff", "--no-ext-diff", "--no-textconv", "--no-renames", "--unified=0", base, "--", file)
    .split("\n")
    .flatMap((line) => {
      const match = line.match(/^@@ -(\d+)(?:,(\d+))? \+/)
      if (!match) return []
      const start = Number(match[1])
      const length = match[2] === undefined ? 1 : Number(match[2])
      return [[Math.max(1, start - 1), start + Math.max(length, 1)]]
    })
}

export function pendingPaths(repo: string) {
  // 不经过 git()：它会裁掉首行行首的空格，而那是状态列的一部分
  const status = Bun.spawnSync([
    "git",
    "-C",
    repo,
    "status",
    "--porcelain",
    "-z",
    "--no-renames",
    "--untracked-files=all",
  ])
  if (status.exitCode !== 0) throw new Error(`无法检查测试工作区：${status.stderr.toString()}`)
  return status.stdout
    .toString()
    .split("\0")
    .filter(Boolean)
    .map((entry) => posix(entry.slice(3)))
}
