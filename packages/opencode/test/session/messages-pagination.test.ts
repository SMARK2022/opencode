import { describe, expect, spyOn, test } from "bun:test"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { SessionV1 } from "@opencode-ai/core/v1/session"
import { SessionProjector } from "@opencode-ai/core/session/projector"
// #493：冷扫描不变量直测——findHot/tail 不预热、limit-0 有界空范围、hidden 跳过。
import { ColdStorage } from "@opencode-ai/core/storage/cold-storage"
import { ColdMaintain } from "@opencode-ai/core/storage/cold-maintain"
import { Database } from "@opencode-ai/core/database/database"
import { MessageTable, PartTable, SessionTable } from "@opencode-ai/core/session/sql"
import { eq, sql } from "drizzle-orm"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { Effect, Option } from "effect"
import { Statement } from "effect/unstable/sql"
import { Session as SessionNs } from "@/session/session"
import { MessageV2 } from "../../src/session/message-v2"
import { MessageID, PartID, type SessionID } from "../../src/session/schema"

import { NotFoundError } from "@/storage/storage"
import { testEffect } from "../lib/effect"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { ModelV2 } from "@opencode-ai/core/model"
import { TokenEstimate } from "@/token/estimate"
import { Token } from "@opencode-ai/core/util/token"

const it = testEffect(LayerNode.compile(LayerNode.group([SessionNs.node, MessageV2.node, SessionProjector.node])))

// #509：测试进程共享 preload SQLite；ColdMaintain.status().coldOwners 是全库计数，不能当作当前 fixture 的局部结果。
// 只统计本 session 的 cold_ref owner，才能在同进程多 suite 下稳定断言 thaw 副作用。
function sessionColdOwners(sync: Parameters<typeof ColdMaintain.status>[0], sessionID: SessionID) {
  return (
    sync
      .select({ cold_ref: MessageTable.cold_ref })
      .from(MessageTable)
      .where(eq(MessageTable.session_id, sessionID))
      .all()
      .filter((row) => row.cold_ref).length +
    sync
      .select({ cold_ref: PartTable.cold_ref })
      .from(PartTable)
      .where(eq(PartTable.session_id, sessionID))
      .all()
      .filter((row) => row.cold_ref).length
  )
}

const withSession = <A, E, R>(
  fn: (input: { session: SessionNs.Interface; sessionID: SessionID }) => Effect.Effect<A, E, R>,
) =>
  Effect.acquireUseRelease(
    Effect.gen(function* () {
      const session = yield* SessionNs.Service
      const created = yield* session.create({})
      return { session, sessionID: created.id }
    }),
    fn,
    (input) => input.session.remove(input.sessionID).pipe(Effect.ignore),
  )

// Helper functions using Effect.gen
const fill = Effect.fn("Test.fill")(function* (
  sessionID: SessionID,
  count: number,
  time = (i: number) => Date.now() + i,
  // #557：多 Part cohort 参数——Goal 有界查询的 payload 扫描成本可见化。
  partsPerMessage = 1,
) {
  const session = yield* SessionNs.Service
  const ids = [] as MessageID[]
  for (let i = 0; i < count; i++) {
    const id = MessageID.ascending()
    ids.push(id)
    yield* session.updateMessage({
      id,
      sessionID,
      role: "user",
      time: { created: time(i) },
      agent: "test",
      model: { providerID: "test", modelID: "test" },
      tools: {},
      mode: "",
    } as unknown as SessionV1.Info)
    // #557：多 Part cohort 让旧 locator 的 payload 扫描成本可见；固定形状仍只服务 Goal eligibility。
    for (let part = 0; part < partsPerMessage; part++) {
      yield* session.updatePart({
        id: PartID.ascending(),
        sessionID,
        messageID: id,
        type: "text",
        text: part === 0 ? `m${i}` : `m${i}-${part}`,
      })
    }
  }
  return ids
})

const addUser = Effect.fn("Test.addUser")(function* (sessionID: SessionID, text?: string) {
  const session = yield* SessionNs.Service
  const id = MessageID.ascending()
  yield* session.updateMessage({
    id,
    sessionID,
    role: "user",
    time: { created: Date.now() },
    agent: "test",
    model: { providerID: "test", modelID: "test" },
    tools: {},
    mode: "",
  } as unknown as SessionV1.Info)
  if (text) {
    yield* session.updatePart({
      id: PartID.ascending(),
      sessionID,
      messageID: id,
      type: "text",
      text,
    })
  }
  return id
})

const addAssistant = Effect.fn("Test.addAssistant")(function* (
  sessionID: SessionID,
  parentID: MessageID,
  opts?: { summary?: boolean; finish?: string; error?: SessionV1.Assistant["error"]; contextSummaryID?: MessageID },
) {
  const session = yield* SessionNs.Service
  const id = MessageID.ascending()
  yield* session.updateMessage({
    id,
    sessionID,
    role: "assistant",
    time: { created: Date.now() },
    parentID,
    modelID: ModelV2.ID.make("test"),
    providerID: ProviderV2.ID.make("test"),
    mode: "",
    agent: "default",
    path: { cwd: "/", root: "/" },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    summary: opts?.summary,
    contextSummaryID: opts?.contextSummaryID,
    finish: opts?.finish,
    error: opts?.error,
  })
  return id
})

const addCompactionPart = Effect.fn("Test.addCompactionPart")(function* (
  sessionID: SessionID,
  messageID: MessageID,
  tailStartID?: MessageID,
) {
  const session = yield* SessionNs.Service
  yield* session.updatePart({
    id: PartID.ascending(),
    sessionID,
    messageID,
    type: "compaction",
    auto: true,
    tail_start_id: tailStartID,
  } as any)
})

const archiveSession = Effect.fn("Test.archiveSession")(function* (sessionID: SessionID) {
  const database = yield* Database.Service
  const request = ColdMaintain.parseMaintenanceRequest({ operation: "compress", sessionID, olderThanMs: 0, batchSize: 100 })
  const result = yield* Effect.promise(() => ColdMaintain.maintain(database.sync, ColdMaintain.prepareMaintenance(request), {
    lease: { assertOwned() {} }, checkpoint: async () => {},
    run: body => Effect.runPromise(Database.withSync(database, body)),
  }))
  expect(result.type === "task" && result.task.status).toBe("completed")
})

const addArchivedStep = Effect.fn("Test.addArchivedStep")(function* (
  sessionID: SessionID,
  parentID: MessageID,
) {
  const session = yield* SessionNs.Service
  const messageID = yield* addAssistant(sessionID, parentID)
  const assistant = yield* MessageV2.get({ sessionID, messageID })
  yield* session.updateMessage({
    ...assistant.info,
    time: { created: Date.now(), completed: Date.now() },
  })
  yield* session.updatePart({
    id: PartID.ascending(),
    sessionID,
    messageID,
    type: "step-start",
  })
  return messageID
})

const damageArchive = Effect.fn("Test.damageArchive")(function* (sessionID: SessionID) {
  const database = yield* Database.Service
  yield* archiveSession(sessionID)
  const block = database.sync.get<{ b: number; payload: Uint8Array }>(
    sql`select b, payload from part_block where sid=${sessionID}`,
  )
  database.sync.run(sql`update part_block set payload=x'00' where b=${block.b}`)
  yield* Effect.addFinalizer(() => Effect.sync(() => {
    database.sync.run(sql`update part_block set payload=${block.payload} where b=${block.b}`)
  }))
})

it.instance("归档读取：搜索正文不依赖工具和推理归档", () =>
  withSession(({ sessionID }) => Effect.scoped(Effect.gen(function* () {
    const database = yield* Database.Service
    yield* addArchivedStep(sessionID, yield* addUser(sessionID, "anchor"))
    yield* damageArchive(sessionID)
    expect(ColdStorage.matchColdText(database.sync, ["needle"], eq(SessionTable.id, sessionID))).toEqual([[]])
  }))),
)

it.instance("归档读取：Fork 前缀忽略边界之后的损坏块", () =>
  withSession(({ sessionID }) => Effect.scoped(Effect.gen(function* () {
    const parent = yield* addUser(sessionID, "prefix")
    const boundary = yield* addArchivedStep(sessionID, parent)
    yield* damageArchive(sessionID)
    const database = yield* Database.Service
    const prefix = MessageV2.rawForkRows(database.sync, { sessionID, messageID: boundary })
    expect(prefix.parts.map(part => part.message_id)).toEqual([parent])
  }))),
)

it.instance("归档读取：近期工具足够时不解压更远的块", () =>
  withSession(({ session, sessionID }) => Effect.scoped(Effect.gen(function* () {
    const parent = yield* addUser(sessionID)
    yield* addArchivedStep(sessionID, parent)
    yield* damageArchive(sessionID)
    for (let i = 0; i < 16; i++) yield* addAssistant(sessionID, parent)
    const messageID = yield* addAssistant(sessionID, parent)
    const id = PartID.ascending()
    yield* session.updatePart({
      sessionID,
      messageID,
      id,
      type: "tool",
      tool: "read",
      callID: "last",
      state: { status: "error", input: {}, error: "failed", time: { start: 1, end: 2 } },
    })
    const before = { id: yield* addAssistant(sessionID, parent), time: Date.now() }
    const tail = yield* MessageV2.previousAssistantToolTail({ sessionID, before, limit: 1 })
    expect(tail.map(part => part.id)).toEqual([id])
  }))),
)

it.instance("归档读取：跨页的两个步骤共享一帧解压预算", () =>
  withSession(({ sessionID }) => Effect.scoped(Effect.gen(function* () {
    const database = yield* Database.Service
    const parent = yield* addUser(sessionID)
    yield* addArchivedStep(sessionID, parent)
    yield* fill(sessionID, 49, () => Date.now(), 0)
    yield* addArchivedStep(sessionID, parent)
    yield* archiveSession(sessionID)
    const frame = database.sync.get<{ raw_bytes: number; payload: Uint8Array }>(
      sql`select raw_bytes, payload from part_block where sid=${sessionID}`,
    )
    const decode = Bun.zstdDecompressSync
    let bytes = 0
    const meter = spyOn(Bun, "zstdDecompressSync").mockImplementation((payload, ...options) => {
      const output = decode(payload, ...options)
      if (payload instanceof Uint8Array && Buffer.compare(frame.payload, payload) === 0) bytes += output.byteLength
      return output
    })
    yield* Effect.addFinalizer(() => Effect.sync(() => meter.mockRestore()))
    const messages = yield* MessageV2.stream(sessionID)
    expect({
      steps: messages.flatMap(msg => msg.parts.map(p => p.type)),
      bytes,
    }).toEqual({
      steps: ["step-start", "step-start"], bytes: frame.raw_bytes,
    })
  }))),
)

for (const frozen of [false, true]) it.instance(`preserves archived reviewer evidence and prompt proof (${frozen ? "field-cold" : "inline"})`, () =>
  withSession(({ session, sessionID }) => Effect.gen(function* () {
    const database = yield* Database.Service
    const userID = yield* addUser(sessionID, "Review this change")
    const assistantID = yield* addAssistant(sessionID, userID)
    const assistant = yield* MessageV2.get({ sessionID, messageID: assistantID })
    yield* session.updateMessage({ ...assistant.info, time: { created: 1, completed: 2 } })
    for (const tool of ["question", "bash", "read"] as const) {
      yield* session.updatePart({ id: PartID.ascending(), sessionID, messageID: assistantID,
        type: "tool", tool, callID: tool, state: { status: "completed", input: { questions: [{ question: "Proceed?" }] },
          output: "review-output-".repeat(512), title: "t", time: { start: 0, end: 1 },
          metadata: tool === "question" ? { answers: [["continue"]] }
            : tool === "read" ? { autoReview: { status: "fallback_user" } }
            : { autoReview: { status: "denied", result: { rationale: "Target too broad" } } } } })
    }
    if (frozen) for (const part of yield* MessageV2.parts(assistantID)) {
      expect(yield* Database.withSync(database, sync => ColdStorage.freezeOwner(sync, {
        type: "part", id: part.id, now: Date.now() + 1, olderThanMs: 0,
      }).type)).toBe("frozen")
    }
    if (frozen) yield* Database.withSync(database, sync => ColdStorage.freezeOwner(sync, { type: "message", id: assistantID, olderThanMs: 0 }))
    const proof = yield* MessageV2.promptWindowProof(sessionID)
    yield* archiveSession(sessionID)
    const coldOwners = ColdMaintain.status(database.sync).coldOwners
    expect((yield* MessageV2.promptWindowProof(sessionID)).messages.every((row, index) => row.key === proof.messages[index]?.key)).toBe(frozen)
    const evidence = yield* MessageV2.reviewerEvidence(sessionID)
    expect(evidence.entries).toEqual([
      { kind: "user", text: "Review this change" },
      { kind: "qa", question: "Proceed?", answer: "continue" },
    ])
    expect(evidence.userOmitted).toBe(false)
    expect(ColdMaintain.status(database.sync).coldOwners).toBe(coldOwners)
    const [part] = yield* MessageV2.parts(assistantID)
    if (part?.type !== "tool" || part.state.status !== "completed") throw new Error("Expected completed Tool")
    yield* session.updatePart({ ...part, state: { ...part.state, output: "changed" } })
    const changed = yield* MessageV2.promptWindowProof(sessionID)
    expect(changed.messages.find(row => row.id === assistantID)?.key).not.toBe(proof.messages.find(row => row.id === assistantID)?.key)
    expect(yield* MessageV2.promptWindowProof(sessionID)).toEqual(changed)
  })),
)

describe("MessageV2.inputEstimateHistory", () => {
  it.instance("uses confirmed hot metadata without returning archived finish payloads", () =>
    withSession(({ session, sessionID }) => Effect.gen(function* () {
      const database = yield* Database.Service
      const userID = yield* addUser(sessionID)
      const assistantID = yield* addAssistant(sessionID, userID)
      const tokens = { input: 30000, output: 10, reasoning: 0, cache: { read: 0, write: 0 } }
      const stepID = PartID.ascending()
      yield* session.updatePart({ id: stepID, sessionID, messageID: assistantID, type: "step-finish", reason: "stop", cost: 0, tokens, inputChars: 120000 })
      const message = yield* MessageV2.get({ sessionID, messageID: assistantID })
      if (message.info.role !== "assistant") throw new Error("expected assistant fixture")
      yield* session.updateMessage({ ...message.info, tokens, inputEstimate: { input: 30000, bodyChars: 120000, confirmed: true } })
      // 归档保留热确认；只读采集应直接交付它，而不是取回相同的finish正文。
      yield* Database.withSync(database, sync => {
        sync.update(SessionTable).set({ time_updated: Date.now() - 31 * 86400000 }).where(eq(SessionTable.id, sessionID)).run()
        expect(ColdStorage.freezeOwner(sync, { type: "part", id: stepID, now: Date.now() }).type).toBe("frozen")
      })
      const result = yield* MessageV2.inputEstimateHistory({ sessionID, messageID: assistantID,
        model: { providerID: ProviderV2.ID.make("test"), id: ModelV2.ID.make("test") } })
      expect(result.history.map(item => item.parts)).toEqual([[]])
      expect(result.afterPartID).toBe(stepID)
      expect(TokenEstimate.inputHistory(result.history, { providerID: "test", id: "test" }))
        .toEqual([{ bodyChars: 120000, input: 30000, inputBreakdown: undefined }])
      expect(sessionColdOwners(database.sync, sessionID)).toBe(1)
    })),
  )

  it.instance("bounds hot confirmations by sample count rather than the legacy character budget", () =>
    withSession(({ session, sessionID }) => Effect.gen(function* () {
      const parentID = yield* addUser(sessionID)
      const ids: MessageID[] = []
      for (let index = 0; index < 21; index++) {
        const id = yield* addAssistant(sessionID, parentID)
        ids.push(id)
        const message = yield* MessageV2.get({ sessionID, messageID: id })
        if (message.info.role !== "assistant") throw new Error("expected assistant fixture")
        yield* session.updateMessage({ ...message.info,
          tokens: { input: 250000, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
          inputEstimate: { input: 250000, bodyChars: 1000000, confirmed: true } })
      }
      // 每条热确认已经超过旧100K读取量，仍应交付最近20个数字样本。
      const result = yield* MessageV2.inputEstimateHistory({ sessionID, messageID: ids[20],
        model: { providerID: ProviderV2.ID.make("test"), id: ModelV2.ID.make("test") } })
      expect(result.history.map(item => item.info.id)).toEqual(ids.slice(-20))
      expect(TokenEstimate.inputHistory(result.history, { providerID: "test", id: "test" })).toHaveLength(20)
      expect(result.afterPartID).toBeUndefined()
    })),
  )

  it.instance("counts all restored steps against the legacy budget while still accepting older hot metadata", () =>
    withSession(({ session, sessionID }) => Effect.gen(function* () {
      const parentID = yield* addUser(sessionID)
      const hotID = yield* addAssistant(sessionID, parentID)
      const hot = yield* MessageV2.get({ sessionID, messageID: hotID })
      if (hot.info.role !== "assistant") throw new Error("expected assistant fixture")
      yield* session.updateMessage({ ...hot.info,
        tokens: { input: 30000, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
        inputEstimate: { input: 30000, bodyChars: 120000, confirmed: true } })
      const older = yield* addAssistant(sessionID, parentID)
      const latest = yield* addAssistant(sessionID, parentID)
      for (const [messageID, inputChars] of [[older, 60000], [latest, 90000], [latest, 10000]] as const) {
        yield* session.updatePart({ id: PartID.ascending(), sessionID, messageID, type: "step-finish", reason: "stop", cost: 0,
          inputChars, tokens: { input: inputChars / 4, output: 0, reasoning: 0, cache: { read: 0, write: 0 } } })
      }
      // 最新助手恢复了100K，即使只选末个10K点，也不能再恢复older凑学习样本。
      const result = yield* MessageV2.inputEstimateHistory({ sessionID, messageID: latest,
        model: { providerID: ProviderV2.ID.make("test"), id: ModelV2.ID.make("test") } })
      expect(result.history.map(item => item.info.id)).toEqual([hotID, latest])
      expect(TokenEstimate.inputHistory(result.history, { providerID: "test", id: "test" }).map(item => item.bodyChars))
        .toEqual([10000, 120000])
    })),
  )

  it.instance("reads input estimate statistics separately from cold conversation bodies", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const database = yield* Database.Service
        const userID = yield* addUser(sessionID)
        const assistantID = yield* addAssistant(sessionID, userID)
        const stepID = PartID.ascending()
        const tokens = { input: 30000, output: 10, reasoning: 0, cache: { read: 0, write: 0 } }
        yield* session.updatePart({ id: stepID, sessionID, messageID: assistantID, type: "step-finish", reason: "stop", cost: 0, tokens, inputChars: 120000 })
        yield* session.updatePart({ id: PartID.ascending(), sessionID, messageID: assistantID, type: "step-finish", reason: "stop", cost: 0, tokens, inputChars: 900000, hidden: { time: Date.now(), reason: "undo" } })
        const latestID = PartID.ascending()
        yield* session.updatePart({ id: latestID, sessionID, messageID: assistantID, type: "text", text: "current response" })
        const coldID = PartID.ascending()
        yield* session.updatePart({ id: coldID, sessionID, messageID: userID, type: "reasoning", text: "cold-body-".repeat(512), time: { start: 1, end: 2 } })
        // 统计本身也可在冷层；按需恢复不能预热正文或改写 owner，同时保留当前 Part 水位。
        yield* Database.withSync(database, sync => {
          sync.update(SessionTable).set({ time_updated: Date.now() - 31 * 86400000 }).where(eq(SessionTable.id, sessionID)).run()
          expect(ColdStorage.freezeOwner(sync, { type: "part", id: coldID, now: Date.now() }).type).toBe("frozen")
          expect(ColdStorage.freezeOwner(sync, { type: "part", id: stepID, now: Date.now() }).type).toBe("frozen")
        })
        // 解释真实统计查询的访问范围，避免在快机器上用耗时阈值漏掉整段 Session 的反复扫描。
        const plans: string[][] = []
        const observed = drizzle({ client: database.sync.$client, logger: {
          logQuery(query, params) {
            if (!query.startsWith("select")) return
            // EXPLAIN 结果读完后仍可能持有 SQLite 读锁，观察语句必须在真实查询前释放。
            using statement = database.sync.$client.prepare<{ detail: string }, string[]>(`EXPLAIN QUERY PLAN ${query}`)
            plans.push(statement.all(...params.map(String)).map(row => row.detail))
          },
        } })
        const result = yield* MessageV2.inputEstimateHistory({ sessionID, messageID: assistantID, model: { providerID: ProviderV2.ID.make("test"), id: ModelV2.ID.make("test") } }).pipe(
          Effect.provideService(Database.Service, { ...database, sync: observed }),
        )
        const correlated = plans.find(plan => plan.some(detail => detail.includes("CORRELATED SCALAR SUBQUERY")))
        // 两条既有索引都存在；每个助手只应探查它自己的 Part，不改变冷统计的结果或副作用。
        expect(correlated?.some(detail => detail.startsWith("SEARCH part ") && detail.includes("message_id=?"))).toBe(true)
        expect(correlated?.filter(detail => detail.startsWith("SEARCH part ") && !detail.includes("message_id=?"))).toEqual([])
        expect(result.history.map(message => [message.info.id, message.parts.map(part => part.id)])).toEqual([[assistantID, [stepID]]])
        expect(result.afterPartID).toBe(latestID)
        expect(Token.charsPerTokenFromHistory(TokenEstimate.inputHistory(result.history, { providerID: "test", id: "test" }))).toBe(4)
        const fallback = yield* MessageV2.inputEstimateHistory({ sessionID, messageID: assistantID, model: { providerID: ProviderV2.ID.make("test"), id: ModelV2.ID.make("other") } })
        // 换模型后旧确认仍在数据库，但不能充作新API的学习样本。
        expect(fallback.history).toEqual([])
        expect(sessionColdOwners(database.sync, sessionID)).toBe(2)
      }),
    ),
  )
})

describe("MessageV2.page", () => {
  it.instance("returns page result", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 2)

        const result = yield* MessageV2.page({ sessionID, limit: 10 })
        expect(result).toBeDefined()
        expect(result.items).toBeArray()
      }),
    ),
  )

  it.instance("pages backward with opaque cursors", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 6)

        const a = yield* MessageV2.page({ sessionID, limit: 2 })
        expect(a.items.map((item) => item.info.id)).toEqual(ids.slice(-2))
        expect(a.items.every((item) => item.parts.length === 1)).toBe(true)
        expect(a.more).toBe(true)
        expect(a.cursor).toBeTruthy()

        const b = yield* MessageV2.page({ sessionID, limit: 2, before: a.cursor! })
        expect(b.items.map((item) => item.info.id)).toEqual(ids.slice(-4, -2))
        expect(b.more).toBe(true)
        expect(b.cursor).toBeTruthy()

        const c = yield* MessageV2.page({ sessionID, limit: 2, before: b.cursor! })
        expect(c.items.map((item) => item.info.id)).toEqual(ids.slice(0, 2))
        expect(c.more).toBe(false)
        expect(c.cursor).toBeUndefined()
      }),
    ),
  )

  it.instance("returns items in chronological order within a page", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 4)

        const result = yield* MessageV2.page({ sessionID, limit: 4 })
        expect(result.items.map((item) => item.info.id)).toEqual(ids)
      }),
    ),
  )

  it.instance("returns empty items for session with no messages", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const result = yield* MessageV2.page({ sessionID, limit: 10 })
        expect(result.items).toEqual([])
        expect(result.more).toBe(false)
        expect(result.cursor).toBeUndefined()
      }),
    ),
  )

  it.instance("fails with NotFoundError for non-existent session", () =>
    Effect.gen(function* () {
      const fake = "non-existent-session" as SessionID
      const error = yield* Effect.flip(MessageV2.page({ sessionID: fake, limit: 10 }))
      expect(error).toBeInstanceOf(NotFoundError)
      expect(error.message).toBe(`Session not found: ${fake}`)
    }),
  )

  it.instance("handles exact limit boundary", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 3)

        const result = yield* MessageV2.page({ sessionID, limit: 3 })
        expect(result.items.map((item) => item.info.id)).toEqual(ids)
        expect(result.more).toBe(false)
        expect(result.cursor).toBeUndefined()
      }),
    ),
  )

  it.instance("visible limit skips hidden Messages and thaws no hidden Parts", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const { sync } = yield* Database.Service
        const ids = yield* fill(sessionID, 4)
        const hidden = yield* MessageV2.get({ sessionID, messageID: ids[3] })
        yield* session.updateMessage({ ...hidden.info, hidden: { time: Date.now(), reason: "undo" } })
        const visible = yield* MessageV2.get({ sessionID, messageID: ids[2] })
        const part = Option.getOrThrow(Option.fromNullishOr(visible.parts.find((item) => item.type === "text")))
        yield* session.updatePart({ ...part, type: "reasoning", text: "cold".repeat(512), time: { start: Date.now() }, hidden: { time: Date.now(), reason: "undo" } })
        expect(ColdStorage.freezeOwner(sync, { type: "part", id: part.id, now: Date.now() + 1, olderThanMs: 0 }).type).toBe("frozen")
        const result = yield* MessageV2.page({ sessionID, limit: 1 })
        // #553：hidden Message 不消耗 limit；被隐藏 part 的冷 payload 不得因 page 读取被 thaw。
        expect([result.items[0].info.id, result.items[0].parts, sessionColdOwners(sync, sessionID)]).toEqual([ids[2], [], 1])
        expect(result.more).toBe(true)
        // per-user 摘要同时要求目标可见、子消息可见，隐藏 child 不应混入仍可见的父轮次。
        const childID = yield* addAssistant(sessionID, ids[2])
        const child = yield* MessageV2.get({ sessionID, messageID: childID })
        yield* session.updateMessage({ ...child.info, hidden: { time: Date.now(), reason: "undo" } })
        // 同一份隐藏父子记录检验各公开入口，不能只让分页过滤而单条/流式读取仍穿透。
        expect({
          get: (yield* Effect.result(MessageV2.get({ sessionID, messageID: ids[3] })))._tag,
          parentParts: yield* MessageV2.parts(ids[3]),
          childParts: (yield* MessageV2.get({ sessionID, messageID: ids[2] })).parts,
          part: yield* session.getPart({ sessionID, messageID: ids[2], partID: part.id }),
          stream: (yield* MessageV2.stream(sessionID)).map((message) => message.info.id),
          target: yield* MessageV2.targetWithAssistantChildren({ sessionID, messageID: ids[3], throughMessageID: ids[3] }),
          children: (yield* MessageV2.targetWithAssistantChildren({ sessionID, messageID: ids[2], throughMessageID: childID })).map((message) => message.info.id),
        }).toEqual({ get: "Failure", parentParts: [], childParts: [], part: undefined, stream: ids.slice(0, 3).toReversed(), target: [], children: [ids[2]] })
        // hidden cold Part 必须仍在冷层；仅在明确审计读取时才允许 thaw。
        expect(sessionColdOwners(sync, sessionID)).toBe(1)
        const raw = yield* MessageV2.get({ sessionID, messageID: ids[3], includeHidden: true })
        expect(raw.parts.map((item) => item.id)).toEqual(hidden.parts.map((item) => item.id))
        expect((yield* session.getPart({ sessionID, messageID: ids[2], partID: part.id, includeHidden: true }))?.id).toBe(part.id)
      }),
    ),
  )
  it.instance(
    "bounded Goal query cost does not grow with old history",
    () =>
      Effect.gen(function* () {
        // #557：256 vs 6326×4 cohort——goalChronology 有界扫描，旧历史不指数化 Goal 查询成本。
        const sessions = yield* SessionNs.Service
        const smallSession = yield* sessions.create({})
        const largeSession = yield* sessions.create({})
        // 本基准只读Goal locator；两个cohort批量建数，不计逐条事件通知成本。
        const database = yield* Database.Service
        const fillCohort = (sessionID: SessionID, count: number) =>
          Database.withSync(database, (sync) => sync.transaction((tx) => {
            const now = Date.now()
            const ids = Array.from({ length: count }, () => MessageID.ascending())
            for (let offset = 0; offset < ids.length; offset += 250) {
              const batch = ids.slice(offset, offset + 250)
              tx.insert(MessageTable).values(batch.map((id, index) => ({
                id, session_id: sessionID, time_created: now + offset + index,
                data: { role: "user" as const, agent: "test", model: { providerID: ProviderV2.ID.make("test"), modelID: ModelV2.ID.make("test") },
                  time: { created: now + offset + index } },
              }))).run()
              // 保留每条消息四个独立Part及原文本大小，不能用减少payload伪造有界查询收益。
              tx.insert(PartTable).values(batch.flatMap((id, index) =>
                Array.from({ length: 4 }, (_, part) => ({
                  id: PartID.ascending(), message_id: id, session_id: sessionID,
                  data: { type: "text" as const, text: part === 0 ? `m${offset + index}` : `m${offset + index}-${part}` },
                })),
              )).run()
            }
            return ids
          }))
        const smallIDs = yield* fillCohort(smallSession.id, 256)
        const largeIDs = yield* fillCohort(largeSession.id, 6326)

        const measure = function* (sessionID: SessionID) {
          const p95s: number[] = []
          for (let repetition = 0; repetition < 3; repetition++) {
            for (let i = 0; i < 5; i++) yield* MessageV2.goalChronology(sessionID)
            const samples: number[] = []
            for (let i = 0; i < 20; i++) {
              const started = performance.now()
              yield* MessageV2.goalChronology(sessionID)
              samples.push(performance.now() - started)
            }
            samples.sort((a, b) => a - b)
            p95s.push(samples[18] ?? 0)
          }
          return { p95s, p95: [...p95s].sort((a, b) => a - b)[1] ?? 0 }
        }

        const small = yield* measure(smallSession.id)
        const large = yield* measure(largeSession.id)
        small.p95s.forEach((value, index) => {
          const largeValue = large.p95s[index] ?? 0
          console.log(
            `goal-query-scale repetition=${index + 1} small_p95_ms=${value.toFixed(2)} large_p95_ms=${largeValue.toFixed(2)} delta_ms=${(
              largeValue - value
            ).toFixed(2)}`,
          )
        })
        console.log(
          `goal-query-scale median small_p95_ms=${small.p95.toFixed(2)} large_p95_ms=${large.p95.toFixed(2)} delta_ms=${(
            large.p95 - small.p95
          ).toFixed(2)}`,
        )

        // 等价断言：有界查询返回最后两条 user（跳过技术/hidden 行）。
        expect(smallIDs.slice(-2)).toEqual((yield* MessageV2.goalChronology(smallSession.id)).map((message) => message.info.id))
        expect(largeIDs.slice(-2)).toEqual((yield* MessageV2.goalChronology(largeSession.id)).map((message) => message.info.id))
        expect(large.p95 - small.p95).toBeLessThanOrEqual(45)
        expect(large.p95).toBeLessThanOrEqual(100)
      }),
    90_000,
  )

  // #557：hidden Part/Message 与 compaction-only 技术行都不消耗 Goal slot——SQL 层前置排除。
  // #557：SQL 层前置排除的回归守卫——hidden/技术行不得消耗 Goal slot。
  it.instance("Goal query excludes hidden and technical user rows before classification", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const previous = yield* addUser(sessionID, "previous")
        const hiddenPartUser = yield* addUser(sessionID, "hidden part")
        const hiddenPartMessage = yield* MessageV2.get({ sessionID, messageID: hiddenPartUser })
        const hiddenText = hiddenPartMessage.parts.find((part) => part.type === "text")
        if (!hiddenText) throw new Error("hidden-part fixture did not create text")
        yield* session.updatePart({ ...hiddenText, hidden: { time: Date.now(), reason: "undo" } })

        const hiddenMessageUser = yield* addUser(sessionID, "hidden message")
        const hiddenMessage = yield* MessageV2.get({ sessionID, messageID: hiddenMessageUser })
        yield* session.updateMessage({ ...hiddenMessage.info, hidden: { time: Date.now(), reason: "undo" } })

        const technical = yield* addUser(sessionID)
        yield* addCompactionPart(sessionID, technical)
        const current = yield* addUser(sessionID, "current")

        expect((yield* MessageV2.goalChronology(sessionID)).map((message) => message.info.id)).toEqual([previous, current])
      }),
    ),
  )

  it.instance("hydrates multiple parts per message", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: id,
          type: "text",
          text: "extra",
        })

        const result = yield* MessageV2.page({ sessionID, limit: 10 })
        expect(result.items).toHaveLength(1)
        expect(result.items[0].parts).toHaveLength(2)
      }),
    ),
  )

  it.instance("accepts cursors from fractional timestamps", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 4, (i: number) => 1000.5 + i)

        const a = yield* MessageV2.page({ sessionID, limit: 2 })
        const b = yield* MessageV2.page({ sessionID, limit: 2, before: a.cursor! })

        expect(a.items.map((item) => item.info.id)).toEqual(ids.slice(-2))
        expect(b.items.map((item) => item.info.id)).toEqual(ids.slice(0, 2))
      }),
    ),
  )

  it.instance("messages with same timestamp are ordered by id", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 4, () => 1000)

        const a = yield* MessageV2.page({ sessionID, limit: 2 })
        expect(a.items.map((item) => item.info.id)).toEqual(ids.slice(-2))
        expect(a.more).toBe(true)

        const b = yield* MessageV2.page({ sessionID, limit: 2, before: a.cursor! })
        expect(b.items.map((item) => item.info.id)).toEqual(ids.slice(0, 2))
        expect(b.more).toBe(false)
      }),
    ),
  )

  it.instance("does not return messages from other sessions", () =>
    Effect.gen(function* () {
      const session = yield* SessionNs.Service
      const a = yield* session.create({})
      const b = yield* session.create({})
      yield* fill(a.id, 3)
      yield* fill(b.id, 2)

      const resultA = yield* MessageV2.page({ sessionID: a.id, limit: 10 })
      const resultB = yield* MessageV2.page({ sessionID: b.id, limit: 10 })
      expect(resultA.items).toHaveLength(3)
      expect(resultB.items).toHaveLength(2)
      expect(resultA.items.every((item) => item.info.sessionID === a.id)).toBe(true)
      expect(resultB.items.every((item) => item.info.sessionID === b.id)).toBe(true)

      yield* session.remove(a.id)
      yield* session.remove(b.id)
    }),
  )

  it.instance("large limit returns all messages without cursor", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 10)

        const result = yield* MessageV2.page({ sessionID, limit: 100 })
        expect(result.items).toHaveLength(10)
        expect(result.items.map((item) => item.info.id)).toEqual(ids)
        expect(result.more).toBe(false)
        expect(result.cursor).toBeUndefined()
      }),
    ),
  )
})

describe("MessageV2.stream", () => {
  it.instance("yields items newest first", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 5)

        const items = yield* MessageV2.stream(sessionID)
        expect(items.map((item) => item.info.id)).toEqual(ids.slice().reverse())
      }),
    ),
  )

  it.instance("yields nothing for empty session", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const items = yield* MessageV2.stream(sessionID)
        expect(items).toHaveLength(0)
      }),
    ),
  )

  it.instance("yields single message", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 1)

        const items = yield* MessageV2.stream(sessionID)
        expect(items).toHaveLength(1)
        expect(items[0].info.id).toBe(ids[0])
      }),
    ),
  )

  it.instance("hydrates parts for each yielded message", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 3)

        const items = yield* MessageV2.stream(sessionID)
        for (const item of items) {
          expect(item.parts).toHaveLength(1)
          expect(item.parts[0].type).toBe("text")
        }
      }),
    ),
  )

  it.instance("handles sets exceeding internal page size", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 60)

        const pages: boolean[] = []
        let yielded = false
        const sleep = Bun.sleep
        const items = yield* Effect.acquireUseRelease(
          Effect.sync(() =>
            spyOn(Bun, "sleep").mockImplementation((duration) => {
              const pending = sleep(duration)
              if (duration !== 0 || pages.length !== 1) return pending
              // 记录原主机等待的完成，调用开始时第二页还不能读取。
              return pending.then(() => {
                yielded = true
              })
            }),
          ),
          () =>
            MessageV2.stream(sessionID).pipe(
              Effect.provideService(Statement.CurrentTransformer, (stmt) => {
                const [sql] = stmt.compile()
                // 仅记录带排序和上限的消息页查询，原 SQL 照常执行。
                if (/from "message".*order by.*limit/i.test(sql)) pages.push(yielded)
                return Effect.succeed(stmt)
              }),
            ),
          // 在 Effect 中断时也恢复共享的 Bun 方法，避免污染下一例。
          (spy) => Effect.sync(() => spy.mockRestore()),
        )
        expect(items.map((item) => item.info.id)).toEqual(ids.toReversed())
        expect(items.map((item) => item.parts[0])).toEqual(
          ids.toReversed().map((_, i) => expect.objectContaining({ type: "text", text: `m${ids.length - i - 1}` })),
        )
        expect(pages).toEqual([false, true])
      }),
    ),
  )

  it.instance("returns an Effect", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 1)

        const result = yield* MessageV2.stream(sessionID)
        expect(result).toHaveLength(1)
      }),
    ),
  )
})

describe("MessageV2.parts", () => {
  it.instance("returns parts for a message", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        const result = yield* MessageV2.parts(id)
        expect(result).toHaveLength(1)
        expect(result[0].type).toBe("text")
        expect((result[0] as SessionV1.TextPart).text).toBe("m0")
      }),
    ),
  )

  it.instance("returns empty array for message with no parts", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const id = yield* addUser(sessionID)

        const result = yield* MessageV2.parts(id)
        expect(result).toEqual([])
      }),
    ),
  )

  it.instance("returns multiple parts in order", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: id,
          type: "text",
          text: "second",
        })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: id,
          type: "text",
          text: "third",
        })

        const result = yield* MessageV2.parts(id)
        expect(result).toHaveLength(3)
        expect((result[0] as SessionV1.TextPart).text).toBe("m0")
        expect((result[1] as SessionV1.TextPart).text).toBe("second")
        expect((result[2] as SessionV1.TextPart).text).toBe("third")
      }),
    ),
  )

  it.instance("returns empty for non-existent message id", () =>
    Effect.gen(function* () {
      yield* SessionNs.Service
      const result = yield* MessageV2.parts(MessageID.ascending())
      expect(result).toEqual([])
    }),
  )

  it.instance("parts contain sessionID and messageID", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        const result = yield* MessageV2.parts(id)
        expect(result[0].sessionID).toBe(sessionID)
        expect(result[0].messageID).toBe(id)
      }),
    ),
  )
})

describe("MessageV2.get", () => {
  it.instance("returns message with hydrated parts", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        const result = yield* MessageV2.get({ sessionID, messageID: id })
        expect(result.info.id).toBe(id)
        expect(result.info.sessionID).toBe(sessionID)
        expect(result.info.role).toBe("user")
        expect(result.parts).toHaveLength(1)
        expect((result.parts[0] as SessionV1.TextPart).text).toBe("m0")
      }),
    ),
  )

  it.instance("fails with NotFoundError for non-existent message", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const messageID = MessageID.ascending()
        const error = yield* Effect.flip(MessageV2.get({ sessionID, messageID }))
        expect(error).toBeInstanceOf(NotFoundError)
        expect(error.message).toBe(`Message not found: ${messageID}`)
      }),
    ),
  )

  it.instance("scopes by session id", () =>
    Effect.gen(function* () {
      const session = yield* SessionNs.Service
      const a = yield* session.create({})
      const b = yield* session.create({})
      const [id] = yield* fill(a.id, 1)

      const error = yield* Effect.flip(MessageV2.get({ sessionID: b.id, messageID: id }))
      expect(error).toBeInstanceOf(NotFoundError)
      expect(error.message).toBe(`Message not found: ${id}`)
      const result = yield* MessageV2.get({ sessionID: a.id, messageID: id })
      expect(result.info.id).toBe(id)

      yield* session.remove(a.id)
      yield* session.remove(b.id)
    }),
  )

  it.instance("returns message with multiple parts", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: id,
          type: "text",
          text: "extra",
        })

        const result = yield* MessageV2.get({ sessionID, messageID: id })
        expect(result.parts).toHaveLength(2)
      }),
    ),
  )

  it.instance("returns assistant message with correct role", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const uid = yield* addUser(sessionID, "hello")
        const aid = yield* addAssistant(sessionID, uid)

        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: aid,
          type: "text",
          text: "response",
        })

        const result = yield* MessageV2.get({ sessionID, messageID: aid })
        expect(result.info.role).toBe("assistant")
        expect(result.parts).toHaveLength(1)
        expect((result.parts[0] as SessionV1.TextPart).text).toBe("response")
      }),
    ),
  )

  it.instance("returns message with zero parts", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const id = yield* addUser(sessionID)

        const result = yield* MessageV2.get({ sessionID, messageID: id })
        expect(result.info.id).toBe(id)
        expect(result.parts).toEqual([])
      }),
    ),
  )
})

describe("Session.messages", () => {
  it.instance("returns all messages in chronological order across pages", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 55)
        const result = yield* session.messages({ sessionID })
        expect(result.map((item) => item.info.id)).toEqual(ids)
      }),
    ),
  )

  // #493：0 是显式范围而不是“未提供”；退化为全量会在 cold session 上触发无意义持久预热。
  it.instance("returns an empty bounded range for limit zero", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 3)
        expect(yield* session.messages({ sessionID, limit: 0 })).toEqual([])
      }),
    ),
  )

  it.instance("fails with NotFoundError for non-existent session", () =>
    Effect.gen(function* () {
      const session = yield* SessionNs.Service
      const fake = "non-existent-session" as SessionID
      const error = yield* Effect.flip(session.messages({ sessionID: fake }))
      expect(error).toBeInstanceOf(NotFoundError)
      expect(error.message).toBe(`Session not found: ${fake}`)
    }),
  )
})

describe("Session.findMessage", () => {
  it.instance("searches newest-first", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 3)
        const hiddenID = yield* addUser(sessionID)
        const hidden = yield* MessageV2.get({ sessionID, messageID: hiddenID })
        yield* session.updateMessage({ ...hidden.info, hidden: { time: Date.now(), reason: "undo" } })
        // #493：旧 findMessage 经 visible Session.messages 搜索；HotInfo 优化不能让更新但 hidden 的 Message 抢占结果。
        const result = yield* session.findMessage(sessionID, () => true)
        expect(Option.isSome(result) ? result.value.info.id : undefined).toBe(ids.at(-1))
      }),
    ),
  )

  // #493：findHot 扫描只构造 HotInfo——无匹配时冻结 payload 保持 cold；首个匹配才 thaw 并回填。
  it.instance("scans HotInfo without thawing Parts until a Message matches", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const { sync } = yield* Database.Service
        const userID = yield* addUser(sessionID)
        const output = "find-hot-output-".repeat(512)
        const partID = PartID.ascending()
        yield* session.updatePart({
          id: partID,
          sessionID,
          messageID: userID,
          type: "tool",
          callID: "find-hot-call",
          tool: "read",
          state: {
            status: "completed",
            input: {},
            output,
            title: "read",
            metadata: {},
            time: { start: 1, end: 2 },
          },
        })
        const hiddenPartID = PartID.ascending()
        yield* session.updatePart({
          id: hiddenPartID,
          sessionID,
          messageID: userID,
          type: "text",
          text: "hidden-find-part",
          hidden: { time: Date.now(), reason: "undo" },
        })
        sync
          .update(SessionTable)
          .set({ time_updated: Date.now() - 31 * 24 * 60 * 60 * 1000 })
          .where(eq(SessionTable.id, sessionID))
          .run()
        expect(ColdStorage.freezeOwner(sync, { type: "part", id: partID, now: Date.now() }).type).toBe("frozen")
        const none = yield* session.findMessage(sessionID, () => false)
        expect(Option.isNone(none)).toBe(true)
        // #509：无匹配扫描不得 thaw；session 级 cold 计数仍为 1。顺带调用 status() 确保 freeze 后 payload 元数据健康。
        expect(sessionColdOwners(sync, sessionID)).toBe(1)
        expect(ColdMaintain.status(sync).coldOwners).toBeGreaterThanOrEqual(1)
        const match = yield* session.findMessage(sessionID, (info) => info.role === "user")
        expect(Option.isSome(match)).toBe(true)
        const matchedPart = Option.isSome(match) ? match.value.parts.find((part) => part.id === partID) : undefined
        expect(
          matchedPart?.type === "tool" && matchedPart.state.status === "completed" ? matchedPart.state.output : undefined,
        ).toBe(output)
        expect(Option.isSome(match) ? match.value.parts.some((part) => part.id === hiddenPartID) : true).toBe(false)
        // 命中返回完整值，持久冷态由显式展开或执行窗口预热改变。
        expect(sessionColdOwners(sync, sessionID)).toBe(1)
      }),
    ),
  )

  // #493/#508：doom-loop tail 跨多个可见 assistant 取末尾 tool rows——hidden part/assistant 双向过滤，
  // 匹配 rows thaw 回填，范围外 owner 不变。
  for (const archived of [false, true]) it.instance(`bounds doom-loop history to the preceding multi-assistant tool tail (${archived ? "archive" : "physical"})`, () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const { sync } = yield* Database.Service
        const userID = yield* addUser(sessionID)
        const previousAssistantID = yield* addAssistant(sessionID, userID)
        const partIDs: PartID[] = []
        for (let i = 0; i < 5; i++) {
          const id = PartID.ascending()
          partIDs.push(id)
          yield* session.updatePart({
            id,
            sessionID,
            messageID: previousAssistantID,
            type: "tool",
            callID: `bounded-${i}`,
            tool: "read",
            state: {
              status: "completed",
              input: { i },
              output: `bounded-output-${i}`.repeat(256),
              title: "read",
              metadata: {},
              time: { start: i + 1, end: i + 2 },
            },
          })
        }
        const hiddenPartID = PartID.ascending()
        yield* session.updatePart({
          id: hiddenPartID,
          sessionID,
          messageID: previousAssistantID,
          type: "tool",
          callID: "bounded-hidden-part",
          tool: "read",
          hidden: { time: Date.now(), reason: "undo" },
          state: {
            status: "completed",
            input: { hidden: true },
            output: "hidden-part",
            title: "read",
            metadata: {},
            time: { start: 10, end: 11 },
          },
        })
        const hiddenAssistantID = yield* addAssistant(sessionID, userID)
        const hiddenAssistant = yield* MessageV2.get({ sessionID, messageID: hiddenAssistantID })
        yield* session.updateMessage({
          ...hiddenAssistant.info,
          hidden: { time: Date.now(), reason: "undo" },
        })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: hiddenAssistantID,
          type: "tool",
          callID: "bounded-hidden-assistant",
          tool: "read",
          state: {
            status: "completed",
            input: { hidden: true },
            output: "hidden-assistant",
            title: "read",
            metadata: {},
            time: { start: 12, end: 13 },
          },
        })
        // #508：跨多个 visible assistant 各 1 tool：limit=2 必须返回 2 条（单 previous-assistant 只会得到 1）。
        const midAssistantID = yield* addAssistant(sessionID, userID)
        const midPartID = PartID.make("prt_00000000000000000000000000")
        yield* session.updatePart({
          id: midPartID,
          sessionID,
          messageID: midAssistantID,
          type: "tool",
          callID: "bounded-mid",
          tool: "read",
          state: {
            status: "error",
            input: { mid: true },
            error: "missing",
            time: { start: 14, end: 15 },
          },
        })
        const currentAssistantID = yield* addAssistant(sessionID, userID)
        sync
          .update(SessionTable)
          .set({ time_updated: Date.now() - 31 * 24 * 60 * 60 * 1000 })
          .where(eq(SessionTable.id, sessionID))
          .run()
        for (const id of partIDs) {
          expect(ColdStorage.freezeOwner(sync, { type: "part", id, now: Date.now() }).type).toBe("frozen")
        }
        if (archived) {
          for (const messageID of [previousAssistantID, hiddenAssistantID, midAssistantID]) {
            const message = yield* MessageV2.get({ sessionID, messageID, includeHidden: true })
            yield* session.updateMessage({ ...message.info, time: { ...message.info.time, completed: Date.now() } })
          }
          yield* archiveSession(sessionID)
        }
        const coldOwners = ColdMaintain.status(sync).coldOwners

        // 旧全量 Session.messages 默认排除 hidden Message/Part；bounded seam 必须保持同一可见性语义。
        // 最近 3 条 visible non-pending tools：previous 末尾 2 条 + mid 1 条（hidden 不占配额）。
        const tail = yield* MessageV2.previousAssistantToolTail({
          sessionID,
          before: { id: currentAssistantID, time: Date.now() },
          limit: 3,
        })
        expect(tail.map((part) => part.id)).toEqual([...partIDs.slice(-2), midPartID])
        expect(tail[0]).toMatchObject({ state: { output: "bounded-output-3".repeat(256) } })
        expect(tail.every((part) => part.type === "tool" && part.state.status !== "pending")).toBe(true)
        // 本 session 的五个 frozen owner 只 thaw 两个；局部精确值不依赖其它 fixture 留存。
        if (!archived) expect(sessionColdOwners(sync, sessionID)).toBe(3)
        expect(ColdMaintain.status(sync).coldOwners).toBe(coldOwners - (archived ? 3 : 2))

        const two = yield* MessageV2.previousAssistantToolTail({
          sessionID,
          before: { id: currentAssistantID, time: Date.now() },
          limit: 2,
        })
        // 证明跨 assistant：最近 2 条来自 previous 末尾 1 条 + mid，而非只扫 mid 一个 assistant。
        expect(two.map((part) => part.id)).toEqual([partIDs[partIDs.length - 1], midPartID])
        if (archived) {
          const message = yield* MessageV2.get({ sessionID, messageID: previousAssistantID })
          yield* MessageV2.warmExecutionWindow([{ ...message, parts: message.parts.slice(0, 1) }])
          expect(ColdMaintain.status(sync).coldOwners).toBe(coldOwners - 5)
          expect((yield* MessageV2.parts(previousAssistantID))[0]).toMatchObject({ state: { output: "bounded-output-0".repeat(256) } })
        }
      }),
    ),
  )

  it.instance("fails with NotFoundError for non-existent session", () =>
    Effect.gen(function* () {
      const session = yield* SessionNs.Service
      const fake = "non-existent-session" as SessionID
      const error = yield* Effect.flip(session.findMessage(fake, () => true))
      expect(error).toBeInstanceOf(NotFoundError)
      expect(error.message).toBe(`Session not found: ${fake}`)
    }),
  )
})

describe("MessageV2.filterCompacted", () => {
  it.instance("returns all messages when no compaction", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const ids = yield* fill(sessionID, 5)

        const result = MessageV2.filterCompacted(yield* MessageV2.stream(sessionID))
        expect(result).toHaveLength(5)
        // reversed from newest-first to chronological
        expect(result.map((item) => item.info.id)).toEqual(ids)
      }),
    ),
  )

  it.instance("stops at compaction boundary and returns chronological order", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const old = yield* addUser(sessionID, "old question")
        // Chronological: u1(+compaction part), a1(summary, parentID=u1), u2, a2
        // Stream (newest first): a2, u2, a1(adds u1 to completed), u1(in completed + compaction) -> break
        const u1 = yield* addUser(sessionID, "first question")
        const a1 = yield* addAssistant(sessionID, u1, { summary: true, finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a1,
          type: "text",
          text: "summary",
        })
        // #553：隐藏 summary——marker/summary hidden 不一致时不得构成可重放边界。
        const summary = yield* MessageV2.get({ sessionID, messageID: a1 })
        yield* session.updateMessage({ ...summary.info, hidden: { time: Date.now(), reason: "undo" } })
        yield* addCompactionPart(sessionID, u1)

        const u2 = yield* addUser(sessionID, "new question")
        const a2 = yield* addAssistant(sessionID, u2)
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a2,
          type: "text",
          text: "new response",
        })

        const result = yield* MessageV2.filterCompactedEffect(sessionID)
        // #553：hidden summary 使配对不成立——marker 失去 completed 资格被剔除，hidden summary 亦不返回。
        expect(result.map((item) => item.info.id)).toEqual([old, u2, a2])
        // 反向部分隐藏同样不能留下无marker的可见summary或裁掉旧head。
        const marker = yield* MessageV2.get({ sessionID, messageID: u1 })
        yield* session.updateMessage({ ...marker.info, hidden: { time: Date.now(), reason: "undo" } })
        yield* session.updateMessage(summary.info)
        expect((yield* MessageV2.filterCompactedEffect(sessionID)).map((item) => item.info.id)).toEqual([old, u2, a2])
      }),
    ),
  )

  it.live("handles empty iterable", () =>
    Effect.sync(() => {
      const result = MessageV2.filterCompacted([])
      expect(result).toEqual([])
    }),
  )

  it.instance("drops compaction marker with a hidden Compaction Part", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const u1 = yield* addUser(sessionID, "hello")
        yield* addCompactionPart(sessionID, u1)
        yield* addAssistant(sessionID, u1, { summary: true, finish: "end_turn" })
        const marker = yield* MessageV2.get({ sessionID, messageID: u1 })
        const part = marker.parts.find((item) => item.type === "compaction")
        if (!part) throw new Error("Expected Compaction Part")
        yield* session.updatePart({ ...part, hidden: { time: Date.now(), reason: "undo" } })
        const u2 = yield* addUser(sessionID, "world")

        const result = yield* MessageV2.filterCompactedEffect(sessionID)
        // #553：hidden Compaction Part 不构成可见边界——marker/summary 从 prompt 窗口剔除。
        expect(result.map((item) => item.info.id)).toEqual([u2])
      }),
    ),
  )

  it.instance("drops compaction marker with errored summary", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        // #553：先建立一对合法已完成边界——errored 重试只应剔除失败 pair，不能吞掉更早的合法边界。
        const old = yield* addUser(sessionID, "old")
        const completed = yield* addUser(sessionID)
        yield* addCompactionPart(sessionID, completed, old)
        const completedSummary = yield* addAssistant(sessionID, completed, { summary: true, finish: "end_turn" })
        const u1 = yield* addUser(sessionID, "hello")
        yield* addCompactionPart(sessionID, u1)

        const error = new SessionV1.APIError({
          message: "boom",
          isRetryable: true,
        }).toObject() as SessionV1.Assistant["error"]
        yield* addAssistant(sessionID, u1, { summary: true, finish: "end_turn", error })
        const retry = yield* addUser(sessionID, "retry")

        const result = yield* MessageV2.filterCompactedEffect(sessionID)
        // #553：合法 pair 保留（含其 tail old），errored pair 与 marker 剔除。
        expect(result.map((item) => item.info.id)).toEqual([completed, completedSummary, old, retry])
      }),
    ),
  )

  it.instance("drops compaction marker with unfinished summary", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const u1 = yield* addUser(sessionID, "hello")
        yield* addCompactionPart(sessionID, u1)

        // summary=true but no finish
        yield* addAssistant(sessionID, u1, { summary: true })
        const next = yield* addUser(sessionID, "next")

        const result = MessageV2.filterCompacted(yield* MessageV2.stream(sessionID))
        expect(result.map((item) => item.info.id)).toEqual([next])
      }),
    ),
  )

  it.instance("does not expose incomplete compaction as a runnable task", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const u1 = yield* addUser(sessionID, "hello")
        yield* addCompactionPart(sessionID, u1)
        const u2 = yield* addUser(sessionID, "world")

        const result = MessageV2.latest(MessageV2.filterCompacted(yield* MessageV2.stream(sessionID)))

        expect(result.user?.id).toBe(u2)
        expect(result.tasks).toEqual([])
      }),
    ),
  )

  it.instance("retains original tail when compaction stores tail_start_id", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const u1 = yield* addUser(sessionID, "first")
        const a1 = yield* addAssistant(sessionID, u1, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a1,
          type: "text",
          text: "first reply",
        })

        const u2 = yield* addUser(sessionID, "second")
        const a2 = yield* addAssistant(sessionID, u2, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a2,
          type: "text",
          text: "second reply",
        })

        const c1 = yield* addUser(sessionID)
        yield* addCompactionPart(sessionID, c1, u2)
        const s1 = yield* addAssistant(sessionID, c1, { summary: true, finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: s1,
          type: "text",
          text: "summary",
        })

        const u3 = yield* addUser(sessionID, "third")
        const a3 = yield* addAssistant(sessionID, u3, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a3,
          type: "text",
          text: "third reply",
        })

        const result = MessageV2.filterCompacted(yield* MessageV2.stream(sessionID))

        expect(result.map((item) => item.info.id)).toEqual([c1, s1, u2, a2, u3, a3])
      }),
    ),
  )

  // #205：hidden 锚点可作为压缩边界但不进入返回窗口——验证 visible() 剔除 hidden 消息与 part
  it.instance("restores history after hiding a compaction with a hidden retained-tail anchor", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        // #205：构造被 summary 取代的旧历史
        const old = yield* addUser(sessionID, "old request")
        const oldReply = yield* addAssistant(sessionID, old, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: oldReply,
          type: "text",
          text: "old reply",
        })
        // #205：anchor 是无 finish 的 dangling assistant，标 hidden+error；不可作持久化 tail_start_id
        const anchor = yield* addAssistant(sessionID, old)
        const stored = yield* MessageV2.get({ sessionID, messageID: anchor })
        if (stored.info.role === "assistant") {
          yield* session.updateMessage({
            ...stored.info,
            time: { ...stored.info.time, completed: Date.now() },
            error: new SessionV1.AbortedError({ message: "Aborted" }).toObject(),
            hidden: { time: Date.now(), reason: "repair-empty-dangling-assistant" as const },
          })
        }

        const compact = yield* addUser(sessionID)
        // #205：compaction 的 tail_start_id 指向 hidden anchor
        yield* addCompactionPart(sessionID, compact, anchor)
        const summary = yield* addAssistant(sessionID, compact, { summary: true, finish: "stop" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: summary,
          type: "text",
          text: "summary",
        })
        const next = yield* addUser(sessionID, "next request")

        // 普通 anchor 隐藏仍可定位 tail；撤销的是整次 Compaction 时才恢复旧历史。
        expect((yield* MessageV2.filterCompactedEffect(sessionID)).map((item) => item.info.id)).toEqual([compact, summary, next])
        for (const id of [compact, summary]) {
          const message = yield* MessageV2.get({ sessionID, messageID: id })
          yield* session.updateMessage({ ...message.info, hidden: { time: Date.now(), reason: "undo" } })
        }

        const result = yield* MessageV2.filterCompactedEffect(sessionID)

        // DB 预裁剪与纯过滤必须一致，否则后续压缩仍可能沿用被撤销的边界。
        expect(result.map((item) => item.info.id)).toEqual([old, oldReply, next])
        expect(MessageV2.filterCompacted(yield* MessageV2.stream(sessionID, { includeHidden: true })).map((item) => item.info.id)).toEqual([old, oldReply, next])
      }),
    ),
  )

  it.instance("fork remaps compaction tail_start_id for filterCompacted", () =>
    Effect.gen(function* () {
      const session = yield* SessionNs.Service
      const created = yield* session.create({})

      const u1 = yield* addUser(created.id, "first")
      const a1 = yield* addAssistant(created.id, u1, { finish: "end_turn" })
      yield* session.updatePart({
        id: PartID.ascending(),
        sessionID: created.id,
        messageID: a1,
        type: "text",
        text: "first reply",
      })

      const u2 = yield* addUser(created.id, "second")
      const a2 = yield* addAssistant(created.id, u2, { finish: "end_turn" })
      yield* session.updatePart({
        id: PartID.ascending(),
        sessionID: created.id,
        messageID: a2,
        type: "text",
        text: "second reply",
      })

      const c1 = yield* addUser(created.id)
      yield* addCompactionPart(created.id, c1, u2)
      const s1 = yield* addAssistant(created.id, c1, { summary: true, finish: "end_turn" })
      yield* session.updatePart({
        id: PartID.ascending(),
        sessionID: created.id,
        messageID: s1,
        type: "text",
        text: "summary",
      })

      const u3 = yield* addUser(created.id, "third")
      const a3 = yield* addAssistant(created.id, u3, { finish: "end_turn", contextSummaryID: s1 })
      yield* session.updatePart({
        id: PartID.ascending(),
        sessionID: created.id,
        messageID: a3,
        type: "text",
        text: "third reply",
      })

      const parentFiltered = MessageV2.filterCompacted(yield* MessageV2.stream(created.id))
      expect(parentFiltered.map((item) => item.info.id)).toEqual([c1, s1, u2, a2, u3, a3])

      const forked = yield* session.fork({ sessionID: created.id })
      const childFiltered = MessageV2.filterCompacted(yield* MessageV2.stream(forked.id))
      expect(childFiltered).toHaveLength(parentFiltered.length)
      expect(childFiltered.at(-1)?.info).toHaveProperty("contextSummaryID", childFiltered[1].info.id)

      const tailPart = childFiltered.flatMap((m) => m.parts).find((p) => p.type === "compaction")
      expect(tailPart?.type).toBe("compaction")
      if (!tailPart || tailPart.type !== "compaction") throw new Error("Expected forked compaction part")
      expect(tailPart.tail_start_id).toBeDefined()
      expect(childFiltered.some((m) => m.info.id === tailPart.tail_start_id)).toBe(true)

      yield* session.remove(forked.id)
      yield* session.remove(created.id)
    }),
  )

  it.instance("retains an assistant tail when compaction starts inside a turn", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const u1 = yield* addUser(sessionID, "first")
        const a1 = yield* addAssistant(sessionID, u1, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a1,
          type: "text",
          text: "first reply",
        })

        const u2 = yield* addUser(sessionID, "second")
        const a2 = yield* addAssistant(sessionID, u2, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a2,
          type: "text",
          text: "second reply",
        })
        const a3 = yield* addAssistant(sessionID, u2, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a3,
          type: "text",
          text: "tail reply",
        })

        const c1 = yield* addUser(sessionID)
        yield* addCompactionPart(sessionID, c1, a3)
        const s1 = yield* addAssistant(sessionID, c1, { summary: true, finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: s1,
          type: "text",
          text: "summary",
        })

        const u3 = yield* addUser(sessionID, "third")
        const a4 = yield* addAssistant(sessionID, u3, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a4,
          type: "text",
          text: "third reply",
        })

        const result = MessageV2.filterCompacted(yield* MessageV2.stream(sessionID))

        expect(result.map((item) => item.info.id)).toEqual([c1, s1, a3, u3, a4])
      }),
    ),
  )

  it.instance("prefers latest compaction boundary when repeated compactions exist", () =>
    withSession(({ session, sessionID }) =>
      Effect.gen(function* () {
        const u1 = yield* addUser(sessionID, "first")
        const a1 = yield* addAssistant(sessionID, u1, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a1,
          type: "text",
          text: "first reply",
        })

        const u2 = yield* addUser(sessionID, "second")
        const a2 = yield* addAssistant(sessionID, u2, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a2,
          type: "text",
          text: "second reply",
        })

        const c1 = yield* addUser(sessionID)
        yield* addCompactionPart(sessionID, c1, u2)
        const s1 = yield* addAssistant(sessionID, c1, { summary: true, finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: s1,
          type: "text",
          text: "summary one",
        })

        const u3 = yield* addUser(sessionID, "third")
        const a3 = yield* addAssistant(sessionID, u3, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a3,
          type: "text",
          text: "third reply",
        })

        const c2 = yield* addUser(sessionID)
        yield* addCompactionPart(sessionID, c2, u3)
        const s2 = yield* addAssistant(sessionID, c2, { summary: true, finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: s2,
          type: "text",
          text: "summary two",
        })

        const u4 = yield* addUser(sessionID, "fourth")
        const a4 = yield* addAssistant(sessionID, u4, { finish: "end_turn" })
        yield* session.updatePart({
          id: PartID.ascending(),
          sessionID,
          messageID: a4,
          type: "text",
          text: "fourth reply",
        })

        const result = MessageV2.filterCompacted(yield* MessageV2.stream(sessionID))

        expect(result.map((item) => item.info.id)).toEqual([c2, s2, u3, a3, u4, a4])
      }),
    ),
  )

  test("works with array input", () => {
    // filterCompacted accepts any Iterable, not just generators
    const id = MessageID.ascending()
    const items: SessionV1.WithParts[] = [
      {
        info: {
          id,
          sessionID: "s1",
          role: "user",
          time: { created: 1 },
          agent: "test",
          model: { providerID: "test", modelID: "test" },
        } as unknown as SessionV1.Info,
        parts: [{ type: "text", text: "hello" }] as unknown as SessionV1.Part[],
      },
    ]
    const result = MessageV2.filterCompacted(items)
    expect(result).toHaveLength(1)
    expect(result[0].info.id).toBe(id)
  })
})

describe("MessageV2.cursor", () => {
  test("encode/decode roundtrip", () => {
    const input = { id: MessageID.ascending(), time: 1234567890 }
    const encoded = MessageV2.cursor.encode(input)
    const decoded = MessageV2.cursor.decode(encoded)
    expect(decoded.id).toBe(input.id)
    expect(decoded.time).toBe(input.time)
  })

  test("encode/decode with fractional time", () => {
    const input = { id: MessageID.ascending(), time: 1234567890.5 }
    const encoded = MessageV2.cursor.encode(input)
    const decoded = MessageV2.cursor.decode(encoded)
    expect(decoded.time).toBe(1234567890.5)
  })

  test("encoded cursor is base64url", () => {
    const encoded = MessageV2.cursor.encode({ id: MessageID.ascending(), time: 0 })
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/)
  })
})

describe("MessageV2 consistency", () => {
  it.instance("page hydration matches get for each message", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 3)

        const paged = yield* MessageV2.page({ sessionID, limit: 10 })
        for (const item of paged.items) {
          const got = yield* MessageV2.get({ sessionID, messageID: item.info.id as MessageID })
          expect(got.info).toEqual(item.info)
          expect(got.parts).toEqual(item.parts)
        }
      }),
    ),
  )

  it.instance("parts from get match standalone parts call", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        const [id] = yield* fill(sessionID, 1)

        const got = yield* MessageV2.get({ sessionID, messageID: id })
        const standalone = yield* MessageV2.parts(id)
        expect(got.parts).toEqual(standalone)
      }),
    ),
  )

  it.instance("stream collects same messages as exhaustive page iteration", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 7)

        const streamed = yield* MessageV2.stream(sessionID)

        const paged = [] as SessionV1.WithParts[]
        let cursor: string | undefined
        while (true) {
          const result = yield* MessageV2.page({ sessionID, limit: 3, before: cursor })
          for (let i = result.items.length - 1; i >= 0; i--) {
            paged.push(result.items[i])
          }
          if (!result.more || !result.cursor) break
          cursor = result.cursor
        }

        expect(streamed.map((m) => m.info.id)).toEqual(paged.map((m) => m.info.id))
      }),
    ),
  )

  it.instance("filterCompacted of full stream returns same as Array.from when no compaction", () =>
    withSession(({ sessionID }) =>
      Effect.gen(function* () {
        yield* fill(sessionID, 4)

        const stream = yield* MessageV2.stream(sessionID)
        const filtered = MessageV2.filterCompacted(stream)
        const all = stream.toReversed()

        expect(filtered.map((m) => m.info.id)).toEqual(all.map((m) => m.info.id))
      }),
    ),
  )
})
