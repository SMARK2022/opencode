import type {
  AssistantMessage,
  Event,
  OpencodeClient,
  Part,
  Session,
  SessionMessageResponse,
  ToolPart,
} from "@opencode-ai/sdk/v2"
import { errorOf, form, model, permission, tool, isText, sessionTitle, summaryText } from "./view"
import { type Emit, type Kind, Pending } from "./pending"
import { Effect, Latch, Stream } from "effect"

class Turn {
  interrupted = false
  restored = false
  manualCompact = false
  readonly parts = new Map<string, { type: string; ordinal: number }>()
  readonly messages = new Set<string>()
  readonly children = new Set<string>()
  compaction?: { id: string; parts: Map<string, Part> }
  error?: AssistantMessage["error"]
  constructor(
    readonly sessionID: string,
    readonly emit: Emit,
    readonly pending = new Pending(sessionID),
  ) {}

  step(info: AssistantMessage) {
    if (info.summary) return this.compact(info)
    const ref = { sessionID: this.sessionID, assistantMessageID: info.id }
    if (!this.messages.has(info.id)) {
      this.messages.add(info.id)
      this.emit("session.step.started", { ...ref, agent: info.agent, started: info.time.created, model: model(info) })
    }
    if (!info.time.completed) return
    if (info.error) this.error = info.error
    this.emit(info.error ? "session.step.failed" : "session.step.ended", {
      ...ref,
      tokens: info.tokens,
      cost: info.cost,
      finish: info.finish,
      error: errorOf(info.error),
    })
  }

  compact(info: AssistantMessage) {
    const sessionID = this.sessionID
    if (!this.messages.has(info.id)) {
      this.messages.add(info.id)
      this.compaction = { id: info.id, parts: new Map() }
      this.emit("session.compaction.started", { sessionID, inputID: info.id })
    }
    if (!info.time.completed || !info.error || this.compaction?.id !== info.id) return
    if (this.manualCompact) this.error = info.error
    this.emit("session.compaction.failed", { sessionID, error: errorOf(info.error) })
    this.compaction = undefined
  }

  compacted() {
    this.manualCompact = false
    // 模型完成后 daemon 还会追加证据表，直到 session.compacted 才有完整摘要。
    if (!this.compaction) return
    this.emit("session.compaction.ended", {
      sessionID: this.sessionID,
      text: summaryText(this.compaction.parts.values()),
    })
    this.compaction = undefined
  }

  tool(part: ToolPart) {
    const { id, name, state } = tool(part)
    const { status: last, description: prior } = this.pending.tools.get(id) ?? {}
    if (last === "completed" || last === "error") return
    const ref = { sessionID: this.sessionID, assistantMessageID: part.messageID, id }
    if (!last) this.emit("session.tool.input.started", { ...ref, name })
    if (state.status === "streaming") {
      this.pending.tools.set(id, { status: state.status })
      return
    }
    const description = state.input.description
    this.pending.tools.set(id, { status: state.status, description })
    if (last !== "running" || prior !== description) {
      this.emit("session.tool.called", { ...ref, input: state.input })
    }
    if (state.status === "running") {
      this.link(name, state.metadata, description)
      this.emit("session.tool.progress", { ...ref, metadata: state.metadata })
      return
    }
    this.pending.end(id, this.emit)
    this.emit(state.status === "completed" ? "session.tool.success" : "session.tool.failed", { ...ref, ...state })
  }

  // 晚挂接和恢复的任务可能错过最初的子会话创建事件。
  link(name: string, metadata: Record<string, unknown> | undefined, title: unknown) {
    if (name !== "subagent") return
    const child = metadata?.sessionID
    if (typeof child !== "string" || this.children.has(child)) return
    this.children.add(child)
    this.emit("session.created", { sessionID: child, parentID: this.sessionID, title })
  }

  delta({ partID, messageID, field, delta }: Extract<Event, { type: "message.part.delta" }>["properties"]) {
    const sessionID = this.sessionID
    if (this.compaction?.id === messageID && field === "text") {
      this.emit("session.compaction.delta", { sessionID, text: delta })
      return
    }
    const part = this.parts.get(partID)
    if (part)
      this.emit(`session.${part.type}.delta`, {
        sessionID,
        assistantMessageID: messageID,
        ordinal: part.ordinal,
        delta,
      })
  }

  part(p: Part) {
    if (p.hidden) return
    if (this.compaction?.id === p.messageID) {
      if (p.type === "text") this.compaction.parts.set(p.id, p)
      return
    }
    if (p.type === "tool") return this.tool(p)
    if (isText(p)) this.text(p)
  }

  text(p: Extract<Part, { type: "text" | "reasoning" }>) {
    if (!this.messages.has(p.messageID)) return
    const prior = this.parts.get(p.id)
    const ref = {
      sessionID: this.sessionID,
      assistantMessageID: p.messageID,
      ordinal: prior?.ordinal ?? this.parts.size,
    }
    if (!prior) {
      this.parts.set(p.id, { type: p.type, ordinal: ref.ordinal })
      this.emit(`session.${p.type}.started`, ref)
    }
    if (p.time?.end || p.text) this.emit(`session.${p.type}.ended`, { ...ref, text: p.text })
  }

  resume(current?: SessionMessageResponse) {
    if (!current || current.info.role !== "assistant" || current.info.hidden) return
    if (current.info.summary) return this.resumeSummary(current.info, current.parts)
    if (current.info.time.completed) return
    this.step(current.info)
    for (const part of current.parts) {
      if (part.type === "tool" && part.state.status === "running") this.tool(part)
      if (isText(part)) {
        this.parts.set(part.id, { type: part.type, ordinal: this.parts.size })
      }
    }
  }

  resumeSummary(info: AssistantMessage, parts: Part[]) {
    if (this.compaction && this.compaction.id !== info.id) return
    this.step(info)
    if (this.compaction?.id !== info.id) return
    for (const part of parts) {
      // 进行中的快照只补缺；已提交快照包含完整正文，可闭合尚未收齐的实时帧。
      if (!info.time.completed && this.compaction.parts.has(part.id)) continue
      this.part(part)
    }
    if (info.time.completed && !info.error) this.compacted()
  }

  finish() {
    const sessionID = this.sessionID
    if (this.compaction) this.emit("session.compaction.failed", { sessionID })
    this.pending.clear(this.emit)
    const outcome =
      this.interrupted || this.error?.name === "MessageAbortedError"
        ? "interrupted"
        : this.error || this.manualCompact
          ? "failed"
          : "succeeded"
    this.emit(`session.execution.${outcome}`, { sessionID, error: errorOf(this.error) })
  }
}

function update(turn: Turn, event: Event) {
  switch (event.type) {
    case "message.updated": {
      const { info } = event.properties
      if (info.role === "assistant" && !info.hidden) turn.step(info)
      return
    }
    case "message.part.updated":
    case "message.part.progress":
      return turn.part(event.properties.part)
    case "message.part.delta":
      return turn.delta(event.properties)
    case "session.error":
      turn.error = event.properties.error
      return
    case "session.compacted":
      return turn.compacted()
    default:
      interaction(turn, event)
  }
}

function interaction(turn: Turn, event: Event) {
  const { emit, sessionID } = turn
  switch (event.type) {
    case "question.asked":
      return turn.pending.show(event.properties, emit)
    case "question.rejected":
    case "question.replied":
      turn.pending.resolve("questions", event.properties.requestID)
      return emit(event.type === "question.replied" ? "form.replied" : "form.cancelled", {
        sessionID,
        id: event.properties.requestID,
      })
    case "permission.asked":
      return turn.pending.show(event.properties, emit)
    case "permission.replied":
      turn.pending.resolve("permissions", event.properties.requestID)
      return emit("permission.replied", event.properties)
    default:
      lifecycle(turn, event)
  }
}

function lifecycle({ emit, sessionID }: Turn, event: Event) {
  switch (event.type) {
    case "session.updated": {
      const s = event.properties.info
      if (s.tokens) emit("session.usage.updated", { sessionID, tokens: s.tokens, cost: s.cost })
      return
    }
    case "session.created": {
      const s = event.properties.info
      return emit("session.created", {
        sessionID,
        title: sessionTitle(s.title),
        parentID: s.parentID,
        location: { directory: s.directory },
      })
    }
    case "session.deleted":
      return emit("session.deleted", { sessionID })
  }
}

function receive(turns: Map<string, Turn>, id: string, event: Event, emit: Emit, pending: Pending, announced: boolean) {
  const current = turns.get(id)
  if (event.type !== "session.status") return update(current ?? new Turn(id, emit, pending), event)
  const status = event.properties.status
  if (status.type === "idle") {
    const turn = current ?? new Turn(id, emit, pending)
    turn.finish()
    turns.delete(id)
    return
  }
  const turn = announced ? (current ?? new Turn(id, emit, pending)) : new Turn(id, emit, pending)
  if (!announced) {
    pending.tools.clear()
    emit("session.execution.started", { sessionID: id })
  }
  turns.set(id, turn)
  if (status.type === "retry")
    emit("session.retry.scheduled", {
      sessionID: id,
      attempt: status.attempt,
      error: { type: "retry", message: status.message },
    })
}
export class Events {
  readonly streams = new Map<Emit, Map<string, Turn>>()
  // 查询不能替代开始事件；announced 单独记录本轮是否已发布开始。
  readonly sessions = new Map<
    string,
    {
      directory: string
      pending: Pending
      titles: WeakMap<Emit, string>
      running: boolean
      announced: boolean
      synced: boolean
      starting: Set<symbol>
      epoch: number
    }
  >()
  constructor(readonly sdk: OpencodeClient) {}

  track(target: { directory: string; sessionID: string }) {
    const entry = this.sessions.get(target.sessionID) ?? {
      directory: target.directory,
      pending: new Pending(target.sessionID),
      titles: new WeakMap<Emit, string>(),
      running: false,
      announced: false,
      synced: false,
      starting: new Set<symbol>(),
      epoch: 0,
    }
    entry.directory = target.directory
    this.sessions.set(target.sessionID, entry)
    return entry
  }

  attach(target: { directory: string; sessionID: string }) {
    const entry = this.track(target)
    entry.titles = new WeakMap()
    entry.synced = false
    entry.epoch++
  }

  rename(session: Session, live?: Emit) {
    const entry = this.sessions.get(session.id)
    const title = sessionTitle(session.title)
    if (!entry || !title) return
    for (const emit of live ? [live] : this.streams.keys()) {
      // 重开或换流后的首次快照只补缺；迟到的读取不能覆盖实时改名。
      const prior = entry.titles.get(emit)
      if (prior === title || (!live && prior)) continue
      entry.titles.set(emit, title)
      emit("session.renamed", { sessionID: session.id, title })
    }
  }

  forget(sessionID: string) {
    this.sessions.delete(sessionID)
    for (const turns of this.streams.values()) turns.delete(sessionID)
  }

  async submit<T>(target: { directory: string; sessionID: string }, operation: () => Promise<T>) {
    const entry = this.track(target)
    const token = Symbol()
    entry.epoch++
    entry.starting.add(token)
    try {
      return await operation()
    } catch (error) {
      entry.starting.delete(token)
      throw error
    }
  }

  fail(sessionID: string, error: AssistantMessage["error"], emit: Emit) {
    const entry = this.sessions.get(sessionID)
    if (!entry || entry.running || !entry.starting.size) return
    entry.starting.clear()
    emit("session.execution.failed", { sessionID, error: errorOf(error) })
  }

  async status(directory: string) {
    const owners = [...this.sessions]
      .filter(([, entry]) => entry.directory === directory)
      .map(([id, entry]) => ({ id, entry, epoch: entry.epoch }))
    const { data } = await this.sdk.session.status({ directory }, { throwOnError: true })
    for (const { id, entry, epoch } of owners) {
      if (this.sessions.get(id) !== entry || entry.epoch !== epoch) continue
      const running = data[id] ? data[id].type !== "idle" : false
      if (entry.running !== running) entry.epoch++
      entry.running = running
      if (!running) entry.announced = false
    }
    return data
  }

  async active() {
    const directories = new Set([...this.sessions.values()].map((s) => s.directory))
    const snapshots = await Promise.all([...directories].map((directory) => this.status(directory)))
    return Object.fromEntries(
      snapshots.flatMap((data) =>
        Object.entries(data)
          .filter(([, status]) => status.type !== "idle")
          .map(([id]) => [id, { type: "running" }]),
      ),
    )
  }

  interrupt(id: string) {
    for (const turns of this.streams.values()) {
      const turn = turns.get(id)
      if (turn) turn.interrupted = true
    }
  }

  async waiting(target: { directory: string; sessionID: string }, kind: Kind) {
    const online = [...this.streams]
    const entry = this.track(target)
    await this.join(target)
    const subscribers = online.map(([emit, turns]) => {
      const turn = turns.get(target.sessionID)
      return { emit, turns, turn, before: new Set(entry.pending[kind].keys()) }
    })
    const items = await this.read(target, kind)
    for (const { emit, turns, turn, before } of subscribers) {
      if (this.streams.get(emit) !== turns || this.sessions.get(target.sessionID) !== entry) continue
      if (turn && turns.get(target.sessionID) !== turn) continue
      entry.pending.snapshot(kind, items, before, emit)
    }
    // 在线只由 SSE 建卡，避免 Kettu 的列表恢复与实时事件分别创建句柄。
    if (subscribers.length) return []
    return items.map((item) => ("questions" in item ? form(item) : permission(item)))
  }

  async read(target: { directory: string; sessionID: string }, kind: Kind, signal?: AbortSignal) {
    const opts = { throwOnError: true, signal } as const
    if (kind === "questions") return (await this.sdk.question.list(target, opts)).data
    return (await this.sdk.permission.list(target, opts)).data.filter((p) => p.sessionID === target.sessionID)
  }

  async recover(emit: Emit, signal: AbortSignal) {
    await Promise.all(
      [...this.sessions].flatMap(([sessionID, entry]) => {
        entry.pending.replay(emit)
        return (["questions", "permissions"] as const).map(async (kind) => {
          const before = new Set(entry.pending[kind].keys())
          if (!before.size) return
          const items = await this.read({ sessionID, directory: entry.directory }, kind, signal)
          if (this.sessions.get(sessionID) !== entry || !this.streams.has(emit)) return
          entry.pending.reconcile(kind, items, before, emit)
        })
      }),
    )
  }
  // Kettu 挂接界面后会读取待办，缓存恢复也经过此入口。
  async join(target: { directory: string; sessionID: string }): Promise<void> {
    if (!this.streams.size) return
    const id = target.sessionID
    const entry = this.track(target)
    if (entry.synced && [...this.streams.values()].every((turns) => turns.get(id)?.restored)) return
    await this.status(target.directory)
    const refresh = !entry.synced
    if (refresh) entry.pending.resetLiveTools()
    const views = [...this.streams].map(([emit, turns]) => {
      const turn = refresh ? new Turn(id, emit, entry.pending) : (turns.get(id) ?? new Turn(id, emit, entry.pending))
      turns.set(id, turn)
      // 当前运行状态先同步；历史读取失效不能撤销这次同步。
      if (entry.running && (!entry.announced || refresh)) emit("session.execution.started", { sessionID: id })
      return { emit, turns, turn }
    })
    entry.announced = entry.running
    entry.synced = true
    entry.epoch++
    const epoch = entry.epoch
    const { data } = await this.sdk.session.messages({ ...target, limit: 300 }, { throwOnError: true })
    await this.status(target.directory)
    if (entry.epoch !== epoch || this.sessions.get(id) !== entry) return
    const summary = data.findLast((row) => row.info.role === "assistant" && row.info.summary && !row.info.hidden)
    const children = views.flatMap(({ emit, turns, turn }) => {
      if (this.streams.get(emit) !== turns || turns.get(id) !== turn) return []
      for (const row of data) {
        if (row === summary || (row.info.role === "assistant" && !row.info.time.completed)) turn.resume(row)
      }
      turn.restored = true
      return [...turn.children]
    })
    await Promise.all([...new Set(children)].map((sessionID) => this.join({ ...target, sessionID })))
  }
  response(signal: AbortSignal) {
    const abort = new AbortController()
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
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
        void this.listen(combined, emit)
          .then(
            () => {
              if (!combined.aborted) controller.close()
            },
            (error) => {
              if (!combined.aborted) controller.error(error)
            },
          )
          .finally(() => abort.abort())
      },
      cancel() {
        abort.abort()
      },
    })
    return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } })
  }

  created(turns: Map<string, Turn>, event: Extract<Event, { type: "session.created" }>) {
    const info = event.properties.info
    if (!info.parentID || !this.sessions.has(info.parentID)) return
    this.track({ sessionID: info.id, directory: info.directory })
    turns.get(info.parentID)?.children.add(info.id)
  }

  accept(turns: Map<string, Turn>, event: Event, emit: Emit) {
    if (!("sessionID" in event.properties) || typeof event.properties.sessionID !== "string") return
    const id = event.properties.sessionID
    if (event.type === "session.created") {
      if (event.properties.info.agent === "permission-reviewer") return
      this.created(turns, event)
    }
    const entry = this.sessions.get(id)
    if (!entry) return
    if (event.type === "session.error") this.fail(id, event.properties.error, emit)
    this.observe(event, emit, turns.get(id))
    receive(turns, id, event, emit, entry.pending, entry.announced)
    if (event.type === "session.status") {
      entry.epoch++
      entry.running = event.properties.status.type !== "idle"
      entry.announced = entry.running
      entry.starting.clear()
    }
  }

  observe(event: Event, emit: Emit, turn?: Turn) {
    if (event.type === "session.updated") this.rename(event.properties.info, emit)
    if (event.type !== "message.part.updated" || !turn) return
    const part = event.properties.part
    if (part.type === "compaction" && !part.auto) turn.manualCompact = true
  }

  async listen(signal: AbortSignal, emit: Emit) {
    const turns = new Map<string, Turn>()
    const source = await this.sdk.global.event({ signal, sseMaxRetryAttempts: 1 })
    this.streams.set(emit, turns)
    try {
      await Effect.runPromise(
        Stream.fromAsyncIterable(source.stream, (error) => error).pipe(
          Stream.runForEach(({ payload }) =>
            Effect.promise(async () => {
              if (!("properties" in payload)) return
              if (payload.type === "server.connected") {
                await this.recover(emit, signal)
                emit("server.connected", {})
              }
              const type: string = payload.type
              if (type === "server.heartbeat") emit(type, {})
              this.accept(turns, payload, emit)
            }),
          ),
        ),
      )
    } finally {
      this.streams.delete(emit)
    }
  }
}
