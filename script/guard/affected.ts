#!/usr/bin/env bun
import path from "node:path"
import { moduleGraph } from "./analysis/graph"
import { sourceView } from "./analysis/source"
import { MAIN_BRANCH } from "./core/policy"
import {
  flag,
  posix,
  readGit,
  affectedPaths,
} from "./core/snapshot"
import { affectedTests } from "./testing/affected"

export async function planAffected(repo: string, changed: string[]) {
  const view = await sourceView({ root: repo }, undefined, true)
  return affectedTests(view, moduleGraph(view, repo), changed)
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const repo = path.resolve(args[0] && !args[0].startsWith("--") ? args[0] : ".")
  const explicit = flag(args, "--files")
  const changed =
    explicit !== undefined
      ? explicit.split(",").map(posix).filter(Boolean)
      : affectedPaths(
          repo,
          flag(args, "--base") ?? readGit(repo, "merge-base", `origin/${MAIN_BRANCH}`, "HEAD"),
        )
  const result = await planAffected(repo, changed)
  const out = flag(args, "--json")
  if (out) await Bun.write(out, JSON.stringify(result, null, 1))
  for (const plan of result.plan)
    console.log(plan.mode.padEnd(5) + " " + plan.pkg + " · " + plan.tests.length + " 个文件（" + plan.reason + "）")
  console.log("always: " + result.always.length + " 个文件；改动：" + result.changed + " 个文件")
}
