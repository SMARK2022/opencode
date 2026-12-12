import path from "node:path"
import { existsSync } from "node:fs"
import { cp, mkdir, readdir, realpath, symlink } from "node:fs/promises"
import { exportCommit, git, posix, ts } from "./lib"
import { identify, type Finding } from "./identity"

export async function lint(repo: string, root: string, scope?: string[], ref?: string): Promise<Finding[]> {
  if (scope?.length === 0) return []
  if (root !== repo) await submodules(repo, root, ref)
  const files = scope?.filter((file) => existsSync(path.join(root, file)))
  if (files?.length === 0) return []
  if (root !== repo) await dependencies(await realpath(repo), root)

  const paths = [path.dirname(require.resolve(process.env.GUARD_TYPESCRIPT ?? "typescript"))]
  const resolve = (name: string) => require.resolve(name, { paths })
  const tool = resolve("oxlint/package.json")
  const { z }: typeof import("zod") = require(resolve("zod"))
  const proc = Bun.spawnSync(
    [
      // Oxlint 依赖 Node 的阻塞写入，Bun 下大份 JSON 会被管道截断。
      "node",
      path.join(path.dirname(tool), "bin/oxlint"),
      "--config",
      path.resolve(import.meta.dir, "../../.oxlintrc.json"),
      "--format",
      "json",
      "--deny-warnings",
      "--disable-nested-config",
      "--no-error-on-unmatched-pattern",
      ...(files ? ["--", ...files] : []),
    ],
    {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: {
        ...process.env,
        // 单个类型检查器保证相同源码的诊断可重复。
        GOMAXPROCS: "1",
        OXLINT_TSGOLINT_PATH: resolve(
          `@oxlint-tsgolint/${process.platform}-${process.arch}/tsgolint${process.platform === "win32" ? ".exe" : ""}`,
        ),
      },
    },
  )
  if (proc.exitCode !== 0 && proc.exitCode !== 1) throw new Error(proc.stderr.toString() || "lint 执行失败")
  const diagnostics = z
    .array(
      z.object({
        code: z.string().optional(),
        filename: z.string(),
        labels: z.array(z.object({ span: z.object({ offset: z.number(), length: z.number() }) })).min(1),
      }),
    )
    .parse(JSON.parse(proc.stdout.toString()).diagnostics)
  if (proc.exitCode === 1 && !diagnostics.length) throw new Error(proc.stderr.toString() || "lint 未完成")
  if (diagnostics.some((diagnostic) => diagnostic.code === "typescript(tsconfig-error)"))
    throw new Error(proc.stdout.toString())
  const findings: Finding[] = []
  for (const [filename, entries] of Map.groupBy(diagnostics, (diagnostic) => diagnostic.filename)) {
    const file = posix(path.relative(root, path.resolve(root, filename)))
    const text = await Bun.file(path.join(root, file)).text()
    const bytes = Buffer.from(text)
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    for (const diagnostic of entries) {
      const span = diagnostic.labels[0].span
      // Oxlint 的定位单位是 UTF-8 字节，TypeScript 使用 UTF-16 下标。
      const start = bytes.subarray(0, span.offset).toString().length
      const length = bytes.subarray(span.offset, span.offset + span.length).toString().length
      let match: import("typescript").Node = source
      let anchor: import("typescript").Node = source
      const visit = (node: import("typescript").Node) => {
        if (node.getStart(source) > start || node.end < start + length) return
        match = node
        if (
          ts.isStatement(node) ||
          ts.isVariableDeclaration(node) ||
          ts.isParameter(node) ||
          ts.isPropertyAssignment(node)
        )
          anchor = node
        ts.forEachChild(node, visit)
      }
      visit(source)
      const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, undefined, text.slice(anchor.getStart(), start))
      let ordinal = 0
      while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) ordinal++
      findings.push({
        rule: `lint/${diagnostic.code ?? "parser"}`,
        file,
        value: 1,
        line: source.getLineAndCharacterOfPosition(start).line + 1,
        identity: JSON.stringify([identify(anchor).identity, ordinal, identify(match).identity]),
      })
    }
  }
  return findings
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
