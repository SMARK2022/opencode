import { test } from "bun:test"

test.each(["coverage", "auth", "effect"])("%s", async (mode) => {
  await import("@opentui/solid/preload")
  const { run } = await import("../../packages/opencode/test/server/httpapi-exercise")
  await run(["--mode", mode, "--fail-on-missing", "--fail-on-skip"])
}, 30 * 60 * 1000)
