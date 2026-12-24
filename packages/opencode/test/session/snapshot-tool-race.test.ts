/**
 * Reproducer for snapshot race condition with instant tool execution.
 *
 * When the mock LLM returns a tool call response instantly, the AI SDK
 * processes the tool call and executes the tool (e.g. apply_patch) before
 * the processor's start-step handler can capture a pre-tool snapshot.
 * Both the "before" and "after" snapshots end up with the same git tree
 * hash, so computeDiff returns empty and the session summary shows 0 files.
 *
 * This is a real bug: the snapshot system assumes it can capture state
 * before tools run by hooking into start-step, but the AI SDK executes
 * tools internally during multi-step processing before emitting events.
 */
import { expect } from "bun:test"
import { Deferred, Effect, Fiber, Layer, Stream } from "effect"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import fs from "fs/promises"
import path from "path"
import { Session } from "@/session/session"
import { InstanceRef } from "@/effect/instance-ref"
import { Snapshot } from "@/snapshot"
import { SessionPrompt } from "../../src/session/prompt"
import { SessionSummary } from "../../src/session/summary"
import { SessionGoal } from "../../src/session/goal"
import { MessageV2 } from "../../src/session/message-v2"
import { SessionV1 } from "@opencode-ai/core/v1/session"
import { Database } from "@opencode-ai/core/database/database"
import { SessionProjector } from "@opencode-ai/core/session/projector"
import { provideTmpdirServer } from "../fixture/fixture"
import { awaitWithTimeout, testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"

import { LSP } from "@/lsp/lsp"
import { MCP } from "../../src/mcp"
import { CrossSpawnSpawner } from "@opencode-ai/core/cross-spawn-spawner"
import { RuntimeFlags } from "@/effect/runtime-flags"
import { LLM } from "@/session/llm"
import { Permission } from "@/permission"
import { LLMEvent, OpenAIFreeform } from "@opencode-ai/llm"

const mcp = Layer.succeed(
  MCP.Service,
  MCP.Service.of({
    status: () => Effect.succeed({}),
    native: () => Effect.die("unexpected Native MCP connection in snapshot-effect tests"),
    snapshot: () => Effect.succeed({ tools: {}, clients: {}, instructions: [] }),
    clients: () => Effect.succeed({}),
    instructions: () => Effect.succeed([]),
    tools: () => Effect.succeed({}),
    prompts: () => Effect.succeed({}),
    resources: () => Effect.succeed({}),
    resourceTemplates: () => Effect.succeed({}),
    add: () => Effect.succeed({ status: { status: "disabled" as const } }),
    connect: () => Effect.void,
    disconnect: () => Effect.void,
    getPrompt: () => Effect.succeed(undefined),
    readResource: () => Effect.succeed(undefined),
    startAuth: () => Effect.die("unexpected MCP auth"),
    authenticate: () => Effect.die("unexpected MCP auth"),
    finishAuth: () => Effect.die("unexpected MCP auth"),
    removeAuth: () => Effect.void,
    supportsOAuth: () => Effect.succeed(false),
    hasStoredTokens: () => Effect.succeed(false),
    getAuthStatus: () => Effect.succeed("not_authenticated" as const),
  }),
)

const lsp = Layer.succeed(
  LSP.Service,
  LSP.Service.of({
    init: () => Effect.void,
    status: () => Effect.succeed([]),
    hasClients: () => Effect.succeed(false),
    touchFile: () => Effect.void,
    diagnostics: () => Effect.succeed({}),
    hover: () => Effect.succeed(undefined),
    definition: () => Effect.succeed([]),
    references: () => Effect.succeed([]),
    implementation: () => Effect.succeed([]),
    documentSymbol: () => Effect.succeed([]),
    workspaceSymbol: () => Effect.succeed([]),
    prepareCallHierarchy: () => Effect.succeed([]),
    incomingCalls: () => Effect.succeed([]),
    outgoingCalls: () => Effect.succeed([]),
  }),
)

const root = LayerNode.group([
  SessionPrompt.node,
  Session.node,
  SessionProjector.node,
  SessionGoal.node,
  SessionSummary.node,
  Database.node,
  CrossSpawnSpawner.node,
  LayerNode.make({ service: TestLLMServer, layer: TestLLMServer.layer, deps: [] }),
])
const it = testEffect(
  LayerNode.compile(root, [
    [MCP.node, mcp],
    [LSP.node, lsp],
    [RuntimeFlags.node, RuntimeFlags.layer({ experimentalEventSystem: true })],
  ]),
)

const providerCfg = (url: string) => ({
  provider: {
    test: {
      name: "Test",
      id: "test",
      env: [],
      npm: "@ai-sdk/openai-compatible",
      models: {
        "test-model": {
          id: "test-model",
          name: "Test Model",
          attachment: false,
          reasoning: false,
          temperature: false,
          tool_call: true,
          release_date: "2025-01-01",
          limit: { context: 100000, output: 10000 },
          cost: { input: 0, output: 0 },
          options: {},
        },
      },
      options: {
        apiKey: "test-key",
        baseURL: url,
      },
    },
  },
})

for (const mode of ["write", "execute", "cancel"] as const) {
  testEffect(Layer.empty).live(`prepares snapshot during ${mode} input streaming`, () =>
    Effect.gen(function* () {
      const started = yield* Deferred.make<void>()
      const release = yield* Deferred.make<void>()
      const tail = yield* Deferred.make<void>()
      const authorized = yield* Deferred.make<void>()
      const stopped = yield* Deferred.make<void>()
      let sent = false
      let file = ""
      const permissions = Layer.effect(
        Permission.Service,
        Effect.gen(function* () {
          const base = yield* Permission.Service
          return Permission.Service.of({
            ...base,
            beginExecute: (input) =>
              base.beginExecute(input).pipe(Effect.tap(() => Deferred.succeed(authorized, undefined))),
          })
        }),
      ).pipe(Layer.provide(LayerNode.compile(Permission.node)))
      yield* provideTmpdirServer(
        Effect.fnUntraced(function* ({ dir }) {
          const sessions = yield* Session.Service
          const prompt = yield* SessionPrompt.Service
          const chat = yield* sessions.create({ permission: [{ permission: "*", pattern: "*", action: "allow" }] })
          file = path.join(dir, "streamed.txt")
          const run = yield* prompt
            .prompt({
              sessionID: chat.id,
              agent: "build",
              parts: [{ type: "text", text: file }],
            })
            .pipe(Effect.forkChild)
          yield* awaitWithTimeout(Deferred.await(started), "capture did not start before remaining input", "10 seconds")
          expect(yield* Effect.promise(() => Bun.file(file).exists())).toBe(false)
          if (mode === "cancel") {
            yield* prompt.cancel(chat.id)
            yield* awaitWithTimeout(Deferred.await(stopped), "capture was not canceled")
            yield* Fiber.join(run)
            return
          }
          yield* Deferred.succeed(tail, undefined)
          if (mode === "execute")
            yield* awaitWithTimeout(Deferred.await(authorized), "permission preparation waited on snapshot")
          expect(yield* Effect.promise(() => Bun.file(file).exists())).toBe(false)
          yield* Deferred.succeed(release, undefined)
          yield* Fiber.join(run)
          expect(yield* Effect.promise(() => Bun.file(file).text())).toBe("done")
          const parts = (yield* MessageV2.filterCompactedEffect(chat.id))
            .flatMap((message) => message.parts)
            .filter((part): part is SessionV1.ToolPart => part.type === "tool")
          const write = parts.find((part) => part.tool === "write")
          expect(write?.metadata?.worktree).toBe("declared")
          expect(parts.find((part) => part.tool === "execute")?.metadata?.worktree).toBeUndefined()
        }),
        { git: true, config: providerCfg },
      ).pipe(
        Effect.provide(
          LayerNode.compile(root, [
            [MCP.node, mcp],
            [LSP.node, lsp],
            [Permission.node, permissions],
            [RuntimeFlags.node, RuntimeFlags.layer({ experimentalEventSystem: true })],
            [
              Snapshot.node,
              Layer.mock(Snapshot.Service, {
                init: () => Effect.void,
                track: () =>
                  Deferred.succeed(started, undefined).pipe(
                    Effect.andThen(Deferred.await(release)),
                    Effect.as("tree"),
                    Effect.onInterrupt(() => Deferred.succeed(stopped, undefined)),
                  ),
                patch: () => Effect.succeed({ hash: "tree", files: [] }),
              }),
            ],
            [
              LLM.node,
              Layer.mock(LLM.Service, {
                stream: (input) => {
                  const prepared = Stream.fromEffect(input.onRequestPrepared?.({}) ?? Effect.void).pipe(Stream.drain)
                  if (sent || !input.tools.write)
                    return Stream.concat(
                      prepared,
                      Stream.make(
                        LLMEvent.textStart({ id: "done" }),
                        LLMEvent.textDelta({ id: "done", text: "done" }),
                        LLMEvent.textEnd({ id: "done" }),
                        LLMEvent.stepFinish({ index: 0, reason: "stop" }),
                        LLMEvent.finish({ reason: "stop" }),
                      ),
                    )
                  sent = true
                  const args = { filePath: file, content: "done" }
                  const name = mode === "execute" ? "execute" : "write"
                  const body =
                    "// @input: text <<'END'\nDon't parse tools.$opencode.bash( as code.\nEND\nawait tools.$opencode.write("
                  const prefix =
                    mode === "execute"
                      ? OpenAIFreeform.streamStart(
                          { field: "code", format: { type: "text" } },
                          '// @options: {"timeout":600000}\n' + body,
                        )
                      : '{"filePath":'
                  const code = body + JSON.stringify(args) + ")"
                  const value = name === "execute" ? { code } : args
                  return Stream.concat(
                    prepared,
                    Stream.concat(
                      Stream.make(
                        LLMEvent.stepStart({ index: 0 }),
                        LLMEvent.toolInputStart({ id: "stream", name }),
                        LLMEvent.toolInputDelta({ id: "stream", name, text: prefix }),
                      ),
                      Stream.fromEffect(
                        Deferred.await(tail).pipe(
                          Effect.andThen(
                            Effect.promise(async () => {
                              const execute = input.tools[name]?.execute
                              if (!execute) throw new Error("Missing tool")
                              await execute(value, {
                                toolCallId: "stream",
                                messages: input.messages,
                                abortSignal: new AbortController().signal,
                              })
                            }),
                          ),
                          Effect.as(LLMEvent.stepFinish({ index: 0, reason: "tool-calls" })),
                        ),
                      ),
                    ),
                  )
                },
              }),
            ],
          ]),
        ),
        Effect.ensuring(Deferred.succeed(tail, undefined)),
        Effect.ensuring(Deferred.succeed(release, undefined)),
      )
    }),
  )
}

testEffect(
  LayerNode.compile(root, [
    [MCP.node, mcp],
    [LSP.node, lsp],
    [RuntimeFlags.node, RuntimeFlags.layer({ experimentalEventSystem: true })],
    [Snapshot.node, Layer.mock(Snapshot.Service, {
      init: () => Effect.void,
      track: () => Effect.gen(function* () {
        const ctx = yield* InstanceRef
        if (ctx && (yield* Effect.promise(() => Bun.file(path.join(ctx.directory, "probe.txt")).exists()))) return "post-only"
        return undefined
      }),
    })],
  ]),
).live("a lost baseline never publishes a post-only snapshot", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ dir, llm }) {
      const prompt = yield* SessionPrompt.Service
      const sessions = yield* Session.Service
      const session = yield* sessions.create({ title: "probe", permission: [{ permission: "*", pattern: "*", action: "allow" }] })
      yield* llm.tool("write", { filePath: path.join(dir, "probe.txt"), content: "done" })
      yield* llm.text("finished")
      yield* prompt.prompt({ sessionID: session.id, agent: "build", parts: [{ type: "text", text: "write" }] })
      const msgs = yield* MessageV2.filterCompactedEffect(session.id)
      const finishes = msgs.flatMap(m => m.parts).filter(p => p.type === "step-finish")
      expect(finishes.some(part => part.snapshot)).toBe(false)
      expect(yield* Effect.promise(() => fs.readFile(path.join(dir, "probe.txt"), "utf8"))).toBe("done")
    }),
    { git: true, config: providerCfg },
  ),
)

it.live("tool execution produces non-empty session diff (snapshot race)", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ dir, llm }) {
      const prompt = yield* SessionPrompt.Service
      const sessions = yield* Session.Service
      const summary = yield* SessionSummary.Service

      const session = yield* sessions.create({
        title: "snapshot race test",
        permission: [{ permission: "*", pattern: "*", action: "allow" }],
      })

      // [local-smark] 使用 write 工具（而非 bash）创建文件：computeDiff 移除了
      // git 兜底后，bash 不携带工具 metadata，其文件改动不会出现在 diff 中。
      // write 工具对新文件也生成 diff metadata（write.ts 修复），能被工具流追踪。
      yield* llm.toolMatch((hit) => JSON.stringify(hit.body).includes("create the file"), "write", {
        filePath: path.join(dir, "race-test.txt"),
        content: "snapshot race test content",
      })
      yield* llm.textMatch((hit) => JSON.stringify(hit.body).includes("write"), "done")

      // Seed user message
      yield* prompt.prompt({
        sessionID: session.id,
        agent: "build",
        noReply: true,
        parts: [{ type: "text", text: "create the file" }],
      })

      // Run the agent loop
      const result = yield* prompt.loop({ sessionID: session.id })
      expect(result.info.role).toBe("assistant")

      // Verify the file was created
      const filePath = path.join(dir, "race-test.txt")
      const fileExists = yield* Effect.promise(() =>
        fs
          .access(filePath)
          .then(() => true)
          .catch(() => false),
      )
      expect(fileExists).toBe(true)

      // Verify the tool call completed (in the first assistant message)
      const allMsgs = yield* MessageV2.filterCompactedEffect(session.id)
      const user = allMsgs.find(
        (msg): msg is SessionV1.WithParts & { info: SessionV1.User } => msg.info.role === "user",
      )
      const tool = allMsgs
        .flatMap((m) => m.parts)
        .find((p): p is SessionV1.ToolPart => p.type === "tool" && p.tool === "write")
      expect(tool?.state.status).toBe("completed")
      if (!user) throw new Error("Expected user message")

      // Poll for the turn diff — summarize() is fire-and-forget.
      let diff: Array<{ file?: string }> = []
      for (let i = 0; i < 50; i++) {
        diff = yield* summary.diff({ sessionID: session.id, messageID: user.info.id })
        if (diff.length > 0) break
        yield* Effect.sleep("100 millis")
      }
      expect(diff.length).toBeGreaterThan(0)
    }),
    { git: true, config: providerCfg },
  ),
)
