import { expect, jest, test } from "bun:test"
import { Effect, Layer, Option } from "effect"
import { HttpServer } from "effect/unstable/http"
import {
  createOpencodeClient,
  type AssistantMessage,
  type Part,
  type Event,
  type PermissionRequest,
  type QuestionRequest,
  type SessionMessageResponse,
} from "@opencode-ai/sdk/v2"
import { z } from "zod"
import { errorResponse, handler } from "@/cli/kettu/server"
import { message } from "@/cli/kettu/view"
import { provideTmpdirServer } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"
import { httpApiLayer } from "../server/httpapi-layer"
import { verifierConfig } from "./acp/helpers"

const it = testEffect(Layer.mergeAll(httpApiLayer, TestLLMServer.layer))
const envelope = z.object({ data: z.object({ id: z.string() }) })
const frame = z.object({ type: z.string(), data: z.record(z.string(), z.unknown()) })

async function controlled() {
  const sessionID = "ses_sync"
  const directory = "/test"
  const wire = new Set<ReadableStreamDefaultController<Uint8Array>>()
  const permissions: PermissionRequest[] = []
  const questions: QuestionRequest[] = []
  const requests: string[] = []
  const gates = new Map<string, Promise<void>>()
  const routes = new Map<string, (request: Request) => Response | Promise<Response>>()
  const bodies = new Map<string, unknown>()
  const stored = new Map<string, SessionMessageResponse>()
  const encode = (type: string, properties: object) =>
    new TextEncoder().encode(`data: ${JSON.stringify({ directory, payload: { type, properties } })}\n\n`)
  const sdk = createOpencodeClient({
    baseUrl: "http://daemon",
    fetch: Object.assign(
      async (input: RequestInfo | URL) => {
        const req = input instanceof Request ? input : new Request(input)
        const url = new URL(req.url)
        const path = url.pathname
        requests.push(`${req.method} ${path}${url.search}`)
        if (req.body) bodies.set(`${req.method} ${path}`, await req.clone().json())
        const route = routes.get(path)
        if (route) return route(req)
        await gates.get(path)
        if (path === "/global/event") {
          return new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                wire.add(controller)
                controller.enqueue(encode("server.connected", {}))
                req.signal.addEventListener(
                  "abort",
                  () => {
                    wire.delete(controller)
                    controller.close()
                  },
                  { once: true },
                )
              },
              cancel() {
                wire.clear()
              },
            }),
          )
        }
        if (path === "/session/status") return Response.json({ [sessionID]: { type: "busy" } })
        if (path.endsWith("/message")) return Response.json([])
        if (path.includes("/message/")) {
          const row = stored.get(path.split("/").at(-1) ?? "")
          return row ? Response.json(row) : Response.json({ name: "NotFoundError" }, { status: 404 })
        }
        if (path === "/permission") return Response.json(permissions)
        if (path === "/question") return Response.json(questions)
        return Response.json({ id: sessionID, directory, time: {} })
      },
      { preconnect: fetch.preconnect },
    ),
  })
  const dispatch = handler(sdk, "Basic test")
  const call = (path: string, body?: object, method = body ? "POST" : "GET") =>
    dispatch(
      new Request(`http://adapter/api/${path}`, {
        method,
        headers: { authorization: "Basic test" },
        ...(body && { body: JSON.stringify(body) }),
      }),
    )
  const connection = { stream: frames(await call("event")) }
  expect((await connection.stream.next()).value?.type).toBe("server.connected")
  await call(`session/${sessionID}`)
  const push = (event: Event) => {
    if (event.type === "message.updated") {
      const info = event.properties.info
      stored.set(info.id, { info, parts: stored.get(info.id)?.parts ?? [] })
    }
    if (event.type === "message.part.updated") {
      const part = event.properties.part
      const row = stored.get(part.messageID)
      if (row)
        row.parts = [...row.parts.filter((p) => p.id !== part.id), part].sort((a, b) =>
          a.id < b.id ? -1 : a.id === b.id ? 0 : 1,
        )
    }
    for (const controller of wire) controller.enqueue(encode(event.type, event.properties))
  }
  const read = async (until = "server.heartbeat") => {
    for (const controller of wire) controller.enqueue(encode("server.heartbeat", {}))
    const events: z.infer<typeof frame>[] = []
    for (;;) {
      const next = await connection.stream.next()
      if (next.done) throw new Error("event stream closed")
      if (next.value.type === until) return until === "server.heartbeat" ? events : [...events, next.value]
      events.push(next.value)
    }
  }
  return {
    sessionID,
    directory,
    permissions,
    questions,
    requests,
    gates,
    routes,
    bodies,
    permission: (id: string): PermissionRequest => ({
      id,
      sessionID,
      permission: "edit",
      patterns: ["file"],
      always: [],
      metadata: {},
    }),
    status(type: "busy" | "idle") {
      push({ id: "evt_" + type, type: "session.status", properties: { sessionID, status: { type } } })
    },
    update(info: SessionMessageResponse["info"]) {
      push({ id: info.id, type: "message.updated", properties: { sessionID, info } })
    },
    part(part: Part) {
      push({ id: part.id, type: "message.part.updated", properties: { sessionID, part, time: 1 } })
    },
    assistant: (id: string): AssistantMessage => ({
      id,
      sessionID,
      parentID: "msg_user",
      role: "assistant",
      agent: "build",
      mode: "primary",
      modelID: "model",
      providerID: "test",
      path: { cwd: directory, root: directory },
      cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      time: { created: 1 },
    }),
    call,
    push,
    read,
    async reconnect() {
      await connection.stream.return(undefined)
      connection.stream = frames(await call("event"))
      const events: z.infer<typeof frame>[] = []
      for (;;) {
        const next = await connection.stream.next()
        if (next.done) throw new Error("stream closed during reconnect")
        if (next.value.type === "server.connected") return events
        events.push(next.value)
      }
    },
    async [Symbol.asyncDispose]() {
      await connection.stream.return(undefined)
    },
  }
}

test("Kettu sends only two SSE comments per quiet period and resets on real traffic", async () => {
  jest.useFakeTimers()
  try {
    await using c = await controlled()
    const reader = (await c.call("event")).body?.getReader()
    if (!reader) throw new Error("missing event stream")
    const next = async () => new TextDecoder().decode((await reader.read()).value)
    try {
      expect(await next()).toContain("server.connected")
      expect(await next()).toContain("session.execution.started")
      jest.advanceTimersByTime(29_999)
      await c.read()
      expect(await next()).toContain("server.heartbeat")
      jest.advanceTimersByTime(30_000)
      expect(await next()).toBe(": keep-alive\n\n")
      jest.advanceTimersByTime(30_000)
      expect(await next()).toBe(": keep-alive\n\n")
      jest.advanceTimersByTime(45_000)
      await c.read()
      expect(await next()).toContain("server.heartbeat")
      jest.advanceTimersByTime(30_000)
      expect(await next()).toBe(": keep-alive\n\n")
    } finally {
      await reader.cancel()
    }
  } finally {
    jest.useRealTimers()
  }
})

test("Kettu has one pending card when a snapshot races the first live request", async () => {
  await using c = await controlled()
  c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
  await c.read()
  const pending = c.permission("per_sync")
  c.permissions.push(pending)
  const response = await c.call(`session/${c.sessionID}/permission`)
  const initial = z.object({ data: z.array(z.object({ id: z.string() })) }).parse(await response.json())
  const shown = new Set(initial.data.map((x) => x.id))
  c.push({ id: "evt_asked", type: "permission.asked", properties: pending })
  const events = await c.read()
  const total = initial.data.length + events.filter((e) => e.type === "permission.asked").length
  expect(total).toBe(1)
  for (const event of events) if (event.type === "permission.asked") shown.add(String(event.data.id))
  expect([...shown]).toEqual([pending.id])
  await c.call(`session/${c.sessionID}/permission`)
  await c.call(`session/${c.sessionID}/permission`)
  const repeated = await c.read()
  expect(repeated.filter((event) => event.type === "permission.asked" || event.type === "permission.replied")).toEqual(
    [],
  )
})

test("Kettu withdraws a disappeared permission while the session keeps running", async () => {
  await using c = await controlled()
  c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
  c.push({ id: "evt_wait", type: "permission.asked", properties: c.permission("per_removed") })
  await c.read()
  await c.call(`session/${c.sessionID}/permission`)
  expect(await c.read()).toContainEqual({
    type: "permission.replied",
    data: { sessionID: c.sessionID, requestID: "per_removed", reply: "cancelled" },
  })
  expect(await (await c.call("session/active")).json()).toEqual({ data: { [c.sessionID]: { type: "running" } } })
  expect(c.requests.every((x) => x.startsWith("GET "))).toBe(true)
})

test("Kettu does not revive a terminal tool's first permission from an old snapshot", async () => {
  await using c = await controlled()
  c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
  await c.read()
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  c.routes.set("/permission", async () => {
    started.resolve()
    await release.promise
    return Response.json([
      {
        id: "per_old",
        sessionID: c.sessionID,
        permission: "edit",
        patterns: ["file"],
        always: [],
        metadata: {},
        tool: { messageID: "msg_sync", callID: "call_sync" },
      },
    ])
  })
  const loading = c.call(`session/${c.sessionID}/permission`)
  await started.promise
  c.push({
    id: "evt_tool_end",
    type: "message.part.updated",
    properties: {
      sessionID: c.sessionID,
      time: 1,
      part: {
        id: "prt_sync",
        type: "tool",
        sessionID: c.sessionID,
        messageID: "msg_sync",
        callID: "call_sync",
        tool: "edit",
        state: { status: "error", input: {}, error: "cancelled", time: { start: 0, end: 1 } },
      },
    },
  })
  await c.read()
  release.resolve()
  expect(await (await loading).json()).toEqual({ data: [] })
  expect((await c.read()).some((e) => e.type === "permission.asked")).toBe(false)
  expect(await (await c.call("session/active")).json()).toEqual({ data: { [c.sessionID]: { type: "running" } } })
})

test("Kettu reads daemon activity before restoring waits on a fresh connection", async () => {
  await using c = await controlled()
  await c.call(`session/${c.sessionID}`)
  await c.reconnect()
  expect(await (await c.call("session/active")).json()).toEqual({ data: { [c.sessionID]: { type: "running" } } })
})

test("Kettu coalesces active reads and rejects a busy snapshot overtaken by idle", async () => {
  await using c = await controlled()
  const entered = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  c.routes.set("/session/status", async () => {
    entered.resolve()
    await release.promise
    return Response.json({ [c.sessionID]: { type: "busy" } })
  })
  const reads = Array.from({ length: 6 }, () => c.call("session/active"))
  await entered.promise
  c.push({ id: "idle", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "idle" } } })
  await c.read()
  release.resolve()
  expect(await Promise.all(reads.map(async (read) => (await read).json()))).toEqual(
    Array.from({ length: 6 }, () => ({ data: {} })),
  )
  expect(c.requests.filter((request) => request.startsWith("GET /session/status"))).toHaveLength(1)
})

for (const kind of ["permission", "form"] as const) {
  test(`Kettu closes a ${kind} once without replaying it after reconnect`, async () => {
    await using c = await controlled()
    c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
    if (kind === "permission")
      c.push({ id: "evt_wait", type: "permission.asked", properties: c.permission("wait_lost") })
    if (kind === "form")
      c.push({
        id: "evt_wait",
        type: "question.asked",
        properties: {
          id: "wait_lost",
          sessionID: c.sessionID,
          questions: [{ header: "Pick", question: "Pick one", options: [] }],
        },
      })
    await c.read()
    if (kind === "permission")
      c.push({
        id: "evt_reply",
        type: "permission.replied",
        properties: { sessionID: c.sessionID, requestID: "wait_lost", reply: "once" },
      })
    if (kind === "form")
      c.push({
        id: "evt_reply",
        type: "question.rejected",
        properties: { sessionID: c.sessionID, requestID: "wait_lost" },
      })
    const closed = (await c.read()).filter(
      (e) => e.type === (kind === "permission" ? "permission.replied" : "form.cancelled"),
    )
    expect(closed).toHaveLength(1)
    const restored = [...(await c.reconnect()), ...(await c.read("session.execution.started"))]
    expect(restored.filter((e) => /^(permission|form)\./.test(e.type))).toEqual([])
    expect(restored.some((e) => /execution\.(succeeded|failed|interrupted)/.test(e.type))).toBe(false)
    expect(await (await c.call("session/active")).json()).toEqual({ data: { [c.sessionID]: { type: "running" } } })
    expect(c.requests.every((x) => x.startsWith("GET "))).toBe(true)
  })
}

test("Kettu reconciles a disappeared wait on reconnect even when busy resumes before another GET", async () => {
  await using c = await controlled()
  c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
  c.push({ id: "evt_wait", type: "permission.asked", properties: c.permission("per_offline") })
  await c.read()
  const restored = [...(await c.reconnect()), ...(await c.read("session.execution.started"))]
  expect(restored).toContainEqual({
    type: "permission.replied",
    data: { sessionID: c.sessionID, requestID: "per_offline", reply: "cancelled" },
  })
  c.push({
    id: "evt_busy_again",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  expect((await c.read()).some((e) => e.type === "session.execution.started")).toBe(false)
  expect(c.requests.every((x) => x.startsWith("GET "))).toBe(true)
})

test("Kettu keeps offline pending waits after repeated server.connected on one stream", async () => {
  await using c = await controlled()
  const pending = c.permission("per_repeat_connect")
  c.permissions.push(pending)
  c.status("busy")
  await c.call(`session/${c.sessionID}/permission`)
  await c.read()
  c.push({ id: "evt_connected_2", type: "server.connected", properties: {} })
  await c.read()
  c.permissions.length = 0
  const restored = [...(await c.reconnect()), ...(await c.read("session.execution.started"))]
  expect(restored).toContainEqual({
    type: "permission.replied",
    data: { sessionID: c.sessionID, requestID: pending.id, reply: "cancelled" },
  })
})

test("Kettu numbers text and reasoning independently for each assistant", async () => {
  await using c = await controlled()
  c.status("busy")
  for (const messageID of ["msg_first", "msg_second"]) {
    c.update(c.assistant(messageID))
    for (const type of ["reasoning", "text"] as const) {
      c.part({
        id: messageID + type,
        messageID,
        sessionID: c.sessionID,
        type,
        text: "value",
        time: { start: 1, end: 2 },
      })
    }
  }
  const frames = await c.read()
  expect(
    frames
      .filter((event) => event.type === "session.text.ended" || event.type === "session.reasoning.ended")
      .map((event) => [event.data.assistantMessageID, event.type, event.data.ordinal]),
  ).toEqual([
    ["msg_first", "session.reasoning.ended", 0],
    ["msg_first", "session.text.ended", 0],
    ["msg_second", "session.reasoning.ended", 0],
    ["msg_second", "session.text.ended", 0],
  ])
})

test("Kettu seeds missing part predecessors once and renumbers after removal", async () => {
  await using c = await controlled()
  const info = c.assistant("msg_parts")
  const parts = ["prt_a", "prt_b"].map((id) => ({
    id,
    sessionID: c.sessionID,
    messageID: info.id,
    type: "reasoning",
    text: "",
    time: { start: 1 },
  }))
  c.routes.set(`/session/${c.sessionID}/message/${info.id}`, () => Response.json({ info, parts }))
  const delta = { sessionID: c.sessionID, messageID: info.id, partID: "prt_b", field: "text", delta: "more" }
  c.push({ id: "delta", type: "message.part.delta", properties: delta })
  expect((await c.read()).find((e) => e.type === "session.reasoning.delta")?.data.ordinal).toBe(1)
  c.push({
    id: "removed",
    type: "message.part.removed",
    properties: { sessionID: c.sessionID, messageID: info.id, partID: "prt_a" },
  })
  c.push({ id: "delta2", type: "message.part.delta", properties: delta })
  expect((await c.read()).find((e) => e.type === "session.reasoning.delta")?.data.ordinal).toBe(0)
  expect(c.requests.filter((request) => request.includes(`/message/${info.id}`))).toHaveLength(1)
})

test("Kettu settles a submitted prompt that fails before busy exactly once", async () => {
  await using c = await controlled()
  const error = { name: "UnknownError" as const, data: { message: "Agent not found" } }
  c.routes.set(`/session/${c.sessionID}/prompt_async`, () => {
    c.push({ id: "evt_early_error", type: "session.error", properties: { sessionID: c.sessionID, error } })
    return new Response(null, { status: 204 })
  })
  expect((await c.call(`session/${c.sessionID}/prompt`, { text: "run" })).ok).toBe(true)
  expect(await c.read()).toContainEqual({
    type: "session.execution.failed",
    data: { sessionID: c.sessionID, error: { type: "UnknownError", message: "Agent not found" } },
  })
  c.push({ id: "evt_same_error", type: "session.error", properties: { sessionID: c.sessionID, error } })
  expect((await c.read()).some((e) => e.type === "session.execution.failed")).toBe(false)
})

test("Kettu retains text and errors received before the first busy frame", async () => {
  await using c = await controlled()
  const info = c.assistant("msg_early")
  c.update(info)
  c.part({
    id: "prt_early",
    sessionID: c.sessionID,
    messageID: info.id,
    type: "text",
    text: "kept",
    time: { start: 1, end: 2 },
  })
  c.push({
    id: "error",
    type: "session.error",
    properties: { sessionID: c.sessionID, error: { name: "UnknownError", data: { message: "failed" } } },
  })
  c.push({ id: "idle", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "idle" } } })
  const events = await c.read()
  expect(events.filter((event) => event.type === "session.text.ended")).toMatchObject([{ data: { text: "kept" } }])
  expect(events.filter((event) => event.type === "session.execution.failed")).toHaveLength(1)
  expect(events.some((event) => event.type === "session.execution.succeeded")).toBe(false)
})

for (const failed of [false, true]) {
  test(`Kettu waits for the assistant after early idle (${failed ? "error" : "success"})`, async () => {
    await using c = await controlled()
    const info = c.assistant("msg_closing")
    c.status("busy")
    c.update(info)
    c.status("idle")
    expect((await c.read()).some((e) => /execution\.(succeeded|failed)/.test(e.type))).toBe(false)
    const error = failed ? { name: "UnknownError" as const, data: { message: "real failure" } } : undefined
    c.update({ ...info, time: { created: 1, completed: 2 }, error })
    expect(
      (await c.read()).filter((e) => e.type === `session.execution.${failed ? "failed" : "succeeded"}`),
    ).toHaveLength(1)
  })
}

for (const [status, expected] of [
  ["aborted", "interrupted"],
  ["error", "failed"],
] as const) {
  test(`Kettu shows the daemon's ${status} outcome for a request without a reply`, async () => {
    await using c = await controlled()
    const route = `session/${c.sessionID}`
    const {
      data: { id },
    } = envelope.parse(await (await c.call(`${route}/prompt`, { text: "start" })).json())
    c.routes.set(`/${route}/request_usage/${id}`, () =>
      Response.json({ status, error: status === "error" ? "real error" : undefined }),
    )
    const info = { id, sessionID: c.sessionID, role: "user", time: { created: 1 } }
    const parts = [{ id: "prt_user", messageID: id, type: "text", text: "start" }]
    c.routes.set("/" + route + "/message", () => Response.json([{ info, parts }]))
    const latest = await (await c.call(route + "/message?limit=100")).json()
    expect(latest.data.filter((row: { type: string }) => row.type === "idle")).toEqual([
      expect.objectContaining({ id: "idle:" + id, outcome: expected }),
    ])
  })
}

test("Kettu keeps a completed reply successful when a late stop finds no running work", async () => {
  await using c = await controlled()
  c.status("busy")
  c.update({ ...c.assistant("msg_done"), time: { created: 1, completed: 2 }, finish: "stop" })
  await c.read()
  c.routes.set(`/session/${c.sessionID}/abort`, () => Response.json(true))
  await c.call(`session/${c.sessionID}/interrupt`, {})
  c.status("idle")
  expect((await c.read()).filter((row) => row.type.startsWith("session.execution."))).toMatchObject([
    { type: "session.execution.succeeded" },
  ])
})

test("Kettu waits for a late manual compaction cancellation", async () => {
  await using c = await controlled()
  const sessionID = c.sessionID
  const info = { ...c.assistant("msg_summary"), summary: true }
  c.routes.set(`/session/${sessionID}/message`, () =>
    Response.json([
      { info: { id: info.parentID, role: "user", time: { created: 0 } }, parts: [{ type: "compaction", auto: false }] },
      { info, parts: [] },
    ]),
  )
  await c.call(`session/${sessionID}/form`)
  c.status("idle")
  const events = await c.read()
  c.update({
    ...info,
    time: { created: 1, completed: 2 },
    error: { name: "MessageAbortedError", data: { message: "cancelled" } },
  })
  expect(
    [...events, ...(await c.read())]
      .filter((e) => /execution\.(succeeded|interrupted)/.test(e.type))
      .map((e) => e.type),
  ).toEqual(["session.execution.interrupted"])
})

test("Kettu preserves and delivers every report in a batched background result", async () => {
  await using c = await controlled()
  const info = {
    id: "msg_reports",
    sessionID: c.sessionID,
    role: "user" as const,
    agent: "build",
    model: { providerID: "test", modelID: "model" },
    time: { created: 1 },
  }
  const parts = [
    { source: "subagent", childID: "ses_one", state: "completed" },
    { source: "shell", shellID: "shell_two", state: "completed" },
    { source: "subagent", childID: "ses_three", state: "error" },
  ].map((metadata, i) => ({
    id: `prt_report_${i}`,
    sessionID: c.sessionID,
    messageID: info.id,
    type: "text" as const,
    synthetic: true,
    text: `report ${i}`,
    metadata,
  }))
  expect(message({ info, parts })).toMatchObject({
    id: info.id,
    type: "synthetic",
    text: "report 0\n\nreport 1\n\nreport 2",
    metadata: { source: "subagent", childID: "ses_one", reports: parts.map((p) => p.metadata) },
  })
  c.update(info)
  for (const part of parts) c.part(part)
  const delivered = (await c.read()).filter((e) => e.type.startsWith("session.inbox."))
  expect(delivered.map((e) => e.type)).toEqual(
    parts.flatMap(() => ["session.inbox.enqueued", "session.inbox.delivered"]),
  )
  expect(delivered.map((e) => e.data.inboxID)).toEqual(parts.flatMap((p) => [p.id, p.id]))
  c.part(parts[0])
  expect((await c.read()).filter((e) => e.type.startsWith("session.inbox."))).toEqual([])
})

test("Kettu restores an active descendant through its idle real parent", async () => {
  await using c = await controlled()
  c.routes.set("/session/status", () => Response.json({ ses_leaf: { type: "busy" } }))
  c.routes.set("/session/ses_middle", () =>
    Response.json({ id: "ses_middle", parentID: c.sessionID, directory: c.directory, title: "Middle" }),
  )
  c.routes.set("/session/ses_leaf", () =>
    Response.json({ id: "ses_leaf", parentID: "ses_middle", directory: c.directory, title: "Leaf" }),
  )
  await c.call(`session/${c.sessionID}/form`)
  const events = await c.read()
  expect(events.filter((e) => e.type === "session.created")).toContainEqual({
    type: "session.created",
    data: { sessionID: "ses_leaf", parentID: "ses_middle", title: "Leaf", location: { directory: c.directory } },
  })
  expect(events.some((e) => e.type === "session.execution.started" && e.data.sessionID === "ses_leaf")).toBe(true)
  expect(events.some((e) => e.type.startsWith("session.execution.") && e.data.sessionID === "ses_middle")).toBe(false)
})

for (const consumed of [false, true]) {
  test(`Kettu restores a real wait after reconnect when its old creation was ${consumed ? "consumed" : "lost"}`, async () => {
    await using c = await controlled()
    const pending = c.permission("per_restore")
    c.permissions.push(pending)
    const controllers = new Map<string, AbortController>()
    const cards: AbortController[] = []
    const apply = (events: z.infer<typeof frame>[]) => {
      for (const event of events) {
        if (event.type === "permission.replied") {
          const id = String(event.data.requestID)
          controllers.get(id)?.abort()
          controllers.delete(id)
        }
        if (event.type === "permission.asked") {
          const id = String(event.data.id)
          const controller = new AbortController()
          controllers.set(id, controller)
          cards.push(controller)
        }
        expect(cards.filter((card) => !card.signal.aborted).length).toBeLessThanOrEqual(1)
      }
    }
    c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
    c.push({ id: "evt_wait", type: "permission.asked", properties: pending })
    const first = await c.read()
    if (consumed) apply(first)
    apply(await c.reconnect())
    expect(await (await c.call(`session/${c.sessionID}/permission`)).json()).toEqual({ data: [] })
    apply(await c.read())
    expect(cards.filter((card) => !card.signal.aborted)).toHaveLength(1)
    c.push({
      id: "evt_reply",
      type: "permission.replied",
      properties: { sessionID: c.sessionID, requestID: pending.id, reply: "once" },
    })
    apply(await c.read())
    expect(cards.filter((card) => !card.signal.aborted)).toHaveLength(0)
  })
}

test("Kettu keeps new in-flight requests and does not recreate a request answered during a read", async () => {
  await using c = await controlled()
  c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
  await c.read()
  const pending = c.permission("per_race")
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  c.routes.set("/permission", async () => {
    started.resolve()
    await release.promise
    return Response.json([pending])
  })
  const loading = c.call(`session/${c.sessionID}/permission`)
  await started.promise
  c.push({ id: "evt_wait", type: "permission.asked", properties: pending })
  c.push({
    id: "evt_answer",
    type: "permission.replied",
    properties: { sessionID: c.sessionID, requestID: pending.id, reply: "once" },
  })
  c.push({ id: "evt_other", type: "permission.asked", properties: { ...pending, id: "per_new" } })
  await c.read()
  release.resolve()
  expect(await (await loading).json()).toEqual({ data: [] })
  const events = await c.read()
  expect(events.some((e) => e.type === "permission.asked" || e.type === "permission.replied")).toBe(false)
})

test("Kettu still shows a real permission when the concurrent form query fails", async () => {
  await using c = await controlled()
  c.permissions.push(c.permission("per_live"))
  c.routes.set("/question", () => Response.json({ message: "unavailable" }, { status: 500 }))
  const results = await Promise.allSettled([
    c.call(`session/${c.sessionID}/permission`),
    c.call(`session/${c.sessionID}/form`),
  ])
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"])
  expect((await c.read()).filter((e) => e.type === "permission.asked")).toMatchObject([{ data: { id: "per_live" } }])
  c.push({ id: "evt_live", type: "permission.asked", properties: c.permissions[0] })
  expect((await c.read()).filter((e) => e.type === "permission.asked")).toHaveLength(0)
})

test("Kettu settles an early submission failure after reconnect missed the previous idle", async () => {
  await using c = await controlled()
  c.push({
    id: "evt_old_busy",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  await c.read()
  c.routes.set("/session/status", () => Response.json({}))
  await c.reconnect()
  expect(await (await c.call("session/active")).json()).toEqual({ data: {} })
  c.routes.set(`/session/${c.sessionID}/prompt_async`, () => {
    c.push({
      id: "evt_failure",
      type: "session.error",
      properties: {
        sessionID: c.sessionID,
        error: { name: "UnknownError", data: { message: "Agent not found" } },
      },
    })
    return new Response(null, { status: 204 })
  })
  await c.call(`session/${c.sessionID}/prompt`, { text: "retry after idle" })
  expect((await c.read()).filter((e) => e.type === "session.execution.failed")).toMatchObject([
    { data: { sessionID: c.sessionID, error: { message: "Agent not found" } } },
  ])
})

test("Kettu uses one online card path even when a permission query begins before busy", async () => {
  await using c = await controlled()
  c.routes.set("/session/status", () => Response.json({}))
  const pending = c.permission("per_from_idle")
  c.permissions.push(pending)
  expect(await (await c.call(`session/${c.sessionID}/permission`)).json()).toEqual({ data: [] })
  c.push({
    id: "evt_new_busy",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  c.push({ id: "evt_new_wait", type: "permission.asked", properties: pending })
  expect((await c.read()).filter((e) => e.type === "permission.asked")).toMatchObject([{ data: { id: pending.id } }])
})

test("Kettu restores the title on resume and stream catch-up even when the session is idle", async () => {
  await using c = await controlled()
  const route = `session/${c.sessionID}`
  c.routes.set("/session/status", () => Response.json({}))
  const row = { id: c.sessionID, directory: c.directory, title: "Renamed in the TUI" }
  c.routes.set(`/${route}`, () => Response.json(row))
  await c.call(route)
  await c.read()
  await Promise.all([c.call(`${route}/permission`), c.call(`${route}/form`)])
  expect(await c.read()).toEqual([{ type: "session.renamed", data: { sessionID: row.id, title: row.title } }])

  row.title = "Changed while disconnected"
  await c.reconnect()
  await c.call(`${route}/message?limit=40`)
  expect(await c.read()).toEqual([{ type: "session.renamed", data: { sessionID: row.id, title: row.title } }])
})

for (const [auto, status, name] of [
  [true, 409, "SessionBusyError"],
  [false, 500, "ServerError"],
] as const) {
  test(`Kettu preserves a rejected compact (${name}) with another marker`, async () => {
    await using c = await controlled()
    const route = `session/${c.sessionID}`
    await c.call(route + "/model", { model: { providerID: "test", id: "model" } })
    c.routes.set("/" + route + "/summarize", async () => {
      c.status("busy")
      c.part({ id: "prt_marker", sessionID: c.sessionID, messageID: "msg_marker", type: "compaction", auto })
      await c.read()
      return Response.json({ name }, { status })
    })
    expect((await c.call(route + "/compact", {}).catch(errorResponse)).status).toBe(status)
  })
}

for (const snapshotKind of ["pending", "committed", "previous"] as const) {
  const committed = snapshotKind === "committed"
  test(`Kettu merges live summary parts with a ${snapshotKind} snapshot`, async () => {
    await using c = await controlled()
    const sessionID = c.sessionID
    const info = { ...c.assistant("msg_summary"), summary: true, mode: "compaction", parentID: "msg_parent" }
    const body = { id: "prt_body", sessionID, messageID: info.id, type: "text" as const, text: "Full summary" }
    const evidence = { ...body, id: "prt_evidence", text: "## Evidence Handoff", synthetic: true }
    const entered = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    c.routes.set(`/session/${sessionID}/message`, async () => {
      const previous = snapshotKind === "previous"
      const snapshotID = previous ? "msg_previous" : info.id
      const snapshot = [
        {
          info: {
            ...info,
            id: snapshotID,
            time: { created: 1, completed: snapshotKind === "pending" ? undefined : 2 },
          },
          parts: committed
            ? [body, evidence]
            : [{ ...body, id: previous ? "prt_previous" : body.id, messageID: snapshotID, text: "Partial" }],
        },
      ]
      entered.resolve()
      await release.promise
      return Response.json(snapshot)
    })
    await c.reconnect()
    const restoring = c.call(`session/${sessionID}/form`)
    await entered.promise
    c.push({ id: "evt_summary", type: "message.updated", properties: { sessionID, info } })
    c.push({
      id: "evt_body",
      type: "message.part.updated",
      properties: {
        sessionID,
        part: { ...body, text: committed ? "Partial" : body.text },
        time: 1,
      },
    })
    const events = await c.read()
    release.resolve()
    await restoring
    events.push(...(await c.read()))
    if (!committed) {
      c.push({ id: "evt_evidence", type: "message.part.updated", properties: { sessionID, part: evidence, time: 3 } })
      c.push({ id: "evt_commit", type: "session.compacted", properties: { sessionID } })
    }
    c.push({ id: "evt_idle", type: "session.status", properties: { sessionID, status: { type: "idle" } } })
    events.push(...(await c.read()))
    expect(events.filter((row) => row.type === "session.compaction.ended")).toMatchObject([
      { data: { text: "Full summary\n\n## Evidence Handoff" } },
    ])
    expect(events.some((row) => row.type === "session.compaction.failed")).toBe(false)
  })
}

test("Kettu restores an idle compaction without a waiting request", async () => {
  await using c = await controlled()
  const info = { ...c.assistant("msg_idle_summary"), summary: true }
  c.push({ id: "open", type: "message.updated", properties: { sessionID: c.sessionID, info } })
  await c.read()
  c.routes.set("/session/status", () => Response.json({}))
  c.routes.set(`/session/${c.sessionID}/message`, () =>
    Response.json([
      {
        info: { ...info, time: { created: 1, completed: 2 } },
        parts: [
          {
            id: "prt_summary",
            messageID: info.id,
            type: "text",
            text: "Recovered\n\n## Evidence Handoff",
            synthetic: true,
          },
        ],
      },
    ]),
  )
  await c.reconnect()
  await c.call("session/active")
  expect((await c.read("session.compaction.ended")).at(-1)?.data.text).toBe("Recovered\n\n## Evidence Handoff")
  expect(c.requests.some((request) => request.startsWith(`GET /session/${c.sessionID}/message?`))).toBe(true)
})

test("Kettu keeps completed compactions in history instead of replaying them on attachment", async () => {
  await using c = await controlled()
  const route = `session/${c.sessionID}`
  const info = { id: "msg_summary", role: "assistant", summary: true, time: { created: 1, completed: 2 } }
  c.routes.set(`/${route}/message`, () =>
    Response.json([
      { info, parts: [{ id: "prt_old", messageID: info.id, type: "text", text: "Old summary" }] },
      { info: { id: "msg_later", role: "user", time: { created: 3 } }, parts: [] },
    ]),
  )
  expect(await (await c.call(`${route}/message?order=asc`)).json()).toMatchObject({
    data: [{ type: "compaction", status: "completed", summary: "Old summary" }, { id: "msg_later" }],
  })
  await c.call(`${route}/form`)
  const events = await c.read()
  expect(events.some((row) => row.type === "session.execution.started")).toBe(true)
  expect(events.filter((row) => row.type.startsWith("session.compaction."))).toEqual([])

  c.routes.set("/session/status", () => Response.json({}))
  await c.reconnect()
  await c.call(`${route}/permission`)
  expect((await c.read()).filter((row) => row.type.startsWith("session.compaction."))).toEqual([])
})

for (const phase of ["pending", "committed", "idle", "outside"] as const) {
  test(`Kettu restores the complete compaction after reconnect while ${phase}`, async () => {
    await using c = await controlled()
    const sessionID = c.sessionID
    const info = { ...c.assistant("msg_summary"), summary: true, mode: "compaction", parentID: "msg_parent" }
    const body = { id: "prt_body", sessionID, messageID: info.id, type: "text" as const, text: "Summary" }
    const evidence = { ...body, id: "prt_evidence", text: "## Evidence Handoff", synthetic: true }
    c.push({ id: "evt_busy", type: "session.status", properties: { sessionID, status: { type: "busy" } } })
    c.push({ id: "evt_summary", type: "message.updated", properties: { sessionID, info } })
    c.push({ id: "evt_body", type: "message.part.updated", properties: { sessionID, part: body, time: 1 } })
    await c.read()
    if (phase !== "pending") info.time.completed = 2
    if (phase === "idle") c.routes.set("/session/status", () => Response.json({}))
    c.routes.set(`/session/${sessionID}/message`, (request) => {
      const rows = [
        { info, parts: phase === "pending" ? [body] : [body, evidence] },
        ...Array.from({ length: phase === "outside" ? 600 : 599 }, (_, i) => ({
          info: { id: `msg_later_${i}`, sessionID, role: "user", time: { created: 3 + i } },
          parts: [],
        })),
      ]
      const limit = Number(new URL(request.url).searchParams.get("limit"))
      expect(limit).toBe(600)
      return Response.json(rows.slice(-limit))
    })
    c.routes.set(`/session/${sessionID}/message/${info.id}`, () => Response.json({ info, parts: [body, evidence] }))
    await c.reconnect()
    const second = frames(await c.call("event"))
    expect((await second.next()).value?.type).toBe("server.connected")
    await c.call(`session/${sessionID}/form`)
    const restored = await c.read()
    expect(restored.filter((row) => row.type === "session.compaction.started")).toMatchObject([
      { data: { inputID: info.id } },
    ])
    if (phase === "idle") expect(restored.some((row) => row.type === "session.execution.started")).toBe(false)
    if (phase === "pending") {
      expect(restored.some((row) => row.type === "session.compaction.ended")).toBe(false)
      const history = z
        .object({ data: z.array(z.record(z.string(), z.unknown())) })
        .parse(await (await c.call(`session/${sessionID}/message?limit=600`)).json())
      expect(history.data.find((row) => row.type === "compaction")?.status).toBe("running")
      c.push({ id: "evt_evidence", type: "message.part.updated", properties: { sessionID, part: evidence, time: 4 } })
      c.push({ id: "evt_commit", type: "session.compacted", properties: { sessionID } })
    }
    c.push({ id: "evt_idle", type: "session.status", properties: { sessionID, status: { type: "idle" } } })
    const finished = [...restored, ...(await c.read())]
    expect(finished.filter((row) => row.type === "session.compaction.ended")).toMatchObject([
      { data: { text: "Summary\n\n## Evidence Handoff" } },
    ])
    expect(finished.some((row) => row.type === "session.compaction.failed")).toBe(false)
    if (phase === "pending") info.time.completed = 5
    await c.reconnect()
    await c.call(`session/${sessionID}/form`)
    expect((await c.read()).filter((row) => row.type.startsWith("session.compaction."))).toEqual([])
    const replay = []
    for await (const row of second) {
      if (row.type === "server.heartbeat") break
      if (row.type.startsWith("session.compaction.")) replay.push(row)
    }
    expect(replay).toEqual(restored.filter((row) => row.type.startsWith("session.compaction.")))
  })
}

test("Kettu explicitly restores the first root start lost before metadata was consumed", async () => {
  await using c = await controlled()
  const metadata = await c.call(`session/${c.sessionID}`)
  const part = {
    id: "prt_first",
    type: "tool" as const,
    sessionID: c.sessionID,
    messageID: "msg_first",
    callID: "call_first",
    tool: "read",
    state: { status: "running" as const, input: { filePath: "/test/source.ts" }, time: { start: 0 } },
  }
  c.routes.set(`/session/${c.sessionID}/message`, () =>
    Response.json([
      {
        info: {
          id: part.messageID,
          role: "assistant",
          agent: "build",
          providerID: "test",
          modelID: "model",
          time: { created: 0 },
        },
        parts: [part],
      },
    ]),
  )
  c.push({
    id: "evt_before_open",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  c.push({
    id: "evt_tool_before_open",
    type: "message.part.updated",
    properties: { sessionID: c.sessionID, part, time: 0 },
  })
  // 原生客户端尚未创建会话对象，忽略元数据返回前到达的生命周期帧。
  await c.read()
  await metadata.json()
  await Promise.all([c.call(`session/${c.sessionID}/permission`), c.call(`session/${c.sessionID}/form`)])
  const restored = await c.read()
  expect(restored.filter((e) => e.type === "session.execution.started")).toEqual([
    { type: "session.execution.started", data: { sessionID: c.sessionID } },
  ])
  expect(restored).toContainEqual({
    type: "session.tool.called",
    data: {
      sessionID: c.sessionID,
      assistantMessageID: part.messageID,
      id: "msg_first:call_first",
      input: part.state.input,
    },
  })
  await Promise.all([c.call(`session/${c.sessionID}/permission`), c.call(`session/${c.sessionID}/form`)])
  expect((await c.read()).some((e) => e.type === "session.execution.started")).toBe(false)
})
test("Kettu synchronizes first attachment even if busy advances during both pending reads", async () => {
  await using c = await controlled()
  const metadata = await c.call(`session/${c.sessionID}`)
  c.push({
    id: "evt_before_open",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  await c.read()
  await metadata.json()
  const history = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  c.routes.set(`/session/${c.sessionID}/message`, async () => {
    history.resolve()
    await release.promise
    return Response.json([])
  })
  const attaching = Promise.all([c.call(`session/${c.sessionID}/permission`), c.call(`session/${c.sessionID}/form`)])
  await Promise.race([history.promise, attaching])
  c.push({
    id: "evt_next_step",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  const duringRead = await c.read()
  release.resolve()
  await attaching
  const events = [...duringRead, ...(await c.read())]
  expect(c.requests.filter((request) => request.startsWith(`GET /session/${c.sessionID}/message?`))).toHaveLength(1)
  expect(events.filter((e) => e.type === "session.execution.started")).toEqual([
    { type: "session.execution.started", data: { sessionID: c.sessionID } },
  ])
})

test("Kettu cannot reopen an execution from a busy snapshot delivered after real idle", async () => {
  await using c = await controlled()
  const restore = { messagesRead: false }
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  c.routes.set(`/session/${c.sessionID}/message`, () => {
    restore.messagesRead = true
    return Response.json([])
  })
  c.routes.set("/session/status", async () => {
    if (restore.messagesRead) {
      started.resolve()
      await release.promise
    }
    return Response.json({ [c.sessionID]: { type: "busy" } })
  })
  const loading = c.call(`session/${c.sessionID}/form`)
  await started.promise
  c.push({
    id: "evt_running",
    type: "session.status",
    properties: { sessionID: c.sessionID, status: { type: "busy" } },
  })
  await c.read()
  c.push({ id: "evt_done", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "idle" } } })
  expect((await c.read()).some((e) => e.type === "session.execution.succeeded")).toBe(true)
  release.resolve()
  await loading
  expect((await c.read()).some((e) => e.type === "session.execution.started")).toBe(false)
})

test("Kettu forgets only its binding and can attach to an existing TUI permission later", async () => {
  await using c = await controlled()
  c.push({ id: "evt_busy", type: "session.status", properties: { sessionID: c.sessionID, status: { type: "busy" } } })
  await c.read()
  await c.call(`session/${c.sessionID}`, undefined, "DELETE")
  expect(await (await c.call("session/active")).json()).toEqual({ data: {} })
  expect(await c.reconnect()).toEqual([])
  const pending = c.permission("per_tui")
  c.permissions.push(pending)
  c.push({ id: "evt_unbound", type: "permission.asked", properties: pending })
  expect((await c.read()).some((e) => e.type === "permission.asked")).toBe(false)
  await c.call(`session/${c.sessionID}`)
  await c.call(`session/${c.sessionID}/permission`)
  expect((await c.read()).filter((e) => e.type === "permission.asked")).toMatchObject([{ data: { id: pending.id } }])
  expect(c.requests.every((r) => r.startsWith("GET "))).toBe(true)
  await c.call(`session/${c.sessionID}/permission/${pending.id}/reply`, { decision: "once" })
  expect(c.bodies.get(`POST /permission/${pending.id}/reply`)).toEqual({ reply: "once" })
})

test("Kettu bounds initial and normal history and passes older-page cursors to the daemon", async () => {
  await using c = await controlled()
  const rows = Array.from({ length: 1201 }, (_, i) => ({
    info: { id: `msg_${String(i).padStart(3, "0")}`, role: "user", time: { created: i } },
    parts: [{ type: "text", text: String(i) }],
  }))
  c.routes.set(`/session/${c.sessionID}/message`, (req) => {
    const query = new URL(req.url).searchParams
    const limit = Number(query.get("limit"))
    const before = query.get("before")
    const end = before
      ? z.object({ time: z.number() }).parse(JSON.parse(Buffer.from(before, "base64url").toString())).time
      : Infinity
    const items = rows.filter((row) => row.info.time.created < end).slice(-limit)
    return Response.json(items)
  })
  c.routes.set(`/session/${c.sessionID}/message/msg_120`, () => Response.json(rows[120]))
  const route = `session/${c.sessionID}/message`
  const page = z.object({
    data: z.array(z.object({ id: z.string() })),
    cursor: z.object({ next: z.string().nullable() }),
  })
  const first = page.parse(await (await c.call(route + "?order=asc&limit=100")).json())
  expect(first.data).toHaveLength(1200)
  expect(first.data[0].id).toBe("msg_001")
  expect(first.cursor.next).toBeNull()
  expect(page.parse(await (await c.call(route)).json()).data).toHaveLength(120)
  expect(page.parse(await (await c.call(route + "?limit=100")).json()).data).toHaveLength(160)
  expect(page.parse(await (await c.call(route + "?limit=300")).json()).data).toHaveLength(300)
  expect(page.parse(await (await c.call(route + "?limit=1200")).json()).data).toHaveLength(1200)
  expect((await c.call(route + "?limit=1201").catch(errorResponse)).status).toBe(400)
  const cursor = Buffer.from(JSON.stringify({ id: "msg_120", time: 120 })).toString("base64url")
  const older = page.parse(await (await c.call(route + "?cursor=" + cursor)).json())
  expect(older.data).toHaveLength(120)
  expect(page.parse(await (await c.call(route + "?cursor=" + cursor + "&limit=100")).json()).data).toHaveLength(100)
  expect(older.data.some((row) => row.id === "msg_000")).toBe(true)
  const native = Buffer.from(JSON.stringify({ id: "msg_120", order: "desc", direction: "next" })).toString("base64url")
  expect(page.parse(await (await c.call(route + "?cursor=" + native)).json()).data).toEqual(older.data)
  expect(page.parse(await (await c.call(route + "?cursor=" + native + "&limit=100")).json()).data).toHaveLength(100)
  expect(c.requests.some((p) => new URL(p.slice(4), "http://daemon").searchParams.get("before") === cursor)).toBe(true)
})

test("Kettu consumes model and agent independently and ignores an older consumed selection", async () => {
  await using c = await controlled()
  const route = `session/${c.sessionID}`
  const first = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const row = {
    id: c.sessionID,
    directory: c.directory,
    time: {},
    agent: "base",
    model: { providerID: "test", id: "B" },
  }
  c.routes.set("/" + route, () => Response.json(row))
  c.routes.set(`/session/${c.sessionID}/prompt_async`, async () => {
    first.resolve()
    await release.promise
    return new Response(null, { status: 204 })
  })
  await c.call(`${route}/model`, { model: { providerID: "test", id: "A" } })
  const sending = c.call(`${route}/prompt`, { text: "first" })
  await first.promise
  await c.call(`${route}/agent`, { agent: "next" })
  release.resolve()
  await sending
  await c.call(`${route}/prompt`, { text: "second" })
  expect(c.bodies.get(`POST /session/${c.sessionID}/prompt_async`)).toMatchObject({
    model: { modelID: "B" },
    agent: "next",
  })

  const entered = Promise.withResolvers<void>()
  const resume = Promise.withResolvers<void>()
  c.routes.set("/" + route, async () => {
    c.routes.set("/" + route, () => Response.json(row))
    entered.resolve()
    await resume.promise
    return Response.json(row)
  })
  const old = c.call(`${route}/model`, { model: { providerID: "test", id: "A" } })
  await entered.promise
  await c.call(`${route}/model`, { model: { providerID: "test", id: "C" } })
  await c.call(`${route}/prompt`, { text: "use C" })
  resume.resolve()
  await old
  await c.call(`${route}/prompt`, { text: "after old selection" })
  expect(c.bodies.get(`POST /session/${c.sessionID}/prompt_async`)).toMatchObject({
    model: { modelID: "B" },
    agent: "base",
  })
})

test("Kettu passes model, variant, instructions, attachments, commands and movement through the SDK", async () => {
  await using c = await controlled()
  c.routes.set("/config", () => Response.json({ model: "test/model" }))
  c.routes.set("/config/providers", () =>
    Response.json({
      providers: [
        {
          id: "test",
          models: { model: { id: "model", name: "Demo", variants: { high: {} }, limit: { context: 100 } } },
        },
      ],
    }),
  )
  c.routes.set("/command", () => Response.json([{ name: "check" }]))
  expect(await (await c.call("model/default")).json()).toEqual({ data: { providerID: "test", id: "model" } })
  expect(await (await c.call("model")).json()).toMatchObject({
    data: [{ providerID: "test", id: "model", variants: [{ id: "high" }] }],
  })
  const route = `session/${c.sessionID}`
  const model = { providerID: "test", id: "model", variant: "high" }
  await c.call(`${route}/model`, { model })
  await c.call(`${route}/agent`, { agent: "build" })
  await c.call(`experimental/session/${c.sessionID}/instructions/entries/kettu`, { value: "local instructions" }, "PUT")
  await c.call(`${route}/prompt`, { text: "Hello", files: [{ uri: "data:text/plain;base64,YQ==", name: "a.txt" }] })
  expect(c.bodies.get(`POST /session/${c.sessionID}/prompt_async`)).toMatchObject({
    agent: "build",
    model: { providerID: "test", modelID: "model" },
    variant: "high",
    system: "local instructions",
    parts: [
      { type: "file", filename: "a.txt", mime: "text/plain" },
      { type: "text", text: "Hello" },
    ],
  })
  await c.call(`${route}/model`, { model })
  await c.call(`${route}/command`, { name: "check", text: "details" })
  expect(c.bodies.get(`POST /session/${c.sessionID}/command`)).toMatchObject({
    command: "check",
    arguments: "details",
    model: "test/model",
    variant: "high",
  })
  await c.call(`${route}/compact`, {})
  expect(c.bodies.get(`POST /session/${c.sessionID}/summarize`)).toMatchObject({
    providerID: "test",
    modelID: "model",
    variant: "high",
  })
  await c.call(`${route}/move`, { directory: "/moved" })
  expect(c.bodies.get("POST /experimental/control-plane/move-session")).toMatchObject({
    sessionID: c.sessionID,
    destination: { directory: "/moved" },
    moveChanges: false,
  })
  await c.call("session/active")
  expect(
    c.requests
      .filter((p) => p.startsWith("GET /session/status"))
      .map((p) => new URL(p.slice(4), "http://daemon").searchParams.get("directory")),
  ).toContain("/moved")
  await c.call(`experimental/session/${c.sessionID}/instructions/entries/kettu`, undefined, "DELETE")
  expect(await (await c.call(`experimental/session/${c.sessionID}/instructions/entries`)).json()).toEqual({ data: [] })
})

function client(url: string) {
  const sdk = createOpencodeClient({ baseUrl: url })
  const authorization = "Basic test"
  const fetch = handler(sdk, authorization)
  const request = (path: string, body?: object, method = body ? "POST" : "GET") => {
    const init = { method, headers: { authorization }, ...(body && { body: JSON.stringify(body) }) }
    return fetch(new Request(`http://localhost/api/${path}`, init))
  }
  const call = (path: string, body?: object, method?: string) =>
    Effect.promise(async () => {
      const result = await request(path, body, method)
      if (!result.ok) throw new Error(`${path}: ${result.status} ${await result.text()}`)
      return result.json()
    })
  return { sdk, fetch, request, call }
}

async function* frames(response: Response) {
  if (!response.body) throw new Error("missing event stream")
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ""
  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) return
      const blocks = (rest + chunk.value).split("\n\n")
      rest = blocks.pop() ?? ""
      for (const data of blocks) {
        if (data.startsWith("data: ")) yield frame.parse(JSON.parse(data.slice(6)))
      }
    }
  } finally {
    await reader.cancel()
  }
}

const open = Effect.fn("test.openKettu")(function* () {
  const server = yield* HttpServer.HttpServer
  const c = client(HttpServer.formatAddress(server.address))
  const stream = frames(yield* Effect.promise(() => c.request("event")))
  yield* Effect.addFinalizer(() => Effect.promise(() => stream.return(undefined)))
  const seen: z.infer<typeof frame>[] = []
  const wait = (type: string, matches?: (data: Record<string, unknown>) => boolean) =>
    Effect.promise(async () => {
      for (;;) {
        const next = await stream.next()
        if (next.done) throw new Error(`stream closed before ${type}`)
        seen.push(next.value)
        if (next.value.type === type && (!matches || matches(next.value.data))) return next.value.data
      }
    })
  yield* wait("server.connected")
  return { ...c, wait, seen }
})

it.live(
  "Kettu receives the real title without first localizing a timestamp placeholder",
  () =>
    provideTmpdirServer(
      ({ dir }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const created = yield* c.call("session", { location: { directory: dir } })
          const { data } = envelope.parse(created)
          const target = { sessionID: data.id, directory: dir }
          const listed = yield* c.call(`session?directory=${encodeURIComponent(dir)}`)
          yield* Effect.promise(() =>
            c.sdk.session.update({ ...target, metadata: { test: true } }, { throwOnError: true }),
          )
          const title = "Investigate a dropped connection"
          yield* Effect.promise(() => c.sdk.session.update({ ...target, title }, { throwOnError: true }))
          yield* c.wait("session.renamed", (row) => row.title === title)
          expect(c.seen.filter((e) => e.type === "session.renamed")).toEqual([
            { type: "session.renamed", data: { sessionID: data.id, title } },
          ])
          expect(created).not.toHaveProperty("data.title")
          expect(listed).not.toHaveProperty("data.0.title")
          expect(yield* c.call(`session/${data.id}`)).toMatchObject({ data: { title } })
        }),
      { config: verifierConfig },
    ),
  40_000,
)

it.live(
  "Kettu applies a real approval and stages file rewind and restore",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          const filePath = `${dir}/approved.txt`
          yield* llm.tool("write", { filePath, content: "approved" })
          yield* llm.text("saved")
          yield* c.call(`${route}/prompt`, { text: "write approved" })
          const pending = z.object({ id: z.string() }).parse(yield* c.wait("permission.asked"))
          yield* c.call(`${route}/permission/${pending.id}/reply`, { decision: "once" })
          yield* c.wait("permission.replied")
          yield* c.wait("session.execution.succeeded")
          expect(yield* Effect.promise(() => Bun.file(filePath).text())).toBe("approved")
          const history = z
            .object({ data: z.array(z.object({ id: z.string(), type: z.string() })) })
            .parse(yield* c.call(`${route}/message?order=asc`))
          const messageID = z.string().parse(history.data.find((m) => m.type === "user")?.id)
          const unsupported = yield* Effect.promise(() =>
            c.request(`${route}/revert`, { messageID, files: false }).catch(errorResponse),
          )
          expect(unsupported.status).toBe(409)
          yield* c.call(`${route}/revert`, { messageID, files: true })
          expect(yield* Effect.promise(() => Bun.file(filePath).exists())).toBe(false)
          yield* c.call(`${route}/revert/commit`, {})
          yield* c.call(`${route}/revert`, undefined, "DELETE")
          expect(yield* Effect.promise(() => Bun.file(filePath).text())).toBe("approved")
          const denied = `${dir}/denied.txt`
          yield* llm.tool("write", { filePath: denied, content: "not approved" })
          yield* llm.text("denied")
          yield* c.call(`${route}/prompt`, { text: "attempt another edit" })
          const next = z.object({ id: z.string() }).parse(yield* c.wait("permission.asked"))
          yield* c.call(`${route}/permission/${next.id}/reply`, { decision: "reject" })
          yield* c.wait("permission.replied")
          yield* c.wait("session.execution.succeeded")
          expect(yield* Effect.promise(() => Bun.file(denied).exists())).toBe(false)
        }),
      { git: true, config: (url) => ({ ...verifierConfig(url), permission: { edit: "ask" } }) },
    ),
  40_000,
)

it.live(
  "Kettu rejects a real question without leaving a waiting form",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          yield* llm.tool("question", {
            questions: [{ header: "Pick", question: "Which?", options: [{ label: "A", description: "First" }] }],
          })
          yield* llm.text("declined")
          yield* c.call(`${route}/prompt`, { text: "ask" })
          const event = z.object({ form: z.object({ id: z.string() }) }).parse(yield* c.wait("form.created"))
          yield* c.call(`${route}/form/${event.form.id}`, undefined, "DELETE")
          yield* c.wait("form.cancelled")
          yield* c.wait("session.execution.succeeded")
          expect(yield* c.call(`${route}/form`)).toEqual({ data: [] })
          expect(c.seen.some((e) => e.type === "session.tool.failed")).toBe(true)
        }),
      { config: verifierConfig },
    ),
  40_000,
)

it.live("Kettu preserves the daemon's HTTP status for a missing session", () =>
  Effect.gen(function* () {
    const server = yield* HttpServer.HttpServer
    const c = client(HttpServer.formatAddress(server.address))
    const response = yield* Effect.promise(() => c.request("session/ses_missing").catch(errorResponse))
    expect(response.status).toBe(404)
  }),
)

it.live(
  "Kettu native forms resume on the daemon and steer without ending the pending tool",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          expect((yield* Effect.promise(() => c.fetch(new Request("http://localhost/api/info")))).status).toBe(401)
          expect(yield* c.call("info")).toMatchObject({ version: expect.stringContaining("2.3.2") })
          const query = `?location%5Bdirectory%5D=${encodeURIComponent(dir)}`
          expect(yield* c.call("model" + query)).toMatchObject({
            data: expect.arrayContaining([expect.objectContaining({ id: "test-model" })]),
          })
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          yield* c.call(`${route}/model`, { model: { providerID: "test", id: "test-model", variant: "high" } })
          yield* c.call(`${route}/agent`, { agent: "build" })
          yield* llm.tool("question", {
            questions: [
              { header: "Pick", question: "Which?", multiple: true, options: [{ label: "A", description: "First" }] },
            ],
          })
          yield* llm.text("answered")
          yield* c.call(`${route}/prompt`, { text: "Ask" })
          yield* c.wait("session.execution.started")
          const { form } = yield* c.wait("form.created")
          const asked = z.object({ id: z.string() }).parse(form)
          expect(form).toMatchObject({
            metadata: { kind: "question" },
            fields: [{ type: "multiselect", custom: true }],
          })
          const server = yield* HttpServer.HttpServer
          expect(yield* client(HttpServer.formatAddress(server.address)).call(`${route}/form`)).toEqual({
            data: [form],
          })
          expect(yield* c.call(`${route}/form`)).toEqual({ data: [] })
          const joined = yield* open()
          yield* joined.call(route)
          expect(yield* joined.call(`${route}/form`)).toEqual({ data: [] })
          expect(yield* joined.wait("session.execution.started")).toMatchObject({ sessionID: data.id })
          expect(yield* joined.wait("form.created")).toMatchObject({ form })
          const extra = envelope.parse(yield* c.call(`${route}/prompt`, { text: "Extra", delivery: "steer" }))
          yield* joined.call(`${route}/form/${asked.id}/reply`, { answer: { "0": ["A", "Custom"] } })
          yield* c.wait("form.replied")
          expect(c.seen.filter((e) => e.type === "form.created").map((e) => e.data.form)).toEqual([form])
          yield* c.wait("session.execution.succeeded")
          yield* joined.wait("session.execution.succeeded")
          expect(c.seen.find((e) => e.type === "session.tool.success")?.data).toMatchObject({
            metadata: { answers: [["A", "Custom"]] },
          })
          expect(c.seen.some((e) => e.type === "session.text.ended" && e.data.text === "answered")).toBe(true)
          expect(yield* c.call(`${route}/form`)).toEqual({ data: [] })
          expect(yield* joined.call("session/active")).toEqual({ data: {} })
          expect(yield* c.call(`session?directory=${encodeURIComponent(dir)}&parentID=null&limit=100`)).toMatchObject({
            data: [{ id: data.id }],
          })
          const history = `${route}/message?order=asc`
          const before = yield* c.call(history)
          expect(before).toMatchObject({
            data: expect.arrayContaining([expect.objectContaining({ id: extra.data.id, text: "Extra" })]),
          })
          const cut = yield* c.call(`${route}/revert/stage`, { messageID: extra.data.id, files: true })
          expect(cut).toMatchObject({ data: { revert: { messageID: extra.data.id } } })
          const kept = yield* c.call(history)
          expect(kept).toMatchObject({ data: expect.arrayContaining([expect.objectContaining({ text: "Ask" })]) })
          expect(kept).not.toMatchObject({
            data: expect.arrayContaining([expect.objectContaining({ id: extra.data.id })]),
          })
          yield* c.call(`${route}/revert`, undefined, "DELETE")
          expect(yield* c.call(history)).toEqual(before)
        }),
      { config: verifierConfig },
    ),
  40_000,
)

it.live(
  "Kettu delete forgets local settings but the daemon keeps the original thread and its children",
  () =>
    provideTmpdirServer(
      ({ dir }) =>
        Effect.gen(function* () {
          const server = yield* HttpServer.HttpServer
          const url = HttpServer.formatAddress(server.address)
          const c = client(url)
          const sdk = c.sdk.session
          const opts = { throwOnError: true } as const
          const { data: parent } = yield* Effect.promise(() => sdk.create({ directory: dir }, opts))
          const { data: child } = yield* Effect.promise(() => sdk.create({ directory: dir, parentID: parent.id }, opts))
          const route = `session/${parent.id}`
          const instructions = `experimental/${route}/instructions/entries`
          yield* Effect.promise(() =>
            sdk.prompt(
              {
                directory: dir,
                sessionID: parent.id,
                noReply: true,
                parts: [{ type: "text", text: "from TUI" }],
              },
              opts,
            ),
          )
          const history = yield* c.call(`${route}/message?order=asc`)
          expect(history).toMatchObject({ data: [{ type: "user", text: "from TUI" }] })
          yield* c.call(`${route}/agent`, { agent: "plan" })
          yield* c.call(`${instructions}/kettu`, { value: "local context" }, "PUT")
          yield* c.call(route, undefined, "DELETE")
          expect(yield* c.call(instructions)).toEqual({ data: [] })
          expect(yield* c.call(route)).not.toMatchObject({ data: { agent: "plan" } })
          const reopened = client(url)
          expect(yield* reopened.call(`session?directory=${encodeURIComponent(dir)}&parentID=null`)).toMatchObject({
            data: [{ id: parent.id }],
          })
          expect(yield* reopened.call(`${route}/message?order=asc`)).toEqual(history)
          expect(yield* reopened.call(`session/${child.id}`)).toMatchObject({ data: { parentID: parent.id } })
        }),
      { config: verifierConfig },
    ),
  40_000,
)

it.live(
  "Kettu maps goal commands, permissions, interruption and session fork to the same daemon",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          yield* c.call(`${route}/command`, { name: "goal", text: "Build this" })
          const state = yield* Effect.promise(() =>
            c.sdk.session.goal({ directory: dir, sessionID: data.id }, { throwOnError: true }),
          )
          expect(state.data.goal?.objective).toBe("Build this")
          yield* c.call(`${route}/command`, { name: "goal", text: "clear" })
          yield* llm.tool("write", { filePath: `${dir}/permission.txt`, content: "wait for approval" })
          yield* c.call(`${route}/prompt`, { text: "write" })
          const pending = yield* c.wait("permission.asked")
          expect(pending.action).toBe("edit")
          expect(yield* c.call(`${route}/permission`)).toEqual({ data: [] })
          const joined = yield* open()
          expect(yield* joined.call(`${route}/permission`)).toEqual({ data: [] })
          expect(yield* joined.wait("permission.asked")).toMatchObject({ id: pending.id })
          yield* joined.call(`${route}/form`)
          yield* c.call(`${route}/interrupt`, {})
          yield* c.wait("session.execution.interrupted")
          yield* joined.wait("permission.replied")
          for (const peer of [c, joined]) {
            expect(peer.seen.filter((e) => e.type === "permission.asked").map((e) => e.data.id)).toEqual([pending.id])
            const withdrawn = peer.seen.filter(
              (e) => e.type === "permission.replied" && e.data.requestID === pending.id,
            )
            expect(withdrawn).toHaveLength(1)
            expect(withdrawn[0].data.reply).toBe("cancelled")
          }
          const fork = envelope.parse(yield* c.call(`${route}/fork`, {}))
          expect(fork.data.id).not.toBe(data.id)
          yield* c.call(`session/${fork.data.id}`, undefined, "DELETE")
        }),
      { config: (url) => ({ ...verifierConfig(url), permission: { edit: "ask" } }) },
    ),
  40_000,
)

it.live(
  "summarize acknowledges only its own exclusive work and preserves synchronous callers",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          yield* llm.text("first answer")
          yield* c.call(`${route}/prompt`, { text: "keep this" })
          yield* c.wait("session.execution.succeeded")
          for (const async of [false, true]) {
            const release = Promise.withResolvers<void>()
            yield* Effect.addFinalizer(() => Effect.sync(() => release.resolve()))
            yield* llm.hold("summary", release.promise)
            const response = c.sdk.session.summarize(
              { directory: dir, sessionID: data.id, providerID: "test", modelID: "test-model" },
              { throwOnError: true, headers: async ? { Prefer: "respond-async" } : {} },
            )
            yield* llm.wait(async ? 3 : 2)
            const early = Option.getOrUndefined(
              yield* Effect.promise(() => response).pipe(Effect.timeoutOption("2 seconds")),
            )
            const busy = yield* Effect.promise(() =>
              c.sdk.session.summarize(
                { directory: dir, sessionID: data.id, providerID: "test", modelID: "test-model" },
                { headers: { Prefer: "respond-async" } },
              ),
            )
            expect(busy.response.status).toBe(409)
            release.resolve()
            yield* c.wait("session.execution.succeeded")
            yield* Effect.promise(() => response)
            expect(early?.response.status).toBe(async ? 200 : undefined)
            expect(early?.response.headers.get("preference-applied")).toBe(async ? "respond-async" : undefined)
          }
        }),
      { config: verifierConfig },
    ),
  40_000,
)

it.live(
  "Kettu receives a failure after daemon acceptance before a summary exists",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          yield* llm.text("first answer")
          yield* c.call(`${route}/prompt`, { text: "keep this" })
          yield* c.wait("session.execution.succeeded")
          yield* c.call(`${route}/model`, { model: { providerID: "test", id: "missing-model" } })
          expect((yield* Effect.promise(() => c.request(`${route}/compact`, {}))).status).toBe(202)
          expect(yield* c.wait("session.execution.failed")).toMatchObject({
            sessionID: data.id,
            error: { message: "Compaction failed" },
          })
        }),
      { config: verifierConfig },
    ),
  40_000,
)

it.live(
  "Kettu folds compaction into one native card and skips internal reviewer sessions",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          const { data: reviewer } = yield* Effect.promise(() =>
            c.sdk.session.create(
              {
                directory: dir,
                parentID: data.id,
                agent: "permission-reviewer",
                title: "Internal",
              },
              { throwOnError: true },
            ),
          )
          yield* c.call(`${route}/model`, { model: { providerID: "test", id: "test-model" } })
          yield* llm.tool("bash", { command: "echo kettu-evidence", description: "Capture evidence" })
          yield* llm.text("first answer")
          yield* c.call(`${route}/prompt`, { text: "keep this" })
          yield* c.wait("session.execution.succeeded", (row) => row.sessionID === data.id)
          const summary = "## Objective\n\nShort summary"
          const release = Promise.withResolvers<void>()
          yield* Effect.addFinalizer(() => Effect.sync(() => release.resolve()))
          yield* llm.hold(summary, release.promise)
          const response = c.request(`${route}/compact`, {}).catch(errorResponse)
          yield* c.wait("session.compaction.started")
          // Kettu 的请求限时 60 秒；压缩开始后必须先回执，不能等模型完成。
          const accepted = yield* Effect.promise(() =>
            Promise.race([response, c.request("session/active").then(() => undefined)]),
          )
          release.resolve()
          yield* c.wait("session.execution.succeeded", (row) => row.sessionID === data.id)
          expect(accepted?.status).toBe(202)
          expect(c.seen.some((e) => e.type === "session.created" && e.data.sessionID === reviewer.id)).toBe(false)
          const cards = c.seen.filter((e) => e.type === "session.compaction.started")
          expect(cards).toHaveLength(1)
          const ended = c.seen.filter((e) => e.type === "session.compaction.ended")
          expect(ended).toHaveLength(1)
          const text = z.string().parse(ended[0].data.text)
          expect(text).toContain(`${summary}\n\n## Evidence Handoff`)
          expect(text).toContain("### Executed Commands")
          expect(text).toMatch(/^\| echo kettu-evidence \| [^|\n]+ \| 0 \|$/m)
          expect(c.seen.some((e) => e.type === "session.text.ended" && e.data.text === summary)).toBe(false)
          const history = z
            .object({ data: z.array(z.record(z.string(), z.unknown())) })
            .parse(yield* c.call(`${route}/message?order=asc`))
          expect(history.data.filter((m) => m.type === "compaction")).toMatchObject([
            { id: cards[0].data.inputID, status: "completed", summary: text },
          ])
          expect(history.data.filter((m) => m.type === "user").map((m) => m.text)).toEqual(["keep this"])
        }),
      { config: (url) => ({ ...verifierConfig(url), permission: { bash: "allow" } }) },
    ),
  40_000,
)

it.live(
  "Kettu links a native subagent to the daemon child, including a late viewer and replay",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          const input = { description: "Inspect the cache", prompt: "Check the cache", subagent_type: "general" }
          const release = Promise.withResolvers<void>()
          yield* Effect.addFinalizer(() => Effect.sync(() => release.resolve()))
          yield* llm.tool("task", input)
          yield* llm.hold("child result", release.promise)
          yield* llm.text("parent result")
          yield* c.call(`${route}/prompt`, { text: "Delegate" })
          const child = yield* c.wait("session.created", (row) => row.parentID === data.id)
          const childID = z.string().parse(child.sessionID)
          yield* c.wait("session.step.started", (row) => row.sessionID === childID)
          const joined = yield* open()
          yield* joined.call(`${route}/form`)
          release.resolve()
          yield* c.wait("session.tool.success")
          yield* c.wait("session.execution.succeeded")
          const called = c.seen.find((e) => e.type === "session.tool.called")
          const id = z.string().parse(called?.data.id)
          expect(c.seen.find((e) => e.type === "session.tool.input.started")?.data).toMatchObject({
            id,
            name: "subagent",
          })
          expect(called?.data.input).toMatchObject({ ...input, agent: "general" })
          yield* joined.wait("session.tool.success")
          for (const peer of [c, joined]) {
            const created = peer.seen.findIndex((e) => e.type === "session.created" && e.data.sessionID === childID)
            const linked = peer.seen.findIndex(
              (e) =>
                e.type === "session.tool.progress" &&
                e.data.id === id &&
                z.object({ sessionID: z.literal(childID) }).safeParse(e.data.metadata).success,
            )
            expect(created).toBeGreaterThanOrEqual(0)
            expect(linked).toBeGreaterThan(created)
            expect(peer.seen.filter((e) => e.type === "session.created" && e.data.sessionID === childID)).toHaveLength(
              1,
            )
            expect(
              peer.seen.some(
                (e) =>
                  e.type === "session.text.ended" && e.data.sessionID === childID && e.data.text === "child result",
              ),
            ).toBe(true)
          }
          expect(yield* c.call(`session/${childID}`)).toMatchObject({ data: { parentID: data.id } })
          expect(yield* c.call(`${route}/message?order=asc`)).toMatchObject({
            data: expect.arrayContaining([
              expect.objectContaining({
                content: expect.arrayContaining([
                  expect.objectContaining({
                    id,
                    name: "subagent",
                    state: expect.objectContaining({
                      input: expect.objectContaining({ agent: "general" }),
                      metadata: expect.objectContaining({ sessionID: childID }),
                    }),
                  }),
                ]),
              }),
            ]),
          })
        }),
      { config: (url) => ({ ...verifierConfig(url), permission: { task: "allow" } }) },
    ),
  40_000,
)

it.live(
  "Kettu shows Execute's script and real Read child, numbered source and Goal data",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const route = `session/${data.id}`
          yield* Effect.promise(() => Bun.write(`${dir}/example.md`, "header\n```ts\nconst x = 1\n```\n"))
          const code = 'return (await tools.$opencode.read({filePath:"example.md",offset:2})).type'
          yield* llm.tool("execute", { code })
          yield* llm.tool("goal", { operate: "read" })
          yield* llm.text("done")
          yield* c.call(`${route}/command`, { name: "goal", text: "Check source" })
          yield* c.call(`${route}/command`, { name: "goal", text: "pause" })
          yield* c.call(`${route}/prompt`, { text: "check" })
          yield* c.wait("session.execution.succeeded")
          const tools = c.seen.filter((e) => e.type === "session.tool.input.started")
          expect(tools.map((e) => e.data.name)).toEqual(["execute", "read", "goal"])
          expect(new Set(tools.map((e) => e.data.id)).size).toBe(tools.length)
          const result = (index: number) => {
            const row = c.seen.find((e) => e.type === "session.tool.success" && e.data.id === tools[index].data.id)
            return z.object({ content: z.array(z.object({ text: z.string() })) }).parse(row?.data).content[0].text
          }
          expect(result(1)).toContain("2\t```ts\n3\tconst x = 1\n4\t```")
          expect(result(0)).toContain(code)
          expect(result(0)).toContain("text-page")
          expect(result(2)).toContain("```json")
          expect(result(2)).toContain("Check source")
          const history = JSON.stringify(yield* c.call(`${route}/message?order=asc`))
          expect(history).toContain(JSON.stringify(result(1)))
        }),
      { config: (url) => ({ ...verifierConfig(url), codemode: true }) },
    ),
  40_000,
)

it.live(
  "Kettu gets a native shell command and its output both live and on replay",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = envelope.parse(yield* c.call("session", { location: { directory: dir } }))
          const input = { command: "echo kettu-output", description: "Show a test line" }
          yield* llm.tool("bash", input)
          yield* llm.text("done")
          yield* c.call(`session/${data.id}/prompt`, { text: "Run the shell" })
          const started = yield* c.wait("session.tool.input.started")
          const called = yield* c.wait("session.tool.called")
          const result = yield* c.wait("session.tool.success")
          yield* c.wait("session.execution.succeeded")
          expect(called).toMatchObject({ id: started.id, input })
          expect(result).toMatchObject({
            id: started.id,
            content: [{ type: "text", text: expect.stringContaining("kettu-output") }],
          })
          expect(started.name).toBe("shell")
          const { data: history } = yield* Effect.promise(() =>
            c.sdk.session.messages({ directory: dir, sessionID: data.id }, { throwOnError: true }),
          )
          const step = history.find((row) => row.parts.some((p) => p.type === "tool"))
          if (!step) throw new Error("No shell step")
          const part = step.parts.find((p) => p.type === "tool")
          if (part?.state.status !== "completed") throw new Error("No shell result")
          const autoReview = { status: "allowed", result: { risk_level: "low" } }
          const reviewed = { ...part, state: { ...part.state, metadata: { ...part.state.metadata, autoReview } } }
          expect(message({ ...step, parts: [reviewed] })).toMatchObject({
            content: [
              { state: { input: { command: input.command, description: "Show a test line · Auto: allowed (low)" } } },
            ],
          })
          expect(part.state.input.description).toBe(input.description)
          expect(yield* c.call(`session/${data.id}/message?order=asc&limit=100`)).toMatchObject({
            data: expect.arrayContaining([
              expect.objectContaining({
                content: expect.arrayContaining([
                  expect.objectContaining({
                    id: started.id,
                    name: "shell",
                    state: expect.objectContaining({ input: expect.objectContaining(input), content: result.content }),
                  }),
                ]),
              }),
            ]),
          })
        }),
      { config: (url) => ({ ...verifierConfig(url), permission: { bash: "allow" } }) },
    ),
  40_000,
)

it.live(
  "Kettu receives terminal edits as native diffs, live and on replay",
  () =>
    provideTmpdirServer(
      ({ dir, llm }) =>
        Effect.gen(function* () {
          const c = yield* open()
          const { data } = yield* Effect.promise(() => c.sdk.session.create({ directory: dir }, { throwOnError: true }))
          yield* c.call(`session/${data.id}`)
          const filePath = `${dir}/native.demo`
          yield* llm.tool("write", { filePath, content: "lower\n" })
          yield* llm.text("saved")
          yield* Effect.promise(() =>
            c.sdk.session.promptAsync(
              {
                directory: dir,
                sessionID: data.id,
                parts: [{ type: "text", text: "write" }],
              },
              { throwOnError: true },
            ),
          )
          yield* c.wait("session.execution.started")
          const tool = yield* c.wait("session.tool.success")
          yield* c.wait("session.execution.succeeded")
          const metadata = {
            files: [expect.objectContaining({ status: "added", patch: expect.stringContaining("+LOWER") })],
          }
          expect(tool).toMatchObject({ metadata })
          const history = yield* c.call(`session/${data.id}/message?order=asc&limit=100`)
          expect(history).toMatchObject({
            data: expect.arrayContaining([
              expect.objectContaining({ type: "user", text: "write" }),
              expect.objectContaining({
                content: expect.arrayContaining([
                  expect.objectContaining({
                    name: "write",
                    state: expect.objectContaining({ metadata: expect.objectContaining(metadata) }),
                  }),
                ]),
              }),
            ]),
          })
        }),
      {
        config: (url) => ({
          ...verifierConfig(url),
          formatter: {
            upper: {
              extensions: [".demo"],
              command: [
                "node",
                "-e",
                "const fs=require('fs'), f=process.argv[1]; fs.writeFileSync(f,fs.readFileSync(f,'utf8').toUpperCase())",
                "$FILE",
              ],
            },
          },
        }),
      },
    ),
  40_000,
)
