#!/usr/bin/env bun
// 类型分析读取同一源码快照，外部依赖复用已安装版本。
// 用法: bun unneeded-guards.ts <repo> <snapshot> <tsconfig.json> <file...>
// 只检查传入的文件（通常是本次改动的文件），但用完整的 program 做类型推断。
import path from "node:path"
import { realpathSync } from "node:fs"
import { ts, posix } from "./lib"
import { semantic } from "./semantic"

const [dir, root, tsconfig, ...files] = process.argv.slice(2)
const repo = realpathSync(dir)
// 只解析仓库根目录，目标文件可能仅存在于快照中。
const resolve = (file: string) => path.resolve(repo, path.relative(dir, file))
const input: string[] = files[0] === "--stdin" ? await Bun.stdin.json() : files
const targets = input.map(resolve)
const view = (file: string) => {
  const rel = posix(path.relative(repo, ts.sys.realpath?.(file) ?? file))
  return rel === ".." || rel.startsWith("../") || path.isAbsolute(rel) || rel.split("/").includes("node_modules")
    ? file
    : path.join(root, rel)
}
const system = {
  ...ts.sys,
  readFile: (file: string) => ts.sys.readFile(view(file)),
  fileExists: (file: string) => ts.sys.fileExists(view(file)),
  directoryExists: (file: string) => ts.sys.directoryExists(view(file)),
  readDirectory: (...[file, ...options]: Parameters<typeof ts.sys.readDirectory>) =>
    ts.sys.readDirectory(view(file), ...options).map((entry) => path.resolve(file, path.relative(view(file), entry))),
}
const diagnostic = (error: import("typescript").Diagnostic): never => {
  throw new Error(ts.flattenDiagnosticMessageText(error.messageText, " "))
}
const cfg = ts.getParsedCommandLineOfConfigFile(
  resolve(tsconfig),
  {},
  { ...system, onUnRecoverableConfigFileDiagnostic: diagnostic },
)
if (!cfg) throw new Error(`无法解析配置：${tsconfig}`)
for (const error of cfg.errors) if (error.code !== 18003) diagnostic(error)
const host = Object.assign(ts.createCompilerHost(cfg.options), {
  readFile: system.readFile,
  fileExists: system.fileExists,
  directoryExists: system.directoryExists,
  readDirectory: system.readDirectory,
})
const program = ts.createProgram({
  rootNames: [...targets, ...cfg.fileNames.filter((file) => file.endsWith(".d.ts"))],
  options: { ...cfg.options, noEmit: true },
  host,
})
const findings = targets.flatMap((file) => {
  const sf = program.getSourceFile(file)
  if (!sf) throw new Error(`未载入源码：${file}`)
  for (const error of program.getSyntacticDiagnostics(sf)) diagnostic(error)
  return semantic(program, sf, posix(path.relative(repo, file)))
})

console.log(JSON.stringify(findings))
