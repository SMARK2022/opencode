#!/usr/bin/env bun
// 类型分析读取同一源码快照，外部依赖复用已安装版本。
// 用法: bun unneeded-guards.ts <repo> <snapshot> <tsconfig.json> <file...>
// 只检查传入的文件（通常是本次改动的文件），但用完整的 program 做类型推断。
import { packageProgram } from "./analysis/project"
import { semantic } from "./rules/semantic"

const [dir, root, tsconfig, ...files] = process.argv.slice(2)
const input: string[] = files[0] === "--stdin" ? await Bun.stdin.json() : files
const { sources, checker } = packageProgram(
  dir,
  root,
  tsconfig,
  input,
)
const findings = sources.flatMap(({ source, file }) => semantic(checker, source, file))
console.log(JSON.stringify(findings))
