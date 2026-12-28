import path from "node:path"
import { posix } from "../core/snapshot"
import { identifyDiagnostic, type Finding } from "../core/identity"
import type { SourceView } from "../analysis/source"

export function lint(view: SourceView, files?: string[]): Finding[] {
  if (files?.length === 0) return []
  const root = view.snapshot.root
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
      path.resolve(import.meta.dir, "../../../.oxlintrc.json"),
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
        GOMAXPROCS: "4",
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
    const source = view.source(file)
    const bytes = Buffer.from(source.text)
    for (const diagnostic of entries) {
      const span = diagnostic.labels[0].span
      // Oxlint 的定位单位是 UTF-8 字节，TypeScript 使用 UTF-16 下标。
      const start = bytes.subarray(0, span.offset).toString().length
      const length = bytes.subarray(span.offset, span.offset + span.length).toString().length
      findings.push({
        rule: `lint/${diagnostic.code ?? "parser"}`,
        file,
        value: 1,
        ...identifyDiagnostic(source, start, length),
      })
    }
  }
  return findings
}
