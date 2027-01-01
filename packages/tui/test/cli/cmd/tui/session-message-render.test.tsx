/** @jsxImportSource @opentui/solid */
import { expect, jest, test } from "bun:test"
import { createTwoFilesPatch } from "diff"
import { MouseButton, Renderable, ScrollBoxRenderable, engine } from "@opentui/core"
import {
  BoxRenderable,
  MarkdownRenderable,
  SyntaxStyle,
  TextTableRenderable,
} from "@opentui/core"
import {
  createTestRenderer,
  MockTreeSitterClient,
} from "@opentui/core/testing"
import { richMarkdown } from "../../../../src/util/rich-markdown"
import { testRender, useRenderer } from "@opentui/solid"
import { createDefaultOpenTuiKeymap } from "@opentui/keymap/opentui"
import { onCleanup, onMount, Show } from "solid-js"
import type { Agent, AssistantMessage, GlobalEvent, Model, Part, Provider, UserMessage } from "@opencode-ai/sdk/v2"
import { Session } from "../../../../src/routes/session"
import { registerOpencodeSpinner } from "../../../../src/component/register-spinner"
import { ArgsProvider } from "../../../../src/context/args"
import { ClipboardProvider } from "../../../../src/context/clipboard"
import { DataProvider } from "../../../../src/context/data"
import { EditorContextProvider } from "../../../../src/context/editor"
import { ExitProvider } from "../../../../src/context/exit"
import { KVProvider } from "../../../../src/context/kv"
import { LocalProvider, useLocal } from "../../../../src/context/local"
import { LocationProvider } from "../../../../src/context/location"
import { PermissionProvider } from "../../../../src/context/permission"
import { ProjectProvider } from "../../../../src/context/project"
import { PromptRefProvider, usePromptRef } from "../../../../src/context/prompt"
import { RouteProvider, useRoute } from "../../../../src/context/route"
import { SDKProvider } from "../../../../src/context/sdk"
import { SyncProvider, useSync } from "../../../../src/context/sync"
import { ThemeProvider } from "../../../../src/context/theme"
import { TuiConfigProvider } from "../../../../src/config"
import { OpencodeKeymapProvider, registerOpencodeKeymap, useOpencodeKeymap } from "../../../../src/keymap"
import { createPluginRuntime, PluginRuntimeProvider } from "../../../../src/plugin/runtime"
import { DialogProvider } from "../../../../src/ui/dialog"
import { ToastProvider } from "../../../../src/ui/toast"
import { FrecencyProvider } from "../../../../src/component/prompt/frecency"
import { PromptHistoryProvider } from "../../../../src/component/prompt/history"
import { PromptStashProvider } from "../../../../src/component/prompt/stash"
import { tmpdir } from "../../../fixture/fixture"
import { TestTuiContexts } from "../../../fixture/tui-environment"
import { createTuiResolvedConfig } from "../../../fixture/tui-runtime"
import { createEventSource, createFetch, directory, json, worktree } from "./sync-fixture"

const sid = "ses_residency"
const model = { id: "model", providerID: "provider", api: { id: "model", url: "", npm: "" }, name: "Test Model",
  capabilities: { temperature: true, reasoning: false, attachment: true, toolcall: true,
    input: { text: true, audio: false, image: false, video: false, pdf: false },
    output: { text: true, audio: false, image: false, video: false, pdf: false }, interleaved: false },
  cost: { input: 0, output: 0, cache: { read: 0, write: 0 } }, limit: { context: 100_000, output: 4_000 },
  status: "active", options: {}, headers: {}, release_date: "2024-01-01" } satisfies Model
const provider = { id: "provider", name: "Provider", source: "custom", env: [], options: {}, models: { model } } satisfies Provider
const agent = { name: "general", mode: "primary", permission: [], options: {} } satisfies Agent
const user = (id: string, created: number): UserMessage => ({ id, sessionID: sid, role: "user", time: { created }, agent: "general", model: { providerID: provider.id, modelID: model.id } })
const assistant = (id: string, created: number, parentID = "msg_user"): AssistantMessage => ({
  id, sessionID: sid, parentID, role: "assistant", agent: "general", mode: "general", modelID: model.id, providerID: provider.id,
  path: { cwd: directory, root: worktree }, cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  time: { created, completed: created + 1 }, finish: "stop",
})
const textPart = (id: string, messageID: string, text: string): Part => ({ id, sessionID: sid, messageID, type: "text", text })
const toolPart = (id: string, messageID: string, output: string, contextOutput = output) => ({ id, sessionID: sid, messageID, type: "tool", callID: id, tool: "bash",
  state: { status: "completed", input: { command: "fixture" }, output: contextOutput, title: "fixture", metadata: { output }, time: { start: 1, end: 2 } },
} satisfies Part)
function completedToolPart(id: string, messageID: string, tool: string, input: Record<string, unknown>, metadata: Record<string, unknown> = {}): Part {
  const part = toolPart(id, messageID, "")
  return { ...part, tool, state: { ...part.state, input, metadata } }
}
type App = Awaited<ReturnType<typeof testRender>>
type Context = { route: ReturnType<typeof useRoute>; sync: ReturnType<typeof useSync>; local: ReturnType<typeof useLocal>; keymap: ReturnType<typeof useOpencodeKeymap>; prompt: ReturnType<typeof usePromptRef> }

async function withRenderedSession(messages: Array<UserMessage | AssistantMessage>, parts: Record<string, Part[]>,
  run: (app: App, emit: ReturnType<typeof createEventSource>["emit"], ctx: Context) => Promise<void>, size = { width: 80, height: 24 },
  override?: Parameters<typeof createFetch>[0], renderPrompt = false) {
  await using tmp = await tmpdir()
  await Bun.write(`${tmp.path}/kv.json`, JSON.stringify({ thinking_mode: "show" }))
  const events = createEventSource()
  const info = { id: sid, directory, projectID: "proj_test", slug: sid, version: "1", title: sid, time: { created: 1, updated: 1 } }
  const calls = createFetch(async (url, request, init) => {
    const response = await override?.(url, request, init)
    if (response) return response
    if (url.pathname === "/session") return json([info])
    if (url.pathname === `/session/${sid}`) return json(info)
    // Session 页还会恢复直接子 Agent 的 question；空 children 与这些消息渲染用例无关。
    if (url.pathname === `/session/${sid}/children`) return json([])
    // 全局与按 Session 的 pending 都为空，避免恢复请求进入 unexpected-request 渲染帧。
    if (url.pathname === "/question") return json([])
    if (url.pathname === `/session/${sid}/message`) return json(messages.map((message) => ({ info: message, parts: parts[message.id] ?? [] })))
    if (url.pathname.endsWith("/todo") || url.pathname.endsWith("/diff")) return json([])
    if (url.pathname.endsWith("/goal")) return json({})
    if (url.pathname === "/session/status") return json({ [sid]: { type: "idle" } })
    if (url.pathname === "/agent") return json([agent])
    if (url.pathname === "/config/providers") return json({ providers: [provider], default: { [provider.id]: model.id } })
    if (url.pathname === "/provider") return json({ all: [provider], default: { [provider.id]: model.id }, connected: [] })
    return undefined
  })
  let ctx: Context | undefined
  function Probe() {
    const value = { route: useRoute(), sync: useSync(), local: useLocal(), keymap: useOpencodeKeymap(), prompt: usePromptRef() }
    onMount(() => { ctx = value })
    return <Show when={value.route.data.type === "session" ? value.route.data.sessionID : undefined} keyed>{(_) => <Session />}</Show>
  }
  function Harness() {
    const renderer = useRenderer()
    const config = createTuiResolvedConfig()
    const keymap = createDefaultOpenTuiKeymap(renderer)
    const runtime = createPluginRuntime()
    if (renderPrompt) runtime.Slot = (props) => props.children ?? null
    onCleanup(registerOpencodeKeymap(keymap, renderer, config))
    onCleanup(() => runtime.clear())
    // 挂真实Session，不启动app或插件host；由生产会话管理驻留和跟随。
    return <TestTuiContexts paths={{ state: tmp.path }}><ClipboardProvider value={{ write: async () => {} }}>
      <OpencodeKeymapProvider keymap={keymap}><ArgsProvider><ExitProvider exit={() => {}}><KVProvider><ToastProvider>
      <RouteProvider initialRoute={{ type: "session", sessionID: sid }}><TuiConfigProvider config={config}>
      <PluginRuntimeProvider value={runtime}><SDKProvider url="http://test" directory={directory} testTransport={{ fetch: calls.fetch, events: events.source }}>
      <ProjectProvider><PermissionProvider><LocationProvider><DataProvider><SyncProvider>
      <ThemeProvider mode="dark" source={{ discover: async () => ({}) }}><LocalProvider><PromptStashProvider><DialogProvider>
      <FrecencyProvider><PromptHistoryProvider><PromptRefProvider><EditorContextProvider><Probe />
      </EditorContextProvider></PromptRefProvider></PromptHistoryProvider></FrecencyProvider></DialogProvider></PromptStashProvider></LocalProvider></ThemeProvider>
      </SyncProvider></DataProvider></LocationProvider></PermissionProvider></ProjectProvider></SDKProvider></PluginRuntimeProvider>
      </TuiConfigProvider></RouteProvider></ToastProvider></KVProvider></ExitProvider></ArgsProvider></OpencodeKeymapProvider>
      </ClipboardProvider></TestTuiContexts>
  }
  registerOpencodeSpinner()
  const app = await testRender(() => <Harness />, { ...size, footerHeight: 0, useThread: false })
  try {
    await waitForFrame(app, () =>
      Boolean(ctx && ctx.sync.status === "complete" && ctx.local.model.ready &&
        (renderPrompt ? ctx.prompt.current : ctx.sync.data.pageReady[sid])),
    )
    if (!ctx) throw new Error("Session harness did not mount")
    await run(app, events.emit, ctx)
  } finally {
    events.dispose()
    app.renderer.destroy()
    engine.detach()
  }
}

test("next request keeps the chosen model after refreshing an older turn and undoing", async () => {
  const first = user("msg_first", 1)
  const gpt = { providerID: provider.id, modelID: "gpt" }
  const last = { ...user("msg_last", 2), model: gpt }
  const history = [{ ...user("msg_old", 0), model: gpt }]
  const page = Promise.withResolvers<void>()
  let loading = false
  const requests: unknown[] = []
  await withRenderedSession(history, { msg_last: [textPart("prt_retry", last.id, "retry")] }, async (app, emit, ctx) => {
    await waitForFrame(app, () => loading)
    const prompt = ctx.prompt.current!
    prompt.set({ input: "first", parts: [] })
    emit({ directory, payload: { id: "evt_live", type: "message.updated", properties: { sessionID: sid, info: first } } })
    await waitForFrame(app, () => ctx.sync.data.message[sid]?.at(-1)?.id === first.id)
    prompt.submit()
    await pumpFrames(app, 2)
    expect(requests).toBeEmpty()
    page.resolve()
    await waitForFrame(app, () => ctx.sync.data.pageReady[sid] === true)
    prompt.submit()
    await waitForFrame(app, () => requests.length === 1)
    expect(requests[0]).toMatchObject({ model: first.model })
    ctx.local.model.set(gpt, { manual: true })
    expect(ctx.sync.data.message[sid].at(-1)).toMatchObject({ model: first.model })
    history.push(first, last)
    await ctx.sync.session.sync(sid, { force: true })
    ctx.keymap.dispatchCommand("session.undo")
    await pumpFrames(app, 2)
    expect(ctx.prompt.current?.current.input).toBe("retry")
    prompt.submit()
    await waitForFrame(app, () => requests.length === 2)
    expect(requests[1]).toMatchObject({ agent: "general", model: gpt })
  }, undefined, async (url, request, init) => {
    if (url.pathname.endsWith("/message")) {
      loading = true
      await page.promise
    }
    if (url.pathname === "/config/providers") {
      const models = { model, gpt: { ...model, id: "gpt" } }
      return json({ providers: [{ ...provider, models }], default: {} })
    }
    if (url.pathname.endsWith("/prompt_async")) requests.push(await request?.json())
    if (request?.method === "POST") return json({})
  }, true)
})

async function pumpFrames(app: App, rounds: number) {
  for (let i = 0; i < rounds; i++) {
    await app.renderOnce()
    await Promise.resolve()
    await new Promise((resolve) => process.nextTick(resolve))
    await Bun.sleep(0)
  }
}
async function waitForFrame(app: App, predicate: (frame: string) => boolean | Promise<boolean>) {
  // 单调时钟保证受控推进Date.now时也有真实超时，不把等待变成无界循环。
  const start = performance.now()
  while (performance.now() - start < 5_000) {
    await pumpFrames(app, 1)
    const frame = app.captureCharFrame()
    if (await predicate(frame)) return frame
  }
  throw new Error(`frame did not settle:\n${app.captureCharFrame()}`)
}
function messageRoot(app: App, id: string) {
  const root = app.renderer.root.findDescendantById(id)
  if (!root) throw new Error(`missing message root ${id}`)
  return root
}
function messageFrame(app: App, id: string) {
  const root = messageRoot(app, id)
  // 按实际消息矩形裁帧，排除侧栏和滚动条；断言仍观察用户看到的字符，而非 border 属性。
  return app.captureCharFrame().split("\n").slice(root.screenY, root.screenY + root.height)
    .map((line) => line.slice(root.screenX, root.screenX + root.width).trimEnd())
}
function sessionScrollBox(app: App, id: string) {
  let node: Renderable | null = messageRoot(app, id).parent
  while (node && !(node instanceof ScrollBoxRenderable)) node = node.parent
  if (!node) throw new Error("missing Session scrollbox")
  return node
}
function contentNode(app: App, id: string) {
  const root = messageRoot(app, id)
  const stack = [root]
  while (stack.length) {
    const node = stack.pop()
    if (!node) break
    if (node !== root && "textBuffer" in node) return node
    stack.push(...node.getChildren())
  }
}
const released = (app: App, id: string) => contentNode(app, id) === undefined
function spanColor(app: App, text: string) {
  // 只读取用户可见颜色，不断言内部节点类型或复制高亮规则。
  return app.captureSpans().lines.flatMap((line) => line.spans).find((span) => span.text.includes(text))?.fg?.toInts()
}
async function stableHeight(app: App, scroll: ScrollBoxRenderable) {
  let last = -1
  let stable = 0
  await waitForFrame(app, () => { const current = scroll.scrollHeight; stable = current === last ? stable + 1 : 0; last = current; return stable >= 2 })
  return last
}
async function measureTranscript(app: App, scroll: ScrollBoxRenderable, messages: Array<UserMessage | AssistantMessage>) {
  // 逐条滚到真实正文，比较首次布局与完整浏览后的几何。
  const remaining = messages.values()
  await waitForFrame(app, () => {
    const next = remaining.next()
    if (next.done) return true
    scroll.scrollBy(messageRoot(app, next.value.id).y - scroll.y)
    return false
  })
}
async function click(app: App, text: string) {
  const frame = await waitForFrame(app, (value) => value.includes(text))
  const row = frame.split("\n").findIndex((line) => line.includes(text))
  await app.mockMouse.click(5, row)
  // 普通按钮点击不是拖选测试；退休空选区，避免native mouse模拟把已展开卡片意外pin住。
  app.renderer.clearSelection()
}
function windowFixture(marker: string) {
  const messages: Array<UserMessage | AssistantMessage> = []
  const parts: Record<string, Part[]> = {}
  for (let index = 0; index < 24; index++) {
    const tag = String(index).padStart(2, "0")
    const first = user(`msg_window_user_${tag}`, index * 2 + 1)
    const second = assistant(`msg_window_assistant_${tag}`, index * 2 + 2, first.id)
    messages.push(first, second)
    parts[first.id] = [textPart(`part_window_user_${tag}`, first.id, `${marker} user ${tag}`)]
    parts[second.id] = [textPart(`part_window_assistant_${tag}`, second.id, `${marker} assistant ${tag} ${"wrap content ".repeat(18)}`)]
  }
  return { messages, parts }
}
async function withFakeNow<T>(run: (advance: (milliseconds: number) => void) => Promise<T>) {
  const original = Date.now
  let now = original()
  Date.now = () => now
  try { return await run((milliseconds) => { now += milliseconds }) } finally { Date.now = original }
}
const AGE = 31_000

// 同一真实 Session 入口覆盖可选说明和目录输入；预期标题直接取旧版合同，不复制格式化算法。
test.each([
  { input: { command: "echo done" }, title: "# Shell" },
  { input: { command: "echo done", description: "Inspect files" }, title: "# Inspect files" },
  { input: { command: "echo done", workdir: "." }, title: "# Shell" },
  { input: { command: "echo done", workdir: "src" }, title: "# Shell in src" },
  { input: { command: "echo done", description: "Inspect files", workdir: directory }, title: "# Inspect files in ." },
  { input: { command: "echo done", description: "Inspect src", workdir: "src" }, title: "# Inspect src" },
])("legacy shell title preserves intent and directory: $title", async (sample) => {
  const info = { ...assistant("msg_shell_title", 1), finish: "tool-calls" }
  const part = toolPart("part_shell_title", info.id, "done")
  await withRenderedSession([info], {
    [info.id]: [{ ...part, state: { ...part.state, input: sample.input } }],
  }, async (app) => {
    const frame = await waitForFrame(app, (value) => value.includes("$ echo done"))
    // 显式项目根目录仍应展示点；缺省目录和字面点继续沿用旧版省略规则。
    expect(frame).toContain(sample.title)
    expect(frame).not.toContain("Running in")
    expect(frame.split("$ echo done")).toHaveLength(2)
  })
})

async function hit(app: App, label: string, button: MouseButton.LEFT | MouseButton.RIGHT = MouseButton.LEFT) {
  const rows = app.captureCharFrame().split("\n")
  const row = rows.findLastIndex((line) => line.includes(label))
  expect(row).toBeGreaterThanOrEqual(0)
  await app.mockMouse.click(rows[row].indexOf(label) + 1, row, button)
  await pumpFrames(app, 3)
}

test.each([false, true])("message actions: user right click respects goal=%s and selection", async (goal) => {
  const info = user("msg_user", 1)
  const content = goal ? "<session-goal-continuation>\n<objective>pick me</objective>\n</session-goal-continuation>" : "pick me"
  await withRenderedSession([info], { [info.id]: [{ id: "prt_user", sessionID: sid, messageID: info.id, type: "text", text: content, synthetic: goal }] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("pick me"))
    const title = goal ? "Goal Continuation" : "Message Actions"
    await hit(app, "pick me")
    expect(app.captureCharFrame()).not.toContain(title)
    const y = app.captureCharFrame().split("\n").findIndex((line) => line.includes("pick me"))
    await app.mockMouse.pressDown(5, y)
    await app.mockMouse.moveTo(10, y)
    await app.mockMouse.release(10, y)
    expect(app.renderer.getSelection()?.getSelectedText()).toContain("pick")
    await app.mockMouse.pressDown(8, y, MouseButton.RIGHT)
    app.renderer.clearSelection()
    await app.mockMouse.release(8, y, MouseButton.RIGHT)
    await pumpFrames(app, 2)
    expect(app.captureCharFrame()).not.toContain(title)
    await hit(app, "pick me", MouseButton.RIGHT)
    const menu = await waitForFrame(app, (frame) => frame.includes(title))
    expect(menu).toContain("Revert")
    for (const action of ["Retry", "Copy", "Fork"]) expect(menu.includes(action)).toBe(!goal)
  }, { width: 100, height: 36 })
})

test("message actions: user preview measures visual rows and preserves disclosure on resize", async () => {
  const info = user("msg_user", 1)
  // 80 列时正文宽 71，最后一个字符刚好开启第 18 行。
  const value = "start" + "a".repeat(1202) + "Z"
  await withRenderedSession([info], { [info.id]: [textPart("prt_user", info.id, value), {
    id: "prt_file", sessionID: sid, messageID: info.id, type: "file", mime: "text/plain", filename: "a.txt", url: "file:///a.txt",
  }] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("a.txt"))
    const body = () => messageFrame(app, info.id).filter((row) => row.includes("aaa"))
    expect(body()).toHaveLength(15)
    expect(app.captureCharFrame()).toContain("Click to expand")
    expect(app.captureCharFrame()).not.toContain("Z")
    await hit(app, "start")
    expect(app.captureCharFrame()).toContain("Click to collapse")
    expect(app.captureCharFrame()).toContain("Z")
    app.resize(81, 36)
    await pumpFrames(app, 3)
    expect(body()).toHaveLength(17)
    expect(app.captureCharFrame()).not.toContain("Click to")
    app.resize(80, 36)
    await waitForFrame(app, (frame) => frame.includes("Click to collapse"))
    await hit(app, "Click to collapse")
    expect(messageFrame(app, info.id).some((row) => row.includes("start"))).toBe(true)
    expect(body()).toHaveLength(15)
  }, { width: 80, height: 36 })
})

test("message actions: assistant right click offers only Revert", async () => {
  const info = assistant("msg_a", 1)
  await withRenderedSession([info], { [info.id]: [textPart("prt_a", info.id, "chosen reply")] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("chosen reply"))
    await hit(app, "chosen reply", MouseButton.RIGHT)
    const menu = app.captureCharFrame()
    expect(menu).toContain("Message Actions")
    expect(menu).toContain("Revert")
    expect(menu).not.toMatch(/Retry|Copy|Fork/)
  }, { width: 100, height: 36 })
})

test.each(["gap", "thought", "tool"])("message actions: right click on %s leaves child disclosure alone", async (target) => {
  const info = assistant("msg_parts", 1)
  const thought: Part = {
    id: "prt_a", sessionID: sid, messageID: info.id, type: "reasoning",
    text: "First reasoning line\n2\n3\n4\n5\nsecret tail", time: { start: 1, end: 2 },
  }
  const tool = completedToolPart("prt_c", info.id, "read", { filePath: "sample.ts" })
  if (tool.type !== "tool") throw new Error("expected tool")
  const failure: Part = { ...tool, state: { status: "error", input: { filePath: "sample.ts" }, error: "missing sample", time: { start: 1, end: 2 } } }
  await withRenderedSession([info], { [info.id]: [thought, textPart("prt_b", info.id, "message body"), failure] }, async (app) => {
    const frame = await waitForFrame(app, (f) => f.includes("展开查看完整推理") && f.includes("sample.ts"))
    const marker = target === "gap" ? "message body" : target === "thought" ? "First reasoning line" : "sample.ts"
    const y = frame.split("\n").findIndex((row) => row.includes(marker))
    expect(y).toBeGreaterThan(0)
    await app.mockMouse.click(10, target === "gap" ? y - 1 : y, MouseButton.RIGHT)
    await pumpFrames(app, 3)
    const menu = app.captureCharFrame()
    expect(menu).toContain("Message Actions")
    expect(menu).not.toContain("secret tail")
    expect(menu).not.toContain("missing sample")
    if (target === "gap") return
    await hit(app, "esc")
    await hit(app, marker)
    expect(app.captureCharFrame()).toContain(target === "tool" ? "missing sample" : "secret tail")
  }, { width: 100, height: 66 })
})

test.each(["cancel", "confirm", "busy", "unchanged"])("message actions: confirm assistant revert: %s", async (action) => {
  const chosen = assistant("msg_middle", 2)
  const last = assistant("msg_last", 3)
  const writes: unknown[] = []
  await withRenderedSession([user("msg_user", 1), chosen, last], {
    msg_user: [textPart("prt_user", "msg_user", "request")],
    msg_middle: [textPart("prt_middle", chosen.id, "middle reply")],
    msg_last: [textPart("prt_last", last.id, "last reply")],
  }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("middle reply"))
    await hit(app, "middle reply", MouseButton.RIGHT)
    await hit(app, "Revert")
    expect(app.captureCharFrame()).toContain("this message and all later messages")
    expect(writes).toBeEmpty()
    await hit(app, action === "cancel" ? "Cancel" : "Confirm")
    if (action === "busy" || action === "unchanged") {
      await waitForFrame(app, (frame) => frame.includes("Could not revert"))
      expect(app.captureCharFrame()).toContain("last reply")
    }
    expect(writes).toEqual(action === "cancel" ? [] : [[`/session/${sid}/revert`, { messageID: chosen.id }]])
  }, { width: 100, height: 42 }, async (url, request) => {
    if (request?.method !== "POST") return undefined
    writes.push([url.pathname, await request.json()])
    if (action === "busy") return json({ name: "BusyError" }, { status: 409 })
    return json(action === "unchanged" ? {} : { revert: { messageID: chosen.id } })
  })
})

function revertEvent(messageID?: string): GlobalEvent {
  const info = {
    id: sid, directory, projectID: "proj_test", slug: sid, version: "1", title: sid,
    time: { created: 1, updated: 2 }, revert: messageID ? { messageID } : undefined,
  }
  return { directory, project: "proj_test", payload: { id: "evt_" + (messageID ?? "clear"), type: "session.updated", properties: { sessionID: sid, info } } }
}

test("message actions: reveal a reverted suffix without restoring it", async () => {
  const a = assistant("msg_a", 1)
  const b = assistant("msg_b", 2)
  const writes: string[] = []
  await withRenderedSession([a, b], {
    msg_a: [textPart("prt_a", a.id, "first reply")], msg_b: [textPart("prt_b", b.id, "second reply")],
  }, async (app, emit) => {
    await waitForFrame(app, (frame) => frame.includes("first reply") && frame.includes("second reply"))
    emit(revertEvent(a.id))
    const collapsed = await waitForFrame(app, (frame) => frame.includes("reverted"))
    expect(collapsed).toContain("Selected message reverted · 2 total")
    expect(collapsed).not.toContain("first reply")
    await hit(app, "Click to reveal")
    expect(app.captureCharFrame()).toContain("first reply")
    await hit(app, "second reply", MouseButton.RIGHT)
    expect(app.captureCharFrame()).not.toContain("Message Actions")
    await hit(app, "Click to hide")
    expect(app.captureCharFrame()).not.toContain("second reply")
    await hit(app, "Click to reveal")
    emit(revertEvent(b.id))
    const next = await waitForFrame(app, (frame) => frame.includes("Selected message reverted · 1 total"))
    expect(next).not.toContain("second reply")
    expect(next).toContain("first reply")
    expect(writes).toBeEmpty()
    await hit(app, "Selected message reverted · 1 total")
    await hit(app, "Confirm")
    expect(writes).toEqual([`/session/${sid}/unrevert`])
    emit(revertEvent())
    await waitForFrame(app, (frame) => frame.includes("second reply") && !frame.includes("Click to reveal"))
    emit(revertEvent(b.id))
    await waitForFrame(app, (frame) => frame.includes("Click to reveal"))
    await hit(app, "Click to reveal")
    expect(app.captureCharFrame()).toContain("second reply")
    emit({ directory, project: "proj_test", payload: { id: "evt_cleanup", type: "message.updated", properties: {
      sessionID: sid, info: { ...b, hidden: { time: 3, reason: "undo" } },
    } } })
    emit(revertEvent())
    const cleaned = await waitForFrame(app, (frame) => frame.includes("first reply") && !frame.includes("second reply"))
    expect(cleaned).not.toContain("Click to hide")
    expect(cleaned).not.toContain("Click to reveal")
  }, { width: 100, height: 42 }, (url, request) => {
    if (request?.method !== "POST") return undefined
    writes.push(url.pathname)
    return json({})
  })
})

test("message actions: redo keeps the independent draft across session switches and clears an undo refill", async () => {
  const first = user("msg_user", 1)
  const reply = assistant("msg_reply", 2)
  const next = user("msg_next", 3)
  const other = "ses_other"
  const writes: string[] = []
  const data = (id: string) => ({ id, directory, projectID: "proj_test", slug: id, version: "1", title: id, time: { created: 1, updated: 2 } })
  let boundary: string | undefined
  await withRenderedSession([first, reply, next], {
    msg_user: [textPart("prt_user", first.id, "first request")],
    msg_reply: [textPart("prt_reply", reply.id, "assistant answer")],
    msg_next: [textPart("prt_next", next.id, "second request")],
  }, async (app, emit, ctx) => {
    const draft = { input: "draft @a", parts: [{
      type: "file", mime: "text/plain", filename: "a", url: "file:///a",
      source: { type: "file", path: "a", text: { start: 6, end: 8, value: "@a" } },
    }] } satisfies Parameters<NonNullable<typeof ctx.prompt.current>["set"]>[0]
    ctx.prompt.current?.set(draft)
    await waitForFrame(app, (frame) => frame.includes("assistant answer"))
    await hit(app, "assistant answer", MouseButton.RIGHT)
    await hit(app, "Revert")
    await hit(app, "Confirm")
    expect(writes).toEqual([reply.id])
    emit(revertEvent(reply.id))
    await waitForFrame(app, (frame) => frame.includes("2 total"))
    expect(ctx.prompt.current?.current.input).toBe("draft @a")
    expect(ctx.prompt.current?.current.parts.map((part) => part.type === "file" && part.url)).toEqual(["file:///a"])
    ctx.keymap.dispatchCommand("session.redo")
    await waitForFrame(app, () => boundary === next.id)
    emit(revertEvent(next.id))
    await waitForFrame(app, (frame) => frame.includes("1 total"))
    ctx.route.navigate({ type: "session", sessionID: other })
    await waitForFrame(app, (frame) => frame.includes("other session"))
    ctx.route.navigate({ type: "session", sessionID: sid })
    await waitForFrame(app, (frame) => frame.includes("1 total"))
    ctx.keymap.dispatchCommand("session.redo")
    await pumpFrames(app, 4)
    expect(writes).toEqual([reply.id, next.id, "restore"])
    expect(ctx.prompt.current?.current.input).toBe("draft @a")
    expect(ctx.prompt.current?.current.parts.map((part) => part.type === "file" && part.url)).toEqual(["file:///a"])
    emit(revertEvent())
    await waitForFrame(app, (frame) => frame.includes("second request"))
    ctx.keymap.dispatchCommand("session.undo")
    await waitForFrame(app, () => ctx.prompt.current?.current.input === "second request")
    emit(revertEvent(next.id))
    await waitForFrame(app, (frame) => frame.includes("1 total"))
    ctx.keymap.dispatchCommand("session.redo")
    await pumpFrames(app, 3)
    expect(ctx.prompt.current?.current.input).toBe("")
  }, { width: 100, height: 44 }, async (url, request) => {
    if (url.pathname === `/session/${other}`) return json(data(other))
    if (url.pathname === `/session/${other}/children`) return json([])
    if (url.pathname === `/session/${other}/message`) return json([{
      info: { ...first, sessionID: other, id: "msg_other" },
      parts: [{ ...textPart("prt_other", "msg_other", "other session"), sessionID: other }],
    }])
    if (url.pathname === `/session/${sid}/revert`) {
      const payload: { messageID: string } = await request?.json()
      boundary = payload.messageID
      writes.push(boundary)
    }
    if (url.pathname === `/session/${sid}/unrevert`) {
      boundary = undefined
      writes.push("restore")
    }
    if ([`/session/${sid}`, `/session/${sid}/revert`, `/session/${sid}/unrevert`].includes(url.pathname)) {
      return json({ ...data(sid), revert: boundary ? { messageID: boundary } : undefined })
    }
    return undefined
  }, true)
})

test("legacy shell running animation labels intent while keeping the command visible", async () => {
  const info = { ...assistant("msg_shell_running", 1), finish: "tool-calls" }
  const part = { id: "part_shell_running", sessionID: sid, messageID: info.id, type: "tool", callID: "call_shell_running", tool: "bash",
    state: { status: "running", input: { command: "echo working", description: "Inspect files", workdir: "src" }, metadata: { output: "" }, time: { start: 1 } },
  } satisfies Part
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    const frame = await waitForFrame(app, (value) => value.includes("echo working"))
    // 只锁定动画承载的语义文字，不依赖定时器此刻选中了哪一个 spinner 字形。
    expect(frame).toContain("Inspect files in src")
    expect(frame).toContain("$ echo working")
  })
})

test("execute renders its child summary without a duplicate child tool row", async () => {
  const info = { ...assistant("msg_execute", 1), finish: "tool-calls" }
  const child = completedToolPart("part_execute_child", info.id, "read", { filePath: "child-audit-only.ts" })
  if (child.type !== "tool") throw new Error("Expected child tool")
  child.metadata = { executeParent: "execute" }
  await withRenderedSession([info], { [info.id]: [
    completedToolPart("part_execute", info.id, "execute", { code: "return 1" }, {
      toolCalls: [{ tool: "$opencode.read", status: "completed", input: { filePath: "from-parent.ts" } }],
    }), child,
  ] }, async (app) => {
    const frame = await waitForFrame(app, (value) => value.includes("from-parent.ts"))
    // 真实 Session 帧保留父工具的进度列表，持久化 child 只服务审计与归因。
    expect(frame).toContain("execute")
    expect(frame).not.toContain("child-audit-only.ts")
  })
})

test.each(["inline", "reference"].flatMap((kind) => [
  { kind, rich: false }, { kind, rich: true },
]))("rich markdown keeps late table content: %j", async ({ kind, rich }) => {
  const setup = await createTestRenderer({
    width: 100, height: 12, useThread: false,
    consoleMode: "disabled",
  })
  const style = SyntaxStyle.create()
  const client = new MockTreeSitterClient()
  const url = "https://example.org/fix"
  const prefix = kind === "reference" ? `[fix]: ${url}\n\n` : ""
  const link = kind === "reference" ? "[Fix][fix]" : `[Fix](${url})`
  const options = rich
    ? richMarkdown(setup.renderer, () => "#ffffff", () => 100)
    : undefined
  const md = new MarkdownRenderable(setup.renderer, {
    content: prefix + "| Version | Verdict |\n|---|---|\n| A | " + link,
    markdown: options?.syntax,
    renderNode: options?.renderNode,
    streaming: true,
    internalBlockMode: "top-level",
    syntaxStyle: style,
    treeSitterClient: client,
  })
  try {
    md.streaming = false
    md.content += " still pending. |"
    const table = md.getChildren().find((node) =>
      node instanceof TextTableRenderable,
    )
    const cell = table?.content.at(-1)?.[1]
    expect(cell?.find((chunk) => chunk.text === "Fix")?.link?.url)
      .toBe(url)
    expect(cell?.at(-1)?.text).toBe(" still pending.")
    expect(md.getChildren().at(-1)).toBe(table)
  } finally {
    md.destroyRecursively()
    setup.renderer.destroy()
    style.destroy()
    await client.destroy()
  }
})

test("session shares inline math with table cells and completes display math", async () => {
  const info = {
    ...assistant("msg_math", 1),
    time: { created: 1 },
  }
  const prefix = [
    "Formula \\(x^2\\)",
    "",
    "| \\(y^2\\) | Keep |",
    "|---|---|",
    "| \\(z^2\\) | $20 $(pwd)/$(whoami) |",
    "",
    "\\[\\frac{1}{2}",
  ].join("\n")
  const part = (text: string) =>
    textPart("part_math", info.id, text)
  await withRenderedSession([info], {
    [info.id]: [part(prefix)],
  }, async (app, emit) => {
    const frame = await waitForFrame(app, (value) =>
      value.includes("Formula x²") && value.includes("z²"),
    )
    expect(frame).toContain("y²")
    expect(frame).toContain("$20 $(pwd)/$(whoami)")
    expect(frame).toContain("\\frac{1}{2}")
    let text = prefix + "\\]"
    for (const [index, opening] of
      ["`example", "`C:\\` `example", "\\``example"].entries()) {
      text += `\n\nOPEN_${index}\n\n` + opening + "\n\\[q^2\\]\nC:\\"
      emit(partUpdatedEvent(`evt_code_open_${index}`, part(text)))
      await waitForFrame(app, (value) => value.includes(`OPEN_${index}`))
      text += "`\n\n" + `CODE_END_${index}`
      emit(partUpdatedEvent(
        `evt_code_close_${index}`, part(text),
      ))
      const literal = await waitForFrame(app, (value) =>
        value.includes(`CODE_END_${index}`),
      )
      expect(literal).toContain("q^2")
      expect(literal).not.toContain("q²")
    }
    text += "\n\n\\[2^3"
    emit(partUpdatedEvent("evt_math_pending", part(text)))
    await waitForFrame(app, (value) => value.includes("2^3"))
    emit(partUpdatedEvent(
      "evt_math_final", part(text + "\\]\n\nMATH_END"),
    ))
    emit({
      directory, project: "proj_test",
      payload: {
        id: "evt_math_complete", type: "message.updated",
        properties: {
          sessionID: info.sessionID,
          info: { ...info, time: { created: 1, completed: 2 } },
        },
      },
    })
    const complete = await waitForFrame(app, (value) =>
      value.includes("MATH_END") && !value.includes("\\frac"),
    )
    expect(complete).toContain("Formula x²")
    expect(complete).toContain("z²")
    expect(complete).toContain("2³")
    expect(complete).toContain("─")
  }, { width: 100, height: 64 })
})

test("session renders a growing Mermaid block and its final update", async () => {
  const info = {
    ...assistant("msg_rich", 1),
    time: { created: 1 },
  }
  const part = (text: string) =>
    textPart("part_rich", info.id, text)
  await withRenderedSession([info], {
    [info.id]: [part("Before")],
  }, async (app, emit) => {
    const prefix = "Before\n\n```mermaid\nflowchart LR\n"
    emit(partUpdatedEvent(
      "evt_rich_open", part(prefix + "A[Start] --> B[Middle]"),
    ))
    const growing = await waitForFrame(app, (frame) =>
      frame.includes("Middle") && frame.includes("▶"),
    )
    expect(growing).toContain("Start")
    expect(growing).not.toContain("A[Start]")
    emit(partUpdatedEvent(
      "evt_rich_final", part(prefix +
        "A[Start] --> B[Middle]\nB --> C[End]\n```"),
    ))
    emit({
      directory, project: "proj_test",
      payload: {
        id: "evt_rich_complete", type: "message.updated",
        properties: {
          sessionID: info.sessionID,
          info: { ...info, time: { created: 1, completed: 2 } },
        },
      },
    })
    const complete = await waitForFrame(app, (frame) =>
      frame.includes("End") && frame.includes("▶"),
    )
    expect(complete).toContain("Middle")
    expect(complete).not.toContain("C[End]")
  }, { width: 100, height: 30 })
})

test("legacy message rail continues through internal gaps and breaks between messages", async () => {
  const first = { ...assistant("msg_legacy_parts", 1), finish: "tool-calls" }
  const second = { ...assistant("msg_legacy_next", 2), finish: "tool-calls" }
  await withRenderedSession([first, second], {
    [first.id]: [textPart("part_legacy_text", first.id, "Legacy text"),
      completedToolPart("part_legacy_read", first.id, "read", { filePath: "alpha.ts" }),
      completedToolPart("part_legacy_grep", first.id, "grep", { pattern: "needle" }, { matches: 1 })],
    [second.id]: [textPart("part_legacy_next", second.id, "Next message")],
  }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes('Grep "needle"') && frame.includes("Next message"))
    // 旧版帧的内部空行带消息线；单行连续工具紧排，跨消息的空行留在边框外。
    // 原生 text 的 padding 不额外占列，预期图标位置采用旧 JSX 实测值，避免凭属性重复加宽。
    expect(messageFrame(app, first.id)).toEqual([
      "┃   Legacy text", "┃", "┃   → Read alpha.ts", '┃   ✱ Grep "needle" (1 match)',
    ])
    expect(messageFrame(app, second.id)).toEqual(["┃   Next message"])
    const next = messageRoot(app, second.id)
    expect(app.captureCharFrame().split("\n")[next.screenY - 1].slice(next.screenX, next.screenX + next.width).trim()).toBe("")
  }, { width: 100, height: 24 })
})

test("legacy message first visible spacing follows hidden tools and partial searches live", async () => {
  const info = { ...assistant("msg_legacy_hidden", 1), finish: "tool-calls" }
  await withRenderedSession([info], {
    [info.id]: [textPart("part_legacy_empty", info.id, "  "),
      completedToolPart("part_legacy_hidden_read", info.id, "read", { filePath: "hidden.ts" }),
      textPart("part_legacy_visible", info.id, "After hidden"),
      completedToolPart("part_legacy_partial", info.id, "grep", { pattern: "needle" }, { matches: 0, partial: true })],
  }, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("Read hidden.ts"))
    ctx.keymap.dispatchCommand("session.toggle.actions")
    await waitForFrame(app, (frame) => frame.includes("After hidden") && !frame.includes("Read hidden.ts"))
    // 真实详情开关移除前驱后，首个正文不应继承旧顶距；partial 搜索继续作为可见工具。
    expect(messageFrame(app, info.id)).toEqual([
      "┃   After hidden", "┃", '┃   ✱ Grep "needle" (0 matches, incomplete)',
    ])
  })
})

test.each([false, true])("legacy message reasoning chrome preserves newer Thought visibility: opaque=%s", async (opaque) => {
  const info = { ...assistant("msg_legacy_reasoning", 1), finish: "tool-calls" }
  const reasoning = { id: "part_legacy_reasoning", sessionID: sid, messageID: info.id, type: "reasoning",
    text: opaque ? "" : "Legacy reasoning", metadata: opaque ? { signature: "encrypted" } : undefined, time: { start: 1, end: 2 },
  } satisfies Part
  await withRenderedSession([info], {
    [info.id]: [reasoning, textPart("part_legacy_answer", info.id, "Visible answer")],
  }, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("Thought") && frame.includes("Visible answer"))
    // 推理内部线属于旧样式；Thought/opaque 的可见性来自新版，不能因恢复首距而过滤掉。
    expect(messageFrame(app, info.id)[0].startsWith("┃┃")).toBe(true)
    expect(messageFrame(app, info.id).find((line) => line.includes("Visible answer"))).toBe("┃   Visible answer")
    ctx.keymap.dispatchCommand("session.toggle.thinking")
    await waitForFrame(app, (frame) => !frame.includes("Thought"))
    expect(messageFrame(app, info.id)).toEqual(["┃   Visible answer"])
  })
})

test("legacy message first multiline tool has no leading gap and separates following tools", async () => {
  const info = { ...assistant("msg_legacy_task", 1), finish: "tool-calls" }
  await withRenderedSession([info], {
    [info.id]: [completedToolPart("part_legacy_task", info.id, "task", { description: "Inspect tree", subagent_type: "general" }),
      completedToolPart("part_legacy_task_read", info.id, "read", { filePath: "alpha.ts" }, { loaded: ["beta.ts"] }),
      completedToolPart("part_legacy_task_grep", info.id, "grep", { pattern: "needle" }, { matches: 1 })],
  }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("Loaded beta.ts") && frame.includes('Grep "needle"'))
    // 兄弟间距在布局前消费上一帧的实测高度；等几何稳定后比较旧版静态帧，不以首帧文字出现代替布局完成。
    await stableHeight(app, sessionScrollBox(app, info.id))
    const rows = messageFrame(app, info.id)
    // 首块三态 false 覆盖多行工具的自分隔；后续工具仍按实际前驱高度决定间距。
    expect(rows[0]).toContain("Inspect tree")
    const read = rows.findIndex((line) => line.includes("Read alpha.ts"))
    expect(rows[read - 1]).toBe("┃")
    // Loaded 是 Read 的真实兄弟行，缩进应与完成态图标一致，后续单行 Grep 不额外隔行。
    expect(rows[read + 1]).toBe("┃   ↳ Loaded beta.ts")
    expect(rows[read + 2]).toBe('┃   ✱ Grep "needle" (1 match)')
  }, { width: 100, height: 24 })
})

test.each(["bash", "write", "fixture_tool"])("effective tool fold leaves Unicode text within its budget open: %s", async (tool) => {
  const info = assistant("msg_fold_unicode", 1)
  const output = String.fromCodePoint(0x1f600).repeat(401) + " TEXT-TAIL"
  const source = toolPart("part_fold_unicode", info.id, output)
  const part = tool === "write"
    ? completedToolPart(source.id, info.id, tool, { filePath: "alpha.txt", content: output }, { filepath: "alpha.txt" })
    : { ...source, tool }
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    const frame = await waitForFrame(app, (frame) => frame.includes("TEXT-TAIL"))
    expect(frame).not.toContain("Click to expand")
  }, { width: 80, height: 60 })
})

test.each(["edit", "write", "apply_patch"])("effective tool fold uses wrapped diff rows rather than patch length: %s", async (tool) => {
  const info = assistant("msg_fold_long_diff", 1)
  for (const fixture of [{ width: 120, chars: 840 }, { width: 220, chars: 993 }]) {
    const diff = ["--- a/alpha.txt", "+++ b/alpha.txt", "@@ -1 +1 @@", "-old", `+${"a".repeat(fixture.chars)}DIFF-TAIL`].join("\n")
    const metadata = tool === "apply_patch"
      ? { files: [{ type: "update", filePath: "alpha.txt", relativePath: "alpha.txt", deletions: 1, patch: diff }] }
      : { exists: true, diff }
    const part = completedToolPart("part_fold_long_diff", info.id, tool, { filePath: "alpha.txt" }, metadata)
    await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
      if (fixture.width === 120) {
        const frame = await waitForFrame(app, (frame) => frame.includes("DIFF-TAIL"))
        expect(frame).not.toContain("Click to expand")
        return
      }
      const frame = await waitForFrame(app, (frame) => frame.includes("Click to expand"))
      const collapsedHeight = messageRoot(app, info.id).height
      expect(frame).not.toContain("DIFF-TAIL")
      await click(app, "Click to expand")
      await waitForFrame(app, (frame) => frame.includes("DIFF-TAIL") && frame.includes("Click to collapse"))
      expect(messageRoot(app, info.id).height - 2).toBeGreaterThan(collapsedHeight)
    }, { width: fixture.width, height: 60 })
  }
})

test.each([10, 12])("effective tool fold counts %s paired rows in split view", async (count) => {
  const info = assistant("msg_fold_split", 1)
  const diff = ["--- a/alpha.txt", "+++ b/alpha.txt", `@@ -1,${count} +1,${count} @@`,
    ...Array.from({ length: count }, (_, i) => `-left ${i + 1}`),
    ...Array.from({ length: count }, (_, i) => `+right ${i + 1}`)].join("\n")
  const part = completedToolPart("part_fold_split", info.id, "edit", { filePath: "alpha.txt" }, { diff })
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("left 10"))
    const rows = messageFrame(app, info.id).join("\n")
    expect(rows).toContain(`left ${count}`)
    expect(rows).not.toContain("Click to expand")
  }, { width: 200, height: 60 })
  if (count === 10) {
    await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
      const before = await waitForFrame(app, (frame) => frame.includes("Click to expand"))
      expect(before).not.toContain("right 10")
      await click(app, "Click to expand")
      await waitForFrame(app, (frame) => frame.includes("right 10") && frame.includes("Click to collapse"))
    }, { width: 120, height: 60 })
  }
})

test("scrolling over wrapped tool previews moves the session and keeps the first rows", async () => {
  const history = Array.from({ length: 4 }, (_, i) => user(`msg_history_${i}`, i))
  const info = { ...assistant("msg_fold_scroll", 4, "msg_history_3"), finish: "tool-calls" }
  const shell = toolPart("part_shell", info.id, "x".repeat(1100))
  const generic = { ...toolPart("part_tool", info.id, `first row\n${"y".repeat(1100)}`), tool: "fixture_tool" }
  await withRenderedSession([...history, info], {
    ...Object.fromEntries(history.map((item) => [item.id, [textPart(`part_${item.id}`, item.id, "history\n".repeat(15))]])),
    [info.id]: [shell, generic],
  }, async (app) => {
    await waitForFrame(app, (frame) => frame.split("Click to expand").length === 3)
    const scroll = sessionScrollBox(app, info.id)
    const preview = messageFrame(app, info.id)
    for (const label of ["$ fixture", "first row"]) {
      scroll.scrollBy(-2)
      await pumpFrames(app, 2)
      const before = scroll.scrollTop
      const row = app.captureCharFrame().split("\n").findIndex((line) => line.includes(label))
      expect(row).toBeGreaterThanOrEqual(0)
      await app.mockMouse.scroll(8, row, "down")
      await pumpFrames(app, 2)
      expect(scroll.scrollTop).toBeGreaterThan(before)
      expect(messageFrame(app, info.id)).toEqual(preview)
    }
    await click(app, "Click to expand")
    await click(app, "Click to collapse")
    await waitForFrame(app, (frame) => frame.split("Click to expand").length === 3)
    expect(messageFrame(app, info.id)).toEqual(preview)
  }, { width: 80, height: 60 })
})

test("effective tool fold keeps the body budget separate from the wrapped footer", async () => {
  const info = assistant("msg_fold_footer", 1)
  const output = Array.from({ length: 11 }, (_, i) => `line ${i}`).join("\n")
  const part = toolPart("part_fold_footer", info.id, output)
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("line 7"))
    const rows = messageFrame(app, info.id)
    const last = rows.findIndex((row) => row.includes("line 7"))
    expect(rows[last + 1].replaceAll("┃", "").trim()).toBe("")
    expect(rows[last + 2]).toContain("Click to expand")
    expect(rows.some((row) => row.includes("line 8"))).toBe(false)
    await click(app, "Click to expand")
    await waitForFrame(app, (frame) => frame.includes("line 10"))
  }, { width: 80, height: 60 })
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    const frame = await waitForFrame(app, (frame) => frame.includes("line 10") || frame.includes("Click to"))
    expect(frame).toContain("line 10")
    expect(frame).not.toContain("Click to")
  }, { width: 24, height: 60 })
})

test.each(["bash", "write", "write-overwrite", "edit", "apply_patch", "fixture_tool", "vscode_notebook_source"])("legacy card section gaps survive collapse and expand: %s", async (tool) => {
  const info = { ...assistant("msg_legacy_card", 1), finish: "tool-calls" }
  const output = Array.from({ length: 30 }, (_, index) => `card body line ${index}`).join("\n")
  // 合法 hunk 让 Edit/Patch 走真实 DiffView；其余工具走各自 source/output，不伪造共享 body。
  const diff = ["diff --git a/alpha.txt b/alpha.txt", "--- a/alpha.txt", "+++ b/alpha.txt", "@@ -1 +1,30 @@", "-old", ...output.split("\n").map((line) => `+${line}`)].join("\n")
  const input = tool === "bash" ? { command: "fixture" } : { filePath: "alpha.txt", content: output }
  const metadata = tool === "bash" ? { output }
    : tool === "write" ? { filepath: "alpha.txt" }
    : tool === "write-overwrite" ? { exists: true, diff }
    : tool === "edit" ? { diff }
    : tool === "apply_patch" ? { files: [{ type: "update", filePath: "alpha.txt", relativePath: "alpha.txt", deletions: 1, patch: diff }] }
    : tool === "vscode_notebook_source" ? { vscodeNotebook: { view: "source", path: "alpha.ipynb" } } : {}
  const part = toolPart("part_legacy_card", info.id, output)
  await withRenderedSession([info], { [info.id]: [{ ...part, tool: tool === "write-overwrite" ? "write" : tool, state: { ...part.state, input, metadata } }] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("Click to expand"))
    let rows = messageFrame(app, info.id)
    // 共享 chrome 的留白必须在每一种卡片都成立，不能只由 Shell 的 body gap 偶然保证。
    expect(rows[rows.findIndex((line) => line.includes("Click to expand")) - 1].replaceAll("┃", "").trim()).toBe("")
    await click(app, "Click to expand")
    await waitForFrame(app, (frame) => frame.includes("Click to collapse") && frame.includes("card body line 29"))
    rows = messageFrame(app, info.id)
    expect(rows[rows.findIndex((line) => line.includes("Click to collapse")) - 1].replaceAll("┃", "").trim()).toBe("")
    // exists 与 diff 共同选中覆写卡片；该字面标题防止夹具误入新文件 Write 分支而假绿。
    if (tool === "write-overwrite") expect(app.captureCharFrame()).toContain("← Write alpha.txt (+30/-1)")
    // 再次收起只保留预览，既不双显 hint，也不把完整正文留在画面或截断十行之外。
    await click(app, "Click to collapse")
    await waitForFrame(app, (frame) => frame.includes("Click to expand") && !frame.includes("card body line 29"))
    expect(messageFrame(app, info.id).filter((line) => line.includes("Click to expand"))).toHaveLength(1)
  }, { width: 100, height: 60 })
})

test.each(["update", "add"])("apply_patch keeps long per-file cards independently collapsible: %s", async (type) => {
  const info = { ...assistant("msg_patch_isolation", 1), finish: "tool-calls" }
  const patch = (name: string, operation = "update") => {
    const file = name + ".txt"
    const before = operation === "add" ? "" : "old\n"
    const after = Array.from({ length: 24 }, (_, i) => `${name} line ${i + 1}\n`).join("")
    return {
      type: operation,
      filePath: file,
      relativePath: file,
      deletions: operation === "add" ? 0 : 1,
      patch: createTwoFilesPatch(file, file, before, after),
    }
  }
  const part = completedToolPart("part_patch_isolation", info.id, "apply_patch", {}, {
    files: [patch("alpha", type), patch("beta")],
  })
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    await waitForFrame(app, (frame) => frame.split("Click to expand").length === 3)
    if (type === "add") {
      const display = app.captureCharFrame()
      expect(display).toContain("# Created alpha.txt +24 -0")
      expect(display).toMatch(/^.{0,20}\b1\s+alpha line 1/m)
      expect(display).toMatch(/^.{70,}\+\s*beta line 1/m)
    }
    // 两个真实 ApplyPatch 文件都超过阈值；测试不提供 stateKey，隔离完全由生产接线决定。
    await click(app, "Click to expand")
    await waitForFrame(app, (frame) => frame.includes("alpha line 24") && frame.includes("Click to collapse"))
    expect(app.captureCharFrame()).toContain("Click to expand")
    expect(app.captureCharFrame()).not.toContain("beta line 24")

    await click(app, "Click to expand")
    await waitForFrame(app, (frame) => frame.includes("beta line 24") && frame.split("Click to collapse").length === 3)
    // 逐文件展开后单独收起 alpha，beta 必须继续保持完整正文。
    await click(app, "Click to collapse")
    await waitForFrame(app, (frame) => !frame.includes("alpha line 24") && frame.includes("beta line 24") && frame.includes("Click to expand") && frame.includes("Click to collapse"))
  }, { width: type === "add" ? 200 : 100, height: 80 })
})

test.each(["write", "edit", "apply_patch"] as const)("new Write-style source keeps line numbers and syntax color: %s", async (tool) => {
  const info = { ...assistant("msg_write_source_preview", 1), finish: "tool-calls" }
  // 30 行 Markdown 触发真实折叠；普通正文尾行同时提供默认颜色和独立完整性标记。
  const content = ["# Canonical Implementation Plan", "", "> Status: audit-required",
    ...Array.from({ length: 26 }, (_, index) => `> Body line ${index + 4}`), "Body line 30"].join("\n")
  const input = { filePath: "plan.md" }
  const diff = createTwoFilesPatch(input.filePath, input.filePath, "", content)
  const inputs = {
    write: { ...input, content },
    edit: { ...input, edits: [{ oldString: "", newString: "proposal" }] },
    apply_patch: {},
  }
  const metadata = {
    write: { filepath: input.filePath, exists: false },
    edit: { diff },
    apply_patch: {
      files: [{
        type: "add",
        filePath: input.filePath,
        relativePath: input.filePath,
        patch: diff,
        deletions: 0,
      }],
    },
  }
  const part = completedToolPart("part_source_preview", info.id, tool, inputs[tool], metadata[tool])
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    const initial = await waitForFrame(app, (frame) => frame.includes("Canonical Implementation Plan"))
    const first = initial.split("\n").find((line) => line.includes("Canonical Implementation Plan"))
    expect(first).toMatch(/^.{0,20}\b1\s+# Canonical/)
    await click(app, "Click to expand")
    // 尾部字面量不是算法推导值，能直接证明展开正文没有被 preview 预算截断。
    await waitForFrame(app, (frame) => frame.includes("Click to collapse") && frame.includes("Body line 30"))
    // 普通正文提供默认文本色，collapsed 即使提前完成高亮也不会破坏该同步条件。
    const bodyColor = spanColor(app, "Body line 30")
    expect(bodyColor).toBeDefined()
    const scroll = sessionScrollBox(app, info.id)
    // 展开会跟随尾部；回到消息顶部才能在同一公开视口读取标题行号和颜色。
    scroll.scrollBy(messageRoot(app, info.id).y - scroll.y - 1)
    await waitForFrame(app, () => {
      const line = app.captureCharFrame().split("\n").find((row) => row.includes("Canonical Implementation Plan"))
      return /\b1\s+# Canonical/.test(line ?? "") && spanColor(app, "Canonical Implementation Plan")?.join(",") !== bodyColor?.join(",")
    })
    // 展开态是已知正常表示，行号与颜色都作为折叠态的独立参照。
    const expandedLine = app.captureCharFrame().split("\n").find((line) => line.includes("Canonical Implementation Plan"))
    expect(expandedLine).toMatch(/^.{0,20}\b1\s+# Canonical/)
    const expectedColor = spanColor(app, "Canonical Implementation Plan")
    expect(expectedColor).toBeDefined()

    scroll.scrollTo(scroll.scrollHeight)
    await click(app, "Click to collapse")
    await waitForFrame(app, (frame) => frame.includes("Click to expand") && !frame.includes("Body line 30"))
    scroll.scrollBy(messageRoot(app, info.id).y - scroll.y - 1)
    // 轮询公开帧等待异步高亮，避免固定 sleep 或首帧未落地造成假绿。
    await waitForFrame(app, () => {
      const line = app.captureCharFrame().split("\n").find((row) => row.includes("Canonical Implementation Plan"))
      return /\b1\s+# Canonical/.test(line ?? "") && spanColor(app, "Canonical Implementation Plan")?.join(",") === expectedColor?.join(",")
    })
    const collapsedLine = app.captureCharFrame().split("\n").find((line) => line.includes("Canonical Implementation Plan"))
    // 同一断言覆盖行号、语法色和十行预算，防止只恢复部分视觉合同。
    expect({
      numbered: /\b1\s+# Canonical/.test(collapsedLine ?? ""),
      color: spanColor(app, "Canonical Implementation Plan"),
      bounded: !app.captureCharFrame().includes("Body line 30"),
    }).toEqual({ numbered: true, color: expectedColor, bounded: true })

    // 再次展开验证 preview 驻留不妨碍 BlockTool 重建完整 body。
    await click(app, "Click to expand")
    await waitForFrame(app, (frame) => frame.includes("Click to collapse") && frame.includes("Body line 30"))
  }, { width: tool === "write" ? 100 : 200, height: 60 })
})

test.each([false, true])("legacy patch card gaps inherit one Part margin: afterText=%s", async (afterText) => {
  const info = { ...assistant("msg_legacy_patch", 1), finish: "tool-calls" }
  const part = completedToolPart("part_legacy_patch", info.id, "apply_patch", {}, {
    files: ["alpha.txt", "beta.txt"].map((file) => ({ type: "delete", filePath: file, relativePath: file, deletions: 1 })),
  })
  await withRenderedSession([info], { [info.id]: [...(afterText ? [textPart("part_patch_intro", info.id, "Patch follows")] : []), part] }, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("# Deleted beta.txt"))
    const rows = messageFrame(app, info.id)
    const first = rows.findIndex((line) => line.includes("# Deleted alpha.txt"))
    const second = rows.findIndex((line) => line.includes("# Deleted beta.txt"))
    // 旧版三态归整个 Part；首块时每张卡片都是零外距，正文后则每张卡片各有一行外距。
    expect(second - first).toBe(afterText ? 6 : 5)
    expect(rows[first - 1]).toBe("┃┃")
    expect(rows.filter((line) => line.includes("-1 line"))).toHaveLength(2)
  })
})

test("legacy shell context view keeps the intent directory title and one command", async () => {
  const info = { ...assistant("msg_shell_context", 1), finish: "tool-calls" }
  const part = toolPart("part_shell_context", info.id, "terminal output", "model output")
  await withRenderedSession([info], {
    [info.id]: [{ ...part, state: { ...part.state, input: { command: "fixture", description: "Inspect files", workdir: "src" } } }],
  }, async (app) => {
    const frame = await waitForFrame(app, (value) => value.includes("$ fixture"))
    const row = frame.split("\n").findIndex((line) => line.includes("$ fixture"))
    await app.mockMouse.click(messageRoot(app, info.id).screenX + 5, row, MouseButton.RIGHT)
    await waitForFrame(app, (value) => value.includes("returned to model"))
    // 右键只切换结果视图；原调用意图、目录与命令仍是同一份输入事实。
    expect(app.captureCharFrame()).toContain("# Inspect files in src · returned to model")
    expect(app.captureCharFrame().split("$ fixture")).toHaveLength(2)
    expect(app.captureCharFrame()).toContain("model output")
  })
})

// 整组 100 轮不设武断总时限；每次 waitForFrame 仍有 5 秒看门狗，卡死会明确失败。
test("tool card collapse and expand 100 times keeps identical frames and releases the body owner", async () => {
  const info = assistant("msg_hundred_toggle", 1)
  const output = Array.from({ length: 30 }, (_, index) => `hundred toggle line ${index}`).join("\n")
  await withRenderedSession([info], { [info.id]: [toolPart("part_hundred_toggle", info.id, output)] }, async (app) => {
    await click(app, "Click to expand")
    await waitForFrame(app, (frame) => frame.includes("Click to collapse"))
    await click(app, "Click to collapse")
    const baseline = await waitForFrame(app, (frame) => frame.includes("Click to expand"))
    const registry = (Renderable as { renderablesByNumber: Map<number, Renderable> }).renderablesByNumber
    const size = registry.size
    // 先预热再比较100轮稳态帧和真实renderable数，不能把visible隐藏误当资源销毁。
    for (let round = 0; round < 100; round++) {
      await click(app, "Click to expand")
      await waitForFrame(app, (frame) => frame.includes("hundred toggle line 15") && frame.includes("Click to collapse"))
      await click(app, "Click to collapse")
      expect(await waitForFrame(app, (frame) => frame.includes("Click to expand"))).toBe(baseline)
      expect(registry.size).toBe(size)
    }
  }, { width: 80, height: 40 })
}, 0)

test("opening a session keeps Home pressed before the next frame", async () => {
  const info = user("msg_home", 1)
  const part = textPart("prt_home", info.id, "FIRST\n" + "body\n".repeat(12))
  const diff = Promise.withResolvers<Response>()
  await withRenderedSession([info], { [info.id]: [part] }, async (app, _, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("body"))
    expect(app.captureCharFrame()).not.toContain("FIRST")
    const syncing = ctx.sync.session.sync(sid)
    jest.useFakeTimers()
    try {
      diff.resolve(json([]))
      await syncing
      ctx.keymap.dispatchCommand("session.first")
      jest.advanceTimersByTime(50)
    } finally {
      jest.useRealTimers()
    }
    await pumpFrames(app, 2)
    expect(app.captureCharFrame()).toContain("FIRST")
  }, { width: 80, height: 12 }, async (url) => {
    return url.pathname === `/session/${sid}/diff` ? diff.promise : undefined
  })
})

test.each([0, 1, 3])("Session follows streamed text from a %i-row bottom gap", async (gap) => {
  const info = { ...assistant("msg_bottom", 1), finish: undefined, time: { created: 1 } }
  const part = textPart("part_bottom", info.id, "wrapped content ".repeat(180) + "OLD_BOTTOM")
  const diff = Promise.withResolvers<Response>()
  await withRenderedSession([info], { [info.id]: [part] }, async (app, emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("OLD_BOTTOM"))
    const scroll = sessionScrollBox(app, info.id)
    const height = await stableHeight(app, scroll)
    const previous = scroll.scrollTop
    expect(previous).toBeGreaterThan(3)
    scroll.scrollBy(-gap)
    await pumpFrames(app, 2)
    expect(scroll.scrollTop).toBe(previous - gap)
    expect(scroll.viewportCulling).toBe(true)
    // 历史先显示，延迟完成的同步只能在一行容差内补滚。
    const syncing = ctx.sync.session.sync(sid)
    jest.useFakeTimers()
    try {
      diff.resolve(json([]))
      await syncing
      jest.advanceTimersByTime(50)
      expect(scroll.scrollTop).toBe(gap > 1 ? previous - gap : previous)
    } finally {
      jest.useRealTimers()
    }
    scroll.scrollTo(previous - gap)
    await pumpFrames(app, 2)
    expect(scroll.scrollTop).toBe(previous - gap)
    emit({
      directory,
      project: "proj_test",
      payload: {
        id: "evt_bottom",
        type: "message.part.delta",
        properties: {
          sessionID: sid,
          messageID: info.id,
          partID: part.id,
          field: "text",
          delta: " new content".repeat(80) + " NEW_BOTTOM",
        },
      },
    })
    await waitForFrame(app, () => scroll.scrollHeight > height)
    await stableHeight(app, scroll)
    expect(scroll.scrollTop).toBe(gap > 1 ? previous - gap : scroll.scrollHeight - scroll.viewport.height)
    expect(app.captureCharFrame().includes("NEW_BOTTOM")).toBe(gap <= 1)
  }, { width: 100, height: 18 }, async (url) => {
    return url.pathname === `/session/${sid}/diff` ? diff.promise : undefined
  })
})

test("first paint matches the fully read scroll range and prompt markers on a narrow screen", async () => {
  const { messages, parts } = windowFixture("markers")
  messages.length = 24
  const samples = [
    "长消息还有折叠行\n".repeat(32),
    "中文与 `code`\n\n\\[\\frac{1}{2}\\]\n\nend",
    "short prompt",
    "Diagram\n\n```mermaid\nflowchart LR\nA[Start] --> B[Finish]\n```\n\nend",
    "table",
    "| Key | Value |\n|---|---|\n| Answer | " + "wrap ".repeat(20) + "|",
  ]
  samples.forEach((text, i) => {
    const id = messages[i].id
    parts[id] = [textPart(`part_${i}`, id, text)]
  })
  const id = messages[7].id
  const path = "/tmp/" + "long nested path/".repeat(12)
  parts[id] = [
    completedToolPart("part_read_1", id, "read", { filePath: path }),
    completedToolPart("part_read_2", id, "read", { filePath: path }),
    completedToolPart("part_glob", id, "glob", { pattern: "*.ts" }),
  ]
  await withRenderedSession(messages, parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("markers assistant 11"))
    const scroll = sessionScrollBox(app, messages[0].id)
    const track = scroll.verticalScrollBar.slider
    const geometry = () => ({
      height: scroll.scrollHeight,
      offsets: messages.map(({ id }) => messageRoot(app, id).y - scroll.content.y),
      markers: app.captureCharFrame().split("\n")
        .slice(track.screenY, track.screenY + track.height)
        .map((line) => line[track.screenX]).join(""),
    })
    const first = geometry()
    app.resize(32, 30)
    await stableHeight(app, scroll)
    app.resize(48, 30)
    await stableHeight(app, scroll)
    await measureTranscript(app, scroll, messages)
    ctx.keymap.dispatchCommand("session.last")
    await stableHeight(app, scroll)
    expect(geometry()).toEqual(first)
  }, { width: 48, height: 30 })
})

test("offscreen reasoning settles its disclosure before the first visit", async () => {
  const { messages, parts } = windowFixture("thought")
  const id = messages[1].id
  parts[id] = [{
    id: "part_thought", messageID: id, sessionID: sid, type: "reasoning",
    text: "one\ntwo\nthree\nfour\nfive\nsix", time: { start: 1, end: 2 },
  }, textPart("part_reply", id, "done")]
  await withRenderedSession(messages, parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("thought assistant 23"))
    await withFakeNow(async (advance) => {
      advance(AGE)
      await waitForFrame(app, () => released(app, id))
    })
    const root = messageRoot(app, id)
    const height = root.height
    ctx.keymap.dispatchCommand("session.first")
    await waitForFrame(app, (frame) => frame.includes("展开查看完整推理"))
    expect(root.height).toBe(height)
  })
})

test("late usage reflows unvisited footers without rereading the ledger on scroll or resize", async () => {
  const { messages, parts } = windowFixture("ledger")
  messages.length = 24
  const page = Promise.withResolvers<void>()
  const rows = messages.filter((message) => message.role === "user").map((row) => ({
    sessionID: sid, requestID: row.id, status: "completed", cost: 12525.56,
    tokens: { input: 223141, output: 191232, reasoning: 23451, cache: { read: 0, write: 0 } },
  }))
  const requests: string[] = []
  await withRenderedSession(messages, parts, async (app, _emit, ctx) => {
    const scroll = sessionScrollBox(app, messages[0].id)
    await waitForFrame(app, (frame) => frame.includes("usage pending"))
    page.resolve()
    await waitForFrame(app, (frame) => frame.includes("↑ 223.1K"))
    await measureTranscript(app, scroll, messages)
    await withFakeNow(async (advance) => {
      advance(AGE)
      await waitForFrame(app, () => released(app, messages[1].id))
      app.resize(55, 24)
      await pumpFrames(app, 4)
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("ledger user 00") && frame.includes("↑ 223.1K"))
    })
    expect(requests).toEqual([`/session/${sid}/request_usage`])
  }, { width: 71, height: 30 }, async (url) => {
    if (!url.pathname.includes("/request_usage")) return undefined
    requests.push(url.pathname)
    await page.promise
    return json(url.pathname.endsWith("/request_usage") ? rows : rows.find((row) => url.pathname.endsWith(row.requestID)))
  })
})

test("initial transcript shells offscreen messages and paints both roles on the first navigation frame", async () => {
  const fixture = windowFixture("initial")
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("initial assistant 23"))
    expect(released(app, fixture.messages[0].id)).toBe(true)
    ctx.keymap.dispatchCommand("session.first")
    await app.renderOnce()
    const frame = app.captureCharFrame()
    expect(frame).toContain("initial user 00")
    expect(frame).toContain("initial assistant 00")
  })
})

test("offscreen messages release content after aging while roots geometry and expanded state stay exact", async () => {
  const fixture = windowFixture("window")
  fixture.parts[fixture.messages[1].id] = [toolPart("part_window_tool_00", fixture.messages[1].id, Array.from({ length: 30 }, (_, index) => `window expanded line ${index}`).join("\n"))]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("window assistant 23"))
    const scroll = sessionScrollBox(app, fixture.messages[47].id)
    ctx.keymap.dispatchCommand("session.first")
    await click(app, "Click to expand")
    const card = fixture.messages[1].id
    scroll.scrollBy(messageRoot(app, card).y - scroll.y - 1)
    await waitForFrame(app, (frame) => frame.includes("window expanded line 15"))
    const measured = await withFakeNow(async (advance) => {
      await measureTranscript(app, scroll, fixture.messages)
      const heights = fixture.messages.map((item) => [item.id, messageRoot(app, item.id).height])
      const fullHeight = await stableHeight(app, scroll)
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("window assistant 23") && frame.includes("window user 23"))
      await pumpFrames(app, 3)
      expect(released(app, fixture.messages[0].id)).toBe(false)
      expect(released(app, card)).toBe(false)
      advance(AGE)
      const before = app.captureCharFrame()
      await pumpFrames(app, 8)
      // 根/逐根高度/滚动全长/可见帧同时不变，才能证明释放的是正文而非布局。
      expect({ user: released(app, fixture.messages[0].id), card: released(app, card) }).toEqual({ user: true, card: true })
      expect(await stableHeight(app, scroll)).toBe(fullHeight)
      expect(fixture.messages.map((item) => [item.id, messageRoot(app, item.id).height])).toEqual(heights)
      expect(app.captureCharFrame()).toBe(before)
      return { heights, fullHeight }
    })
    ctx.keymap.dispatchCommand("session.first")
    scroll.scrollBy(messageRoot(app, card).y - scroll.y - 1)
    await waitForFrame(app, (frame) => frame.includes("window expanded line 15"))
    expect(released(app, card)).toBe(false)
    expect(await stableHeight(app, scroll)).toBe(measured.fullHeight)
  })
})

test("durable update remeasures only the offscreen frozen message exactly", async () => {
  const fixture = windowFixture("stream")
  const target = "msg_window_user_04"
  await withRenderedSession(fixture.messages, fixture.parts, async (app, emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("stream assistant 23"))
    const scroll = sessionScrollBox(app, fixture.messages[47].id)
    scroll.scrollBy(messageRoot(app, target).y - scroll.y)
    await waitForFrame(app, (frame) => frame.includes("stream user 04"))
    ctx.keymap.dispatchCommand("session.last")
    await waitForFrame(app, (frame) => frame.includes("stream assistant 23"))
    await withFakeNow(async (advance) => { advance(AGE); await pumpFrames(app, 8); expect(released(app, target)).toBe(true) })
    const fullHeight = await stableHeight(app, scroll)
    const height = messageRoot(app, target).height
    emit({ directory, project: "proj_test", payload: { id: "evt_stream_offscreen", type: "message.part.updated", properties: {
      sessionID: sid, part: textPart("part_window_user_04", target, "stream user 04\nsecond added line\nthird added line\nfourth added line"), time: Date.now(),
    } } } satisfies GlobalEvent)
    // 一行换四行，根高与scrollbar都恰好+3；不以全量重挂掩盖单条失效。
    await waitForFrame(app, () => scroll.scrollHeight === fullHeight + 3)
    expect(messageRoot(app, target).height).toBe(height + 3)
    scroll.scrollBy(messageRoot(app, target).y - scroll.y)
    await waitForFrame(app, (frame) => frame.includes("fourth added line"))
  })
})

test.each(["move", "release", "review", "pending"])("copying a selection across a jump includes intervening messages: %s", async (mode) => {
  const page = Promise.withResolvers<void>()
  const fixture = windowFixture("jump")
  const middle = fixture.messages[21].id
  const text = "**intervening text**\n\n```ts\nconst selected = 1 // &amp;lt;\n```\n\n- last item"
  fixture.parts[middle] = [textPart("part_copy", middle, text)]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("jump assistant 23"))
    ctx.keymap.dispatchCommand("session.first")
    const first = (await waitForFrame(app, (frame) => frame.includes("jump user 00"))).split("\n")
    const y = first.findIndex((line) => line.includes("jump user 00"))
    const x = first[y].indexOf("jump user 00")
    await app.mockMouse.pressDown(x, y)
    await app.mockMouse.moveTo(x + 6, y)
    if (mode !== "move") await app.mockMouse.moveTo(x + 5, y + 12)
    ctx.keymap.dispatchCommand("session.last")
    const last = (await waitForFrame(app, (frame) => frame.includes("jump assistant 23"))).split("\n")
    const row = last.findIndex((line) => line.includes("jump user 23"))
    const column = last[row].indexOf("jump user 23") + "jump user 23".length
    let copied = ""
    app.renderer.once("selection", (selection) => {
      copied = selection.getSelectedText()
    })
    const end = mode === "release" ? { x: x + 5, y: y + 12 } : { x: column, y: row }
    if (mode !== "release") await app.mockMouse.moveTo(end.x, end.y)
    await app.mockMouse.release(end.x, end.y)
    if (mode === "review") {
      const scroll = sessionScrollBox(app, middle)
      scroll.scrollBy(messageRoot(app, middle).y - scroll.viewport.y)
      await waitForFrame(app, (frame) => frame.includes("intervening text"))
      copied = app.renderer.getSelection()?.getSelectedText() ?? ""
    }
    page.resolve()
    expect(copied).toContain("intervening text\nconst selected = 1 // &lt;\n- last item")
    expect(Array.from(copied.matchAll(/jump user \d+/g), (match) => match[0])).toEqual(
      Array.from({ length: 24 }, (_, i) => "jump user " + String(i).padStart(2, "0")),
    )
  }, undefined, async (url) => {
    if (mode !== "pending" || !url.pathname.includes("/request_usage")) return undefined
    await page.promise
    return json({}, { status: 404 })
  })
})

test("selection dragged across screens keeps the traversed range alive for copy", async () => {
  const fixture = windowFixture("drag")
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("drag assistant 23"))
    ctx.keymap.dispatchCommand("session.first")
    const initial = await waitForFrame(app, (frame) => frame.includes("drag user 00"))
    const scroll = sessionScrollBox(app, fixture.messages[0].id)
    const lines = initial.split("\n")
    const y0 = lines.findIndex((line) => line.includes("drag user 00"))
    const x0 = lines[y0].indexOf("drag user 00")
    const edge = scroll.viewport.screenY + scroll.viewport.height - 2
    await app.mockMouse.pressDown(x0, y0)
    let rows: string[] = []
    let y1 = -1
    for (let attempt = 0; attempt < 30 && y1 < 0; attempt++) {
      await app.mockMouse.moveTo(x0, edge)
      await pumpFrames(app, 1)
      rows = app.captureCharFrame().split("\n")
      y1 = rows.findIndex((line) => line.includes("drag user 06"))
      if (y1 < 0) ctx.keymap.dispatchCommand("session.message.next")
      await app.renderOnce()
    }
    expect(y1).toBeGreaterThanOrEqual(0)
    const x1 = rows[y1].indexOf("drag user 06") + 13
    await app.mockMouse.moveTo(x1, y1)
    await app.mockMouse.release(x1, y1)
    await pumpFrames(app, 1)
    expect(app.renderer.getSelection()?.getSelectedText()).toContain("drag user 00")
    expect(app.renderer.getSelection()?.getSelectedText()).toContain("drag user 06")
    await withFakeNow(async (advance) => {
      advance(AGE)
      ctx.keymap.dispatchCommand("session.last")
      await pumpFrames(app, 6)
      expect(app.captureCharFrame()).toContain("drag assistant 23")
      expect(released(app, "msg_window_user_00")).toBe(false)
      expect(released(app, "msg_window_user_06")).toBe(false)
      expect(app.renderer.getSelection()?.getSelectedText()).toContain("drag user 00")
      expect(app.renderer.getSelection()?.getSelectedText()).toContain("drag user 06")
      // 松开鼠标不等于清除选区；清除后重新计龄才能退休整段正文。
      app.renderer.clearSelection()
      advance(AGE)
      await pumpFrames(app, 8)
      expect(released(app, "msg_window_user_00")).toBe(true)
      expect(released(app, "msg_window_user_06")).toBe(true)
    })
  })
})

test("appended transcript content is measured at its displayed column width", async () => {
  const fixture = windowFixture("viewport")
  await withRenderedSession(fixture.messages, fixture.parts, async (app) => {
    await waitForFrame(app, (frame) => frame.includes("viewport assistant 23"))
    const row = new BoxRenderable(app.renderer, { flexShrink: 0 })
    const widths = new Set<number>()
    row.getLayoutNode().setMeasureFunc((width) => {
      widths.add(Math.round(width))
      return { width: 10, height: 1 }
    })
    messageRoot(app, fixture.messages[fixture.messages.length - 1].id).add(row)
    await pumpFrames(app, 3)
    expect([...widths]).toEqual([row.width])
  }, undefined, undefined, true)
})

test("reopening a session releases unvisited bodies and only refreshes the live page on reconnect", async () => {
  const { messages, parts } = windowFixture("return")
  const other = "ses_short"
  const page = Promise.withResolvers<void>()
  const middle = messages[21].id
  let pending = false
  const pages: string[] = []
  await withRenderedSession(messages, parts, async (app, emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("return assistant 23"))
    ctx.route.navigate({ type: "session", sessionID: other })
    await waitForFrame(app, (frame) => frame.includes("other session"))
    pending = true
    ctx.route.navigate({ type: "session", sessionID: sid })
    await pumpFrames(app, 3)
    page.resolve()
    await waitForFrame(app, (frame) => frame.includes("return assistant 23"))
    const unvisited = released(app, middle)
    ctx.keymap.dispatchCommand("session.first")
    await waitForFrame(app, (frame) => frame.includes("return user 00"))
    // 重连只刷新当前会话。已离开的页面不能再排队触发强制同步。
    pages.length = 0
    emit({ directory: "global", payload: { id: "evt_reopen", type: "server.connected", properties: {} } })
    await waitForFrame(app, () => pages.length > 0)
    await pumpFrames(app, 4)
    expect({ unvisited, pages }).toEqual({ unvisited: true, pages: [`/session/${sid}/message`] })
  }, undefined, async (url) => {
    if (url.pathname.endsWith("/message")) pages.push(url.pathname)
    if (url.pathname === `/session/${sid}/message` && pending) await page.promise
    if (url.pathname === `/session/${other}`) return json({
      id: other, directory, projectID: "proj_test", slug: other, version: "1", title: other, time: { created: 1, updated: 1 },
    })
    if (url.pathname === `/session/${other}/children`) return json([])
    if (url.pathname === `/session/${other}/message`) return json([{
      info: { ...user("msg_other", 1), sessionID: other },
      parts: [{ ...textPart("prt_other", "msg_other", "other session"), sessionID: other }],
    }])
    return undefined
  }, true)
})

test("resize naturally reflows mounted content and remeasures shelled roots", async () => {
  const fixture = windowFixture("resize")
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("resize assistant 23"))
    const scroll = sessionScrollBox(app, fixture.messages[47].id)
    const gaps = await withFakeNow(async (advance) => {
      await measureTranscript(app, scroll, fixture.messages)
      const before = await stableHeight(app, scroll)
      const baseline = fixture.messages.map((item) => messageRoot(app, item.id))
      const gaps = baseline.slice(1).map((root, index) => root.y - baseline[index].y - baseline[index].height)
      app.resize(48, 24)
      await stableHeight(app, scroll)
      expect(scroll.scrollHeight).toBeGreaterThan(before)
      expect(released(app, fixture.messages[0].id)).toBe(false)
      advance(AGE)
      await pumpFrames(app, 8)
      expect(released(app, fixture.messages[0].id)).toBe(true)
      return gaps
    })
    const exact = () => {
      const roots = fixture.messages.map((item) => messageRoot(app, item.id))
      for (const [index, root] of roots.entries()) {
        expect(root.height).toBeGreaterThan(0)
        if (index > 0) expect(root.y).toBe(roots[index - 1].y + roots[index - 1].height + gaps[index - 1])
      }
      const children = scroll.getChildren()
      const last = children[children.length - 1]
      expect(scroll.scrollHeight).toBe(last.y + last.height - children[0].y)
    }
    exact()
    const anchor = messageRoot(app, "msg_window_user_20")
    scroll.scrollBy(anchor.y - scroll.y)
    await waitForFrame(app, () => anchor.y - scroll.y === 0)
    app.resize(80, 24)
    let last = -1
    let stable = 0
    await waitForFrame(app, () => { const current = scroll.scrollHeight; stable = current === last ? stable + 1 : 0; last = current; return stable >= 2 && anchor.y - scroll.y === 0 && released(app, fixture.messages[0].id) })
    expect(anchor.y - scroll.y).toBe(0)
    exact()
    expect(released(app, fixture.messages[0].id)).toBe(true)
    ctx.keymap.dispatchCommand("session.last")
    await waitForFrame(app, (frame) => frame.includes("resize assistant 23"))
  })
})

test("scrolling within the residency budget performs zero content remounts", async () => {
  const fixture = windowFixture("parity")
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("parity assistant 23"))
    ctx.keymap.dispatchCommand("session.first")
    await waitForFrame(app, (frame) => frame.includes("parity user 00"))
    const first = contentNode(app, "msg_window_user_00")
    const second = contentNode(app, "msg_window_assistant_01")
    expect(first).toBeDefined()
    expect(second).toBeDefined()
    for (let round = 0; round < 2; round++) {
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("parity assistant 23"))
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("parity user 00"))
    }
    expect(contentNode(app, "msg_window_user_00")).toBe(first)
    expect(contentNode(app, "msg_window_assistant_01")).toBe(second)
  })
})

test.each(["paragraphs", "cells"])("many short Markdown %s consume the residency budget before the reuse window ends", async (kind) => {
  const { messages, parts } = windowFixture("blocks")
  const rows = Array.from({ length: 140 }, (_, i) => `Paragraph ${i}`)
  const blocks = kind === "paragraphs" ? rows.join("\n\n")
    : ["| Key | Value |", "|---|---|", ...rows.map((row) => `| ${row} | value |`)].join("\n")
  for (const message of messages) {
    if (message.role !== "assistant") continue
    parts[message.id] = [textPart(`part_${message.id}`, message.id, blocks)]
  }
  await withRenderedSession(messages, parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("Paragraph 139"))
    const scroll = sessionScrollBox(app, messages[0].id)
    const height = scroll.scrollHeight
    await withFakeNow(async () => {
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("blocks user 00"))
      expect(released(app, messages[1].id)).toBe(false)
      await measureTranscript(app, scroll, messages)
      await pumpFrames(app, 5)
      expect(released(app, messages[0].id)).toBe(true)
      expect(scroll.scrollHeight).toBe(height)
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("Paragraph 0") && frame.includes("blocks user 00"))
      expect(scroll.scrollHeight).toBe(height)
    })
  })
}, 15_000)

test("content beyond the byte budget is evicted least-recently-rendered first", async () => {
  const fixture = windowFixture("budget")
  // 真实64MiB门槛不变；大模型输出参与记账，屏幕只展示短metadata.output。
  fixture.parts[fixture.messages[1].id] = [toolPart("part_budget_huge", fixture.messages[1].id, "small visible output", "x".repeat(64 * 1024 * 1024 + 1))]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("budget assistant 23"))
    await withFakeNow(async () => {
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("budget user 00"))
      expect(released(app, fixture.messages[0].id)).toBe(false)
      expect(released(app, fixture.messages[1].id)).toBe(false)
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("budget assistant 23") && released(app, fixture.messages[0].id))
      expect(released(app, "msg_window_assistant_23")).toBe(false)
    })
  })
})

function partUpdatedEvent(id: string, part: Part): GlobalEvent {
  return { directory, project: "proj_test", payload: { id, type: "message.part.updated", properties: { sessionID: part.sessionID, part, time: Date.now() } } }
}

test("task card acquires a late child once and tracks progress while offscreen", async () => {
  const childID = "ses_task_late_child"
  const fixture = windowFixture("progress")
  const info = fixture.messages[1]
  let reads = 0
  const task = { id: "part_task_late", sessionID: sid, messageID: info.id, type: "tool", callID: "call_task", tool: "task",
    state: { status: "running", input: { description: "late child" }, metadata: {}, time: { start: 1 } } } satisfies Part
  const childUser = { ...user("msg_task_late_child_user", 1), sessionID: childID }
  const childBase = toolPart("part_task_late_child_tool", childUser.id, "hi")
  const childTool = { ...childBase, sessionID: childID, state: { ...childBase.state, title: "child work" } }
  fixture.parts[info.id] = [task]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("progress assistant 23"))
    ctx.keymap.dispatchCommand("session.first")
    await waitForFrame(app, (frame) => frame.includes("late child"))
    expect(app.captureCharFrame().includes("child work")).toBe(false)
    // 不主动sync或导航：迟到ID必须由Task自身取得正文使用权。
    emit(partUpdatedEvent("evt_task_late_id", { ...task, state: { ...task.state, metadata: { sessionId: childID } } }))
    await waitForFrame(app, (frame) => frame.includes("child work"))
    await withFakeNow(async (advance) => {
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("progress assistant 23"))
      advance(AGE)
      await waitForFrame(app, () => released(app, info.id))
      app.resize(62, 24)
      emit(partUpdatedEvent("evt_task_progress", {
        ...childTool, state: { ...childTool.state, title: "new progress" },
      }))
      await pumpFrames(app, 5)
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("new progress"))
    })
    expect(reads).toBe(1)
  }, undefined, (url) => {
    if (url.pathname === `/session/${childID}`) return json({ id: childID, parentID: sid, directory, projectID: "proj_test", slug: childID, version: "1", title: childID, time: { created: 1, updated: 1 } })
    if (url.pathname === `/session/${childID}/message`) {
      reads++
      return json([{ info: childUser, parts: [childTool] }])
    }
    return undefined
  })
})

test.each(["child", "root"])("completed task cards show totals without retaining or rereading bodies (%s)", async (target) => {
  const fixture = windowFixture("tasks")
  const id = fixture.messages[1].id
  const child = "ses_task_done"
  fixture.parts[id] = [completedToolPart("part_task", id, "task", { description: "inspect child" }, { sessionId: child })]
  const prompt = { ...user("msg_child_prompt", 1), sessionID: child }
  const reply = { ...assistant("msg_child_reply", 500, prompt.id), sessionID: child }
  const parts = [{ ...toolPart("part_child", reply.id, "child output"), sessionID: child }]
  const calls: string[] = []
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("tasks assistant 23"))
    ctx.keymap.dispatchCommand("session.first")
    await waitForFrame(app, (frame) => frame.includes("1 toolcall · 500ms"))
    await pumpFrames(app, 3)
    const held = Boolean(ctx.sync.data.part[reply.id]?.length)
    calls.length = 0
    await withFakeNow(async (advance) => {
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("tasks assistant 23"))
      advance(AGE)
      await waitForFrame(app, () => released(app, id))
      app.resize(72, 24)
      await pumpFrames(app, 6)
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("1 toolcall · 500ms"))
    })
    expect({ held, calls }).toEqual({ held: false, calls: [] })
  }, undefined, (url) => {
    if (!url.pathname.startsWith(`/session/${child}`)) return undefined
    calls.push(url.pathname)
    if (url.pathname.endsWith("/message")) return json([{ info: prompt, parts: [] }, { info: reply, parts }])
    if (url.pathname.endsWith(child)) return json({
      id: child, parentID: target === "child" ? sid : undefined, directory, projectID: "proj_test", slug: child, version: "1", title: child,
      time: { created: 1, updated: 1 },
    })
    return undefined
  })
})

test("expanded inline tool errors survive leaving and returning to the message", async () => {
  const fixture = windowFixture("inline")
  const messageID = fixture.messages[1].id
  fixture.parts[messageID] = [{
    id: "part_failed_shell", messageID, sessionID: sid, type: "tool", callID: "call_failed_shell", tool: "bash",
    state: { status: "error", input: { command: "fixturecmd" }, error: "specific failure", time: { start: 1, end: 2 } },
  }]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("inline assistant 23"))
    ctx.keymap.dispatchCommand("session.first")
    await click(app, "fixturecmd")
    await waitForFrame(app, (frame) => frame.includes("specific failure"))
    ctx.keymap.dispatchCommand("session.last")
    await withFakeNow(async (advance) => {
      advance(31_000)
      await waitForFrame(app, () => released(app, messageID))
    })
    ctx.keymap.dispatchCommand("session.first")
    const frame = await waitForFrame(app, (value) => value.includes("fixturecmd"))
    expect(frame).toContain("specific failure")
  })
})

test("offscreen shell output growth re-measures the frozen height", async () => {
  const fixture = windowFixture("shellgrow")
  const target = fixture.messages[1].id
  // metadata写在state上；running Shell仅接受递增的progressVersion。
  const shell = { id: "part_shell_grow", sessionID: sid, messageID: target, type: "tool", callID: "call_shell", tool: "bash",
    state: { status: "running", input: { command: "echo growing" }, metadata: { output: "shellgrow initial", progressVersion: 1 }, time: { start: 1 } } } satisfies Part
  fixture.parts[target] = [shell]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("shellgrow assistant 23"))
    const scroll = sessionScrollBox(app, fixture.messages[47].id)
    scroll.scrollBy(messageRoot(app, target).y - scroll.y)
    await waitForFrame(app, (frame) => frame.includes("shellgrow initial"))
    ctx.keymap.dispatchCommand("session.last")
    await waitForFrame(app, (frame) => frame.includes("shellgrow assistant 23"))
    await withFakeNow(async (advance) => {
      advance(AGE)
      await pumpFrames(app, 8)
      expect(released(app, target)).toBe(true)
    })
    const before = await stableHeight(app, scroll)
    const heightBefore = messageRoot(app, target).height
    emit(partUpdatedEvent("evt_shell_grow", { ...shell, state: { ...shell.state, metadata: {
      output: "shellgrow initial\nsecond added line\nthird added line\nfourth added line", progressVersion: 2,
    } } }))
    // status、命令均不变，根高和滚动全长精确+3只能来自metadata正文的高度失效。
    await waitForFrame(app, () => scroll.scrollHeight === before + 3)
    expect(messageRoot(app, target).height).toBe(heightBefore + 3)
  })
})

test("mounted content growth counts toward the residency byte budget", async () => {
  const fixture = windowFixture("growth")
  const target = fixture.messages[1].id
  const growing = toolPart("part_growth_big", target, "small visible output", "small")
  fixture.parts[target] = [growing]
  await withRenderedSession(fixture.messages, fixture.parts, async (app, emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("growth assistant 23"))
    await withFakeNow(async () => {
      ctx.keymap.dispatchCommand("session.first")
      await waitForFrame(app, (frame) => frame.includes("growth user 00"))
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("growth assistant 23"))
      await pumpFrames(app, 3)
      expect(released(app, "msg_window_user_00")).toBe(false)
      expect(released(app, target)).toBe(false)
      // 只增长模型output越过真实64MiB；短metadata输出不把大正文送入renderer。
      emit(partUpdatedEvent("evt_growth_big", { ...growing, state: { ...growing.state, output: "x".repeat(64 * 1024 * 1024 + 1) } }))
      // 不推进时钟，也不重挂目标；本轮驱逐必须由挂载中容量差额触发。
      await waitForFrame(app, () => released(app, "msg_window_user_00"))
      expect(released(app, "msg_window_user_00")).toBe(true)
      expect(released(app, "msg_window_assistant_23")).toBe(false)
    })
  })
})

test.each([false, true])("session keeps every resize frame stable with released content=%s", async (shelled) => {
  const fixture = windowFixture("stable")
  await withRenderedSession(fixture.messages, fixture.parts, async (app, _emit, ctx) => {
    await waitForFrame(app, (frame) => frame.includes("stable assistant 23"))
    const scroll = sessionScrollBox(app, fixture.messages[0].id)
    await withFakeNow(async (advance) => {
      await measureTranscript(app, scroll, fixture.messages)
      if (shelled) advance(AGE)
      await pumpFrames(app, 8)
      expect(released(app, fixture.messages[0].id)).toBe(shelled)
      const reader = messageRoot(app, "msg_window_user_20")
      scroll.scrollBy(reader.y - scroll.viewport.y)
      await waitForFrame(app, () => reader.y - scroll.viewport.y === 0)
      const previousMax = scroll.scrollHeight - scroll.viewport.height
      const previousTop = scroll.scrollTop
      // 前方增长必须跨旧剩余到底距离，才能暴露补偿被帧后贴底误覆盖。
      app.resize(40, 24)
      let movement = 0
      for (let frame = 0; frame < 100; frame++) {
        if (frame === 15) {
          ctx.keymap.dispatchCommand("session.line.down")
          movement = 1
        }
        await app.renderOnce()
        await new Promise<void>((resolve) => process.nextTick(resolve))
        // 每一帧都检查，不等重测结束后才恢复；已经接受的用户位移必须保留。
        expect(reader.y - scroll.viewport.y).toBe(0 - movement)
      }
      expect(scroll.scrollTop - previousTop).toBeGreaterThan(previousMax - previousTop)
      expect(app.captureCharFrame()).toContain("stable user 20")
      ctx.keymap.dispatchCommand("session.last")
      await waitForFrame(app, (frame) => frame.includes("stable assistant 23"))
    })
  })
})

test("session preserves selected text while a preceding message grows", async () => {
  const fixture = windowFixture("selection")
  await withRenderedSession(fixture.messages, fixture.parts, async (app, emit) => {
    await waitForFrame(app, (frame) => frame.includes("selection assistant 23"))
    const scroll = sessionScrollBox(app, fixture.messages[0].id)
    scroll.scrollTo(0)
    await waitForFrame(app, (frame) => frame.includes("selection user 00"))
    const reader = messageRoot(app, "msg_window_user_20")
    scroll.scrollBy(reader.y - scroll.viewport.y)
    await waitForFrame(app, () => reader.y - scroll.viewport.y === 0)
    const lines = app.captureCharFrame().split("\n")
    const y = lines.findIndex((line) => line.includes("selection user 20"))
    const x = lines[y].indexOf("selection user 20")
    await app.mockMouse.pressDown(x, y)
    await app.mockMouse.moveTo(x + "selection user 20".length, y)
    await app.mockMouse.release(x + "selection user 20".length, y)
    const selected = app.renderer.getSelection()?.getSelectedText()
    // 先证明选区非空，再沿真实Part事件改变前方正文，拒绝undefined对照假绿。
    expect(selected).toContain("selection user 20")
    emit(partUpdatedEvent("evt_selection_growth", textPart("part_window_user_00", fixture.messages[0].id, "selection user 00\n" + "extra line\n".repeat(60))))
    for (let frame = 0; frame < 20; frame++) {
      await app.renderOnce()
      await new Promise<void>((resolve) => process.nextTick(resolve))
      expect(reader.y - scroll.viewport.y).toBe(0)
      expect(app.renderer.getSelection()?.getSelectedText()).toBe(selected)
    }
  })
})
