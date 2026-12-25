// Kettu 只管理此进程和回环监听，共享 daemon 仍由 OpenCode 管理。
import { NetworkProxy } from "@opencode-ai/core/network-proxy"
import { createOpencodeClient } from "@opencode-ai/sdk/v2"
import path from "node:path"
import { z } from "zod"
import { ServerAuth } from "../src/server/auth"
import { adapterVersion, errorResponse, handler } from "@/cli/kettu/server"

const args = process.argv.slice(2)
if (args[0] === "--version" || args[0] === "-v") {
  console.log(adapterVersion)
  process.exit(0)
}

const cli = Bun.which("opencode", { cwd: path.dirname(process.execPath) })
if (!cli) throw new Error("OpenCode is missing from PATH")
const serving = args[0] === "serve" && args.includes("--stdio")
const records = args[0] === "api" && args[1] === "get" && args[2]?.startsWith("/api/session/")
if (!serving && !records) {
  process.exit(Bun.spawnSync([cli, ...args], { stdio: ["inherit", "inherit", "inherit"] }).exitCode)
}

const password = process.env.OPENCODE_PASSWORD
delete process.env.OPENCODE_PASSWORD
if (serving && !password) throw new Error("Kettu must supply OPENCODE_PASSWORD")
const start = Bun.spawnSync([cli, "daemon", "start", "--json", "--launcher-pid", String(process.pid)], {
  stderr: "inherit",
  // 显式传递消费后的环境，避免启动器继承原始客户端口令。
  env: process.env,
})
if (!start.success) process.exit(start.exitCode)
const daemon = z
  .object({
    running: z.literal(true),
    responsive: z.literal(true),
    url: z.string().regex(/^http:\/\/127\.0\.0\.1:\d+$/),
  })
  .parse(JSON.parse(start.stdout.toString()))
process.env.NO_PROXY = process.env.no_proxy = NetworkProxy.noProxyString([
  process.env.NO_PROXY ?? "",
  process.env.no_proxy ?? "",
])
const sdk = createOpencodeClient({ baseUrl: daemon.url, headers: ServerAuth.headers() })
const authorization = `Basic ${Buffer.from(`opencode:${password ?? ""}`).toString("base64")}`
const dispatch = handler(sdk, authorization)
if (records) {
  const result = await dispatch(new Request(`http://127.0.0.1${args[2]}`, { headers: { authorization } })).catch(
    errorResponse,
  )
  console.log(await result.text())
  process.exit(result.ok ? 0 : 1)
}

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  idleTimeout: 0,
  fetch: dispatch,
  error: errorResponse,
})
console.log(JSON.stringify({ url: `http://127.0.0.1:${server.port}` }))
process.stdin.resume()
process.stdin.once("end", () => void server.stop(true))
