import { eq, sql } from "drizzle-orm"
import { Clock, DateTime, Effect, Schema } from "effect"
import { CompactionBoundary } from "@opencode-ai/core/session/compaction-boundary"
import { Database } from "@opencode-ai/core/database/database"
import { SessionTable } from "@opencode-ai/core/session/sql"
import { NotFoundError } from "@/storage/storage"
import { MessageID, SessionID } from "./schema"

// 持久形状沿用来源命名空间与baseline；日期更新保存完整System编码，wire适配仍归prompt。
const SourceSnapshot = Schema.Struct({ value: Schema.String })
const SystemMessage = Schema.Struct({
  id: MessageID,
  type: Schema.Literal("system"),
  time: Schema.Struct({ created: Schema.Number }),
  text: Schema.String,
})
const Control = Schema.Struct({ previous: Schema.optional(Schema.String), effort: Schema.optional(Schema.String) })
export const Update = Schema.Struct({
  after_message_id: MessageID,
  message: SystemMessage,
  astra: Schema.optional(Control),
  pressure: Schema.optional(Schema.Struct({ model: Schema.String, visible: Schema.Boolean })),
  lifetime: Schema.optional(Schema.Literal("message")),
})
export type Update = typeof Update.Type
const Astra = Schema.Struct({
  model: Schema.String,
  active: Schema.Boolean,
  freeze: Schema.Boolean,
  effort: Schema.optional(Schema.String),
  budget: Schema.optional(Schema.Struct({ turn: MessageID, renewed: Schema.Number, clock: Schema.Number })),
})
export const Stored = Schema.Struct({
  astra: Schema.optional(Astra),
  baseline: Schema.String,
  snapshot: Schema.Struct({ "smark/git": SourceSnapshot, "core/date": SourceSnapshot }),
  boundary: Schema.String,
  updates: Schema.Array(Update),
})
export type Stored = typeof Stored.Type
export interface History {
  readonly boundary: string
  readonly messageIDs: readonly MessageID[]
  readonly astra?: string | null
}

// 新代只重建日期，Git沿用已保存值；不从工作区写文件，也不维护进程级Session缓存。
const generation = (git: string, today: string, boundary: string): Stored => ({
  baseline: `${git}\nToday's date: ${today}`,
  snapshot: { "smark/git": { value: git }, "core/date": { value: today } },
  boundary,
  updates: [],
})

const reconcile = (stored: Stored, now: Date, history: History):
  { readonly _tag: "unchanged" | "changed"; readonly value: Stored } => {
  const today = now.toDateString()
  // compaction换代或undo隐藏锚点都会退休旧日期更新；两者都不能重新采集Git。
  const visible = new Set(history.messageIDs)
  const anchored = (update: Update) => visible.has(update.after_message_id)
  if (stored.boundary !== history.boundary || !stored.updates.every(anchored)) {
    const updates = stored.updates.filter(update => update.lifetime === "message" && anchored(update))
    return { _tag: "changed", value: { ...nextGeneration(stored, today, history), updates } }
  }
  const retire = stored.astra && history.astra !== undefined && history.astra !== stored.astra.model
  const current = retire ? { ...stored, astra: undefined, updates: stored.updates.filter(update => !update.astra) } : stored
  if (stored.snapshot["core/date"].value === today) return { _tag: retire ? "changed" : "unchanged", value: current }
  const anchor = history.messageIDs.at(-1)
  // 空窗口没有可锚定消息；只重建当前日期baseline，不制造悬空更新。
  if (!anchor) return { _tag: "changed", value: generation(stored.snapshot["smark/git"].value, today, history.boundary) }
  const update: Update = {
    after_message_id: anchor,
    message: { id: MessageID.ascending(), type: "system", time: { created: now.getTime() }, text: `Today's date is now: ${today}` },
  }
  return { _tag: "changed", value: { ...current,
    snapshot: { ...stored.snapshot, "core/date": { value: today } }, updates: [...current.updates, update] } }
}

function nextGeneration(stored: Stored, today: string, history: History) {
  const next = generation(stored.snapshot["smark/git"].value, today, history.boundary)
  const previous = stored.astra
  // 压缩换代重发指令，但不会给仍在进行的任务重新分配一天。
  if (stored.boundary !== history.boundary && previous?.budget && previous.model === history.astra)
    return { ...next, astra: { model: previous.model, active: false, freeze: false, budget: previous.budget } }
  return next
}

function readEpoch(db: Pick<Database.Interface["sync"], "select">, sessionID: SessionID) {
  const row = db.select({ epoch: SessionTable.context_epoch }).from(SessionTable)
    .where(eq(SessionTable.id, sessionID)).get()
  if (!row) return undefined
  return row.epoch === null ? null : Schema.decodeUnknownSync(Stored)(row.epoch)
}

export const remind = Effect.fn("SessionContextEpoch.remind")(function* (
  sessionID: SessionID, anchor: MessageID, text: string,
  captureGit: Effect.Effect<string>,
) {
  const database = yield* Database.Service
  const now = yield* DateTime.nowAsDate
  const prior = yield* Database.withSync(database, db => readEpoch(db, sessionID))
  const git = prior?.snapshot["smark/git"].value ?? (yield* captureGit)
  return yield* Database.withSync(database, db => db.transaction(tx => {
    const current = readEpoch(tx, sessionID) ??
      generation(git, now.toDateString(), JSON.stringify(CompactionBoundary.latest(tx, sessionID) ?? null))
    const update: Update = {
      after_message_id: anchor,
      lifetime: "message",
      message: { id: MessageID.ascending(), type: "system", time: { created: now.getTime() }, text },
    }
    write(tx, sessionID, { ...current, updates: [...current.updates, update] })
  }, { behavior: "immediate" }))
})

export const prepare = Effect.fn("SessionContextEpoch.prepare")(function* (input: {
  sessionID: SessionID
  history: History
  now: Date
  captureGit: Effect.Effect<string>
}) {
  const database = yield* Database.Service
  // withSync预约当前Effect层的同一原生连接，不另开DB或跨await持有事务。
  const stored = yield* Database.withSync(database, db => readEpoch(db, input.sessionID))
  if (stored === undefined) return yield* new NotFoundError({ message: `Session not found: ${input.sessionID}` })
  if (stored !== null) {
    const result = reconcile(stored, input.now, input.history)
    // 同日同窗口只读，不拿写锁、不更新Session排序时间。
    if (result._tag === "unchanged") return stored
    return yield* Database.withSync(database, db => db.transaction(tx => {
      const fresh = readEpoch(tx, input.sessionID)
      if (!fresh) throw new Error(`Context epoch missing during update: ${input.sessionID}`)
      // immediate内重读胜者；并发请求不能各自产生同一日期更新。
      const winner = reconcile(fresh, input.now, input.history)
      if (winner._tag !== "unchanged") write(tx, input.sessionID, winner.value)
      return winner.value
    }, { behavior: "immediate" }))
  }
  // Git在事务外采集；最终采用事务内已提交的胜者，不覆盖另一个初始化者的快照。
  const git = yield* input.captureGit
  return yield* Database.withSync(database, db => db.transaction(tx => {
    const fresh = readEpoch(tx, input.sessionID)
    if (fresh === undefined) throw new Error(`Session deleted during context epoch initialization: ${input.sessionID}`)
    if (fresh !== null) return fresh
    const created = generation(git, input.now.toDateString(), input.history.boundary)
    write(tx, input.sessionID, created)
    return created
  }, { behavior: "immediate" }))
})

// 只更新私有列，显式保留time_updated，避免环境准备改变Session排序。
const write = (tx: Pick<Database.Interface["sync"], "update">, sessionID: SessionID, value: Stored) =>
  tx.update(SessionTable).set({ context_epoch: value, time_updated: sql`${SessionTable.time_updated}` })
    .where(eq(SessionTable.id, sessionID)).run()

export const PERSISTENT_INSTRUCTIONS = `<persistent_mode>
Persistent mode is active until a later update disables it. Follow the user's goals through to a verified result. Respect explicit time limits, scope, pauses and stop requests.
Before finishing, consider what you would do if the user said "keep going". If another in-scope step would materially improve or verify the result, do it now. Try another approach when blocked. Share progress on long tasks. Finish when the goal is met or you need the user's help; do not invent busywork.
</persistent_mode>`
const PERSISTENT_BUDGET = `# Instructions

Be extremely persistent. Use your 24-hour time budget fully to produce the best answer you can. Keep improving and verifying your work before submitting your final answer.

Before ending your turn, ask yourself what you would do next if the user simply replied “keep going.” If that would meaningfully improve, complete, or verify the requested result and is within scope, do it now and reassess.

You will be given a deadline to complete your task. Make sure to be as thorough as possible within that time budget.`
const PERSISTENT_BUDGET_MS = 86_400_000
const PERSISTENT_RENEWAL_MS = 43_200_000
const PERSISTENT_CLOCK_MS = 1_000
const utc = (at: number) => `${new Date(at).toISOString().slice(0, 19).replace("T", " ")} UTC`

type AstraInput = {
  sessionID: SessionID
  model: string
  anchor: MessageID
  turn: MessageID
  root: boolean
  active: boolean
  effort?: string
  freeze: boolean
}
type AstraState = typeof Astra.Type
type Budget = NonNullable<AstraState["budget"]>

export const commit = Effect.fn("SessionContextEpoch.commit")(function* (id: SessionID, frame: { sent: Stored; next: Stored }) {
  if (frame.sent === frame.next) return
  const database = yield* Database.Service
  yield* Database.withSync(database, db => db.transaction(tx => {
    const stored = readEpoch(tx, id)
    if (!stored) throw new Error(`Context epoch not initialized: ${id}`)
    write(tx, id, { ...frame.next, updates: [...frame.next.updates, ...stored.updates.slice(frame.sent.updates.length)] })
  }, { behavior: "immediate" }))
  frame.sent = frame.next
})

export const advanceAstra = Effect.fn("SessionContextEpoch.advanceAstra")(
  function* (frame: { sent: Stored; next: Stored }, input: AstraInput) {
    const now = yield* Clock.currentTimeMillis
    const stored = frame.sent
    const previous = stored.astra
    const updates = input.freeze ? [...stored.updates] : stored.updates.flatMap(withoutEffort)
    if (!input.freeze && previous?.freeze) {
      frame.next = { ...stored, updates: [...updates], astra: { ...previous, freeze: false, effort: undefined } }
      yield* commit(input.sessionID, frame)
    }
    const budget = advanceBudget(input, previous, now)
    const messages = [...modeMessages(input.active, previous), ...budgetMessages(previous, budget, now)]
    const control = effortChange(input, previous, updates)
    if (control && !messages.length) messages.push("")
    updates.push(...messages.map((text, index): Update => ({
        after_message_id: input.anchor,
        message: { id: MessageID.ascending(), type: "system", time: { created: now }, text },
        astra: index === 0 ? control ?? {} : {},
      })))
    frame.next = changedAstra(previous, input, messages.length)
      ? { ...stored, updates, astra: {
        model: input.model, active: input.active, effort: input.effort, freeze: input.freeze,
        budget,
      } }
      : frame.sent
    return updates
  },
)

export function pressure(epoch: Stored, model: string, anchor: MessageID, high?: boolean): Stored {
  const prior = epoch.updates.find(u => u.pressure?.model === model)
  const { pressure: { visible = false } = {}, ...previous } = prior ?? {}
  if (high === undefined || visible === high) return epoch
  const update: Update = {
    after_message_id: anchor,
    message: {
      id: MessageID.ascending(), type: "system", time: { created: Date.now() },
      text:
        "Context is approaching the model's limit; keep new reads and searches focused while preserving all details needed to finish the task. " +
        "This is advisory; the user's instructions and the current task's quality and completeness requirements take precedence over this advice.",
    },
    ...previous, pressure: { model, visible: high },
  }
  return { ...epoch, updates: prior ? epoch.updates.with(epoch.updates.indexOf(prior), update) : [...epoch.updates, update] }
}

export function forModel(epoch: Stored, model: string) {
  return epoch.updates.filter(u => u.pressure ? u.pressure.visible && u.pressure.model === model
    : !u.astra || epoch.astra?.model === model)
}

export function withoutEffort(update: Update): Update[] {
  if (!update.astra?.effort) return [update]
  return update.message.text ? [{ ...update, astra: {} }] : []
}

export const exit =
  'The context under "openai.persistent-mode" no longer applies. Disregard it.\n\n' +
  "The previous reasoning budget and deadline no longer apply."

function modeMessages(active: boolean, previous: AstraState | undefined) {
  if (active && !previous?.active) return [PERSISTENT_INSTRUCTIONS]
  if (active || !previous?.active) return []
  return [
    exit,
  ]
}

function advanceBudget(input: AstraInput, previous: AstraState | undefined, now: number): Budget | undefined {
  if (!input.active || !input.root) return undefined
  const budget = previous?.budget
  if (!budget || budget.turn !== input.turn) return { turn: input.turn, renewed: now, clock: now }
  return {
    turn: input.turn,
    renewed: now - budget.renewed >= PERSISTENT_RENEWAL_MS ? now : budget.renewed,
    clock: shouldRemind(previous, budget, now) ? now : budget.clock,
  }
}

function budgetMessages(previous: AstraState | undefined, budget: Budget | undefined, now: number) {
  if (!budget) return []
  const deadline = utc(budget.renewed + PERSISTENT_BUDGET_MS)
  const full = !previous?.active || previous.budget?.turn !== budget.turn
  const instruction = full
    ? `<developer_instructions>${PERSISTENT_BUDGET}</developer_instructions>\n\nThe task deadline is ${deadline}.`
    : budget.renewed !== previous.budget.renewed
      ? `<developer_instructions>The task deadline is ${deadline}. This replaces the previous task deadline.</developer_instructions>`
      : undefined
  return [
    ...(instruction ? [instruction] : []),
    ...(shouldRemind(previous, budget, now) ? [`<current_time_reminder>It is ${utc(now)}.</current_time_reminder>`] : []),
  ]
}

function shouldRemind(previous: AstraState | undefined, budget: Budget, now: number) {
  return !previous?.active || previous.budget?.turn !== budget.turn || now - previous.budget.clock >= PERSISTENT_CLOCK_MS
}

function effortChange(input: AstraInput, previous: AstraState | undefined, updates: Update[]) {
  if (!previous?.freeze || !input.freeze || previous.effort === input.effort) return undefined
  if (input.active || previous.active || updates.some(update => update.astra?.effort))
    return { previous: previous.effort, effort: input.effort ?? "medium" }
  return undefined
}

function changedAstra(previous: AstraState | undefined, input: AstraInput, messages: number) {
  return !previous || previous.freeze !== input.freeze || previous.effort !== input.effort || messages > 0
}

export interface UpdatePlacement {
  readonly astra?: Update["astra"]
  readonly placement: { readonly type: "after"; readonly id: MessageID }
    | { readonly type: "before"; readonly id: MessageID } | { readonly type: "end" }
  readonly text: string
}

export function projectUpdates(input: {
  updates: readonly Update[]
  canonicalIDs: readonly MessageID[]
  retainedIDs: ReadonlySet<MessageID>
}): UpdatePlacement[] {
  // 每条更新仅放一次；裁剪不改canonical顺序，tool-call/result完整块不会被插开。
  return input.updates.map(update => {
    const anchor = update.after_message_id
    const value = { text: update.message.text, ...(update.astra && { astra: update.astra }) }
    if (input.retainedIDs.has(anchor)) return { placement: { type: "after", id: anchor }, ...value }
    const order = input.canonicalIDs.indexOf(anchor)
    const successor = order < 0 ? undefined : input.canonicalIDs.slice(order + 1).find(id => input.retainedIDs.has(id))
    return successor ? { placement: { type: "before", id: successor }, ...value }
      : { placement: { type: "end" }, ...value }
  })
}

export * as SessionContextEpoch from "./context-epoch"
