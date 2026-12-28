#!/usr/bin/env bun
import path from "node:path"
import { guardPlan, TEST_FILE } from "./core/scope"
import {
  flag,
  posix,
  listFiles,
} from "./core/snapshot"
import { buildCoverageMap, selectTests } from "./testing/coverage"

if (import.meta.main) {
  const [cmd, pkgArg, ...args] = process.argv.slice(2)
  const pkg = path.resolve(pkgArg ?? ".")
  if (cmd === "packages") {
    const p = guardPlan([])
    for (const name of p.main)
      if (
        (await listFiles(path.resolve("packages", name), "**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}")).some(
          (f) => TEST_FILE.test(f) && p.suite("packages/" + name + "/" + f),
        )
      )
        console.log(name)
  } else if (cmd === "map") {
    const map = await buildCoverageMap(
      pkg,
      flag(args, "--out") ?? "coverage-map.json",
      Number(flag(args, "--jobs") ?? 4),
    )
    const records = Object.values(map.tests)
    console.log(`${map.pkg}: ${records.filter(Boolean).length}/${records.length} 个测试文件有覆盖记录`)
  } else if (cmd === "select") {
    console.log(
      JSON.stringify(
        await selectTests(
          pkg,
          flag(args, "--map") ?? "coverage-map.json",
          flag(args, "--files")?.split(",").map(posix),
        ),
      ),
    )
  } else {
    throw new Error("未知命令：" + cmd + "（可选 map | select）")
  }
}
