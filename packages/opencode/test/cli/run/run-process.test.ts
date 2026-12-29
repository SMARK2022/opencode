// Subprocess integration tests for `opencode run` (non-interactive mode).
// These exercise the real CLI binary against a TestLLMServer running in the
// same process. See `test/lib/cli-process.ts` for the harness — each test uses
// `opencode.run(message, opts?)` to spawn `bun src/index.ts run ...` with
// `OPENCODE_CONFIG_CONTENT` providing the test provider config inline.
import { describe, expect } from "bun:test"
import { Effect } from "effect"
import path from "node:path"
import { reply } from "../../lib/llm-server"
import { ServerLock } from "../../../src/cli/tui/server-lock"
import { spawn } from "@opencode-ai/core/pty/pty.bun"
import { createOpencodeClient } from "@opencode-ai/sdk/v2"
import { Terminal } from "@xterm/headless"
import { awaitWithTimeout, pollWithTimeout } from "../../lib/effect"
import { cliIt } from "../../lib/cli-process"

describe("opencode run (non-interactive subprocess)", () => {
  cliIt.concurrent(
    "reads relative tool paths from the isolated CLI working directory",
    ({ home, llm, opencode }) =>
      Effect.gen(function* () {
        const filename = `working-directory-${crypto.randomUUID()}.txt`
        const content = `isolated-content-${crypto.randomUUID()}`
        yield* Effect.promise(() => Bun.write(path.join(home, filename), content))
        yield* llm.tool("read", { filePath: filename })
        yield* llm.text("finished")

        const result = yield* opencode.run("read the fixture")
        opencode.expectExit(result, 0)
        expect(result.stdout).toBe("finished\n")
        // 最后一句由夹具预置；后续 provider 收到真实文件内容才证明工具读取了正确目录。
        const messages = (yield* llm.inputs)
          .flatMap((input) => Array.isArray(input.messages) ? input.messages : [])
          .filter((message): message is Record<string, unknown> => typeof message === "object" && message !== null)
        expect(messages.some((message) => message.role === "tool" && typeof message.content === "string" && message.content.includes(content))).toBe(true)
      }),
    60_000,
  )

  cliIt.live(
    "double Esc stops background bash and leaves its reminder after the cached conversation",
    ({ home, llm, opencode }) =>
      Effect.gen(function* () {
        const server = yield* opencode.serve()
        const sdk = createOpencodeClient({ baseUrl: server.url, directory: home })
        const strict = { throwOnError: true } as const
        const session = yield* Effect.promise(() => sdk.session.create({
          title: "Pinned",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        }, strict))
        const sessionID = session.data.id
        const input = (text: string) => ({
          sessionID, model: { providerID: "test", modelID: "test-model" }, parts: [{ type: "text" as const, text }],
        })
        yield* llm.tool("bash", {
          command: 'bun -e "await Bun.sleep(60000)"', description: "Wait for interruption", background: true,
        })
        yield* llm.push(reply().text("Waiting for results").hang())
        yield* Effect.promise(() => sdk.session.promptAsync(input("Start the command"), strict))
        yield* awaitWithTimeout(llm.wait(2), "bash did not return", "15 seconds")
        const prefix = (yield* llm.inputs).at(-1)?.messages
        const history = yield* Effect.promise(() => sdk.session.messages({ sessionID }, strict))
        const tool = history.data.flatMap(row => row.parts).find(part => part.type === "tool")
        if (tool?.state.status !== "completed") throw new Error("Missing launch response")
        const pid = tool.state.metadata.pid
        const id = tool.state.metadata.shellID
        if (typeof pid !== "number" || typeof id !== "string") throw new Error("Missing background shell")

        const terminal = new Terminal({ cols: 140, rows: 34, allowProposedApi: true })
        const tui = spawn(process.execPath, [
          "run", "./src/index.ts", "attach", server.url, "--dir", home, "--session", sessionID,
        ], {
          name: "xterm-256color",
          cwd: path.resolve(import.meta.dir, "../../.."),
          cols: terminal.cols,
          rows: terminal.rows,
          env: {
            ...process.env,
            OPENCODE_TEST_HOME: home,
            OPENCODE_DISABLE_PROJECT_CONFIG: "1",
            OPENCODE_PURE: "1",
            OPENCODE_DISABLE_AUTOUPDATE: "1",
            OPENCODE_DISABLE_MODELS_FETCH: "1",
          },
        })
        const output = tui.onData((data) => terminal.write(data))
        terminal.onData((data) => tui.write(data))
        yield* Effect.addFinalizer(() => Effect.sync(() => {
          output.dispose()
          terminal.dispose()
          tui.kill()
        }))
        const wait = (text: string) => pollWithTimeout(Effect.sync(() => {
          const view = terminal.buffer.active
          for (let i = 0; i < terminal.rows; i++) {
            const row = view.getLine(view.viewportY + i)
            if (row?.translateToString().includes(text)) return true
          }
          return undefined
        }), `TUI did not show ${text}`, "15 seconds")
        yield* wait("esc interrupt")
        tui.write("\x1b")
        yield* wait("again to interrupt")
        tui.write("\x1b")
        yield* wait("interrupted")
        yield* pollWithTimeout(Effect.sync(() => ServerLock.alive(pid) ? undefined : true), "background shell did not stop")

        yield* llm.text("Finished")
        yield* Effect.promise(() => sdk.session.prompt(input("What happened?"), strict))
        const next = (yield* llm.inputs).at(-1)?.messages
        if (!Array.isArray(next) || !Array.isArray(prefix)) throw new Error("Missing model messages")
        expect(next.slice(0, prefix.length)).toEqual(prefix)
        expect(next.slice(-2)).toMatchObject([
          { role: "user", content: expect.stringContaining(
            `<system-reminder>\n<background-result kind="shell" id="${id}" state="cancelled"`,
          ) },
          { role: "user", content: "What happened?" },
        ])
      }),
    60_000,
  )

  for (const attach of [false, true]) {
    cliIt.live(
      `waits for background bash and streams the reply it wakes (${attach ? "attach" : "local"})`,
      ({ llm, opencode }) =>
        Effect.gen(function* () {
          const remote = attach ? yield* opencode.serve() : undefined
          yield* llm.tool("bash", {
            command: 'bun -e "await Bun.sleep(1500); console.log(37 * 13)"',
            description: "Compute in the background", background: true,
          })
          yield* llm.text("Started")
          yield* llm.textMatch(hit => JSON.stringify(hit.body.messages).includes("\\n481\\n"), "Training finished.")
          const result = yield* opencode.run("Train", {
            extraArgs: ["--dangerously-skip-permissions", ...(remote ? ["--attach", remote.url] : [])],
          })
          opencode.expectExit(result, 0)
          expect(result.stdout).toContain("Training finished.")
        }),
      60_000,
    )
  }

  // Happy path: prompt completes, output reaches stdout, process exits 0.
  // If this fails, all the others likely will too — debug here first.
  cliIt.concurrent(
    "exits 0 and writes the response to stdout on a successful prompt",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.text("hello from the test llm")
        const result = yield* opencode.run("say hi")
        opencode.expectExit(result, 0)
        expect(result.stdout).toBe("hello from the test llm\n")
      }),
    60_000,
  )

  cliIt.concurrent(
    "prints each completed text part in order around a tool continuation",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.push(
          reply().text("  before tool  ").tool("bash", {
            command: "printf tool-output",
            description: "Print deterministic output",
          }),
        )
        yield* llm.text("  after tool  ")

        const result = yield* opencode.run("use a tool", {
          extraArgs: ["--dangerously-skip-permissions"],
        })

        opencode.expectExit(result, 0)
        expect(result.stdout).toBe("before tool\nafter tool\n")
      }),
    60_000,
  )

  cliIt.concurrent(
    "prints reasoning before text only with --thinking",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.reason("  considering  ", { text: "  answer  " })
        const thinking = yield* opencode.run("think", { extraArgs: ["--thinking"] })
        opencode.expectExit(thinking, 0)
        expect(thinking.stdout).toBe("Thinking: considering\nanswer\n")

        yield* llm.reason("hidden", { text: "visible" })
        const plain = yield* opencode.run("think again")
        opencode.expectExit(plain, 0)
        expect(plain.stdout).toBe("visible\n")
      }),
    60_000,
  )

  // Regression for #27371: an unknown model used to hang the process forever
  // waiting on a session.status === idle event that never arrived. The fix
  // makes the SDK call surface an error promptly so the process exits nonzero.
  // We assert nonzero exit AND wall-clock under the harness timeout — a hang
  // would expire the timeout and produce a different (signal-killed) failure.
  // Keep competing CLI startups out of this wall-clock assertion on busy CI runners.
  cliIt.live(
    "exits nonzero promptly when the model is unknown (regression for #27371)",
    ({ opencode }) =>
      Effect.gen(function* () {
        const result = yield* opencode.run("say hi", {
          model: "test/nonexistent-model",
          timeoutMs: 15_000,
        })
        expect(result.exitCode).not.toBe(0)
        expect(result.durationMs).toBeLessThan(15_000)
      }),
    30_000,
  )

  // The test provider's SSE error item is interpreted by the SDK as an unknown
  // finish, not a fatal provider/session error. Unknown finishes should continue
  // the prompt loop so a subsequent response can complete the run.
  cliIt.concurrent(
    "unknown stream finish preserves partial output and continues",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.push(
          reply().text("partial response").tool("bash", {
            command: "printf tool",
            description: "Print deterministic output",
          }),
        )
        yield* llm.fail("upstream provider exploded mid-stream")
        yield* llm.text("recovered")
        const result = yield* opencode.run("trigger midstream error", { timeoutMs: 30_000 })
        expect(result.exitCode).toBe(0)
        expect(result.stdout).toBe("partial response\nrecovered\n")
        expect(result.stderr).not.toContain("upstream provider exploded mid-stream")
      }),
    60_000,
  )

  // --format json puts one JSON object per line on stdout for each emitted
  // event. Consumers (CI scripts, tooling) parse this stream. Asserts the
  // shape so a future event-emit change has to update this expectation.
  cliIt.concurrent(
    "--format json emits parseable line-delimited JSON to stdout",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.text("structured output")
        const result = yield* opencode.run("say hi", { format: "json" })
        opencode.expectExit(result, 0)

        const events = opencode.parseJsonEvents(result.stdout)
        expect(events.length).toBeGreaterThan(0)
        for (const evt of events) {
          expect(typeof evt.type).toBe("string")
          expect(typeof evt.sessionID).toBe("string")
        }
        expect(events.map((event) => event.type)).toEqual(["step_start", "text", "step_finish"])
        expect(events.map(({ timestamp: _, sessionID: __, ...event }) => event)).toEqual([
          { type: "step_start", part: expect.objectContaining({ type: "step-start" }) },
          {
            type: "text",
            part: expect.objectContaining({ type: "text", text: "structured output" }),
          },
          { type: "step_finish", part: expect.objectContaining({ type: "step-finish" }) },
        ])
        expect(result.stdout.endsWith("\n")).toBe(true)
        expect(
          result.stdout
            .split("\n")
            .slice(0, -1)
            .every((line) => line.length > 0),
        ).toBe(true)
      }),
    60_000,
  )

  cliIt.concurrent(
    "--format json emits a pure error record for a rejected prompt request",
    ({ opencode }) =>
      Effect.gen(function* () {
        const result = yield* opencode.run("use an unknown model", {
          model: "test/nonexistent-model",
          format: "json",
        })

        expect(result.exitCode).not.toBe(0)
        const events = opencode.parseJsonEvents(result.stdout)
        expect(events.map((event) => event.type)).toEqual(["error"])
        expect(events[0]).toEqual({
          type: "error",
          timestamp: expect.any(Number),
          sessionID: expect.any(String),
          error: expect.any(Object),
        })
        expect(result.stdout.split("\n").filter(Boolean)).toHaveLength(1)
      }),
    30_000,
  )

  cliIt.concurrent(
    "--format json preserves reasoning, tool, and continuation ordering",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.push(
          reply().reason("reasoning").text("before").tool("bash", {
            command: "printf tool",
            description: "Print deterministic output",
          }),
        )
        yield* llm.text("after")

        const result = yield* opencode.run("exercise json records", {
          format: "json",
          extraArgs: ["--thinking", "--dangerously-skip-permissions"],
        })

        expect(result.exitCode).toBe(0)
        const events = opencode.parseJsonEvents(result.stdout)
        expect(events.map((event) => event.type)).toEqual([
          "step_start",
          "reasoning",
          "text",
          "tool_use",
          "step_finish",
          "step_start",
          "text",
          "step_finish",
        ])
        expect(events.find((event) => event.type === "reasoning")?.part).toEqual(
          expect.objectContaining({ type: "reasoning", text: "reasoning" }),
        )
        expect(events.find((event) => event.type === "tool_use")?.part).toEqual(
          expect.objectContaining({
            type: "tool",
            tool: "bash",
            state: expect.objectContaining({ status: "completed" }),
          }),
        )
        expect(
          result.stdout
            .split("\n")
            .slice(0, -1)
            .every((line) => line.startsWith("{")),
        ).toBe(true)
      }),
    60_000,
  )

  cliIt.concurrent(
    "--format json records an unknown stream finish and continuation",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.push(
          reply().text("partial json").tool("bash", {
            command: "printf tool",
            description: "Print deterministic output",
          }),
        )
        yield* llm.fail("provider failed")
        yield* llm.text("recovered")
        const result = yield* opencode.run("fail after output", { format: "json" })

        const events = opencode.parseJsonEvents(result.stdout)
        expect(result.exitCode).toBe(0)
        // 无Tool未知完成先重试，不对失败attempt发布step_finish。
        expect(events.map((event) => event.type)).toEqual([
          "step_start",
          "text",
          "tool_use",
          "step_finish",
          "step_start",
          "step_start",
          "text",
          "step_finish",
        ])
        expect(events[1]?.part).toEqual(expect.objectContaining({ type: "text", text: "partial json" }))
        expect(events.filter((event) => event.type === "step_finish")).toHaveLength(2)
        expect(events[6]?.part).toEqual(expect.objectContaining({ type: "text", text: "recovered" }))
        expect(events.at(-1)?.part).toEqual(expect.objectContaining({ type: "step-finish", reason: "stop" }))
      }),
    60_000,
  )

  cliIt.concurrent(
    "rejects requested permissions by default and allows them with the dangerous flag",
    ({ home, llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.tool("bash", { command: "rm -f denied-file", description: "Remove a test file" })
        yield* llm.text("continued after rejection")
        const denied = yield* opencode.run("request permission", { permission: { bash: "ask" } })
        opencode.expectExit(denied, 0)
        expect(denied.stderr).toContain("permission requested: bash")
        expect(denied.stdout).toBe("")

        yield* llm.reset
        yield* llm.tool("bash", { command: "rm -f allowed-file", description: "Remove a test file" })
        yield* llm.text("continued after approval")
        const allowed = yield* opencode.run("request permission", {
          permission: { bash: "ask" },
          extraArgs: ["--dangerously-skip-permissions"],
        })
        opencode.expectExit(allowed, 0)
        expect(allowed.stderr).not.toContain("permission requested: bash")
        expect(allowed.stdout).toContain("continued after approval")

        yield* llm.reset
        yield* llm.tool("bash", { command: "touch explicitly-denied", description: "Create a denied marker" })
        yield* llm.text("continued after explicit denial")
        const explicitlyDenied = yield* opencode.run("request denied permission", {
          permission: { bash: "deny" },
          extraArgs: ["--dangerously-skip-permissions"],
        })
        opencode.expectExit(explicitlyDenied, 0)
        expect(explicitlyDenied.stdout).toContain("continued after explicit denial")
        expect(yield* Effect.promise(() => Bun.file(`${home}/explicitly-denied`).exists())).toBe(false)
      }),
    // 三次冷启动各自仍受 30s 限制；Windows 总预算不能先截断第三次权限断言。
    process.platform === "win32" ? 120_000 : 60_000,
  )

  cliIt.live(
    "attach mode sends client-local file contents without a shared path",
    ({ home, llm, opencode }) =>
      Effect.gen(function* () {
        const source = `${home}/client-only.txt`
        const sentinel = "client-only attachment sentinel"
        yield* Effect.promise(() => Bun.write(source, sentinel))
        yield* llm.text("attachment received")
        const server = yield* opencode.serve()

        const result = yield* opencode.run("read the attachment", {
          extraArgs: ["--attach", server.url, `--file=${source}`, "--"],
        })

        opencode.expectExit(result, 0)
        const input = JSON.stringify(yield* llm.inputs)
        expect(input).toContain(sentinel)
        expect(input).not.toContain(`file://${source}`)
      }),
    60_000,
  )

  cliIt.concurrent(
    "attach mode rejects local directories before prompt admission",
    ({ home, opencode }) =>
      Effect.gen(function* () {
        const result = yield* opencode.run("read the directory", {
          extraArgs: ["--attach", "http://127.0.0.1:1", `--file=${home}`, "--"],
        })

        expect(result.exitCode).not.toBe(0)
        expect(result.stderr).toContain("Cannot attach local directory without a shared filesystem")
      }),
    30_000,
  )

  cliIt.live(
    "SIGINT interrupts an active non-interactive run without leaking the process",
    ({ llm, opencode }) =>
      Effect.gen(function* () {
        yield* llm.hang
        const run = yield* opencode.startRun("wait forever")
        yield* llm.wait(1)
        run.interrupt()
        const result = yield* run.result

        expect(result.exitCode).not.toBe(0)
        expect(result.durationMs).toBeLessThan(30_000)
      }),
    30_000,
  )
})

// 按需加载只覆盖精确的 stop；其他参数仍走完整命令表和原 fail-help。
describe("opencode daemon stop help", () => {
  cliIt.live("preserves help for invalid arguments", ({ opencode }) =>
    Effect.gen(function* () {
      const env = { COLUMNS: "120", LC_ALL: "en_US.UTF-8" }
      const invalid = yield* opencode.spawn(["daemon", "stop", "--definitely-unknown"], { env })
      const help = yield* opencode.spawn(["daemon", "stop", "--help"], { env })
      expect(invalid.exitCode).toBe(1)
      expect(help.exitCode).toBe(0)
      // 同一夹具与终端宽度下直接比较真实输出，不新增归一化规则掩盖差异。
      expect(invalid.stderr).toBe(help.stderr)
    }),
  )
})
