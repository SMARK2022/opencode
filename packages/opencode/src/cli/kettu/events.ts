import { lazy } from "@/util/lazy"
import type {
  AssistantMessage,
  Event,
  Message,
  OpencodeClient,
  Part,
  Session,
  SessionMessageResponse,
  SessionStatus,
  ToolPart,
} from "@opencode-ai/sdk/v2"
import {
  recovery,
  isExecution,
  isManual,
  compare,
  errorOf,
  form,
  model,
  outcome,
  permission,
  report,
  tool,
  isText,
  sessionTitle,
  summaryText,
  wakes,
} from "./view"
import { type Emit, type Kind, Pending } from "./pending"
import { Effect, Latch } from "effect"

type Target = { directory: string; sessionID: string }
const viewer = { headers: { "x-opencode-tui-message-projection": "viewer" } }
const strict = { throwOnError: true } as const

function getOrCreate<K, T>(map: Map<K, T>, id: K, create: () => NoInfer<T>) {
  if (!map.has(id)) map.set(id, create())
  return map.get(id)!
}

type Slot = { messageID: string; type: string; started?: boolean; status?: string; description?: unknown }
class Turn {
  restored?: boolean
  manualCompact?: { info: Message }
  state?: "step" | "busy" | "idle" | "done"
  readonly parts = new Map<string, Slot>()
  title?: string
  readonly messages = new Map<string, { info: Message; full?: boolean }>()
  readonly children = new Set<string>()
  compaction?: { id: string; pending: string | null; parts: Map<string, Part> }
  error?: AssistantMessage["error"]
  constructor(
    readonly sessionID: string,
    readonly write: Emit,
    readonly entry: Binding,
    readonly turns: Map<string, Turn>,
    readonly pending = new Pending(sessionID),
  ) {}
  get attached() {
    return this.turns.get(this.sessionID) === this
  }
  readonly emit: Emit = (type, data) => {
    if (this.attached) this.write(type, data)
  }

  step(info: Message, refresh = false) {
    if (info.role === "user") {
      if (this.state === "done") this.state = undefined
      this.messages.set(info.id, { info })
      return
    }
    if (this.state === "done") return
    this.state ??= "step"
    const ref = { sessionID: this.sessionID, assistantMessageID: info.id }
    if (refresh || !this.messages.has(info.id)) {
      this.emit("session.step.started", { ...ref, agent: info.agent, started: info.time.created, model: model(info) })
    }
    this.messages.set(info.id, { ...this.messages.get(info.id), info })
    if (!info.time.completed) return
    this.emit(info.error ? "session.step.failed" : "session.step.ended", {
      ...ref,
      tokens: info.tokens,
      cost: info.cost,
      finish: info.finish,
      error: errorOf(info.error),
    })
  }

  compact(info: AssistantMessage, parts: Part[] = []) {
    const sessionID = this.sessionID
    if (this.compaction?.id !== info.id) {
      if (this.messages.get(info.id)?.full) return
      this.compaction = { id: info.id, pending: info.parentID, parts: new Map() }
      if (this.attached) this.entry.summary = info.id
      this.emit("session.compaction.started", { sessionID, inputID: info.id })
    }
    parts.forEach((p) => getOrCreate(this.compaction!.parts, p.id, () => p))
    if (this.manualCompact?.info.id === info.parentID) {
      this.state ??= "step"
      this.error ??= info.error
    }
    this.messages.set(info.id, { info, full: true })
    if (info.time.completed && info.error) this.endSummary(info.id, [], info.error)
  }

  async compacted(join?: Join) {
    // 模型完成后 daemon 还会追加证据表，直到 session.compacted 才有完整摘要。
    if (!this.compaction) return
    const card = this.compaction
    card.pending = null
    const changed = join && getOrCreate(join.snapshot.summaries, this, () => new Set())
    if (join && !card.parts.values().some(isText)) {
      const [read] = await Promise.allSettled([join.messages])
      if (changed?.has(card.id)) return
      const prior = read.status === "fulfilled" && read.value.summaries.find((row) => row.info.id === card.id)
      if (prior) prior.parts.forEach((p) => getOrCreate(card.parts, p.id, () => p))
    }
    const parts = [...card.parts.values()].sort((a, b) => Buffer.compare(Buffer.from(a.id), Buffer.from(b.id)))
    changed?.add(card.id)
    this.endSummary(card.id, parts)
  }

  endSummary(id: string, parts: Part[], error?: AssistantMessage["error"]) {
    const sessionID = this.sessionID
    const active = this.compaction?.id
    // Kettu 的结束帧没有 ID，补完旧摘要后要重新选中当前卡。
    if (active !== id) this.emit("session.compaction.started", { sessionID, inputID: id })
    if (error) this.emit("session.compaction.failed", { sessionID, error: errorOf(error) })
    else this.emit("session.compaction.ended", { sessionID, text: summaryText(parts) })
    if (active && active !== id) return this.emit("session.compaction.started", { sessionID, inputID: active })
    if (this.attached && this.entry.summary === id) this.entry.summary = undefined
    this.compaction = undefined
  }

  tool(part: ToolPart, live = true) {
    const { id, name, state } = tool(part)
    const { status: last, description: prior } = this.parts.get(id) ?? {}
    const slot = { messageID: part.messageID, type: "tool" }
    if (last === "completed") return
    const ref = { sessionID: this.sessionID, assistantMessageID: part.messageID, id }
    if (!last) this.emit("session.tool.input.started", { ...ref, name })
    if (state.status === "streaming") {
      this.parts.set(id, { ...slot, status: state.status })
      return
    }
    const description = state.input.description
    if (!live || last !== "running" || prior !== description) {
      this.emit("session.tool.called", { ...ref, input: state.input })
    }
    if (state.status === "running") {
      this.parts.set(id, { ...slot, status: state.status, description })
      this.link(name, state.metadata, description, live)
      this.emit("session.tool.progress", { ...ref, metadata: state.metadata })
      return
    }
    this.parts.set(id, { ...slot, status: "completed" })
    this.pending.clear(this.emit, id)
    this.emit(state.status === "completed" ? "session.tool.success" : "session.tool.failed", { ...ref, ...state })
  }

  // 晚挂接和恢复的任务可能错过最初的子会话创建事件。
  link(name: string, metadata: Record<string, unknown> | undefined, title: unknown, live = true) {
    if (!live || name !== "subagent") return
    const child = metadata?.sessionID
    if (typeof child !== "string" || this.children.has(child)) return
    this.children.add(child)
    const location = metadata?.directory && { directory: metadata.directory }
    this.emit("session.created", { sessionID: child, parentID: this.sessionID, title, location })
  }

  delta({ partID, messageID, field, delta }: Extract<Event, { type: "message.part.delta" }>["properties"]) {
    const sessionID = this.sessionID
    if (field !== "text") return
    if (this.compaction?.id === messageID) {
      this.emit("session.compaction.delta", { sessionID, text: delta })
      return
    }
    const part = this.parts.get(partID)
    if (part && part.status !== "completed" && this.messages.get(messageID)?.info.role === "assistant")
      this.emit(`session.${part.type}.delta`, {
        sessionID,
        assistantMessageID: messageID,
        ordinal: this.ordinal(part),
        delta,
      })
  }

  part(p: Part) {
    if (p.hidden) return this.parts.delete(p.id)
    if (this.compaction?.id === p.messageID) {
      if (p.type === "text") this.compaction.parts.set(p.id, p)
      return
    }
    if (this.parts.get(p.id)?.status === "completed") return
    if (p.type === "tool") return this.tool(p)
    const message = this.messages.get(p.messageID)
    if (message && isExecution(message)) this.text(p, message.info)
  }

  text(p: Part, info: Message) {
    if (info.role === "user") {
      const metadata = report(p)
      if (metadata?.state === "cancelled") this.messages.delete(info.id)
      if (!wakes(metadata, info)) return
      const ref = { sessionID: this.sessionID, inboxID: p.id }
      this.emit("session.inbox.enqueued", { ...ref, item: { type: "synthetic", payload: { metadata } } })
      this.emit("session.inbox.delivered", ref)
      this.parts.set(p.id, { messageID: p.messageID, type: "report", status: "completed" })
      return
    }
    if (!isText(p)) return
    const part = getOrCreate(this.parts, p.id, () => ({ messageID: p.messageID, type: p.type }))
    const ref = { sessionID: this.sessionID, assistantMessageID: p.messageID, ordinal: this.ordinal(part) }
    if (p.time?.end) part.status = "completed"
    if (part.status === "completed" || p.text) this.emit(`session.${p.type}.ended`, { ...ref, text: p.text })
  }

  ordinal(part: Slot) {
    const { messageID, type } = part
    const ordinal = [...this.parts.values()].filter((p) => p.messageID === messageID && p.type === type).indexOf(part)
    if (!part.started)
      this.emit(`session.${type}.started`, { sessionID: this.sessionID, assistantMessageID: messageID, ordinal })
    part.started = true
    return ordinal
  }

  resume(data: SessionMessageResponse[], last: Snapshot["last"]) {
    if (last) getOrCreate(this.messages, last.id, () => ({ info: last }))
    data.forEach(({ info, parts }) => {
      const live = this.messages.get(info.id)?.info ?? info
      if (live.role !== "assistant" || live.summary || live.time.completed) return
      this.step(live, true)
      parts.forEach((p) => {
        if (p.type === "tool" && p.state.status === "running") this.tool(p, false)
        else this.text(p, live)
      })
    })
  }

  resumeSummary({ info, parts }: { info: AssistantMessage; parts: Part[] }, include: boolean, changed: Set<string>) {
    if (changed.has(info.id) || (!include && info.id !== this.compaction?.id)) return
    if (info.time.completed) {
      this.messages.set(info.id, { info, full: true })
      changed.add(info.id)
      return this.endSummary(info.id, parts, info.error)
    }
    if (this.compaction && this.compaction.id !== info.id) return
    this.compact(info, parts)
  }

  get target() {
    return { sessionID: this.sessionID, directory: this.entry.directory }
  }
  async finish(sdk: OpencodeClient, last: Snapshot["last"]) {
    if (this.compaction && this.compaction.pending === this.manualCompact?.info.id) return
    const sessionID = this.sessionID
    const rows = Array.from(this.messages.values().filter(isExecution), (m) => m.info)
    const current = rows.sort(compare).at(-1) ?? last
    if (!this.error && current?.role === "assistant" && !current.time.completed) return
    const end = await executionResult(sdk, this.target, current, this)
    this.messages.clear()
    this.parts.clear()
    this.children.clear()
    this.manualCompact = undefined
    this.error = undefined
    this.state = undefined
    if (!end) return
    this.state = "done"
    this.emit(`session.execution.${end.outcome}`, { sessionID, error: end.error })
  }
}

function update(turn: Turn, event: Event, join?: Join) {
  switch (event.type) {
    case "message.part.updated":
    case "message.part.progress":
      return turn.part(event.properties.part)
    case "message.part.delta":
      return turn.delta(event.properties)
    case "session.error":
      if (turn.state === "done") return
      turn.error = event.properties.error
      if (turn.state !== "busy") turn.state = "idle"
      return
    case "session.compacted":
      return void turn.compacted(join)
    case "session.status":
      return receive(turn, event.properties.status)
    default:
      interaction(turn, event, join && getOrCreate(join.waiting, turn, () => new Set()))
  }
}

function interaction(turn: Turn, event: Event, changed?: Set<string>) {
  const { emit, sessionID } = turn
  switch (event.type) {
    case "permission.asked":
    case "question.asked":
      changed?.add(event.properties.id)
      return turn.pending.show(event.properties, emit)
    case "question.rejected":
    case "question.replied":
      changed?.add(event.properties.requestID)
      turn.pending.resolve("questions", event.properties.requestID)
      return emit(event.type === "question.replied" ? "form.replied" : "form.cancelled", {
        sessionID,
        id: event.properties.requestID,
      })
    case "permission.replied":
      changed?.add(event.properties.requestID)
      turn.pending.resolve("permissions", event.properties.requestID)
      return emit("permission.replied", event.properties)
    default:
      lifecycle(turn, event)
  }
}

function lifecycle({ emit, sessionID, parts }: Turn, event: Event) {
  switch (event.type) {
    case "message.part.removed":
      return parts.delete(event.properties.partID)
    case "session.updated": {
      const s = event.properties.info
      if (s.tokens) emit("session.usage.updated", { sessionID, tokens: s.tokens, cost: s.cost })
      return
    }
    case "session.deleted":
      return emit("session.deleted", { sessionID })
  }
}

function receive(turn: Turn, status: SessionStatus) {
  const { sessionID: id, emit } = turn
  if (status.type === "idle") {
    turn.entry.epoch++
    turn.pending.clear(emit)
    if (turn.state && turn.state !== "done") turn.state = "idle"
    return
  }
  if (turn.state !== "busy") {
    emit("session.execution.started", { sessionID: id })
  }
  turn.state = "busy"
  if (status.type === "retry")
    emit("session.retry.scheduled", {
      sessionID: id,
      attempt: status.attempt,
      error: { type: "retry", message: status.message },
    })
}

type Snapshot = { epoch: number; summaries: Map<Turn, Set<string>>; last?: Message | null }
type Read = { snapshot: Snapshot; ready: Promise<void>; waiting: Map<Turn, Set<string>> }
type Join = Read & Record<Kind, ReturnType<Events["read"]>> & { messages: ReturnType<Events["recover"]> }
type Binding = { directory: string; parentID?: string; epoch: number; summary?: string }
export class Events {
  readonly streams = new Map<Emit, Map<string, Turn>>()
  readonly sessions = new Map<string, Binding>()
  readonly offline = new Map<string, { since: number; pending?: Pending }>()
  readonly joining = new Map<string, Join>()
  constructor(readonly sdk: OpencodeClient) {}

  track(target: Target, parentID?: string, prompt = false) {
    if (prompt)
      for (const turns of this.streams.values()) {
        const turn = turns.get(target.sessionID)
        if (turn?.state === "done") turn.state = undefined
      }
    const prior = this.sessions.get(target.sessionID)
    if (prior?.directory === target.directory) return prior
    if (prior) this.forget(target.sessionID)
    const entry: Binding = { directory: target.directory, parentID, epoch: 0 }
    this.sessions.set(target.sessionID, entry)
    return entry
  }

  attach(target: Target) {
    const entry = this.track(target)
    this.joining.delete(target.sessionID)
    for (const [emit, turns] of this.streams) {
      const turn = new Turn(target.sessionID, emit, entry, turns, turns.get(target.sessionID)?.pending)
      turn.restored = false
      turns.set(target.sessionID, turn)
    }
  }

  rename(session: Session, live?: Emit) {
    const entry = this.sessions.get(session.id)
    const title = sessionTitle(session.title)
    if (!entry || !title) return
    for (const [emit, turns] of this.streams) {
      if (live && live !== emit) continue
      const turn = getOrCreate(turns, session.id, () => new Turn(session.id, emit, entry, turns))
      if (turn.title === title || (!live && turn.title)) continue
      turn.title = title
      emit("session.renamed", { sessionID: session.id, title })
    }
  }

  forget(sessionID: string) {
    this.sessions.delete(sessionID)
    this.joining.delete(sessionID)
    this.offline.delete(sessionID)
    for (const turns of this.streams.values()) turns.delete(sessionID)
  }

  readonly status = lazy(async () => {
    try {
      const epochs = new Map([...this.sessions].map(([id, e]) => [id, e.epoch]))
      const directory = this.sessions.values().next().value?.directory
      const { data } = await this.sdk.session.status({ directory }, strict)
      for (const [id, epoch] of epochs) {
        if (this.sessions.get(id)?.epoch === epoch) continue
        if (this.streams.values().some((s) => s.get(id)?.state === "busy")) data[id] = { type: "busy" }
        else delete data[id]
      }
      const children = lazy(async () => {
        const family = new Map<string, Promise<Session[]>>()
        const trace = (id: string): Promise<Session[]> =>
          getOrCreate(family, id, async () => {
            const entry = this.sessions.get(id)
            if (entry && !entry.parentID) return []
            const { data: info } = await this.sdk.session.get({ sessionID: id })
            if (!info?.parentID || info.agent === "permission-reviewer") return []
            const rows = await trace(info.parentID)
            rows.push(info)
            return rows
          })
        await Promise.all(Object.keys(data).map(trace))
        return family
      })
      return { data, children }
    } finally {
      this.status.reset()
    }
  })

  async active() {
    if (!this.sessions.size) return {}
    return Object.fromEntries(Object.keys((await this.status()).data).map((id) => [id, { type: "running" }]))
  }

  async waiting(target: Target, kind: Kind) {
    const items = await (this.streams.size ? this.join(target)[kind] : this.read(target, kind))
    return items.map((item) => ("questions" in item ? form(item) : permission(item)))
  }

  async read(target: Target, kind: Kind, view?: Read) {
    const items =
      kind === "questions"
        ? (await this.sdk.question.list(target, strict)).data
        : (await this.sdk.permission.list(target, strict)).data.filter((p) => p.sessionID === target.sessionID)
    if (!view) return items
    await view.ready
    const id = target.sessionID
    const entry = this.sessions.get(id)
    if (entry?.epoch !== view.snapshot.epoch || this.joining.get(id)?.snapshot !== view.snapshot) return []
    this.streams.forEach((turns) => {
      const turn = turns.get(id)
      if (turn) turn.pending.snapshot(kind, items, turn.emit, view.waiting.get(turn) ?? new Set(), turn.parts)
    })
    return []
  }

  join(target: Target, refresh = false): Join {
    const id = target.sessionID
    const entry = this.track(target)
    const current = this.joining.get(id)
    if (current && !refresh) return current
    const offline = this.offline.get(id)
    const summaries = current?.snapshot.summaries ?? new Map<Turn, Set<string>>()
    for (const [emit, turns] of this.streams) {
      offline?.pending?.clear(emit)
      const turn = getOrCreate(turns, id, () => new Turn(id, emit, entry, turns))
      if (!turn.restored) getOrCreate(summaries, turn, () => new Set())
      if (turn.restored !== false) continue
      turn.pending.clear(emit)
      if (turn.state === "busy") emit("session.execution.started", { sessionID: id })
      turn.restored = undefined
    }
    const snapshot: Snapshot = { epoch: entry.epoch, summaries, last: summaries.size ? undefined : null }
    const messages = this.recover(target, entry, snapshot, offline?.since ?? Infinity)
    const view: Read = { snapshot, ready: messages.then((page) => page.ready), waiting: new Map() }
    const questions = this.read(target, "questions", view)
    const permissions = this.read(target, "permissions", view)
    const jobs = { ...view, messages, questions, permissions }
    this.joining.set(id, jobs)
    void Promise.allSettled([view.ready, questions, permissions]).then(() => {
      if (this.joining.get(id) === jobs) this.joining.delete(id)
    })
    return jobs
  }

  async recover(target: Target, entry: Binding, snapshot: Snapshot, since: number) {
    const id = target.sessionID
    if (!snapshot.summaries.size) return { summaries: [] }
    const open = entry.summary
    const [{ data: session }, active] = await Promise.all([this.sdk.session.get({ sessionID: id }), this.status()])
    if (!session) return { summaries: [] }
    const relatives = entry.parentID ? [] : await active.children().then((rows) => rows.get(id) ?? [])
    const { data } = await page(this.sdk, target, 600, session.revert, undefined, open)
    const { manual, last, summaries } = recovery(data)
    snapshot.last = last
    const joined = this.joining.get(id)
    if (joined?.snapshot !== snapshot) return { summaries }
    const busy = entry.epoch === snapshot.epoch && id in active.data
    snapshot.summaries.forEach((changed, turn) => {
      turn.manualCompact ??= manual
      summaries.forEach((row) => {
        const time = row.info.time.completed
        turn.resumeSummary(row, row.info.id === open || (time ? time >= since : busy), changed)
      })
    })
    this.offline.delete(id)
    relatives.forEach((child) => this.track({ sessionID: child.id, directory: child.directory }, child.parentID))
    const ready = this.status().then((current) => {
      if (this.joining.get(id) !== joined) return
      for (const child of relatives.filter((child) => child.id in current.data)) {
        this.streams.forEach((turns, emit) => this.created(child, turns, emit, current.data[child.id]))
        this.join({ sessionID: child.id, directory: child.directory })
      }
      this.rename(session)
      const running = entry.epoch === snapshot.epoch && id in current.data
      const views = snapshot.summaries.keys().filter((turn) => turn.attached && !turn.restored)
      views.forEach((turn) => {
        turn.restored = true
        if (!running) return
        this.created(session, turn.turns, turn.write)
        receive(turn, { type: "busy" })
        turn.resume(data, last)
      })
    })
    return { summaries, ready }
  }
  response(signal: AbortSignal) {
    const abort = new AbortController()
    const body = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        const encoder = new TextEncoder()
        const combined = AbortSignal.any([signal, abort.signal])
        const activity = Latch.makeUnsafe(true)
        const interval = 30_000
        let next = Date.now() + interval
        let remaining = 2
        // 注释只重置 Kettu 的传输超时，不推进事件回放时间。两次后等待真实数据。
        const keepAlive = Effect.gen(function* () {
          yield* activity.await
          // 流式 delta 只延后截止时间，不为每个 token 重新创建计时器。
          yield* Effect.sleep(next - Date.now())
          if (Date.now() < next) return
          controller.enqueue(encoder.encode(": keep-alive\n\n"))
          next = Date.now() + interval
          if (--remaining === 0) yield* activity.close
        }).pipe(Effect.forever({ disableYield: true }))
        Effect.runFork(keepAlive, { signal: combined })
        const emit: Emit = (type, data) => {
          if (combined.aborted) return
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`))
          next = Date.now() + interval
          remaining = 2
          activity.openUnsafe()
        }
        try {
          await this.listen(combined, emit)
          if (!combined.aborted) controller.close()
        } finally {
          abort.abort()
        }
      },
      cancel() {
        abort.abort()
      },
    })
    return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } })
  }

  created(info: Session, turns: Map<string, Turn>, emit: Emit, status?: SessionStatus) {
    const { id: sessionID, parentID, directory } = info
    const root = parentID && this.sessions.get(parentID)
    if (!root || info.agent === "permission-reviewer") return
    const node = this.track({ sessionID, directory }, parentID)
    const parent = getOrCreate(turns, parentID, () => new Turn(parentID, emit, root, turns))
    parent.link("subagent", { sessionID, directory }, sessionTitle(info.title))
    const turn = getOrCreate(turns, sessionID, () => new Turn(sessionID, emit, node, turns))
    if (status) receive(turn, status)
  }

  async handlePayload(turns: Map<string, Turn>, event: Event, emit: Emit, signal: AbortSignal) {
    if (!("sessionID" in event.properties) || typeof event.properties.sessionID !== "string") return
    const id = event.properties.sessionID
    const entry = this.sessions.get(id)
    if (!entry) return
    const turn = getOrCreate(turns, id, () => new Turn(id, emit, entry, turns))
    if (!(await this.observe(turn, event, signal)) || !turn.attached) return
    const join = this.joining.get(id)
    const last = join?.snapshot.epoch === entry.epoch ? join.snapshot.last : null
    update(turn, event, join)
    if (turn.state === "idle") await turn.finish(this.sdk, last)
  }

  async observe(turn: Turn, event: Event, signal: AbortSignal) {
    if (event.type === "message.updated") return this.accept(turn, event.properties.info, signal)
    let id = event.type === "message.part.delta" ? event.properties.messageID : undefined
    if (event.type === "message.part.updated") {
      const part = event.properties.part
      if (isManual(part)) turn.manualCompact = turn.messages.get(part.messageID)
      if (["text", "reasoning"].includes(part.type)) id = part.messageID
    }
    const row = id && !turn.messages.get(id)?.full && (await record(this.sdk, turn.target, id, signal))
    return !row || this.accept(turn, row.info, signal, row.parts)
  }

  async accept(turn: Turn, info: Message, signal: AbortSignal, parts?: Part[]) {
    if (info.hidden) return false
    if (info.summary !== true) {
      if (!parts) turn.step(info)
      else {
        if (!turn.messages.has(info.id)) turn.step(info)
        turn.messages.set(info.id, { info, full: true })
        parts.filter(isText).forEach((p) => getOrCreate(turn.parts, p.id, () => ({ messageID: info.id, type: p.type })))
      }
      return true
    }
    if (!info.time.completed && turn.manualCompact?.info.id !== info.parentID) {
      const row = await record(this.sdk, turn.target, info.parentID, signal)
      if (row?.parts.some(isManual)) turn.manualCompact = row
    }
    turn.compact(info, parts)
    return true
  }
  async listen(signal: AbortSignal, emit: Emit) {
    const turns = new Map<string, Turn>()
    const source = await this.sdk.global.event({ signal, sseMaxRetryAttempts: 1 })
    signal.addEventListener(
      "abort",
      () => {
        if (!this.streams.delete(emit)) return
        if (!this.streams.size) {
          this.joining.clear()
          for (const id of this.sessions.keys())
            getOrCreate(this.offline, id, () => ({ since: Date.now() })).pending = turns.get(id)?.pending
        }
        turns.clear()
      },
      { once: true },
    )
    for await (const { payload } of source.stream) {
      if (signal.aborted || !("properties" in payload)) continue
      if (payload.type === "server.connected") {
        this.streams.set(emit, turns)
        emit("server.connected", {})
        this.sessions.forEach((entry, sessionID) => {
          const jobs = this.join({ sessionID, directory: entry.directory }, true)
          void Promise.all([jobs.questions, jobs.permissions]).catch(console.error)
        })
        continue
      }
      if (payload.type === "session.updated") this.rename(payload.properties.info, emit)
      const type: string = payload.type
      if (type === "server.heartbeat") emit(type, {})
      if (payload.type === "session.created") this.created(payload.properties.info, turns, emit)
      if (payload.type !== "session.created") await this.handlePayload(turns, payload, emit, signal)
    }
  }
}
export async function page(
  sdk: OpencodeClient,
  target: Target,
  limit: number,
  revert?: Session["revert"],
  hint?: { id: string; time?: number; cursor: string },
  open?: string,
) {
  const at = async (messageID: string) => {
    const { data } = await sdk.session.message({ ...target, messageID }, { ...viewer, ...strict })
    const position = { id: data.info.id, time: data.info.time.created }
    return { ...position, cursor: Buffer.from(JSON.stringify(position)).toString("base64url") }
  }
  const anchor = hint && (hint.time === undefined ? await at(hint.id) : { ...hint, time: hint.time })
  const boundary = revert && (await at(revert.messageID))
  const before = [anchor, boundary].filter((value) => value !== undefined).sort(compare)[0]?.cursor
  const result = await sdk.session.messages({ ...target, limit, before }, { ...viewer, ...strict })
  if (open && !result.data.some((row) => row.info.id === open)) {
    const row = await record(sdk, target, open)
    if (row && (!boundary || compare(row.info, boundary) < 0)) result.data.unshift(row)
  }
  return result
}

type Run = Pick<Turn, "manualCompact" | "error" | "state">
export async function executionResult(sdk: OpencodeClient, target: Target, last: Snapshot["last"], run: Run = {}) {
  if (run.error) return outcome(undefined, run.error)
  if (last === undefined && !run.manualCompact) return undefined
  if (!last || (run.manualCompact && compare(last, run.manualCompact.info) <= 0)) return outcome("completed")
  if (last.role === "assistant") return outcome(run.state ? "completed" : undefined, last.error)
  const { data } = await sdk.session.requestUsage.get({ ...target, requestID: last.id })
  const { status, error } = data ?? {}
  return outcome(status, error)
}
async function record(sdk: OpencodeClient, target: Target, messageID: string, signal?: AbortSignal) {
  return (await sdk.session.message({ ...target, messageID }, { ...viewer, signal })).data
}
