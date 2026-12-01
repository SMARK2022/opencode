const { run } = await import("../test/server/httpapi-exercise/index")
await run(Bun.argv.slice(2)).then(
  () => process.exit(0),
  () => process.exit(1),
)
