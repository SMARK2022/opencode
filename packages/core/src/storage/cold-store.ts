import { and, desc, eq, gt, inArray, isNotNull, isNull, or, sql, SQL, Subquery, getTableColumns, getTableName, is, isTable, type SQLWrapper } from "drizzle-orm"
import { extractUsedTable, QueryBuilder, SQLiteSyncDialect, type SQLiteDialect, type SQLiteSelectConfig } from "drizzle-orm/sqlite-core"
import { Effect } from "effect"
import { Database } from "../database/database"
import type { Sqlite } from "../database/sqlite"
import { ColdStorageTable, MessageTable, PartTable, SessionMessageTable, SessionTable, type PartColdStats, type SessionMessageColdStats } from "../session/sql"
import { SessionMessage } from "../session/message"
import { MessageID, PartID } from "../v1/session"
import { SessionSchema } from "../session/schema"
import { CompactionBoundary } from "../session/compaction-boundary"
import { EventTable } from "../event/sql"
type SessionID = SessionSchema.ID
const SessionIDSchema = SessionSchema.ID
type Db = Sqlite.DrizzleClient
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0]
export type TxOrDb = Db | Tx
import type { StorageKind } from "./cold-codec"
import {
  DEFAULT_BATCH_SIZE,
  isSummaryCursor,
  isSummarySeed,
  type Owner,
  type OwnerKind,
  type PackKind,
  type Json,
  type Envelope,
  type PackEntry,
  type SummaryPayload,
  CorruptionError,
  ValidationError,
  isRecord,
  canonical,
  packKind,
  entryKey,
  packEnvelope,
  compress,
  decodeEnvelopePayload,
  checkedRaw,
  summaryEnvelope,
  summaryStats,
  isSummaryPayload,
  parseSummaryEnvelope,
  extractMessageV2,
  projectPartStats,
  parsePartStats,
  requirePartStats,
  compactPartStats,
  extractPartCore,
  restoreMessage,
  restorePart,
  restorePackedMessage,
  restorePackedPart,
  extractSessionMessageCore,
  restoreSessionMessage,
  projectSessionMessageStats,
  parseSessionMessageStats,
  splitPacks,
  decodePayload,
  decodeColdPayloads,
  type ColdDecodeJob,
  type ColdDecodeResult,
  type PackWireRow,
  type PackWire,
  type PackScanResult,
  type PackedChunk,
  type encodeArchive,
  decodeArchive,
} from "./cold-codec"

// root 7 天 session.time_updated、subagent 24 小时 last message、completed compact head 三者 OR；任一成立即可进冷存储。
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

// subagent 固定 24h last-message 阈值；CLI olderThanMs 只调 root，不覆盖该常量。
const SUBAGENT_IDLE_MS = 24 * 60 * 60 * 1000

// FreezeResult 把正常“未处理”与异常分开；ineligible/no-fields 不应让整个维护 task failed。
// frozen 返回 raw/compressed bytes 供 checkpoint 统计，但不暴露 payload body 或 storage projection。
export type FreezeResult =
  | { type: "frozen"; hash: string; rawBytes: number; compressedBytes: number }
  | { type: "skipped"; reason: "missing" | "already-cold" | "ineligible" | "no-fields" }

// StatusReport 区分可冻 owner、现有 cold owner、unique payload 和共享逻辑 bytes，避免收益口径混用。
// mismatch/orphan 来自真实 owner 反算，用户可以在执行 repair/cleanup 前看到风险范围。
export type StatusReport = {
  pageSize: number
  pageCount: number
  freelistPages: number
  activeBytes: number
  targetBytes: number
  eligibleOwners: number
  coldOwners: number
  summaryOwners: number
  summaryPayloads: number
  summaryRawBytes: number
  summaryCompressedBytes: number
  payloads: number
  rawBytes: number
  compressedBytes: number
  sharedBytes: number
  refCountMismatches: number
  orphans: number
}

// VerifyReport 同时记录扫描范围与错误类别；missing/corrupt 不能被 refcount repair 伪装成 repaired。
// repaired 只统计真正更新的 ref_count rows，不表示所有 integrity 问题都已解决。
export type VerifyReport = {
  checkedOwners: number
  checkedPayloads: number
  corruptOwners: number
  refCountMismatches: number
  missingPayloads: number
  corruptPayloads: number
  repaired: number
  // toolInputFixed 独立计数 Tool input 形状修复，与 refcount repair 互不混淆。
  toolInputFixed: number
}

// CleanupReport 的 candidate 与 deleted 分开，保证 dry-run 输出不能被误读为已经释放磁盘内容。
// bytes 是 compressed payload logical size；物理 SQLite 文件变化只能由显式 vacuum report 表示。
export type CleanupReport = {
  candidates: number
  candidateBytes: number
  deleted: number
  deletedBytes: number
}

// 存储模块把父关系转为抽取参数，字段白名单与恢复协议统一由codec维护。
function extractPartV2(db: TxOrDb, data: (typeof PartTable.$inferSelect)["data"], sessionID?: SessionID) {
  // parent_id 区分子任务与 fork；标题和 agent 显示名称不承担此分类。
  // child 判定只在主线程查询一次，worker 重打包时以纯参数形式传入，保持 worker 零 DB 访问。
  const child =
    data.type === "text" && sessionID
      ? !!db.select({ parent: SessionTable.parent_id }).from(SessionTable).where(eq(SessionTable.id, sessionID)).get()?.parent
      : undefined
  return extractPartCore(data, child)
}

// eligibility 合并 root/subagent 闲置时钟与最新 completed compaction boundary，三条规则 OR。
// root 用 session.time_updated；subagent（parent_id 非空）用 max(message.time_created)，不用 SessionStatus。
// olderThanMs 只作为 root 闲置阈值由 prepare 后的 request 固定；subagent 24h 常量不可被 CLI 改写。
// boundary 结果可按 session 缓存，但写入改变时间后必须重算，避免冻住新 tail。
function lastMessageCreated(db: TxOrDb, sessionID: SessionID) {
  // 空会话 max 为 null：无法证明 last-message idle，subagent age 分支必须为 false。
  // 两代消息聚合同一时钟，0不是空会话；不把Native消息漏出子任务闲置判断。
  const times = db.select({ value: sql<number | null>`max(${MessageTable.time_created})`.as("value") })
    .from(MessageTable).where(eq(MessageTable.session_id, sessionID))
    .unionAll(db.select({ value: sql<number | null>`max(${SessionMessageTable.time_created})` }).from(SessionMessageTable).where(eq(SessionMessageTable.session_id, sessionID))).as("message_times")
  return db.select({ value: sql<number | null>`max(${times.value})` }).from(times).get()?.value ?? null
}

function completedReviewMessages(db: TxOrDb, sessionID: SessionID) {
  // reviewer 复用 Session，但重试创建新 request；已完成 attempt 可以独立冷冻。
  // 这里仅读取持久事实；业务 reviewer 不获得任何冷冻接口或新状态标记。
  // 同一 Session 中其他 request 仍可运行，资格只约束关联的这一组消息。
  const messages = db
    .select({ id: MessageTable.id, data: MessageTable.data })
    .from(MessageTable)
    .where(eq(MessageTable.session_id, sessionID))
    .all()
  const requests = new Set(
    messages.flatMap((row) => (row.data.role === "user" && row.data.agent === "permission-reviewer" ? [row.id] : [])),
  )
  const open = new Set(
    db
      .select({ id: PartTable.message_id })
      .from(Archive.physicalParts)
      .where(
        and(
          eq(PartTable.session_id, sessionID),
          sql`json_extract(${PartTable.data}, '$.type') = 'tool'`,
          sql`json_extract(${PartTable.data}, '$.state.status') in ('pending', 'running')`,
        ),
      )
      .all()
      .map((row) => row.id),
  )
  const replies = new Map<string, typeof messages>()
  // 用户请求没有已完成回复时不入选，避免把尚待审计的请求正文提前冻结。
  // 多个回复共享 parent 时统一检查，单个完成回复不能掩盖仍在运行的回复。
  for (const row of messages) {
    if (row.data.role !== "assistant" || !requests.has(row.data.parentID)) continue
    const group = replies.get(row.data.parentID)
    if (group) {
      group.push(row)
      continue
    }
    replies.set(row.data.parentID, [row])
  }
  const result = new Set<string>()
  // 后续协议隐藏走完整对象 replacement，能保留这里移入包的正文。
  // 手动命令的 immediate transaction 将资格检查和引用切换放在同一写边界。
  for (const [request, group] of replies) {
    // completed 时间先于部分异常 Tool 收尾落库，因此同时核实 Tool 已经终态。
    if (
      open.has(MessageID.make(request)) ||
      group.some(
        (row) =>
          row.data.role !== "assistant" ||
          row.data.agent !== "permission-reviewer" ||
          !row.data.time.completed ||
          open.has(row.id),
      )
    )
      continue
    result.add(request)
    for (const row of group) result.add(row.id)
  }
  return result
}

function completedNativeReviewMessages(db: TxOrDb, sessionID: SessionID) {
  const rows = db.select().from(SessionMessageTable).where(eq(SessionMessageTable.session_id, sessionID)).all()
  const requests = new Map<string, (typeof rows)[number]>(rows.flatMap(row => row.type === "synthetic" && row.data.metadata?.permissionReviewerRequest === true ? [[row.id, row]] : []))
  const groups = new Map<string, typeof rows>()
  for (const row of rows) {
    if (row.type !== "assistant" || typeof row.data.metadata?.permissionReviewerRequestID !== "string") continue
    const request = row.data.metadata.permissionReviewerRequestID
    if (!requests.has(request)) continue
    const group = groups.get(request) ?? []
    group.push(row)
    groups.set(request, group)
  }
  const completed = new Set<number>()
  // 完成身份仍由真实Synthetic请求与助手metadata建立，open工具不能冒充已完成尝试。
  for (const [request, group] of groups) {
    if (group.some(row => {
      const data: unknown = row.data
      return !isRecord(data) || data.agent !== "permission-reviewer" || !isRecord(data.time) || typeof data.time.completed !== "number" ||
        !Array.isArray(data.content) || data.content.some(part => isRecord(part) && part.type === "tool" && isRecord(part.state) &&
          (part.state.status === "pending" || part.state.status === "running"))
    })) continue
    const input = requests.get(request)
    if (!input) continue
    completed.add(input.seq)
    for (const row of group) completed.add(row.seq)
  }
  return completed
}

function eligibleSessionMessage(state: ReturnType<typeof eligibility>, seq: number) {
  return state !== undefined && (state.aged || state.nativeCompleted.has(seq) || state.nativeBoundarySeq !== undefined && seq < state.nativeBoundarySeq)
}

function extractSessionMessage(db: TxOrDb, row: typeof SessionMessageTable.$inferSelect) {
  const child = Boolean(db.select({ parent: SessionTable.parent_id }).from(SessionTable).where(eq(SessionTable.id, row.session_id)).get()?.parent)
  return extractSessionMessageCore(row, child)
}

function eligibility(db: TxOrDb, sessionID: SessionID, now: number, rootOlderThanMs = SEVEN_DAYS_MS) {
  const session = db
    .select({ updated: SessionTable.time_updated, parentID: SessionTable.parent_id })
    .from(SessionTable)
    .where(eq(SessionTable.id, sessionID))
    .get()
  if (!session) return undefined
  const aged = () => session.parentID
    ? (lastMessageCreated(db, sessionID) ?? Infinity) <= now - SUBAGENT_IDLE_MS
    : session.updated <= now - rootOlderThanMs
  if (aged()) return { aged: true } as const
  const nativeBoundarySeq = db.select({ seq: SessionMessageTable.seq }).from(SessionMessageTable)
    .where(and(eq(SessionMessageTable.session_id, sessionID), eq(SessionMessageTable.type, "compaction")))
    .orderBy(desc(SessionMessageTable.seq)).limit(1).get()?.seq
  const boundary = CompactionBoundary.latest(db, sessionID)
  // marker fallback 仅在 tail 缺失时成立（shipped compatibility）；
  // tail 存在但行已删除时 boundary 不可解析，语义分支必须失效。
  const boundaryID = boundary?.tailStartID ?? boundary?.markerID
  const boundaryRow = boundaryID
    ? db
        .select({ id: MessageTable.id, time: MessageTable.time_created })
        .from(MessageTable)
        .where(and(eq(MessageTable.session_id, sessionID), eq(MessageTable.id, boundaryID)))
        .get()
    : undefined
  // semantic eligibility 需要 owner 与 boundary 的持久时间；维护 cursor 仍只负责物理枚举，不复用这里的顺序。
  const messageTimes = new Map<string, number>(
    db
      .select({ id: MessageTable.id, time: MessageTable.time_created })
      .from(MessageTable)
      .where(eq(MessageTable.session_id, sessionID))
      .all()
      .map((row) => [row.id, row.time] as const),
  )
  return {
    aged: false as const,
    completed: session.parentID ? completedReviewMessages(db, sessionID) : new Set<string>(),
    nativeCompleted: session.parentID ? completedNativeReviewMessages(db, sessionID) : new Set<number>(),
    nativeBoundarySeq,
    boundary: boundaryRow ? { id: boundaryRow.id, time: boundaryRow.time } : undefined,
    markerID: boundary?.markerID,
    summaryID: boundary?.summaryID,
    messageTimes,
  }
}

// aged session 的所有 owner 都可检查白名单；recent session 只允许严格早于 completed boundary 的 compacted head。
// 边界与 owner 都按持久 (time_created, BINARY id) tuple 比较：回绕后 raw ID 字典序不再代表时间。
// marker、summary 与 tail 即使通过 age/boundary，仍必须通过 extraction 白名单才能真正冻结。
function eligible(state: ReturnType<typeof eligibility>, messageID: string, markerPart = false) {
  if (!state) return false
  if (state.aged || state.completed.has(messageID)) return true
  if (messageID === (markerPart ? state.markerID : state.summaryID)) return false
  const ownerTime = state.messageTimes.get(messageID)
  if (ownerTime === undefined || state.boundary === undefined) return false
  // 同时间 ID 必须按 SQLite BINARY 的 UTF-8 bytes 比较，不能把 caller ID 字典序当作 chronology。
  return (
    ownerTime < state.boundary.time ||
    (ownerTime === state.boundary.time && Buffer.compare(Buffer.from(messageID), Buffer.from(state.boundary.id)) < 0)
  )
}

// 空 cursor 是无 closed Message 的 sentinel：任何真实变更都晚于它，无需查行。
// 非空 cursor 解析失败则是持久化损坏，必须响亮失败而不是猜测边界。
export function compareStoredMessageCursor(db: TxOrDb, sessionID: SessionID, messageID: MessageID, cursor: string) {
  if (cursor === "") return 1
  const message = db
    .select({ time: MessageTable.time_created })
    .from(MessageTable)
    .where(and(eq(MessageTable.id, messageID), eq(MessageTable.session_id, sessionID)))
    .get()
  if (!message) return undefined
  const boundary = db
    .select({ id: MessageTable.id, time: MessageTable.time_created })
    .from(MessageTable)
    .where(and(eq(MessageTable.id, MessageID.make(cursor)), eq(MessageTable.session_id, sessionID)))
    .get()
  if (!boundary) throw new CorruptionError({ message: `Session summary cursor is not resolvable: ${sessionID}` })
  return message.time - boundary.time || Buffer.compare(Buffer.from(messageID), Buffer.from(boundary.id))
}

// 单 hash 反算只服务普通 owner update/delete 的强一致检查；批量维护必须使用 ownerCounts 避免 N+1 SQL。
// Message 与 Part 都可能引用同一表中的不同 kind payload，因此计数始终合并两个 owner 表。
// 外键只证明 hash 存在，不能证明 ref_count 正确；release 前必须用真实 owner 数拒绝静默漂移。
function ownerCount(db: TxOrDb, hash: string) {
  return ownerCounts(db, [hash]).get(hash) ?? 0
}

// ownerCounts 以固定分块执行两个 GROUP BY，既遵守 SQLite variable 上限，也把数万 payload 的验证压成少量查询。
// 未出现在结果中的 hash 按零 owner 处理；调用方再结合 payload row 区分 orphan 与 missing payload。
// 计数 map 不读取 payload bytes，status/cleanup 不会因为报告引用关系而触发任何 thaw 或 zstd 解压。
export function ownerCounts(db: TxOrDb, hashes: string[]) {
  const result = new Map<string, number>()
  if (hashes.length === 0) return result
  for (let offset = 0; offset < hashes.length; offset += DEFAULT_BATCH_SIZE) {
    const batch = hashes.slice(offset, offset + DEFAULT_BATCH_SIZE)
    for (const row of db
      .select({ hash: MessageTable.cold_ref, value: sql<number>`count(*)` })
      .from(MessageTable)
      .where(inArray(MessageTable.cold_ref, batch))
      .groupBy(MessageTable.cold_ref)
      .all()) {
      if (row.hash) result.set(row.hash, row.value)
    }
    db.all<{ hash: string; value: number }>(sql`select hash, sum(n) value from block_ref
      where hash in (${sql.join(batch.map(hash => sql`${hash}`), sql`, `)}) group by hash`)
      .forEach(row => result.set(row.hash, (result.get(row.hash) ?? 0) + row.value))
    for (const row of db
      .select({ hash: PartTable.cold_ref, value: sql<number>`count(*)` })
      .from(Archive.physicalParts)
      .where(inArray(PartTable.cold_ref, batch))
      .groupBy(PartTable.cold_ref)
      .all()) {
      if (row.hash) result.set(row.hash, (result.get(row.hash) ?? 0) + row.value)
    }
    for (const row of db
      .select({ hash: SessionTable.summary_ref, value: sql<number>`count(*)` })
      .from(SessionTable)
      .where(inArray(SessionTable.summary_ref, batch))
      .groupBy(SessionTable.summary_ref)
      .all()) {
      if (row.hash) result.set(row.hash, (result.get(row.hash) ?? 0) + row.value)
    }
    for (const row of db.select({ hash: SessionMessageTable.cold_ref, value: sql<number>`count(*)` }).from(SessionMessageTable)
      .where(inArray(SessionMessageTable.cold_ref, batch)).groupBy(SessionMessageTable.cold_ref).all()) {
      if (row.hash) result.set(row.hash, (result.get(row.hash) ?? 0) + row.value)
    }
  }
  return result
}

// status 的 F4 raw 需要每个 pack 的 distinct cold_key 数；owners/keys 才是 entry 共享倍率。
// 只扫 message/part：session-summary 无 entry key，仍用 ownerCounts 的 raw×owners。
// 返回值只含 keys：owner 数继续由 ownerCounts 反算，避免两套计数口径分叉。
function packKeyStats(db: TxOrDb, hashes: string[]) {
  const result = new Map<string, number>()
  if (hashes.length === 0) return result
  for (let offset = 0; offset < hashes.length; offset += DEFAULT_BATCH_SIZE) {
    const batch = hashes.slice(offset, offset + DEFAULT_BATCH_SIZE)
    for (const row of db
      .select({
        hash: MessageTable.cold_ref,
        keys: sql<number>`count(distinct ${MessageTable.cold_key})`,
      })
      .from(MessageTable)
      .where(inArray(MessageTable.cold_ref, batch))
      .groupBy(MessageTable.cold_ref)
      .all()) {
      if (row.hash) result.set(row.hash, row.keys)
    }
    if (!offset) db
      .select({
        hash: PartTable.cold_ref,
        keys: sql<number>`count(distinct ${PartTable.cold_key})`,
      })
      .from(Archive.parts({ hashes }))
      .groupBy(PartTable.cold_ref)
      .all().forEach(row => {
        if (row.hash) result.set(row.hash, (result.get(row.hash) ?? 0) + row.keys)
      })
    for (const row of db.select({ hash: SessionMessageTable.cold_ref, keys: sql<number>`count(distinct ${SessionMessageTable.cold_key})` }).from(SessionMessageTable)
      .where(inArray(SessionMessageTable.cold_ref, batch)).groupBy(SessionMessageTable.cold_ref).all()) {
      if (row.hash) result.set(row.hash, (result.get(row.hash) ?? 0) + row.keys)
    }
  }
  return result
}

export function requireReferenceMetadata(db: TxOrDb, hashes: string[], kind: PackKind | "session-summary") {
  // unique hash 去重只减少 SQL 工作量，不改变每个真实 owner 对 ref_count 的贡献。
  const unique = [...new Set(hashes)]
  if (unique.length === 0) return
  // existence 与 kind 在同一小投影查询中验证，缺失 payload 不能被解释为空统计值。
  const payloads = new Map(
    db
      .select({ hash: ColdStorageTable.hash, kind: ColdStorageTable.kind, refs: ColdStorageTable.ref_count })
      .from(ColdStorageTable)
      .where(inArray(ColdStorageTable.hash, unique))
      .all()
      .map((row) => [row.hash, row] as const),
  )
  // metadata-only consumer 不读取 payload BLOB，但仍须证明计数等于三类真实 owner。
  const counts = ownerCounts(db, unique)
  // 该门禁由 Summary inspect 和 v2 Stats 共用，避免两个只读消费者产生不同 corruption verdict。
  for (const hash of unique) {
    const payload = payloads.get(hash)
    if (!payload || payload.kind !== kind || payload.refs !== (counts.get(hash) ?? 0)) {
      // 验证失败不调用 repair；只有显式 verify --repair 拥有修改 ref_count 的权限。
      throw new CorruptionError({ message: "Cold payload reference metadata is inconsistent", hash })
    }
  }
}

// 引用增加按 hash 聚合，fork 和 maintenance 都不会对共享 payload 执行重复 UPDATE。
// CASE 增量基于事务开始时已验证的 ref_count；owner 批量写入失败时该语句不会单独提交。
// 再按 DEFAULT_BATCH_SIZE 分块，避免大型 fork 的唯一 hash 数超过 SQLite 参数和表达式限制。
export function incrementReferences(db: TxOrDb, values: Array<{ hash: string }>, now: number) {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value.hash, (counts.get(value.hash) ?? 0) + 1)
  const entries = [...counts]
  if (entries.length === 0) return
  for (let offset = 0; offset < entries.length; offset += DEFAULT_BATCH_SIZE) {
    const batch = entries.slice(offset, offset + DEFAULT_BATCH_SIZE)
    const cases = batch.map(
      ([hash, count]) => sql`when ${ColdStorageTable.hash} = ${hash} then ${ColdStorageTable.ref_count} + ${count}`,
    )
    db.update(ColdStorageTable)
      .set({
        ref_count: sql`case ${sql.join(cases, sql.raw(" "))} else ${ColdStorageTable.ref_count} end`,
        time_updated: now,
      })
      .where(
        inArray(
          ColdStorageTable.hash,
          batch.map(([hash]) => hash),
        ),
      )
      .run()
  }
}

// decodedBatch 在修改任何 owner 前证明 payload 集合完整、kind 一致且 ref_count 等于真实引用。
// 同一 hash 每批只解压一次，但 projection 仍逐 owner 合并，因为其热字段可能不同。
// missing payload 或计数漂移会阻断整批 expand，禁止部分 owner 清 ref 后留下不可恢复的兄弟 owner。
export function decodedBatch(db: TxOrDb, hashes: string[], owner: OwnerKind) {
  const unique = [...new Set(hashes)]
  if (unique.length === 0) return new Map<string, Envelope>()
  const payloads = db.select().from(ColdStorageTable).where(inArray(ColdStorageTable.hash, unique)).all()
  if (payloads.length !== unique.length) {
    throw new CorruptionError({ message: "Cold batch contains a missing payload" })
  }
  const counts = ownerCounts(db, unique)
  const result = new Map<string, Envelope>()
  for (const payload of payloads) {
    if (payload.kind !== owner || payload.ref_count !== (counts.get(payload.hash) ?? 0)) {
      throw new CorruptionError({ message: "Cold batch payload metadata is inconsistent", hash: payload.hash })
    }
    result.set(payload.hash, decode(db, payload.hash, owner))
  }
  return result
}

// decodedBatch 的完整性检查保证每个 requested hash 都有值；该 helper 把保证转成显式分支而非非空断言。
// 若未来 batching 代码破坏 map 完整性，expand 会以 typed corruption 中止而不是向 restore 传 undefined。
export function requiredEnvelope(values: ReadonlyMap<string, Envelope>, hash: string) {
  const value = values.get(hash)
  if (!value) throw new CorruptionError({ message: "Decoded cold batch is missing an envelope", hash })
  return value
}

// 调用者先完成owner切换，再在同一事务内释放本批旧引用。
export function decrementReferences(db: TxOrDb, hashes: string[], now: number) {
  // owner/refcount 交换由调用方的 immediate transaction 包住，崩溃不会留下半写 projection。
  const counts = new Map<string, number>()
  // 多个owner可释放同一地址，按次数聚合而不是按唯一hash减一。
  for (const hash of hashes) counts.set(hash, (counts.get(hash) ?? 0) + 1)
  const entries = [...counts]
  if (entries.length === 0) return
  const cases = entries.map(
    ([hash, count]) => sql`when ${ColdStorageTable.hash} = ${hash} then ${ColdStorageTable.ref_count} - ${count}`,
  )
  const affected = entries.map(([hash]) => hash)
  // 已耗尽包无需先 UPDATE 大 BLOB 所在行再 DELETE，直接释放仍保留真实 owner 的安全闸。
  const exhausted = entries.map(([hash, count]) => sql`when ${ColdStorageTable.hash} = ${hash} then ${count}`)
  db.delete(ColdStorageTable)
    .where(
      and(
        inArray(ColdStorageTable.hash, affected),
        eq(ColdStorageTable.ref_count, sql`case ${sql.join(exhausted, sql.raw(" "))} else -1 end`),
        // 包的三个引用入口都清空才可删除，不能只检查本批所属的owner表。
        sql`not exists (select 1 from ${MessageTable} where ${MessageTable.cold_ref} = ${ColdStorageTable.hash})`,
        sql`not exists (select 1 from ${PartTable} where ${PartTable.cold_ref} = ${ColdStorageTable.hash})`,
        sql`not exists (select 1 from ${SessionTable} where ${SessionTable.summary_ref} = ${ColdStorageTable.hash})`,
        sql`not exists (select 1 from ${SessionMessageTable} where ${SessionMessageTable.cold_ref} = ${ColdStorageTable.hash})`,
      ),
    )
    .run()
  // 已删除地址不会命中UPDATE，仍共享的包继续扣除本批移出的引用。
  db.update(ColdStorageTable)
    .set({
      ref_count: sql`case ${sql.join(cases, sql.raw(" "))} else ${ColdStorageTable.ref_count} end`,
      time_updated: now,
    })
    .where(inArray(ColdStorageTable.hash, affected))
    .run()
}

type MessagePackItem = {
  row: typeof MessageTable.$inferSelect
  projection: (typeof MessageTable.$inferSelect)["data"]
  entry: PackEntry
  oldRef: string | null
}

// status eligibility 只需要这些字段；完整 freeze/repack 调用方仍可传入整行。
type MessageValueRow = Pick<typeof MessageTable.$inferSelect, "id" | "session_id" | "data" | "cold_ref" | "cold_key">

function cachedEnvelope(db: TxOrDb, hash: string, owner: OwnerKind, cache?: Map<string, Envelope>) {
  if (!cache) return decode(db, hash, owner)
  const key = `${owner}:${hash}`
  const existing = cache.get(key)
  if (existing) return existing
  const value = decode(db, hash, owner)
  cache.set(key, value)
  return value
}

function messageV2Value<Row extends MessageValueRow>(db: TxOrDb, row: Row, cache?: Map<string, Envelope>) {
  if (row.cold_key)
    throw new CorruptionError({ message: "Message v2 owner was selected for repack", hash: row.cold_ref ?? undefined })
  const data = row.cold_ref
    ? restoreMessage(row.data, cachedEnvelope(db, row.cold_ref, "message", cache), row.cold_ref)
    : row.data
  const value = extractMessageV2(data)
  if (!value) return
  return {
    row,
    projection: value.projection,
    entry: { key: value.key, fields: value.fields },
    oldRef: row.cold_ref,
  }
}

// 单 owner freeze 也通过 Session/kind pack builder，保证 direct freeze 与 batch compress 产生相同 key/ref 语义。
// 已有同 Session v2 owners 会被纳入重打包；新 pack 先取得 refs，owner row 全部切换后再批量递减旧 pack。
function freezeMessagePacked(db: TxOrDb, row: typeof MessageTable.$inferSelect, now: number): FreezeResult {
  const target = messageV2Value(db, row)
  if (!target) return { type: "skipped", reason: "no-fields" }
  const existing = db
    .select()
    .from(MessageTable)
    .where(
      and(
        eq(MessageTable.session_id, row.session_id),
        isNotNull(MessageTable.cold_ref),
        isNotNull(MessageTable.cold_key),
      ),
    )
    .orderBy(MessageTable.id)
    .all()
    .filter((item) => item.id !== row.id)
    .map((item) => {
      if (!item.cold_ref || !item.cold_key)
        throw new CorruptionError({ message: "Message v2 owner state is incomplete" })
      const entries = decodePack(db, item.cold_ref, "message")
      const fields = entries.get(item.cold_key.toString("hex"))
      if (!fields)
        throw new CorruptionError({ message: "Message v2 owner key is missing from pack", hash: item.cold_ref })
      return {
        row: item,
        projection: item.data,
        entry: { key: entryKey("message", fields), fields },
        oldRef: item.cold_ref,
      } satisfies MessagePackItem
    })
  const items = [...existing, target].sort((a, b) => a.row.id.localeCompare(b.row.id))
  const chunks = splitPacks("message", items)
  const assignments = new Map<MessageID, { hash: string; key: Buffer }>()
  for (const chunk of chunks) {
    const packed = retainPackPayload(
      db,
      "message",
      chunk.map((item) => item.entry),
      now,
    )
    const added = chunk.filter((item) => item.oldRef !== packed.hash).length
    if (added > 0) retainPackedReference(db, packed.hash, "message", now, added)
    for (const item of chunk)
      assignments.set(item.row.id, { hash: packed.hash, key: requiredPackKey(packed, item.entry.key) })
  }

  for (const item of items) {
    const assignment = assignments.get(item.row.id)
    if (!assignment)
      throw new CorruptionError({ message: "Message pack assignment is incomplete", hash: item.oldRef ?? undefined })
    const updated = db
      .update(MessageTable)
      .set({
        data: item.projection,
        cold_ref: assignment.hash,
        cold_key: assignment.key,
        time_updated: item.row.time_updated,
      })
      .where(eq(MessageTable.id, item.row.id))
      .returning({ id: MessageTable.id })
      .get()
    if (!updated) throw new CorruptionError({ message: `Message disappeared during pack: ${item.row.id}` })
  }
  const moved = items.flatMap((item) => {
    const assignment = assignments.get(item.row.id)
    return item.oldRef && assignment && item.oldRef !== assignment.hash ? [item.oldRef] : []
  })
  decrementReferences(db, moved, now)
  const assigned = assignments.get(row.id)
  if (!assigned) throw new CorruptionError({ message: `Message pack target missing: ${row.id}` })
  const packed = chunks.find((chunk) => chunk.some((item) => item.row.id === row.id))
  if (!packed) throw new CorruptionError({ message: `Message pack target chunk missing: ${row.id}` })
  const envelopeValue = packEnvelope(
    "message",
    packed.map((item) => item.entry),
  )
  const payload = db
    .select({ compressed_bytes: ColdStorageTable.compressed_bytes })
    .from(ColdStorageTable)
    .where(eq(ColdStorageTable.hash, assigned.hash))
    .get()
  if (!payload) throw new CorruptionError({ message: "Message pack disappeared after assignment", hash: assigned.hash })
  return {
    type: "frozen",
    hash: assigned.hash,
    rawBytes: envelopeValue.raw.byteLength,
    compressedBytes: payload.compressed_bytes,
  }
}

type PartPackItem = {
  row: typeof PartTable.$inferSelect
  projection: (typeof PartTable.$inferSelect)["data"]
  stats: PartColdStats | null
  entry: PackEntry
  oldRef: string | null
}

// cold_stats 保留是为了沿用 v1/hot 损坏门禁，而不是把 Stats 当作第二 eligibility 源。
type PartValueRow = Pick<
  typeof PartTable.$inferSelect,
  "id" | "message_id" | "session_id" | "data" | "cold_ref" | "cold_key" | "cold_stats"
>

function partV2Value<Row extends PartValueRow>(db: TxOrDb, row: Row, cache?: Map<string, Envelope>) {
  if (row.cold_key)
    throw new CorruptionError({ message: "Part v2 owner was selected for repack", hash: row.cold_ref ?? undefined })
  if (row.cold_stats !== null)
    throw new CorruptionError({
      message: "Hot or v1 Part has an unexpected cold Stats projection",
      hash: row.cold_ref ?? undefined,
    })
  const data = row.cold_ref
    ? restorePart(row.data, cachedEnvelope(db, row.cold_ref, "part", cache), row.cold_ref)
    : row.data
  const value = extractPartV2(db, data, row.session_id)
  if (!value) return
  return {
    row,
    projection: value.projection,
    stats: projectPartStats(data),
    entry: { key: value.key, fields: value.fields },
    oldRef: row.cold_ref,
  }
}

// Part direct freeze 与 Message 对称；现有同 Session v2 parts 会在需要时重打包，保证 key/ref 生命周期独立。
function freezePartPacked(db: TxOrDb, row: typeof PartTable.$inferSelect, now: number): FreezeResult {
  const target = partV2Value(db, row)
  if (!target) return { type: "skipped", reason: "no-fields" }
  const existing = db
    .select()
    .from(Archive.physicalParts)
    .where(and(eq(PartTable.session_id, row.session_id), isNotNull(PartTable.cold_ref), isNotNull(PartTable.cold_key)))
    .orderBy(PartTable.id)
    .all()
    .filter((item) => item.id !== row.id)
    .map((item) => {
      if (!item.cold_ref || !item.cold_key) throw new CorruptionError({ message: "Part v2 owner state is incomplete" })
      const entries = decodePack(db, item.cold_ref, "part")
      const fields = entries.get(item.cold_key.toString("hex"))
      if (!fields) throw new CorruptionError({ message: "Part v2 owner key is missing from pack", hash: item.cold_ref })
      const data = restorePackedPart(item.data, fields, item.cold_ref)
      return {
        row: item,
        projection: item.data,
        stats: requirePartStats(item, projectPartStats(data)),
        entry: { key: entryKey("part", fields), fields },
        oldRef: item.cold_ref,
      } satisfies PartPackItem
    })
  const items = [...existing, target].sort((a, b) => a.row.id.localeCompare(b.row.id))
  const chunks = splitPacks("part", items)
  const assignments = new Map<PartID, { hash: string; key: Buffer }>()
  for (const chunk of chunks) {
    const packed = retainPackPayload(
      db,
      "part",
      chunk.map((item) => item.entry),
      now,
    )
    const added = chunk.filter((item) => item.oldRef !== packed.hash).length
    if (added > 0) retainPackedReference(db, packed.hash, "part", now, added)
    for (const item of chunk)
      assignments.set(item.row.id, { hash: packed.hash, key: requiredPackKey(packed, item.entry.key) })
  }
  for (const item of items) {
    const assignment = assignments.get(item.row.id)
    if (!assignment)
      throw new CorruptionError({ message: "Part pack assignment is incomplete", hash: item.oldRef ?? undefined })
    const updated = db
      .update(PartTable)
      .set({
        data: item.projection,
        cold_ref: assignment.hash,
        cold_key: assignment.key,
        cold_stats: compactPartStats(item.stats),
        time_updated: item.row.time_updated,
      })
      .where(eq(PartTable.id, item.row.id))
      .returning({ id: PartTable.id })
      .get()
    if (!updated) throw new CorruptionError({ message: `Part disappeared during pack: ${item.row.id}` })
  }
  decrementReferences(
    db,
    items.flatMap((item) => {
      const assignment = assignments.get(item.row.id)
      return item.oldRef && assignment && item.oldRef !== assignment.hash ? [item.oldRef] : []
    }),
    now,
  )
  const assigned = assignments.get(row.id)
  if (!assigned) throw new CorruptionError({ message: `Part pack target missing: ${row.id}` })
  const packed = chunks.find((chunk) => chunk.some((item) => item.row.id === row.id))
  if (!packed) throw new CorruptionError({ message: `Part pack target chunk missing: ${row.id}` })
  const payload = db
    .select({ raw_bytes: ColdStorageTable.raw_bytes, compressed_bytes: ColdStorageTable.compressed_bytes })
    .from(ColdStorageTable)
    .where(eq(ColdStorageTable.hash, assigned.hash))
    .get()
  if (!payload) throw new CorruptionError({ message: "Part pack disappeared after assignment", hash: assigned.hash })
  return {
    type: "frozen",
    hash: assigned.hash,
    rawBytes: payload.raw_bytes,
    compressedBytes: payload.compressed_bytes,
  }
}

// 一个 pack chunk 内的 owner projection 使用单条 SQLite upsert，而不是每行一次 UPDATE。
// maintenance 已持有 immediate transaction；同一批不会被其他 writer 插入竞争，RETURNING 仍验证每个 owner 都被写回。
function assignMessagePack(db: TxOrDb, items: MessagePackItem[], packed: ReturnType<typeof retainPackPayload>) {
  const hash = packed.hash
  for (let offset = 0; offset < items.length; offset += DEFAULT_BATCH_SIZE) {
    const values = items.slice(offset, offset + DEFAULT_BATCH_SIZE).map((item) => ({
      id: item.row.id,
      session_id: item.row.session_id,
      time_created: item.row.time_created,
      time_updated: item.row.time_updated,
      data: item.projection,
      cold_ref: hash,
      cold_key: requiredPackKey(packed, item.entry.key),
    }))
    const updated = db
      .insert(MessageTable)
      .values(values)
      .onConflictDoUpdate({
        target: MessageTable.id,
        set: {
          data: sql`excluded.data`,
          cold_ref: sql`excluded.cold_ref`,
          cold_key: sql`excluded.cold_key`,
          time_updated: sql`excluded.time_updated`,
        },
      })
      .returning({ id: MessageTable.id })
      .all()
    if (updated.length !== values.length)
      throw new CorruptionError({ message: "Message pack assignment is incomplete", hash })
  }
}

function assignPartPack(db: TxOrDb, items: PartPackItem[], packed: ReturnType<typeof retainPackPayload>) {
  const hash = packed.hash
  // 一个 chunk 使用批量 upsert，避免每个 Part 各执行 UPDATE 导致 SQLite writer 往返成为瓶颈。
  // 2000 行与公共 batch 上限一致，既降低 statement 次数也不超过当前 SQLite variable 限制。
  for (let offset = 0; offset < items.length; offset += DEFAULT_BATCH_SIZE) {
    // 原始 timestamps 随 values 回写，maintenance 不能改变 Session 活跃度或 Part chronology。
    const values = items.slice(offset, offset + DEFAULT_BATCH_SIZE).map((item) => ({
      id: item.row.id,
      message_id: item.row.message_id,
      session_id: item.row.session_id,
      time_created: item.row.time_created,
      time_updated: item.row.time_updated,
      data: item.projection,
      cold_ref: hash,
      // 每个 owner 保留自己的 key；entry 去重不能丢失一对一恢复定位。
      cold_key: requiredPackKey(packed, item.entry.key),
      // 非 Tool/Step 的 stats 必须是 NULL，不能沿用上一轮对象中的派生值。
      cold_stats: compactPartStats(item.stats),
    }))
    // data、ref、key、stats 在同一 statement 切换，任何半状态都属于 corruption。
    // excluded 值只来自已经验证的 extraction projection，不接受任意 storage skeleton。
    const updated = db
      .insert(PartTable)
      .values(values)
      .onConflictDoUpdate({
        target: PartTable.id,
        set: {
          data: sql`excluded.data`,
          cold_ref: sql`excluded.cold_ref`,
          cold_key: sql`excluded.cold_key`,
          cold_stats: sql`excluded.cold_stats`,
          time_updated: sql`excluded.time_updated`,
        },
      })
      .returning({ id: PartTable.id })
      .all()
    // payload ref 已由 caller 预先 retain，只有完整 assignment 后才能递减旧引用。
    // returning 缺一行会回滚 immediate transaction，不能留下已 retain 却未归属的 payload。
    if (updated.length !== values.length)
      throw new CorruptionError({ message: "Part pack assignment is incomplete", hash })
  }
}

type NativePackItem = {
  row: typeof SessionMessageTable.$inferSelect; projection: (typeof SessionMessageTable.$inferSelect)["data"]
  entry: PackEntry; stats: SessionMessageColdStats | null; oldRef: string | null
}

function assignSessionMessagePack(db: TxOrDb, items: NativePackItem[], packed: ReturnType<typeof retainPackPayload>) {
  const updated = db.insert(SessionMessageTable).values(items.map(item => ({ ...item.row, data: item.projection,
    cold_ref: packed.hash, cold_key: requiredPackKey(packed, item.entry.key), cold_stats: item.stats })))
    .onConflictDoUpdate({ target: SessionMessageTable.id, set: { data: sql`excluded.data`, cold_ref: sql`excluded.cold_ref`,
      cold_key: sql`excluded.cold_key`, cold_stats: sql`excluded.cold_stats`, time_updated: sql`excluded.time_updated` } })
    .returning({ id: SessionMessageTable.id }).all()
  if (updated.length !== items.length) throw new CorruptionError({ message: "Native pack assignment is incomplete", hash: packed.hash })
}

export function inspectSessionMessageRows(db: TxOrDb, rows: (typeof SessionMessageTable.$inferSelect)[]) {
  const legacy = rows.flatMap(row => row.cold_ref && !row.cold_key ? [row.cold_ref] : [])
  const values = decodedBatch(db, legacy, "session_message")
  const hashes = [...new Set(rows.flatMap(row => row.cold_ref && row.cold_key ? [row.cold_ref] : []))]
  requireReferenceMetadata(db, hashes, "session-message-pack")
  const packs = new Map(hashes.map(hash => [hash, decodePack(db, hash, "session_message")] as const))
  return rows.map(row => {
    if (!row.cold_ref) {
      if (row.cold_key || row.cold_stats !== null) throw new CorruptionError({ message: "Hot Native message has cold pointers" })
      return row
    }
    if (!row.cold_key) {
      if (row.cold_stats !== null) throw new CorruptionError({ message: "Legacy Native message has cold Stats", hash: row.cold_ref })
      return { ...row, data: restoreSessionMessage(row, requiredEnvelope(values, row.cold_ref)) }
    }
    const fields = packs.get(row.cold_ref)?.get(row.cold_key.toString("hex"))
    if (!fields) throw new CorruptionError({ message: "Native message key is missing from pack", hash: row.cold_ref })
    const data = restoreSessionMessage(row, { version: 1, owner: "session_message", fields })
    if (canonical(parseSessionMessageStats(row.cold_stats, row.cold_ref)) !== canonical(projectSessionMessageStats({ ...row, data })))
      throw new CorruptionError({ message: "Native cold Stats do not match the payload", hash: row.cold_ref })
    return { ...row, data }
  })
}

export function inspectSessionMessageStats(db: TxOrDb, rows: (typeof SessionMessageTable.$inferSelect)[]) {
  const legacy = new Map(inspectSessionMessageRows(db, rows.filter(row => row.cold_ref && !row.cold_key)).map(row => [row.id, row]))
  requireReferenceMetadata(db, rows.flatMap(row => row.cold_ref && row.cold_key ? [row.cold_ref] : []), "session-message-pack")
  return rows.map(row => {
    if (!row.cold_ref) {
      if (row.cold_key || row.cold_stats !== null) throw new CorruptionError({ message: "Hot Native Stats has cold pointers" })
      return projectSessionMessageStats(row)
    }
    if (row.cold_key) return parseSessionMessageStats(row.cold_stats, row.cold_ref)
    const restored = legacy.get(row.id)
    if (!restored) throw new CorruptionError({ message: "Legacy Native Stats owner is missing", hash: row.cold_ref })
    return projectSessionMessageStats(restored)
  })
}

function thawSessionMessageBatch(db: TxOrDb, rows: (typeof SessionMessageTable.$inferSelect)[], now: number) {
  const cold = rows.filter((row): row is typeof row & { cold_ref: string } => row.cold_ref !== null)
  const restored = inspectSessionMessageRows(db, rows).map(row => ({ ...row, cold_ref: null, cold_key: null, cold_stats: null }))
  if (cold.length > 0) {
    db.insert(SessionMessageTable).values(restored.filter((_row, index) => Boolean(rows[index]?.cold_ref)))
      .onConflictDoUpdate({ target: SessionMessageTable.id,
        set: { data: sql`excluded.data`, cold_ref: null, cold_key: null, cold_stats: null, time_updated: sql`excluded.time_updated` } }).run()
    decrementReferences(db, cold.map(row => row.cold_ref), now)
  }
  return restored
}

export function thawSessionMessageRowsInTransaction(db: TxOrDb, rows: (typeof SessionMessageTable.$inferSelect)[]) {
  if (!rows.some(row => row.cold_ref)) return inspectSessionMessageRows(db, rows)
  const current = rows.map(input => {
    if (!input.cold_ref) return input
    const row = db.select().from(SessionMessageTable).where(and(eq(SessionMessageTable.id, input.id), eq(SessionMessageTable.session_id, input.session_id))).get()
    if (!row) throw new CorruptionError({ message: `Native message disappeared during thaw: ${input.id}` })
    return row
  })
  return thawSessionMessageBatch(db, current, Date.now())
}

// 普通读取仍同连接inspect；只有runner明确选中的execution窗口才持久预热。
export function readSessionMessageRows(db: Database.Interface["db"], rows: (typeof SessionMessageTable.$inferSelect)[], messageProjection?: "viewer" | "execution") {
  const selected = messageProjection === "viewer" ? rows.filter(row => {
    const data: unknown = row.data
    return row.type !== "user" || !row.cold_ref || !isRecord(data) || data.text === "" || Array.isArray(data.files) && data.files.some(file => isRecord(file) && file.uri === "")
  }) : rows
  const restored = messageProjection !== "execution" || !selected.some(row => row.cold_ref)
    ? Database.withSync({ db, sync: db.sync }, sync => inspectSessionMessageRows(sync, selected))
    : Database.withSync({ db, sync: db.sync }, sync => sync.transaction(tx => thawSessionMessageRowsInTransaction(tx, selected), { behavior: "immediate" }))
  if (messageProjection !== "viewer") return restored
  return restored.pipe(Effect.map(items => {
    const byID = new Map(rows.map(row => [row.id, row]))
    for (const row of items) byID.set(row.id, row)
    return [...byID.values()]
  }))
}

function nativeV2Value(db: TxOrDb, row: typeof SessionMessageTable.$inferSelect): NativePackItem | undefined {
  const full = inspectSessionMessageRows(db, [row])[0]
  const value = extractSessionMessage(db, full)
  if (!value) return
  return { row, projection: value.projection, entry: { key: value.key, fields: value.fields }, stats: projectSessionMessageStats(full), oldRef: row.cold_ref }
}

function freezeSessionMessageBatch(db: TxOrDb, rows: (typeof SessionMessageTable.$inferSelect)[], input: { now: number; eligibilityState(sessionID: SessionID): ReturnType<typeof eligibility> }) {
  const prepared = rows.flatMap(row => {
    const value = nativeV2Value(db, row)
    return value && (row.cold_key || eligibleSessionMessage(input.eligibilityState(row.session_id), row.seq)) ? [value] : []
  })
  const groups = new Map<SessionID, NativePackItem[]>()
  for (const item of prepared) {
    const group = groups.get(item.row.session_id)
    if (group) group.push(item)
    else groups.set(item.row.session_id, [item])
  }
  for (const items of groups.values()) for (const chunk of splitPacks("session_message", items)) {
    const packed = retainPackPayload(db, "session_message", chunk.map(item => item.entry), input.now)
    const added = chunk.filter(item => item.oldRef !== packed.hash).length
    if (added) retainPackedReference(db, packed.hash, "session_message", input.now, added)
    assignSessionMessagePack(db, chunk, packed)
    decrementReferences(db, chunk.flatMap(item => item.oldRef && item.oldRef !== packed.hash ? [item.oldRef] : []), input.now)
  }
}

function prepareFreezeBatch(
  db: TxOrDb,
  request: { sessionID?: SessionID; batchSize: number; olderThanMs: number },
  cursor: { owner: OwnerKind | "session-summary"; lastID: string },
) {
  if (cursor.owner === "session-summary") throw new ValidationError({ message: "Invalid freeze cursor" })
  // 只读事务固定 owner 与资格快照；编码交给线程后释放 SQLite 读锁。
  return db.transaction(
    (db) => {
      const admission = batchEligibility(db, Date.now(), request.olderThanMs)
      // v1 包可被同批多个 owner 引用，读取快照内复用其已验证的 envelope。
      const cache = new Map<string, Envelope>()
      if (cursor.owner === "session_message") {
        const rows = nextSessionMessageRows(db, request, cursor.lastID, false, request.batchSize)
        const groups = new Map<SessionID, NativePackItem[]>()
        for (const row of rows) {
          const value = nativeV2Value(db, row)
          if (!value || !eligibleSessionMessage(admission(row.session_id), row.seq)) continue
          const group = groups.get(row.session_id)
          if (group) group.push(value)
          else groups.set(row.session_id, [value])
        }
        // 与两类旧owner相同：只读快照后释放预约，编码不能阻塞SQLite写入。
        return { cursor: { owner: "session_message" as const, lastID: rows.at(-1)?.id ?? cursor.lastID },
          processed: rows.length, olderThanMs: request.olderThanMs,
          chunks: [...groups.values()].flatMap(items => splitPacks("session_message", items).map(items => ({ owner: "session_message" as const, items }))) }
      }
      if (cursor.owner === "message") {
        const rows = nextMessageRows(db, request, cursor.lastID, false, request.batchSize)
        // 按 Session 组织首次包，继续沿用显式冻结的分组边界。
        const groups = new Map<SessionID, MessagePackItem[]>()
        for (const row of rows) {
          const value = messageV2Value(db, row, cache)
          if (!value || !eligible(admission(row.session_id), row.id)) continue
          const group = groups.get(row.session_id)
          if (group) group.push(value)
          else groups.set(row.session_id, [value])
        }
        return {
          cursor: { owner: "message" as const, lastID: rows.at(-1)?.id ?? cursor.lastID },
          // 计数包含已检查但没有可抽取字段的行，游标仍需跨过它们。
          processed: rows.length,
          olderThanMs: request.olderThanMs,
          chunks: [...groups.values()].flatMap((items) =>
            splitPacks("message", items).map((items) => ({ owner: "message" as const, items })),
          ),
        }
      }
      const rows = nextPartRows(db, request, cursor.lastID, false, request.batchSize)
      const groups = new Map<SessionID, PartPackItem[]>()
      for (const row of rows) {
        const value = partV2Value(db, row, cache)
        if (!value || !eligible(admission(row.session_id), row.message_id)) continue
        const group = groups.get(row.session_id)
        if (group) group.push(value)
        else groups.set(row.session_id, [value])
      }
      return {
        cursor: { owner: "part" as const, lastID: rows.at(-1)?.id ?? cursor.lastID },
        // 空 chunks 仍可能检查过候选，扫描量与真正冻结数量分开报告。
        processed: rows.length,
        olderThanMs: request.olderThanMs,
        chunks: [...groups.values()].flatMap((items) =>
          splitPacks("part", items).map((items) => ({ owner: "part" as const, items })),
        ),
      }
    },
    { behavior: "deferred" },
  )
}

function commitFreezeBatch(db: TxOrDb, prepared: ReturnType<typeof prepareFreezeBatch>, packs: PackedChunk[]) {
  // 空扫描才结束当前 owner 阶段，全部候选暂时不合格时仍需推进游标。
  if (!prepared.processed) return { empty: true as const }
  return db.transaction(
    (db) => {
      const now = Date.now()
      const admission = batchEligibility(db, now, prepared.olderThanMs)
      // 编码时释放了读锁，下面用新事务逐块重验资格与行快照。
      let frozen = 0
      let rawBytes = 0
      let compressedBytes = 0
      for (const [index, chunk] of prepared.chunks.entries()) {
        // 批量重读能发现删除；数量不一致会使整块失效，而不是重建已删除 owner。
        const current =
          chunk.owner === "session_message" ? db.select().from(SessionMessageTable).where(inArray(SessionMessageTable.id, chunk.items.map(item => item.row.id))).all()
          : chunk.owner === "message"
            ? db
                .select()
                .from(MessageTable)
                .where(
                  inArray(
                    MessageTable.id,
                    chunk.items.map((item) => item.row.id),
                  ),
                )
                .all()
            : db
                .select()
                .from(Archive.physicalParts)
                .where(
                  inArray(
                    PartTable.id,
                    chunk.items.map((item) => item.row.id),
                  ),
                )
                .all()
        // 完整行快照覆盖同毫秒更新；资格在写事务中重算，以当前 Session 活跃度为准。
        const snapshots = new Map(chunk.items.map((item) => [String(item.row.id), JSON.stringify(item.row)]))
        // 按 ID 比较完整行，SQL 返回顺序与读取阶段无须相同。
        const live =
          current.length === chunk.items.length &&
          current.every(
            (row) =>
              snapshots.get(row.id) === JSON.stringify(row) &&
              ("seq" in row ? eligibleSessionMessage(admission(row.session_id), row.seq) : eligible(admission(row.session_id), "message_id" in row ? row.message_id : row.id)),
          )
        if (!live) continue
        // 先确认整个 chunk，再落包和引用；被更新或删除的 owner 留待下一次显式维护。
        const encoded = packs[index]
        // Promise.all 保持输入次序，编码完成先后不会错配 chunk 与 slot。
        const packed = insertPackedBytes(
          db,
          chunk.owner,
          {
            ...encoded,
            keys: new Map(encoded.slots.map(([key, slot]) => [key, Buffer.from(slot, "hex")])),
          },
          now,
        )
        // 引用按 owner 计数，块内相同字段去重后依然可以有多个引用者。
        retainPackedReference(db, packed.hash, chunk.owner, now, chunk.items.length)
        if (chunk.owner === "message") assignMessagePack(db, chunk.items, packed)
        else if (chunk.owner === "part") assignPartPack(db, chunk.items, packed)
        else assignSessionMessagePack(db, chunk.items, packed)
        // v1 升级仍有旧引用；所有新位置落盘后才释放这些引用。
        decrementReferences(
          db,
          chunk.items.flatMap((item) => (item.oldRef ? [item.oldRef] : [])),
          now,
        )
        frozen += chunk.items.length
        // 包字节只累计一次，不能随共享 owner 数重复累计。
        rawBytes += packed.rawBytes
        compressedBytes += packed.compressedBytes
      }
      return {
        empty: false as const,
        cursor: prepared.cursor,
        processed: prepared.processed,
        // 并发变化导致的保留行计入 skipped，当前任务继续从已检查范围之后推进。
        skipped: prepared.processed - frozen,
        rawBytes,
        compressedBytes,
      }
    },
    { behavior: "immediate" },
  )
}

// release 的调用前提是当前 owner 已在同一事务清除 cold_ref，所以 remaining 是“其他 owner”的真实数量。
// ref_count 必须恰好等于 remaining+1；偏大或偏小都代表外部破坏，不能在正常删除中自动修正。
// 最后一个 owner 删除 payload，否则只把计数设置为反算值；该语义保护 fork 父子独立 thaw/delete。
export function release(db: TxOrDb, hash: string) {
  const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).get()
  if (!payload) throw new CorruptionError({ message: "Cold reference points to a missing payload", hash })
  const remaining = ownerCount(db, hash)
  // caller 必须先清除当前 owner 引用；因此旧 ref_count 应精确等于 remaining + 1。
  // 不匹配时 rollback 比“修正后继续”更安全，verify 才是外部不一致的唯一修复 owner。
  if (payload.ref_count !== remaining + 1) {
    throw new CorruptionError({ message: "Cold payload reference count is inconsistent", hash })
  }
  if (remaining === 0) {
    db.delete(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).run()
    return
  }
  db.update(ColdStorageTable)
    .set({ ref_count: remaining, time_updated: Date.now() })
    .where(eq(ColdStorageTable.hash, hash))
    .run()
}

// decode 是所有恢复路径的唯一 codec/integrity gate，调用方不能直接读取 payload 并自行 JSON.parse。
// compressed size、zstd frame、raw size、SHA-256 和 envelope 结构会依次验证，失败不返回 projection。
// owner kind 参与 digest 和 envelope，双重阻止 Message payload 被误用于 Part 或反向恢复。
export function decode(db: TxOrDb, hash: string, owner: OwnerKind) {
  const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).get()
  if (!payload) throw new CorruptionError({ message: "Cold reference points to a missing payload", hash })
  // 成功 decode 尚未合并 owner；restore 和 owner UPDATE 完成后才能 release 引用。
  return decodeEnvelopePayload(owner, payload)
}

// decodePack 是 v2 owner 的唯一 pack integrity gate；解压后同时验证 pack hash、entry key 和 key 顺序。
// 调用方只能拿到经验证的 entry map，不能把任意 JSON 当作 projection 成功返回。
export function decodePack(db: TxOrDb, hash: string, owner: OwnerKind) {
  const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).get()
  if (!payload) throw new CorruptionError({ message: "Cold pack reference points to a missing payload", hash })
  return decodePayload(owner, payload)
}

function requiredPackKey(packed: { hash: string; keys: Map<string, Buffer> }, key: Buffer) {
  // assignment 查的是完整内容身份，返回的短 slot 只负责定位。
  // 缺失映射应回滚本批，不能写入一个指向其他 entry 的默认序号。
  const value = packed.keys.get(key.toString("hex"))
  if (!value) throw new CorruptionError({ message: "Pack assignment entry is missing", hash: packed.hash })
  return value
}

// 单项冻结先形成内容地址，与 worker 产物共用存储核验和引用合同。
function retainPackPayload(db: TxOrDb, owner: OwnerKind, entries: PackEntry[], now: number) {
  return insertPackedBytes(db, owner, packEnvelope(owner, entries), now)
}

// 内容地址冲突必须验证 canonical 字节而不是信任 digest 相等；两条写入路径（在线 retain / 并行 repack 提交）共用同一复核。
function verifyExistingPackBytes(db: TxOrDb, owner: OwnerKind, hash: string, raw: Uint8Array) {
  const restored = decodePack(db, hash, owner)
  const restoredValue = packEnvelope(
    owner,
    [...restored.values()].map((fields) => ({ key: entryKey(owner, fields), fields })),
  )
  if (!restoredValue.raw.equals(raw)) {
    throw new CorruptionError({ message: "Cold pack hash collides with different canonical bytes", hash })
  }
}

// Pack ref_count 按 owner 增量而不是按 unique key 增量；相同 entry 被两个 Message 使用时仍需两个生命周期引用。
function retainPackedReference(db: TxOrDb, hash: string, owner: OwnerKind, now: number, count = 1) {
  // 引用门禁只需 kind/count；大 payload 留给唯一 decoder 校验，避免主线程重复搬运 BLOB。
  const payload = db
    .select({ kind: ColdStorageTable.kind, ref_count: ColdStorageTable.ref_count })
    .from(ColdStorageTable)
    .where(eq(ColdStorageTable.hash, hash))
    .get()
  if (!payload || payload.kind !== packKind(owner)) {
    throw new CorruptionError({ message: "Cold pack reference points to an invalid payload", hash })
  }
  if (payload.ref_count !== ownerCount(db, hash)) {
    throw new CorruptionError({ message: "Cold pack reference count is inconsistent", hash })
  }
  // DB 中三类 owner 是 refcount 权威，进程 cache 或 unique entry 数量都不能替代它。
  db.update(ColdStorageTable)
    .set({ ref_count: sql`${ColdStorageTable.ref_count} + ${count}`, time_updated: now })
    .where(eq(ColdStorageTable.hash, hash))
    .run()
}

// SummaryCache 的 inspect 只解码 aggregate，不修改 Session ref/cursor 或任何 payload ref_count。
// 该路径只恢复 Session aggregate；Message/Part 仍由对应 owner decoder 恢复。
export function decodeSummary(db: TxOrDb, hash: string) {
  const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).get()
  if (!payload) throw new CorruptionError({ message: "Session summary reference points to a missing payload", hash })
  if (payload.kind !== "session-summary") {
    throw new CorruptionError({ message: "Session summary payload kind or codec is invalid", hash })
  }
  const value = parseSummaryEnvelope(checkedRaw("session-summary", payload), hash)
  // 完整读取和显式 verify 同时核对派生统计，不能让合法外形掩盖数值漂移。
  if (payload.summary_stats != null &&
    (!isSummaryPayload(payload.summary_stats) || canonical(summaryStats(value)) !== canonical(payload.summary_stats))) {
    throw new CorruptionError({ message: "Session summary statistics do not match payload", hash })
  }
  return value
}

// Summary payload 与 Message/Part 共用 same-table 内容地址和 zstd frame，但 ref owner 是 Session。
// 新 payload 先以零引用插入；SummaryCache 完成 Session CAS 后才调用 retainSummaryReference 增加真实 owner。
export function retainSummaryPayload(db: TxOrDb, diffs: SummaryPayload, now: number) {
  const value = summaryEnvelope(diffs)
  const existing = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, value.hash)).get()
  if (existing) {
    if (
      existing.kind !== "session-summary" ||
      existing.raw_bytes !== value.raw.byteLength ||
      existing.compressed_bytes !== existing.payload.byteLength ||
      existing.ref_count !== ownerCount(db, value.hash)
    ) {
      throw new CorruptionError({ message: "Existing session summary metadata is inconsistent", hash: value.hash })
    }
    const restored = decodeSummary(db, value.hash)
    if (!Buffer.from(canonical(summaryEnvelope(restored).value)).equals(value.raw)) {
      throw new CorruptionError({
        message: "Session summary hash collides with different canonical bytes",
        hash: value.hash,
      })
    }
    return { hash: value.hash, compressedBytes: existing.compressed_bytes }
  }

  const payload = compress(value.raw)
  db.insert(ColdStorageTable)
    .values({
      hash: value.hash,
      kind: "session-summary",
      codec: "zstd",
      payload,
      // 与正文同次入库，使新归档的首次统计读取也不需要解压。
      summary_stats: summaryStats(diffs),
      raw_bytes: value.raw.byteLength,
      compressed_bytes: payload.byteLength,
      ref_count: 0,
      time_created: now,
      time_updated: now,
    })
    .run()
  return { hash: value.hash, compressedBytes: payload.byteLength }
}

// SummaryCache 在 CAS 写入 Session 前调用 retain；ref_count 旧值必须等于真实 owner 数，禁止修正后继续。
export function retainSummaryReference(db: TxOrDb, hash: string, now: number) {
  const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).get()
  if (!payload || payload.kind !== "session-summary") {
    throw new CorruptionError({ message: "Session summary reference points to an invalid payload", hash })
  }
  if (payload.ref_count !== ownerCount(db, hash)) {
    throw new CorruptionError({ message: "Session summary reference count is inconsistent", hash })
  }
  db.update(ColdStorageTable)
    .set({ ref_count: sql`${ColdStorageTable.ref_count} + 1`, time_updated: now })
    .where(eq(ColdStorageTable.hash, hash))
    .run()
}

// 调用方必须先在同一事务清除 Session.summary_ref；release 会用其余真实 Session/Message/Part owner 反算计数。
export function releaseSummaryReference(db: TxOrDb, hash: string) {
  release(db, hash)
}

// 读取不解冻正文；statsOnly 消费同行投影，完整恢复仍交给 decodeSummary。
export function inspectSummary(db: TxOrDb, hash: string, statsOnly = false) {
  requireReferenceMetadata(db, [hash], "session-summary")
  if (!statsOnly) return decodeSummary(db, hash)
  // 统计端点只取小投影，BLOB 不进入 SQLite 返回值或 JS 堆。
  const stored = db.select({ stats: ColdStorageTable.summary_stats }).from(ColdStorageTable)
    .where(eq(ColdStorageTable.hash, hash)).get()?.stats
  if (stored != null) {
    if (!isSummaryPayload(stored)) throw new CorruptionError({ message: "Session summary statistics are invalid", hash })
    return stored
  }
  // 仅旧数据库缺少投影时完整验证一次；保留地址、引用计数和活动时间，不再重复恢复旧 patch。
  const stats = summaryStats(decodeSummary(db, hash))
  db.update(ColdStorageTable).set({ summary_stats: stats, time_updated: ColdStorageTable.time_updated })
    .where(eq(ColdStorageTable.hash, hash)).run()
  return stats
}

function expandSummaryReference(db: TxOrDb, sessionID: SessionID, hash: string) {
  // expand 只热存不可从 Tool rows 重建的 opaque seed；delta 在下一次读取时按当前可见历史重新生成。
  // payload 必须在清 ref 前完成 codec/hash/schema 校验，损坏时原 owner 保持不变并让整个事务失败。
  // initialized 保持 true，明确禁止展开后重新读取可能已被用户清理或替换的 legacy mirror。
  const payload = decodeSummary(db, hash)
  // ref/cursor/seed 更新与最后 owner release 位于同一事务，崩溃不能留下已释放 payload 的热指针。
  const updated = db
    .update(SessionTable)
    .set({
      summary_ref: null,
      summary_cursor: null,
      summary_initialized: true,
      summary_init_dirty: false,
      summary_seed: payload.seed
        ? { cursor: payload.seed.cursor, diffs: payload.seed.diffs.map((item) => ({ ...item })) }
        : null,
      time_updated: SessionTable.time_updated,
    })
    .where(and(eq(SessionTable.id, sessionID), eq(SessionTable.summary_ref, hash)))
    .returning({ id: SessionTable.id })
    .get()
  if (!updated) throw new CorruptionError({ message: `Session summary changed during expand: ${sessionID}`, hash })
  releaseSummaryReference(db, hash)
}

// freeze 是单 owner 事务内核，供公开 freezeOwner 使用；批量 maintenance 复用相同 extraction/eligibility 规则。
// extraction 白名单先执行，只有真正候选才查询 session age/compaction boundary。
// owner update 以 cold_ref IS NULL 保护状态，若同事务外的预期被破坏则 hard-fail 而不是覆盖。
// payload 初始零引用，owner projection 写入后原子加一；任何异常都由 immediate transaction 回滚。
function freeze(
  db: TxOrDb,
  input: Owner & {
    now: number
    olderThanMs: number
    eligibilityState?: ReturnType<typeof eligibility> | (() => ReturnType<typeof eligibility>)
  },
): FreezeResult {
  if (input.type === "session_message") {
    const row = db.select().from(SessionMessageTable).where(eq(SessionMessageTable.id, input.id)).get()
    if (!row) return { type: "skipped", reason: "missing" }
    if (row.cold_key) return { type: "skipped", reason: "already-cold" }
    if (!nativeV2Value(db, row)) return { type: "skipped", reason: "no-fields" }
    if (!eligibleSessionMessage(eligibility(db, row.session_id, input.now, input.olderThanMs), row.seq)) return { type: "skipped", reason: "ineligible" }
    const existing = db.select().from(SessionMessageTable).where(and(eq(SessionMessageTable.session_id, row.session_id), isNotNull(SessionMessageTable.cold_key))).all()
    freezeSessionMessageBatch(db, [...existing.filter(item => item.id !== row.id), row], { now: input.now, eligibilityState: sessionID => eligibility(db, sessionID, input.now, input.olderThanMs) })
    const ref = db.select({ ref: SessionMessageTable.cold_ref }).from(SessionMessageTable).where(eq(SessionMessageTable.id, row.id)).get()?.ref
    if (!ref) throw new CorruptionError({ message: "Native pack target is missing" })
    const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, ref)).get()
    if (!payload) throw new CorruptionError({ message: "Native pack disappeared after assignment", hash: ref })
    return { type: "frozen", hash: ref, rawBytes: payload.raw_bytes, compressedBytes: payload.compressed_bytes }
  }
  if (input.type === "message") {
    const row = db.select().from(MessageTable).where(eq(MessageTable.id, input.id)).get()
    if (!row) return { type: "skipped", reason: "missing" }
    if (row.cold_key) return { type: "skipped", reason: "already-cold" }
    const source = row.cold_ref ? restoreMessage(row.data, decode(db, row.cold_ref, "message"), row.cold_ref) : row.data
    const value = extractMessageV2(source)
    if (!value) return { type: "skipped", reason: "no-fields" }
    const state =
      typeof input.eligibilityState === "function"
        ? input.eligibilityState()
        : (input.eligibilityState ?? eligibility(db, row.session_id, input.now, input.olderThanMs))
    if (!eligible(state, row.id)) return { type: "skipped", reason: "ineligible" }
    return freezeMessagePacked(db, row, input.now)
  }

  const row = db.select().from(Archive.physicalParts).where(eq(PartTable.id, input.id)).get()
  if (!row) return { type: "skipped", reason: "missing" }
  if (row.cold_key) return { type: "skipped", reason: "already-cold" }
  const source = row.cold_ref ? restorePart(row.data, decode(db, row.cold_ref, "part"), row.cold_ref) : row.data
  const value = extractPartV2(db, source, row.session_id)
  if (!value) return { type: "skipped", reason: "no-fields" }
  const state =
    typeof input.eligibilityState === "function"
      ? input.eligibilityState()
      : (input.eligibilityState ?? eligibility(db, row.session_id, input.now, input.olderThanMs))
  if (!eligible(state, row.message_id)) return { type: "skipped", reason: "ineligible" }
  return freezePartPacked(db, row, input.now)
}

// 公开 freezeOwner 是测试、精确 session 操作和未来内部调用的最小 seam，不暴露 codec 或 projection 细节。
// olderThanMs 可由已规范化 maintenance request 传入，缺省 root 7 天；subagent 仍用固定 24h last-message。
// 返回 skipped reason 便于 task 计数，但不会把 ineligible/no-fields 当作错误或改写 owner。
export function freezeOwner(db: TxOrDb, input: Owner & { now?: number; olderThanMs?: number }): FreezeResult {
  const now = input.now ?? Date.now()
  return db.transaction((db) => freeze(db, { ...input, now, olderThanMs: input.olderThanMs ?? SEVEN_DAYS_MS }), {
    behavior: "immediate",
  })
}

// 显式解冻在同一事务内恢复、回填并释放引用，返回值沿用输入顺序。
export function thawMessageRows(db: TxOrDb, rows: (typeof MessageTable.$inferSelect)[]) {
  if (!rows.some((row) => row.cold_ref)) {
    if (rows.some((row) => row.cold_key))
      throw new CorruptionError({ message: "Message owner has a key without a ref" })
    return rows
  }
  return db.transaction(
    (db) => {
      const current = rows.map((input) => {
        if (input.cold_key && !input.cold_ref)
          throw new CorruptionError({ message: "Message owner has a key without a ref" })
        // 调用者可能持有旧投影，当前事务中的完整行决定实际恢复内容。
        const row = db.select().from(MessageTable).where(eq(MessageTable.id, input.id)).get()
        if (!row) throw new CorruptionError({ message: `Message disappeared during thaw: ${input.id}` })
        return row
      })
      // inspect 已统一版本、定位键和引用校验；解冻只增加持久回填步骤。
      const restored = inspectMessageRows(db, current).map((row) => {
        if (!row.cold_ref) return row
        db.update(MessageTable)
          .set({ data: row.data, cold_ref: null, cold_key: null, time_updated: row.time_updated })
          .where(and(eq(MessageTable.id, row.id), eq(MessageTable.cold_ref, row.cold_ref)))
          .run()
        return { ...row, cold_ref: null, cold_key: null }
      })
      // 所有 owner 完成回填后统一释放，fork 的兄弟引用继续保留。
      decrementReferences(
        db,
        current.flatMap((row) => (row.cold_ref ? [row.cold_ref] : [])),
        Date.now(),
      )
      return restored
    },
    { behavior: "immediate" },
  )
}

// Part 解冻在清除统计投影前，以恢复后的完整值验证统计一致性。
export function thawPartRows(db: TxOrDb, input: (typeof PartTable.$inferSelect)[] | { cold: PartID[] }) {
  return db.transaction(
    (db) => {
      const warm = !Array.isArray(input)
      const ids = warm ? input.cold : input.map(row => row.id)
      Archive.promote(db, ids, { cold: warm })
      if (!warm && !input.some(row => row.cold_ref)) return inspectPartRows(db, input)
      // 输入可能来自过期查询；事务内按 ID 重读才是选择当前 decoder 的事实。
      const stored = db.select().from(physicalParts).where(and(sql`part.id in ${memberList(ids)}`, warm ? isNotNull(PartTable.cold_ref) : undefined)).all()
      const byID = new Map(stored.map(row => [row.id, row]))
      const current = warm ? stored : input.map((input) => {
        if (input.cold_key && !input.cold_ref)
          throw new CorruptionError({ message: "Part owner has a key without a ref" })
        const row = byID.get(input.id)
        if (!row) throw new CorruptionError({ message: `Part disappeared during thaw: ${input.id}` })
        return row
      })
      const restored = inspectPartRows(db, current).map((row) => {
        if (!row.cold_ref) return row
        // packed owner 具有同行统计；v1 的兼容恢复继续使用原有字段合同。
        if (row.cold_key) requirePartStats(row, projectPartStats(row.data))
        db.update(PartTable)
          .set({ data: row.data, cold_ref: null, cold_key: null, cold_stats: null, time_updated: row.time_updated })
          .where(and(eq(PartTable.id, row.id), eq(PartTable.cold_ref, row.cold_ref)))
          .run()
        return { ...row, cold_ref: null, cold_key: null, cold_stats: null }
      })
      // 引用释放与完整 data 回填共用事务，任何统计错误都会回滚整个范围。
      decrementReferences(
        db,
        current.flatMap((row) => (row.cold_ref ? [row.cold_ref] : [])),
        Date.now(),
      )
      return restored
    },
    { behavior: "immediate" },
  )
}

type DecodedPackMap = ReadonlyMap<string, ReadonlyMap<string, Record<string, Json>>>

function restoreInspectedMessageRows(
  rows: (typeof MessageTable.$inferSelect)[],
  legacy: ReadonlyMap<string, Envelope>,
  packs: DecodedPackMap,
) {
  return rows.map((row) => {
    if (!row.cold_ref) {
      if (row.cold_key) throw new CorruptionError({ message: "Message key has no pack" })
      return row
    }
    if (!row.cold_key)
      return { ...row, data: restoreMessage(row.data, requiredEnvelope(legacy, row.cold_ref), row.cold_ref) }
    const fields = packs.get(row.cold_ref)?.get(row.cold_key.toString("hex"))
    if (!fields) throw new CorruptionError({ message: "Message inspect entry is missing", hash: row.cold_ref })
    return { ...row, data: restorePackedMessage(row.data, fields, row.cold_ref) }
  })
}

function restoreInspectedPartRows(
  rows: (typeof PartTable.$inferSelect)[],
  legacy: ReadonlyMap<string, Envelope>,
  packs: DecodedPackMap,
) {
  return rows.map((row) => {
    if (!row.cold_ref) {
      if (row.cold_key) throw new CorruptionError({ message: "Part owner has a key without a ref" })
      if (row.cold_stats !== null) throw new CorruptionError({ message: "Hot Part has a cold Stats projection" })
      return row
    }
    if (row.cold_key) {
      const fields = packs.get(row.cold_ref)?.get(row.cold_key.toString("hex"))
      if (!fields) throw new CorruptionError({ message: "Part inspect key is missing from pack", hash: row.cold_ref })
      const data = restorePackedPart(row.data, fields, row.cold_ref)
      requirePartStats(row, projectPartStats(data))
      return { ...row, data }
    }
    return {
      ...row,
      data: restorePart(row.data, requiredEnvelope(legacy, row.cold_ref), row.cold_ref),
    }
  })
}

function prepareDecodeJobs(
  db: TxOrDb,
  rows: Array<{ owner: OwnerKind; cold_ref: string | null; cold_key: Uint8Array | null }>,
) {
  const expected = new Map<string, { owner: OwnerKind; kind: StorageKind }>()
  for (const row of rows) {
    if (!row.cold_ref) continue
    const kind = row.cold_key ? packKind(row.owner) : row.owner
    const previous = expected.get(row.cold_ref)
    if (previous && previous.kind !== kind)
      throw new CorruptionError({ message: "Cold payload is shared across incompatible owners", hash: row.cold_ref })
    expected.set(row.cold_ref, { owner: row.owner, kind })
  }
  if (expected.size === 0) return [] as ColdDecodeJob[]
  const hashes = [...expected.keys()]
  const payloads = db.select().from(ColdStorageTable).where(inArray(ColdStorageTable.hash, hashes)).all()
  if (payloads.length !== hashes.length) throw new CorruptionError({ message: "Cold batch contains a missing payload" })
  const counts = ownerCounts(db, hashes)
  return payloads.map((payload) => {
    const metadata = expected.get(payload.hash)
    if (!metadata || payload.kind !== metadata.kind || payload.ref_count !== (counts.get(payload.hash) ?? 0)) {
      throw new CorruptionError({ message: "Cold batch payload metadata is inconsistent", hash: payload.hash })
    }
    // BLOB 在释放数据库预约前复制；后续 thaw/cleanup 不会改变本请求的字节快照。
    return { owner: metadata.owner, payload: { ...payload, payload: new Uint8Array(payload.payload) } }
  })
}

// inspect 为普通读取恢复内存对象，保留 owner cold_ref 和 payload ref_count 不动。
// 它与 thaw 共用完整性门禁，只有持久预热才写回 owner 并释放引用。
export function inspectMessageRows(db: TxOrDb, rows: (typeof MessageTable.$inferSelect)[]) {
  const hashes = [...new Set(rows.flatMap((row) => (row.cold_ref && row.cold_key ? [row.cold_ref] : [])))]
  requireReferenceMetadata(db, hashes, "message-pack")
  const packs = new Map(hashes.map((hash) => [hash, decodePack(db, hash, "message")]))
  const legacy = decodedBatch(db, rows.flatMap((row) => (row.cold_ref && !row.cold_key ? [row.cold_ref] : [])), "message")
  return restoreInspectedMessageRows(rows, legacy, packs)
}

export function inspectPartRows(db: TxOrDb, rows: (typeof PartTable.$inferSelect)[]) {
  const legacy = rows.filter(
    (row): row is typeof row & { cold_ref: string; cold_key: null } => !!row.cold_ref && !row.cold_key,
  )
  const packed = rows.filter(
    (row): row is typeof row & { cold_ref: string; cold_key: Buffer } => !!row.cold_ref && !!row.cold_key,
  )
  const legacyValues = decodedBatch(db, legacy.map((row) => row.cold_ref), "part")
  const packedHashes = [...new Set(packed.map((row) => row.cold_ref))]
  requireReferenceMetadata(db, packedHashes, "part-pack")
  const packs = new Map(packedHashes.map((hash) => [hash, decodePack(db, hash, "part")] as const))
  return restoreInspectedPartRows(rows, legacyValues, packs)
}

export function inspectMessageAndPartRows(
  database: Database.Interface,
  input: {
    messages: (typeof MessageTable.$inferSelect)[]
    partMessages: (typeof MessageTable.$inferSelect)[]
    includeHidden: boolean
    window?: ReadWindow
  },
) {
  return Effect.gen(function* () {
    const snapshot = yield* Database.withSync(database, () => database.sync.transaction((tx) => {
      const ids = input.partMessages.map((row) => row.id)
      const parts: (typeof PartTable.$inferSelect)[] = []
      const archived = visitPartRows(tx, { messageIDs: ids }, rows => rows.forEach(row => parts.push(row)), input.window)
      // 热行沿复合索引有序返回，仅追加了归档块才需合并排序。
      if (archived) parts.sort((a, b) =>
        Buffer.compare(Buffer.from(a.message_id), Buffer.from(b.message_id)) ||
        Buffer.compare(Buffer.from(a.id), Buffer.from(b.id)))
      const visible = input.includeHidden ? parts : parts.filter((row) => !row.data.hidden)
      const messages = input.messages.map((row) => ({ ...row, cold_key: row.cold_key ? Buffer.from(row.cold_key) : null }))
      const jobs = prepareDecodeJobs(tx, [
        ...messages.map((row) => ({ owner: "message" as const, cold_ref: row.cold_ref, cold_key: row.cold_key })),
        ...visible.map((row) => ({ owner: "part" as const, cold_ref: row.cold_ref, cold_key: row.cold_key })),
      ])
      return { messages, parts: visible, jobs }
    }, { behavior: "deferred" }))
    // 热消息无解码任务，保持同步清理路径；同栈中断的 finalizer 不能为一个空结果挂起。
    const decoded = yield* decodePage(snapshot.jobs, input.window)
    const messageLegacy = new Map<string, Envelope>()
    const partLegacy = new Map<string, Envelope>()
    const messagePacks = new Map<string, Map<string, Record<string, Json>>>()
    const partPacks = new Map<string, Map<string, Record<string, Json>>>()
    for (const result of decoded) {
      const legacy = result.owner === "message" ? messageLegacy : partLegacy
      const packs = result.owner === "message" ? messagePacks : partPacks
      if (result.envelope) legacy.set(result.hash, result.envelope)
      if (result.entries) packs.set(result.hash, new Map(result.entries))
    }
    return {
      messages: restoreInspectedMessageRows(snapshot.messages, messageLegacy, messagePacks),
      parts: restoreInspectedPartRows(snapshot.parts, partLegacy, partPacks),
    }
  })
}

// thawOwner 提供显式单 owner 展开，并用返回 boolean 区分 missing/hot 与实际发生的持久 thaw。
// 它仍委托批量 row seam，不复制 decode、restore 或 refcount 规则。
// 该 API 不接受“只返回解压值但不回填”的模式，避免形成与持久预热并行的第二套缓存语义。
export function thawOwner(db: TxOrDb, input: Owner) {
  if (input.type === "session_message") {
    const row = db.select().from(SessionMessageTable).where(eq(SessionMessageTable.id, input.id)).get()
    if (!row) return false
    db.transaction(tx => thawSessionMessageRowsInTransaction(tx, [row]), { behavior: "immediate" })
    return row.cold_ref !== null
  }
  if (input.type === "message") {
    const row = db.select().from(MessageTable).where(eq(MessageTable.id, input.id)).get()
    if (!row) return false
    thawMessageRows(db, [row])
    return row.cold_ref !== null
  }
  const row = db.select().from(PartTable).where(eq(PartTable.id, input.id)).get()
  if (!row) return false
  thawPartRows(db, [row])
  return row.cold_ref !== null
}

function eligibleOwnerCount(db: TxOrDb, now: number, olderThanMs: number) {
  const states = new Map<SessionID, ReturnType<typeof eligibility>>()
  const legacyCache = new Map<string, Envelope>()
  const state = (sessionID: SessionID) => {
    if (!states.has(sessionID)) states.set(sessionID, eligibility(db, sessionID, now, olderThanMs))
    return states.get(sessionID)
  }
  const messageCondition = or(messageCandidate(), isNotNull(MessageTable.cold_ref))
  const partCondition = or(partCandidate(), isNotNull(PartTable.cold_ref))
  if (!messageCondition || !partCondition) return 0
  // 候选投影收窄到 extraction/eligibility 消费列；谓词与边界规则保持不变。
  const messages = db
    .select({
      id: MessageTable.id,
      session_id: MessageTable.session_id,
      data: MessageTable.data,
      cold_ref: MessageTable.cold_ref,
      cold_key: MessageTable.cold_key,
    })
    .from(MessageTable)
    .where(and(isNull(MessageTable.cold_key), messageCondition))
    .all()
  const parts = db
    .select({
      id: PartTable.id,
      message_id: PartTable.message_id,
      session_id: PartTable.session_id,
      data: PartTable.data,
      cold_ref: PartTable.cold_ref,
      cold_key: PartTable.cold_key,
      cold_stats: PartTable.cold_stats,
    })
    .from(Archive.physicalParts)
    .where(and(isNull(PartTable.cold_key), partCondition))
    .all()
  return (
    messages.filter((row) => {
      const value = messageV2Value(db, row, legacyCache)
      if (!value) return false
      return eligible(state(row.session_id), row.id)
    }).length +
    parts.filter((row) => {
      const value = partV2Value(db, row, legacyCache)
      if (!value) return false
      return eligible(state(row.session_id), row.message_id, row.data.type === "compaction")
    }).length + db.select().from(SessionMessageTable).where(and(isNull(SessionMessageTable.cold_key), inArray(SessionMessageTable.type, ["user", "assistant", "synthetic"]))).all()
      .filter(row => nativeV2Value(db, row) !== undefined && eligibleSessionMessage(state(row.session_id), row.seq)).length
  )
}

// Message SQL candidate 只做必要条件预筛，最终字段白名单与 eligibility 仍由 extraction 路径决定。
function messageCandidate() {
  // v2 不再按 owner 大小筛选；SQL 只识别有 summary.diffs 的 hot user，v1 projection 由 cold_ref 分支纳入。
  return sql`(json_extract(${MessageTable.data}, '$.role') = 'assistant' or
    (json_extract(${MessageTable.data}, '$.role') = 'user'
    and json_array_length(json_extract(${MessageTable.data}, '$.summary.diffs')) > 0))`
}

// 候选 SQL 复用字段类别和 root/child 边界，具体字段与年龄仍由 extraction/eligibility 确认。
// 不按 row bytes 预筛，确保 v2 小于 4 KiB 的 reasoning/file/tool owner 也能进入 pack；v1 projection 由 cold_ref 分支补入。
// pending/running Tool、结构 marker 和无 data URI 的 File 仍由 extraction 返回 no-fields，保持 hot。
function partCandidate() {
  return sql`(
      (
        json_extract(${PartTable.data}, '$.type') = 'tool'
        and json_extract(${PartTable.data}, '$.state.status') in ('completed', 'error')
      )
      or (
        json_extract(${PartTable.data}, '$.type') = 'reasoning'
      )
      or (
        json_extract(${PartTable.data}, '$.type') = 'text'
        and exists (select 1 from ${SessionTable}
          where ${SessionTable.id} = ${PartTable.session_id} and ${SessionTable.parent_id} is not null)
      )
      or (
        json_extract(${PartTable.data}, '$.type') = 'file'
      )
      or (
        json_extract(${PartTable.data}, '$.type') = 'compaction'
        and json_type(${PartTable.data}, '$.recent_user_messages') is not null
      )
      or (
        json_extract(${PartTable.data}, '$.type') = 'step-start'
        and (
          json_type(${PartTable.data}, '$.snapshot') is not null
          or json_type(${PartTable.data}, '$.inputChars') is not null
          or json_type(${PartTable.data}, '$.inputTokens') is not null
          or json_type(${PartTable.data}, '$.inputBreakdown') is not null
        )
      )
      or (
        json_extract(${PartTable.data}, '$.type') = 'step-finish'
        and (
          json_type(${PartTable.data}, '$.snapshot') is not null
          or json_type(${PartTable.data}, '$.inputChars') is not null
          or json_type(${PartTable.data}, '$.inputBreakdown') is not null
        )
      )
    )`
}

// isEligibleOwner 供 status/test 复用唯一 eligibility owner，避免 CLI 或测试复制 age/compact 四象限。
// 它先做 extraction 和 exact 门槛，再查询 session boundary，保持大多数非候选 row 的低成本。
// 该函数只读且不压缩；true 仅表示此刻可冻，真正 freeze 会在 immediate transaction 内再次确认。
export function isEligibleOwner(db: TxOrDb, input: Owner & { now?: number; olderThanMs?: number }) {
    const now = input.now ?? Date.now()
    const olderThanMs = input.olderThanMs ?? SEVEN_DAYS_MS
    if (input.type === "session_message") {
      const row = db.select().from(SessionMessageTable).where(eq(SessionMessageTable.id, input.id)).get()
      return !!row && !row.cold_key && nativeV2Value(db, row) !== undefined && eligibleSessionMessage(eligibility(db, row.session_id, now, olderThanMs), row.seq)
    }
    if (input.type === "message") {
      const row = db.select().from(MessageTable).where(eq(MessageTable.id, input.id)).get()
      if (!row || row.cold_key) return false
      const value = messageV2Value(db, row)
      if (!value) return false
      return eligible(eligibility(db, row.session_id, now, olderThanMs), row.id)
    }
    const row = db.select().from(Archive.physicalParts).where(eq(PartTable.id, input.id)).get()
    if (!row || row.cold_key) return false
    const value = partV2Value(db, row)
    if (!value) return false
    return eligible(eligibility(db, row.session_id, now, olderThanMs), row.message_id, row.data.type === "compaction")
}

// 工具 input 形状修复只针对热 Tool owner：v1/v2 冻结路径在写入前已验证 input，坏行只可能来自 hot row。
// 谓词与 partCandidate 保持同源，避免维护命令与候选扫描对“坏 input”给出不同判定。
// 状态谓词限定 completed/error：这是 partCandidate 中唯一可冻结的 tool 状态，
// 修复范围严格覆盖 corruption 检测实际能看到的历史行。
// 可解析的 JSON 字符串恢复为 object，其余非 object 值统一置空——原始值本身违反 ToolState
// 契约，无法重建为合法 Tool input，且对应调用从未成功执行。
function repairToolInputShape(db: TxOrDb) {
  const rows = db
    .select({ id: PartTable.id, data: PartTable.data, time_updated: PartTable.time_updated })
    .from(PartTable)
    .where(
      and(
        sql`json_extract(${PartTable.data}, '$.type') = 'tool'`,
        sql`json_extract(${PartTable.data}, '$.state.status') in ('completed', 'error')`,
        sql`json_type(${PartTable.data}, '$.state.input') <> 'object'`,
      ),
    )
    .all()
  let fixed = 0
  for (const row of rows) {
    // SQL 谓词已保证 tool + completed/error；此分支只收窄 union 类型，不复制第二套判定。
    if (row.data.type !== "tool" || (row.data.state.status !== "completed" && row.data.state.status !== "error"))
      continue
    const normalized = typeof row.data.state.input === "string" ? parseToolInputObject(row.data.state.input) : {}
    Archive.promote(db, [row.id])
    db.update(PartTable)
      .set({ data: { ...row.data, state: { ...row.data.state, input: normalized } }, time_updated: row.time_updated })
      .where(eq(PartTable.id, row.id))
      .run()
    fixed++
  }
  return fixed
}

// 修复函数专用的容错解析：解析失败或结果不是 object 都回退空对象，绝不把非对象值写回。
function parseToolInputObject(input: string): Record<string, unknown> {
  try {
    const value = JSON.parse(input)
    return isRecord(value) ? value : {}
  } catch {
    return {}
  }
}

// verifyWith 把 owner 引用一次性 GROUP BY 反算，并逐 payload 校验 codec、size、hash 与 canonical envelope。
// repair 只修正可证明的 ref_count，不伪造 missing/corrupt payload，也不清除任何 owner cold_ref。
// repairToolInput 独立修复热 Tool 行的 input 形状，二者在同一事务内执行。
// report 同时记录 checked owner/payload，使空库成功与未执行扫描在用户输出中可区分。
// 所有 repair 写入位于 immediate transaction；只读 verify 不获取 maintenance lease 或改变数据库。
function verifyWith(db: TxOrDb, input: { repair: boolean; repairToolInput: boolean }): VerifyReport {
  // toolInputFixed 先于 payload 校验统计，修复后的行不会影响后续 integrity 判定。
  const toolInputFixed = input.repairToolInput ? repairToolInputShape(db) : 0
  const archive = Archive.verify(db, input.repair)
  // verify 同时扫描 ref/key/stats，key-only、stats-only 与半 summary cache 都计入 corruptOwners。
  // repair 仅纠正可证明的 ref_count；坏 key/frame/stats 和 orphan 仍由各自显式操作处理。
  const payloads = db.select().from(ColdStorageTable).all()
  // hot `(NULL,NULL)` owner 不参与 integrity 关系；SQL 只带回有任一 maintenance pointer 的 row，仍覆盖 key-only/cursor-only 损坏态。
  const messages = db
    .select({ ref: MessageTable.cold_ref, key: MessageTable.cold_key })
    .from(MessageTable)
    .where(or(isNotNull(MessageTable.cold_ref), isNotNull(MessageTable.cold_key)))
    .all()
  const parts = db
    .select({ ref: PartTable.cold_ref, key: PartTable.cold_key, stats: PartTable.cold_stats, data: PartTable.data })
    .from(Archive.physicalParts)
    .where(or(isNotNull(PartTable.cold_ref), isNotNull(PartTable.cold_key), isNotNull(PartTable.cold_stats)))
    .all().concat(archive.parts.map(row => ({ ref: row.cold_ref, key: row.cold_key, stats: row.cold_stats, data: row.data })))
  const native = db.select().from(SessionMessageTable)
    .where(or(isNotNull(SessionMessageTable.cold_ref), isNotNull(SessionMessageTable.cold_key), isNotNull(SessionMessageTable.cold_stats))).all()
  const summaries = db
    .select({
      ref: SessionTable.summary_ref,
      cursor: SessionTable.summary_cursor,
      initialized: SessionTable.summary_initialized,
      dirty: SessionTable.summary_init_dirty,
      seed: SessionTable.summary_seed,
    })
    .from(SessionTable)
    .all()
  const counts = ownerCounts(
    db,
    payloads.map((row) => row.hash),
  )
  // ownerCounts 来自三类真实引用，stored ref_count 只用于比较而不能给自身背书。
  // 同一 owner projection 同时服务缺失 payload、checkedOwners 与 key 验证，避免第二次全索引扫描和十万级对象分配。
  const refs = [
    ...messages.flatMap((row) => (row.ref ? [{ hash: row.ref }] : [])),
    ...parts.flatMap((row) => (row.ref ? [{ hash: row.ref }] : [])),
    ...summaries.flatMap((row) => (row.ref ? [{ hash: row.ref }] : [])),
    ...native.flatMap(row => row.cold_ref ? [{ hash: row.cold_ref }] : []),
  ]
  const hashes = new Set(payloads.map((row) => row.hash))
  const byHash = new Map(payloads.map((row) => [row.hash, row]))
  // missing 与 corrupt 分开计数，用户才能判断 refcount repair 是否具有充分证据。
  const missingPayloads = refs.filter((row) => row.hash !== null && !hashes.has(row.hash)).length
  let refCountMismatches = 0
  let corruptPayloads = archive.corruptPayloads
  let corruptOwners = archive.corruptOwners
  let repaired = 0
  // 共享 pack 的 owners 复用单次 decode 结果，避免 verify 退化为 O(refs*zstd)。
  const packEntries = new Map<string, Map<string, Record<string, Json>>>()

  // payload integrity 每个 hash 只验证一次；owner 校验随后复用 entry-key 集合，不能为共享 pack 的每个引用重复解压。
  // 损坏 frame 只计一个 corruptPayload，引用它的 owner 不再重复分类，保持 report 与旧语义一致。
  for (const payload of payloads) {
    const actual = counts.get(payload.hash) ?? 0
    if (payload.ref_count !== actual) {
      refCountMismatches++
      if (input.repair) {
        db.update(ColdStorageTable)
          .set({ ref_count: actual, time_updated: Date.now() })
          .where(eq(ColdStorageTable.hash, payload.hash))
          .run()
        repaired++
      }
    }
    try {
      // canonical、hash、size、codec 和 kind 共同构成 payload integrity，任一不符都算损坏。
      if (payload.kind === "session-summary") decodeSummary(db, payload.hash)
      else if (payload.kind === "message" || payload.kind === "part" || payload.kind === "session_message") decode(db, payload.hash, payload.kind)
      else if (payload.kind === "message-pack") {
        packEntries.set(payload.hash, decodePack(db, payload.hash, "message"))
      } else if (payload.kind === "part-pack") {
        packEntries.set(payload.hash, decodePack(db, payload.hash, "part"))
      } else if (payload.kind === "session-message-pack") {
        packEntries.set(payload.hash, decodePack(db, payload.hash, "session_message"))
      } else throw new CorruptionError({ message: "Unsupported cold payload kind", hash: payload.hash })
    } catch {
      corruptPayloads++
    }
  }

  const validateOwner = (owner: OwnerKind, ref: string | null, key: Buffer | null) => {
    if (!ref) {
      if (key) corruptOwners++
      return
    }
    const payload = byHash.get(ref)
    if (!payload) return
    if (!key) {
      if (payload.kind !== owner) corruptOwners++
      return
    }
    // 实际解码entry集合约束版本与slot范围，不以摘要字符串长度猜包格式。
    if ((key.byteLength !== 4 && key.byteLength !== 32) || payload.kind !== packKind(owner)) {
      corruptOwners++
      return
    }
    const entries = packEntries.get(ref)
    // payload corruption is reported separately；只有成功验证的 frame 才继续判断 owner entry 是否缺失。
    if (entries && !entries.has(key.toString("hex"))) corruptOwners++
  }
  for (const owner of messages) validateOwner("message", owner.ref, owner.key)
  for (const owner of parts) {
    validateOwner("part", owner.ref, owner.key)
    try {
      if (!owner.ref || !owner.key) {
        // hot 与 v1 rows 从未由 v2 writer 生成同行投影；非空值只能来自不完整迁移或外部破坏。
        if (owner.stats !== null)
          throw new CorruptionError({
            message: "Non-v2 Part has a cold Stats projection",
            hash: owner.ref ?? undefined,
          })
        continue
      }
      const entries = packEntries.get(owner.ref)
      const fields = entries?.get(owner.key.toString("hex"))
      if (fields) {
        // v2 Part 从已解码字段恢复，再经唯一 projector 比较 cold_stats。
        const expected = projectPartStats(restorePackedPart(owner.data, fields, owner.ref))
        requirePartStats({ cold_ref: owner.ref, cold_stats: owner.stats }, expected)
        continue
      }
      // frame 已单独标为损坏时仍校验 projection 自身；不为验证统计投影启动另一条 payload decoder。
      if (owner.data.type === "tool" || owner.data.type === "step-finish") {
        if (owner.stats === null || parsePartStats(owner.stats, owner.ref).type !== owner.data.type) {
          throw new CorruptionError({ message: "Part cold Stats projection does not match its owner", hash: owner.ref })
        }
      } else if (owner.stats !== null) {
        throw new CorruptionError({ message: "Non-Stats Part has a cold Stats projection", hash: owner.ref })
      }
    } catch {
      corruptOwners++
    }
  }
  for (const owner of native) {
    validateOwner("session_message", owner.cold_ref, owner.cold_key)
    try {
      if (!owner.cold_ref || !owner.cold_key) {
        if (owner.cold_stats !== null) throw new CorruptionError({ message: "Non-packed Native message has cold Stats" })
        continue
      }
      const fields = packEntries.get(owner.cold_ref)?.get(owner.cold_key.toString("hex"))
      const stored = parseSessionMessageStats(owner.cold_stats, owner.cold_ref)
      if (fields && canonical(stored) !== canonical(projectSessionMessageStats({ ...owner, data: restoreSessionMessage(owner, { version: 1, owner: "session_message", fields }) })))
        throw new CorruptionError({ message: "Native cold Stats do not match the payload", hash: owner.cold_ref })
    } catch { corruptOwners++ }
  }
  // summary 的 ref/cursor 必须成对且指向 summary kind，repair 不猜测缺失的一半。
  for (const owner of summaries) {
    const seed = owner.seed === null || isSummarySeed(owner.seed)
    const pending =
      !owner.initialized && owner.ref === null && owner.seed === null && (owner.cursor !== null || !owner.dirty)
    const initialized =
      owner.initialized &&
      !owner.dirty &&
      (owner.ref === null) === (owner.cursor === null) &&
      (!owner.ref || owner.seed === null) &&
      seed
    const cursor = owner.cursor === null || isSummaryCursor(owner.cursor)
    const kind = !owner.ref || byHash.get(owner.ref)?.kind === "session-summary"
    // 一个 Session 最多计一次 owner corruption，避免 ref/state 同坏时夸大诊断数量。
    if ((!pending && !initialized) || !cursor || !kind) corruptOwners++
  }
  // 无引用 payload 不在 verify 中删除；cleanup 才拥有独立的显式删除授权。
  return {
    checkedOwners: refs.length,
    checkedPayloads: payloads.length + archive.checkedPayloads,
    corruptOwners,
    refCountMismatches,
    missingPayloads,
    corruptPayloads,
    repaired,
    toolInputFixed,
  }
}

// verify 的 repair/repairToolInput flag 决定事务写权限，调用层不能用“verify 后另行 update”复制修复 SQL。
// 两类修复共享同一 immediate 事务边界：避免崩溃点在半修复状态留下不一致组合。
// corruption 计入 report 而非在首个坏 blob 终止，便于用户一次看到完整损坏范围。
// normal delete/fork/thaw 仍 hard-fail；宽容扫描只属于显式维护诊断命令。
export function verify(db: TxOrDb, input: { repair: boolean; repairToolInput?: boolean }) {
  if (!input.repair && !input.repairToolInput) {
    return verifyWith(db, { repair: false, repairToolInput: false })
  }
  return db.transaction(
    (db) => verifyWith(db, { repair: input.repair, repairToolInput: input.repairToolInput === true }),
    { behavior: "immediate" },
  )
}

// expand 必须有明确 session scope 或 all=true，防止缺省命令意外把整个历史数据库全量回热。
// 同步 helper 服务内部精确操作；可恢复 CLI/daemon 大任务通过 maintain 的批次 cursor 路径。
// Message 与 Part 都在同一事务范围恢复，任一 payload corruption 会阻止本次同步 expand 部分成功。
export function expand(db: TxOrDb, input: { sessionID?: SessionID; all: boolean }) {
  if (!input.all && !input.sessionID) {
    throw new ValidationError({ message: "Expand requires an explicit session or all=true" })
  }
  return db.transaction(
    (db) => {
      while (Archive.expandBatch(db, input.sessionID)) {}
      const messages = db
        .select()
        .from(MessageTable)
        .where(
          input.sessionID
            ? and(eq(MessageTable.session_id, input.sessionID), isNotNull(MessageTable.cold_ref))
            : isNotNull(MessageTable.cold_ref),
        )
        .all()
      const parts = db
        .select()
        .from(Archive.physicalParts)
        .where(
          input.sessionID
            ? and(eq(PartTable.session_id, input.sessionID), isNotNull(PartTable.cold_ref))
            : isNotNull(PartTable.cold_ref),
        )
        .all()
      thawMessageRows(db, messages)
      thawPartRows(db, parts)
      const native = db.select().from(SessionMessageTable).where(and(isNotNull(SessionMessageTable.cold_ref), input.sessionID ? eq(SessionMessageTable.session_id, input.sessionID) : undefined)).all()
      thawSessionMessageRowsInTransaction(db, native)
      const summaries = db
        .select({ id: SessionTable.id, ref: SessionTable.summary_ref })
        .from(SessionTable)
        .where(
          input.sessionID
            ? and(eq(SessionTable.id, input.sessionID), isNotNull(SessionTable.summary_ref))
            : isNotNull(SessionTable.summary_ref),
        )
        .all()
      // Session aggregate 是可重建 derived owner；业务 Message/Part 全部热化后再清 ref，
      // downgrade 路径最终可证明零 cold owner，后续 diff read 会从 primary Tool rows 重建。
      for (const summary of summaries) {
        if (!summary.ref) continue
        expandSummaryReference(db, summary.id, summary.ref)
      }
      return { expanded: messages.length + parts.length + native.length + summaries.length }
    },
    { behavior: "immediate" },
  )
}

// cleanup 候选来自真实 owner 反算为零，而不是信任可能损坏的 ref_count=0 索引值。
// delete 前逐候选再次 ownerCount，覆盖 preview 与写事务之间潜在的新引用，避免误删刚被 fork 采用的 blob。
// cleanup 不调用 verify repair 或 VACUUM；三种维护操作的责任和用户确认边界保持独立。
function cleanupWith(db: TxOrDb, remove: boolean): CleanupReport {
  const archive = Archive.cleanup(db, remove)
  const payloads = db.select().from(ColdStorageTable).all()
  const counts = ownerCounts(
    db,
    payloads.map((row) => row.hash),
  )
  const candidates = payloads.filter((row) => (counts.get(row.hash) ?? 0) === 0)
  if (remove) {
    for (const row of candidates) {
      // 删除前再次反算 owner；维护预览和真正删除之间的新引用不能被误删。
      if (ownerCount(db, row.hash) !== 0) continue
      db.delete(ColdStorageTable).where(eq(ColdStorageTable.hash, row.hash)).run()
    }
  }
  return {
    candidates: candidates.length + archive.count,
    candidateBytes: candidates.reduce((total, row) => total + row.compressed_bytes, archive.bytes),
    deleted: remove ? candidates.length + archive.count : 0,
    deletedBytes: remove ? candidates.reduce((total, row) => total + row.compressed_bytes, archive.bytes) : 0,
  }
}

// cleanup(false) 是纯报告；cleanup(true) 才获取 immediate write transaction 并返回实际删除 bytes。
// 删除 payload 不隐式回收 SQLite 文件页面，用户必须显式执行带确认的 vacuum。
export function cleanup(db: TxOrDb, input: { delete: boolean }) {
  if (!input.delete) return cleanupWith(db, false)
  return db.transaction((db) => cleanupWith(db, true), { behavior: "immediate" })
}

// pageCount 只读取 SQLite pragma 并验证返回形状，vacuum report 不依赖 driver 的 unchecked row cast。
// 该指标表示物理 page 数，不冒充 payload logical bytes；两种收益在 CLI 输出中保持独立。
function pageCount(db: TxOrDb) {
  const row: unknown = db.get(sql`PRAGMA page_count`)
  return isRecord(row) && typeof row.page_count === "number" ? row.page_count : 0
}

// 去重索引只保存位置，提交阶段仍检查目标包的真实生命周期。
export type EntryLocation = { hash: string; key: Buffer }

// 提交复核锚点：pack/行集合在读时快照，并发写窗口内被改动即整源跳过。
type RepackSource =
  // 不搬 owner 的帧只需保存来源及引用数量，用于提交校验和任务计数。
  | { kind: "recode"; hash: string; storageKind: StorageKind; references: number; pack: PackWire }
  | {
      kind: "pack"
      hash: string
      owner: OwnerKind
      scope?: SessionID
      pack: PackWire
      // 热行留在主线程，提交时核对读取窗口内是否发生了替换或删除。
      messages: (typeof MessageTable.$inferSelect)[]
      parts: (typeof PartTable.$inferSelect)[]
      native: (typeof SessionMessageTable.$inferSelect)[]
      wire: PackWireRow[]
    }

function repackCandidates(db: TxOrDb, request: { sessionID?: SessionID; recompress?: boolean }, lastHash: string) {
  // 字段谓词同时决定枚举与后续操作：干净帧重压缩只需包字节和引用元数据。
  const pending = sql`(
    exists (select 1 from ${MessageTable} where ${MessageTable.cold_ref} = ${ColdStorageTable.hash}
      and (json_extract(${MessageTable.data}, '$.path') is not null
        or json_extract(${MessageTable.data}, '$.inputChars') is not null
        or json_extract(${MessageTable.data}, '$.inputTokens') is not null
        or json_extract(${MessageTable.data}, '$.inputBreakdown') is not null))
    or exists (select 1 from ${PartTable} where ${PartTable.cold_ref} = ${ColdStorageTable.hash}
      and json_extract(${PartTable.data}, '$.text') != '')
    or exists (select 1 from ${SessionMessageTable} inner join ${SessionTable} on ${SessionTable.id} = ${SessionMessageTable.session_id}
      where ${SessionMessageTable.cold_ref} = ${ColdStorageTable.hash} and ${SessionTable.parent_id} is not null
      and (coalesce(json_extract(${SessionMessageTable.data}, '$.text'), '') != '' or exists
        (select 1 from json_each(${SessionMessageTable.data}, '$.content') as native_part
          where json_extract(native_part.value, '$.type') = 'text' and json_extract(native_part.value, '$.text') != ''))))`
  const repack = and(
    sql`not exists (select 1 from block_ref where hash = ${ColdStorageTable.hash})`,
    inArray(ColdStorageTable.kind, ["message-pack", "part-pack", "session-message-pack"]),
    or(sql`length(${ColdStorageTable.hash}) = 64`, pending),
  )
  return db
      .select({
        hash: ColdStorageTable.hash,
        bytes: ColdStorageTable.raw_bytes,
        // 与 WHERE 共用字段谓词，选出源以后无需再次猜测本轮操作模式。
        repack: sql<boolean>`${repack}`.mapWith(Boolean),
      })
      .from(ColdStorageTable)
      .where(
        and(
          gt(ColdStorageTable.hash, lastHash),
          request.recompress ? undefined : or(sql`${ColdStorageTable.codec} != 'brotli'`, repack),
          // scope 约束真实引用者，包的创建者不能代替共享 owner 的所属 Session。
          request.sessionID
            ? sql`(
      exists (select 1 from ${MessageTable} where ${MessageTable.cold_ref} = ${ColdStorageTable.hash} and ${MessageTable.session_id} = ${request.sessionID}) or
      exists (select 1 from ${PartTable} where ${PartTable.cold_ref} = ${ColdStorageTable.hash} and ${PartTable.session_id} = ${request.sessionID}) or
      exists (select 1 from block_ref r inner join part_block b on b.b = r.b where r.hash = ${ColdStorageTable.hash} and b.sid = ${request.sessionID}) or
      exists (select 1 from ${SessionMessageTable} where ${SessionMessageTable.cold_ref} = ${ColdStorageTable.hash} and ${SessionMessageTable.session_id} = ${request.sessionID}) or
      exists (select 1 from ${SessionTable} where ${SessionTable.summary_ref} = ${ColdStorageTable.hash} and ${SessionTable.id} = ${request.sessionID}))`
            : undefined,
        ),
      )
      .orderBy(ColdStorageTable.hash)
      .all()
}

function readRepackSources(
  db: TxOrDb,
  candidates: ReturnType<typeof repackCandidates>,
  request: { sessionID?: SessionID; olderThanMs: number; recompress?: boolean },
) {
  return db.transaction(
    (db) => {
      const now = Date.now()
      const admission = batchEligibility(db, now, request.olderThanMs)
      // 反算与读源共用快照，批量查询避免每个包重复访问三张owner表。
      const counts = ownerCounts(
        db,
        candidates.filter((candidate) => candidate.repack).map((candidate) => candidate.hash),
      )
      const childCache = new Map<string, boolean>()
      const childOf = (sessionID: SessionID) => {
        const cached = childCache.get(sessionID)
        // false是已知的root分类，也必须命中缓存。
        if (cached !== undefined) return cached
        const child = !!db
          .select({ parent: SessionTable.parent_id })
          .from(SessionTable)
          .where(eq(SessionTable.id, sessionID))
          .get()?.parent
        childCache.set(sessionID, child)
        return child
      }
      const sources: RepackSource[] = []
      for (const candidate of candidates) {
        const hash = candidate.hash
        const payload = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, hash)).get()
        // 批次之间允许用户删除最后一个 owner；已释放的输入包不再需要搬运。
        if (!payload) continue
        const pack: PackWire = {
          codec: payload.codec,
          payload: payload.payload,
          raw_bytes: payload.raw_bytes,
          compressed_bytes: payload.compressed_bytes,
        }
        if (!candidate.repack) {
          // 帧已包含全部待编码字节，无需搬运 Message/Part 的热投影。
          sources.push({ kind: "recode", hash, storageKind: payload.kind, references: payload.ref_count, pack })
          continue
        }
        if (payload.kind !== "message-pack" && payload.kind !== "part-pack" && payload.kind !== "session-message-pack") continue
        const owner: OwnerKind = payload.kind === "message-pack" ? "message" : payload.kind === "part-pack" ? "part" : "session_message"
        // 读取期不一致按 corruption 抛错；并发窗口造成的不一致由提交复核按跳过处理。
        if (payload.ref_count !== (counts.get(hash) ?? 0))
          throw new CorruptionError({ message: "Repack reference count mismatch", hash })
        const messages =
          owner === "message"
            ? db
                .select()
                .from(MessageTable)
                .where(
                  and(
                    eq(MessageTable.cold_ref, hash),
                    request.sessionID ? eq(MessageTable.session_id, request.sessionID) : undefined,
                  ),
                )
                .all()
            : []
        const parts =
          owner === "part"
            ? db
                .select()
                .from(Archive.physicalParts)
                .where(
                  and(
                    eq(PartTable.cold_ref, hash),
                    request.sessionID ? eq(PartTable.session_id, request.sessionID) : undefined,
                  ),
                )
                .all()
            : []
        const native = owner === "session_message" ? db.select().from(SessionMessageTable).where(and(
          eq(SessionMessageTable.cold_ref, hash), request.sessionID ? eq(SessionMessageTable.session_id, request.sessionID) : undefined,
        )).all() : []
        const wire: PackWireRow[] = [
          ...native.map((row): PackWireRow => ({ id: row.id, type: row.type, data: row.data,
            coldKey: row.cold_key?.toString("hex") ?? null, nativeStats: row.cold_stats, child: childOf(row.session_id),
            merge: eligibleSessionMessage(admission(row.session_id), row.seq) && extractSessionMessage(db, row) !== undefined })),
          ...messages.map((row): PackWireRow => {
            // 热行仍携带深层字段 ⟺ 包内 entry 未 merge（merge 时热行被替换为缩减投影）。
            const merge =
              row.data.role === "assistant" &&
              Object.entries(row.data).some(([key, value]) =>
                ["path", "inputChars", "inputTokens", "inputBreakdown"].includes(key) && value !== undefined) &&
              eligible(admission(row.session_id), row.id)
            // 只有 merge 行需要业务正文；进位行的投影原样保留在主线程，不占线传输。
            return {
              id: row.id,
              // locator 是包内位置，跨包去重身份由 worker 解码后计算。
              coldKey: row.cold_key?.toString("hex") ?? null,
              merge,
              ...(merge ? { data: row.data } : {}),
            }
          }),
          ...parts.map((row): PackWireRow => {
            const data = row.data
            const merge =
              data.type === "text" && data.text !== "" && eligible(admission(row.session_id), row.message_id)
            // tool/step-finish 的统计核实需要完整对象；其他类型与进位行不传 data。
            const needsStats = data.type === "tool" || data.type === "step-finish"
            return {
              id: row.id,
              coldKey: row.cold_key?.toString("hex") ?? null,
              merge,
              coldStats: row.cold_stats,
              ...(merge ? { child: childOf(row.session_id) } : {}),
              ...(merge || needsStats ? { data } : {}),
            }
          }),
        ]
        // v3 包本轮无可 merge 行时不搬动：枚举谓词只保证存在候选行，资格口径在这里精确化。
        // legacy（64 hex）包无条件处理，level 升级路径不因资格跳过。
        if (hash.length !== 64 && !wire.some((row) => row.merge)) {
          if (request.recompress)
            sources.push({ kind: "recode", hash, storageKind: payload.kind, references: payload.ref_count, pack })
          continue
        }
        sources.push({
          kind: "pack",
          hash,
          owner,
          pack,
          messages,
          parts,
          native,
          wire,
          // 读与提交保持同一范围，范围外共享者不会被误判为新增 owner。
          ...(request.sessionID ? { scope: request.sessionID } : {}),
        })
      }
      return { sources, now }
    },
    { behavior: "deferred" },
  )
}

// 并发窗口内同一内容地址可能已被另一 writer 插入；存在时复用并复核 canonical 字节（与 retainPackPayload 同一碰撞语义）。
// 新 payload 先以零引用落表，只有 owner assignment 路径可增加真实生命周期计数。
function insertPackedBytes(
  db: TxOrDb,
  owner: OwnerKind,
  pack: { hash: string; raw: Uint8Array; keys: Map<string, Buffer>; payload?: Uint8Array; codec?: "zstd" | "brotli" },
  now: number,
) {
  const existing = db.select().from(ColdStorageTable).where(eq(ColdStorageTable.hash, pack.hash)).get()
  if (existing) {
    // 同地址复用仍核实元数据及字节，保持与同步冻结相同的冲突合同。
    if (
      existing.kind !== packKind(owner) ||
      existing.raw_bytes !== pack.raw.byteLength ||
      existing.compressed_bytes !== existing.payload.byteLength ||
      existing.ref_count !== ownerCount(db, pack.hash)
    ) {
      throw new CorruptionError({ message: "Existing cold pack metadata is inconsistent", hash: pack.hash })
    }
    verifyExistingPackBytes(db, owner, pack.hash, pack.raw)
    // 报告实际保留的帧大小，而不是本次未采用的编码结果大小。
    return {
      hash: pack.hash,
      keys: pack.keys,
      rawBytes: pack.raw.byteLength,
      compressedBytes: existing.compressed_bytes,
    }
  }
  // 单项调用在确认新内容后编码；并行任务提供已计算的帧，二者共享同一写入路径。
  const payload = pack.payload ?? compress(pack.raw)
  db.insert(ColdStorageTable)
    .values({
      hash: pack.hash,
      kind: packKind(owner),
      codec: pack.codec ?? "zstd",
      // blob 列按 Buffer 写入，与 retainPackPayload 的在线路径保持同一存储形态。
      payload: Buffer.from(payload),
      raw_bytes: pack.raw.byteLength,
      compressed_bytes: payload.byteLength,
      ref_count: 0,
      time_created: now,
      time_updated: now,
    })
    .run()
  return { hash: pack.hash, keys: pack.keys, rawBytes: pack.raw.byteLength, compressedBytes: payload.byteLength }
}

// 缺少 projection 表示仅切换存储位置，不能把它写成 data=NULL。
type RepointRow = { id: string; key: Uint8Array; projection?: unknown }

// 两种语句在当前事务内复用，避免巨大 CASE 对每行重复匹配全部 owner ID。
// carry 不写 data，merge 才替换投影；混合批次不会给未命中的正文赋 NULL。
function repointPack(db: TxOrDb, owner: OwnerKind, rows: RepointRow[], hash: string) {
  // 同一事务复用carry/merge两条参数化语句，保留源优化且不穿透Effect宿主的原生连接边界。
  const table = owner === "message" ? MessageTable : owner === "part" ? PartTable : SessionMessageTable
  const carry = db.update(table)
    .set({ cold_ref: sql.placeholder("hash"), cold_key: sql.placeholder("key"), time_updated: table.time_updated })
    .where(eq(table.id, sql.placeholder("id"))).returning({ id: table.id }).prepare()
  const merge = db.update(table)
    .set({ cold_ref: sql.placeholder("hash"), cold_key: sql.placeholder("key"), data: sql.placeholder("data"), time_updated: table.time_updated })
    .where(eq(table.id, sql.placeholder("id"))).returning({ id: table.id }).prepare()
  for (const row of rows) {
    const updated =
      row.projection === undefined
        ? carry.get({ hash, key: Buffer.from(row.key), id: row.id })
        // Drizzle的列encoder会序列化占位参数，只传原对象以免把投影二次JSON编码。
        : merge.get({ hash, key: Buffer.from(row.key), data: row.projection, id: row.id })
    // 同一事务中的缺行是完整性错误，整批回滚而不是报告部分成功。
    if (!updated) throw new CorruptionError({ message: "Cold pack repoint is incomplete", hash })
  }
}

// 正常replacement会清除冷引用，因此这里比较同一冷态的owner集合及定位。
function sameRowStamp(
  current: Array<{ id: string; cold_key: Uint8Array | null; time_updated: number }>,
  rows: ReadonlyArray<{ id: string; cold_key: Uint8Array | null; time_updated: number }>,
) {
  if (current.length !== rows.length) return false
  // 引用索引的返回次序可能变化，集合比较使用稳定的 owner ID。
  const before = new Map(
    rows.map(
      (row) =>
        [
          row.id as string,
          `${row.time_updated}:${row.cold_key ? Buffer.from(row.cold_key).toString("hex") : ""}`,
        ] as const,
    ),
  )
  return current.every(
    (row) =>
      before.get(row.id) === `${row.time_updated}:${row.cold_key ? Buffer.from(row.cold_key).toString("hex") : ""}`,
  )
}

export type PreparedRepack = {
  sources: RepackSource[]
  olderThanMs: number
  // 与 sources 按位置对应，Promise.all 的结果顺序独立于线程完成顺序。
  scans: unknown[]
  // 位置包含旧目标和本批新目标，真正写入时还要核对它们是否存活。
  location: Map<string, EntryLocation>
  freshPacks: Array<{ owner: OwnerKind; pack: PackedChunk }>
  // cursor 语义所需的批次末 hash：提交顺序必须与 packs 顺序一致。
  lastHash: string
  // 包元数据在批内使用同一时间，业务owner的时间由引用切换操作另行保留。
  now: number
}

// 提交单独成函数：流水线中上一个批次的提交与下一个批次的 worker 阶段重叠。
function commitPreparedRepackBatch(db: TxOrDb, prepared: PreparedRepack, known: Map<string, EntryLocation>) {
  return db.transaction(
    (db) =>
      commitRepackBatch(
        db,
        prepared.sources,
        prepared.scans,
        prepared.location,
        prepared.freshPacks,
        known,
        prepared.now,
        prepared.olderThanMs,
      ),
    { behavior: "immediate" },
  )
}

function commitRepackBatch(
  db: TxOrDb,
  sources: RepackSource[],
  scans: unknown[],
  location: Map<string, EntryLocation>,
  freshPacks: Array<{ owner: OwnerKind; pack: PackedChunk }>,
  known: Map<string, EntryLocation>,
  now: number,
  olderThanMs: number,
) {
  // 复核与读取使用同一 session scope；共享包的范围外 owner 不属于并发漂移。
  // 实际变动的源保留旧引用，本轮计为 skipped；复核自身也有查询成本。
  const live = new Map<string, { references: number; bytes: number }>()
  // 在任何owner赋值之前反算整批引用，所有源使用相同的事务起点。
  const counts = ownerCounts(
    db,
    sources.map((source) => source.hash),
  )
  let rawBytes = 0
  const admission = batchEligibility(db, Date.now(), olderThanMs)
  for (const [index, source] of sources.entries()) {
    const payload = db
      .select({ ref_count: ColdStorageTable.ref_count, compressed_bytes: ColdStorageTable.compressed_bytes })
      .from(ColdStorageTable)
      .where(eq(ColdStorageTable.hash, source.hash))
      .get()
    if (!payload || payload.ref_count !== (counts.get(source.hash) ?? 0)) continue
    if (source.kind === "pack") {
      const current =
        source.owner === "session_message" ? db.select({ id: SessionMessageTable.id, cold_key: SessionMessageTable.cold_key, time_updated: SessionMessageTable.time_updated }).from(SessionMessageTable)
          .where(and(eq(SessionMessageTable.cold_ref, source.hash), source.scope ? eq(SessionMessageTable.session_id, source.scope) : undefined)).all()
        : source.owner === "message"
          ? db
              .select({ id: MessageTable.id, cold_key: MessageTable.cold_key, time_updated: MessageTable.time_updated })
              .from(MessageTable)
              .where(
                and(
                  eq(MessageTable.cold_ref, source.hash),
                  source.scope ? eq(MessageTable.session_id, source.scope) : undefined,
                ),
              )
              .all()
          : db
              .select({ id: PartTable.id, cold_key: PartTable.cold_key, time_updated: PartTable.time_updated })
              .from(Archive.physicalParts)
              .where(
                and(
                  eq(PartTable.cold_ref, source.hash),
                  source.scope ? eq(PartTable.session_id, source.scope) : undefined,
                ),
              )
              .all()
      const rows: ReadonlyArray<{ id: string; cold_key: Uint8Array | null; time_updated: number }> =
        source.owner === "message" ? source.messages : source.owner === "part" ? source.parts : source.native
      if (!sameRowStamp(current, rows)) continue
      if (source.owner === "session_message") {
        // 异步编码释放了原SQL快照；新增抽取须重验当前资格，carry不因此失去搬运能力。
        const merges = new Set((scans[index] as PackScanResult).merges.map(item => item.id))
        if (source.native.some(row => merges.has(row.id) && !eligibleSessionMessage(admission(row.session_id), row.seq))) continue
      }
    }
    // 原位重编码按当前引用数计量，读取窗口内新建的 fork 仍共享同一帧。
    live.set(source.hash, { references: payload.ref_count, bytes: payload.compressed_bytes })
    rawBytes += source.pack.raw_bytes
  }
  let compressedBytes = 0
  let processedCount = 0
  // 帧重压缩保留 raw、地址、引用和时间，只提交更小的标准 zstd 帧。
  sources.forEach((source, index) => {
    if (source.kind !== "recode") return
    const current = live.get(source.hash)
    if (!current) return
    const payload = scans[index] as Uint8Array
    // 收益比较与更新共用写事务的现存帧大小，而非读取阶段的旧估计。
    if (payload.byteLength >= current.bytes) {
      // 已有帧更紧凑时保留它，检查完成仍计入工作量。
      compressedBytes += current.bytes
      return
    }
    db.update(ColdStorageTable)
      // 显式保留时间字段，避免 Drizzle 的 onUpdate 将纯编码变化标成内容更新。
      .set({
        payload: Buffer.from(payload),
        compressed_bytes: payload.byteLength,
        codec: "brotli",
        time_updated: ColdStorageTable.time_updated,
      })
      .where(eq(ColdStorageTable.hash, source.hash))
      .run()
    compressedBytes += payload.byteLength
    processedCount += current.references
  })
  // 先规划真实存活的引用，再插入目标包；失效源不得留下零引用的新压缩副本。
  const inserted = new Map<string, { owner: OwnerKind; keys: Map<string, Buffer> }>()
  const fresh = new Set(freshPacks.map(({ pack }) => pack.hash))
  // 按解析后的目标位置分组；retain→assign→release 顺序与串行时代一致，引用环按计数结算。
  type RepointGroup = { owner: OwnerKind; moved: number; messages: RepointRow[]; parts: RepointRow[]; native: RepointRow[] }
  const groups = new Map<string, RepointGroup>()
  const released: string[] = []
  const verifiedTargets = new Set<string>()
  sources.forEach((source, index) => {
    if (source.kind !== "pack" || !live.has(source.hash)) return
    const scan = scans[index] as PackScanResult
    // worker 回传逐行身份与 merge 投影，原热行来自已复核的读取快照。
    const keyById = new Map(scan.rows.map((row) => [row.id, row.key]))
    const mergeById = new Map(scan.merges.map((item) => [item.id, item.projection]))
    const rows = source.owner === "message" ? source.messages : source.owner === "part" ? source.parts : source.native
    for (const row of rows) {
      const key = keyById.get(row.id)
      if (!key) throw new CorruptionError({ message: "Pack worker result is missing an owner row", hash: source.hash })
      const target = location.get(`${source.owner}:${key}`)
      if (!target) throw new CorruptionError({ message: "Repack entry has no destination", hash: source.hash })
      // 已知目标可能在并发窗口内被释放；fresh 目标由本批插入必然存在。目标消失的行保持旧引用，下轮再搬。
      if (!fresh.has(target.hash) && !verifiedTargets.has(target.hash)) {
        if (
          !db
            .select({ hash: ColdStorageTable.hash })
            .from(ColdStorageTable)
            .where(eq(ColdStorageTable.hash, target.hash))
            .get()
        )
          continue
        // immediate 事务内目标存活性稳定，同一目标只需核实一次。
        verifiedTargets.add(target.hash)
      }
      const group = groups.get(target.hash) ?? { owner: source.owner, moved: 0, messages: [], parts: [], native: [] }
      const projection = mergeById.get(row.id)
      // 即使目的地址相同，merge仍可能需要缩减热投影；引用增减另行计算。
      if (source.owner === "message") {
        group.messages.push({ id: row.id, key: target.key, ...(projection === undefined ? {} : { projection }) })
      } else if (source.owner === "session_message") {
        group.native.push({ id: row.id, key: target.key, ...(projection === undefined ? {} : { projection }) })
      } else {
        group.parts.push({ id: row.id, key: target.key, ...(projection === undefined ? {} : { projection }) })
      }
      // source==target 时保持计数，防止幂等维护把仍在使用的包删除。
      if (source.hash !== target.hash) {
        group.moved++
        // 重复 hash 代表不同 owner，释放时保留其真实引用次数。
        released.push(source.hash)
      }
      groups.set(target.hash, group)
      processedCount++
    }
  })
  for (const { owner, pack } of freshPacks) {
    // 失效源不会留下无引用的新包，同内容的并行编码结果只落一份。
    if (!groups.has(pack.hash) || inserted.has(pack.hash)) continue
    const packed = insertPackedBytes(
      db,
      owner,
      {
        ...pack,
        keys: new Map(pack.slots.map(([key, slot]) => [key, Buffer.from(slot, "hex")])),
      },
      now,
    )
    inserted.set(pack.hash, { owner, keys: packed.keys })
    compressedBytes += packed.compressedBytes
  }
  for (const [hash, group] of groups) {
    if (group.moved) retainPackedReference(db, hash, group.owner, now, group.moved)
  }
  for (const [hash, group] of groups) {
    if (group.messages.length) repointPack(db, "message", group.messages, hash)
    if (group.parts.length) repointPack(db, "part", group.parts, hash)
    if (group.native.length) repointPack(db, "session_message", group.native, hash)
  }
  // 此时所有入站引用都已落到 owner 表，旧包即使同时是目的包也会保留正确余量。
  decrementReferences(db, released, now)
  // 只有真实写入的 entry 才登记 dedup 索引；插入成功的包即使源被跳过，其内容地址依然有效。
  for (const [hash, pack] of inserted) {
    for (const [key, slot] of pack.keys) known.set(`${pack.owner}:${key}`, { hash, key: slot })
  }
  const selected = sources.reduce(
    (count, source) =>
      count +
      (source.kind === "pack"
        ? source.messages.length + source.parts.length + source.native.length
        : // 已删除源也算检查过，读取时数量用于报告跳过的 owner。
          (live.get(source.hash)?.references ?? source.references)),
    0,
  )
  // CLI 的 Compressed=Processed-Skipped，枚举数须包含被跳过的 owner。
  return { processed: selected, skipped: selected - processedCount, rawBytes, compressedBytes }
}

function nextMessageRows(
  db: TxOrDb,
  request: { sessionID?: SessionID },
  lastID: string,
  cold: boolean,
  batchSize: number,
) {
  const conditions: SQL[] = [cold ? isNotNull(MessageTable.cold_ref) : isNull(MessageTable.cold_key)]
  if (!cold) {
    const candidate = or(messageCandidate(), isNotNull(MessageTable.cold_ref))
    if (candidate) conditions.push(candidate)
  }
  if (lastID) conditions.push(gt(MessageTable.id, MessageID.make(lastID)))
  if (request.sessionID) conditions.push(eq(MessageTable.session_id, request.sessionID))
  return db
    .select()
    .from(MessageTable)
    .where(and(...conditions))
    .orderBy(MessageTable.id)
    .limit(batchSize)
    .all()
}

// Part cursor 与 Message 分阶段推进，task checkpoint 可以精确表示已完成 Message、正在处理 Part 的位置。
// ORDER BY primary ID 保证跨进程 resume 稳定；batch 之间新增更大 ID 会在后续范围自然被看到。
// cold/hot predicate 让 compress 与 expand 使用同一状态机而不共享错误的 row 投影语义。
function nextPartRows(
  db: TxOrDb,
  request: { sessionID?: SessionID },
  lastID: string,
  cold: boolean,
  batchSize: number,
) {
  const conditions: SQL[] = [cold ? isNotNull(PartTable.cold_ref) : isNull(PartTable.cold_key)]
  if (!cold) {
    const candidate = or(partCandidate(), isNotNull(PartTable.cold_ref))
    if (candidate) conditions.push(candidate)
  }
  if (lastID) conditions.push(gt(PartTable.id, PartID.make(lastID)))
  if (request.sessionID) conditions.push(eq(PartTable.session_id, request.sessionID))
  return db
    .select()
    .from(Archive.physicalParts)
    .where(and(...conditions))
    .orderBy(PartTable.id)
    .limit(batchSize)
    .all()
}

function nextSessionMessageRows(db: TxOrDb, request: { sessionID?: SessionID }, lastID: string, cold: boolean, batchSize: number) {
  return db.select().from(SessionMessageTable).where(and(
    cold ? isNotNull(SessionMessageTable.cold_ref) : isNull(SessionMessageTable.cold_key),
    cold ? undefined : inArray(SessionMessageTable.type, ["user", "assistant", "synthetic"]),
    lastID ? gt(SessionMessageTable.id, SessionMessage.ID.make(lastID)) : undefined,
    request.sessionID ? eq(SessionMessageTable.session_id, request.sessionID) : undefined,
  )).orderBy(SessionMessageTable.id).limit(batchSize).all()
}

function nextSummaryRows(db: TxOrDb, request: { sessionID?: SessionID }, lastID: string, batchSize: number) {
  const conditions: SQL[] = [isNotNull(SessionTable.summary_ref)]
  if (lastID) conditions.push(gt(SessionTable.id, SessionIDSchema.make(lastID)))
  if (request.sessionID) conditions.push(eq(SessionTable.id, request.sessionID))
  return db
    .select({ id: SessionTable.id, ref: SessionTable.summary_ref })
    .from(SessionTable)
    .where(and(...conditions))
    .orderBy(SessionTable.id)
    .limit(batchSize)
    .all()
}

// immediate maintenance transaction 内 Session.time_updated 不会被其他 writer 改变；每批只查询每个 Session 一次。
// 跨批重新建立 map，仍保留 session 活跃度和 compaction boundary 在 checkpoint 之间失效的语义。
function batchEligibility(db: TxOrDb, now: number, olderThanMs: number) {
  const states = new Map<SessionID, ReturnType<typeof eligibility>>()
  return (sessionID: SessionID) => {
    if (states.has(sessionID)) return states.get(sessionID)
    const state = eligibility(db, sessionID, now, olderThanMs)
    states.set(sessionID, state)
    return state
  }
}

// 展开枚举与回填共用写事务，流程只接收已提交的游标与计数。
function expandOwnerBatch(
  db: TxOrDb,
  request: { sessionID?: SessionID; batchSize: number },
  cursor: { owner: OwnerKind | "session-summary"; lastID: string },
) {
  return db.transaction(
    (db) => {
      if (cursor.owner === "message") {
        if (Archive.expandBatch(db, request.sessionID)) return { empty: false as const, cursor,
          processed: 1, skipped: 0, rawBytes: 0, compressedBytes: 0 }
        const rows = nextMessageRows(db, request, cursor.lastID, true, request.batchSize)
        if (!rows.length) return { empty: true as const }
        thawMessageRows(db, rows)
        return {
          empty: false as const,
          cursor: { owner: "message" as const, lastID: rows[rows.length - 1].id },
          processed: rows.length,
          skipped: 0,
          rawBytes: 0,
          compressedBytes: 0,
        }
      }
      if (cursor.owner === "part") {
        const rows = nextPartRows(db, request, cursor.lastID, true, request.batchSize)
        if (!rows.length) return { empty: true as const }
        thawPartRows(db, rows)
        return {
          empty: false as const,
          cursor: { owner: "part" as const, lastID: rows[rows.length - 1].id },
          processed: rows.length,
          skipped: 0,
          rawBytes: 0,
          compressedBytes: 0,
        }
      }
      if (cursor.owner === "session_message") {
        const rows = nextSessionMessageRows(db, request, cursor.lastID, true, request.batchSize)
        if (!rows.length) return { empty: true as const }
        thawSessionMessageRowsInTransaction(db, rows)
        return { empty: false as const, cursor: { owner: "session_message" as const, lastID: rows[rows.length - 1].id },
          processed: rows.length, skipped: 0, rawBytes: 0, compressedBytes: 0 }
      }
      const rows = nextSummaryRows(db, request, cursor.lastID, request.batchSize)
      if (!rows.length) return { empty: true as const }
      rows.forEach(row => { if (row.ref) expandSummaryReference(db, row.id, row.ref) })
      return {
        empty: false as const,
        cursor: { owner: "session-summary" as const, lastID: rows[rows.length - 1].id },
        processed: rows.length,
        skipped: 0,
        rawBytes: 0,
        compressedBytes: 0,
      }
    },
    { behavior: "immediate" },
  )
}

function countOwnerCandidates(
  db: TxOrDb,
  request: { operation: "compress" | "expand"; sessionID?: SessionID },
  cursor: { owner: OwnerKind | "session-summary"; lastID: string },
) {
    const count = (table: typeof MessageTable | typeof Archive.physicalParts) => {
      // 恢复到Part或摘要阶段时，已完成的Message范围不再进入分母。
      if (cursor.owner === "session-summary" || cursor.owner === "session_message" || (table === MessageTable && cursor.owner !== "message")) return 0
      // 展开覆盖全部冷引用，沿用冻结白名单会漏掉已存在的历史表示。
      const conditions =
        request.operation === "expand"
          ? [isNotNull(table.cold_ref)]
          : [
              isNull(table.cold_key),
              or(table === MessageTable ? messageCandidate() : partCandidate(), isNotNull(table.cold_ref)),
            ]
      if (request.sessionID) conditions.push(eq(table.session_id, request.sessionID))
      // 总量与剩余游标对齐，恢复任务沿用已提交边界。
      if (cursor.lastID && cursor.owner === (table === MessageTable ? "message" : "part"))
        conditions.push(sql`${table.id} > ${cursor.lastID}`)
      return (
        db
          .select({ count: sql<number>`count(*)` })
          .from(table)
          .where(and(...conditions))
          .get()?.count ?? 0
      )
    }
    const native = cursor.owner === "session-summary" ? 0 : db.select({ count: sql<number>`count(*)` }).from(SessionMessageTable).where(and(
      request.operation === "expand" ? isNotNull(SessionMessageTable.cold_ref) : isNull(SessionMessageTable.cold_key),
      request.operation === "expand" ? undefined : inArray(SessionMessageTable.type, ["user", "assistant", "synthetic"]),
      request.sessionID ? eq(SessionMessageTable.session_id, request.sessionID) : undefined,
      cursor.owner === "session_message" && cursor.lastID ? gt(SessionMessageTable.id, SessionMessage.ID.make(cursor.lastID)) : undefined,
    )).get()?.count ?? 0
    return count(MessageTable) + count(Archive.physicalParts) + native
}

function restoreRepackIndex(db: TxOrDb, known: Map<string, EntryLocation>) {
    // 目的包的hash排序与源游标无关，恢复时需扫描全部现有v3目标。
    const rows = db
      .select({ hash: ColdStorageTable.hash, kind: ColdStorageTable.kind })
      .from(ColdStorageTable)
      .where(
        and(sql`length(${ColdStorageTable.hash}) = 43`, inArray(ColdStorageTable.kind, ["message-pack", "part-pack", "session-message-pack"])),
      )
      .all()
    for (const row of rows) {
      const owner = row.kind === "message-pack" ? "message" : row.kind === "part-pack" ? "part" : "session_message"
      const entries = decodePack(db, row.hash, owner)
      let index = 0
      // decoder 已核验 entry 摘要，恢复派生索引时复用其身份计算。
      for (const slot of entries.keys())
        known.set(`${owner}:${entries.content[index++].key.toString("hex")}`, {
          hash: row.hash,
          key: Buffer.from(slot, "hex"),
        })
    }
}

function cleanupBatch(db: TxOrDb, request: { delete: boolean; batchSize: number }, lastHash: string) {
  return db.transaction(
    (db) => {
      const archive = lastHash === "" ? Archive.cleanup(db, request.delete) : { count: 0, bytes: 0 }
      if (archive.count && request.delete) return { empty: false as const, cursor: { stage: "payload" as const, lastHash },
        processed: archive.count, skipped: 0, failed: 0, bytes: archive.bytes }
      const rows = db
        .select()
        .from(ColdStorageTable)
        .where(gt(ColdStorageTable.hash, lastHash))
        .orderBy(ColdStorageTable.hash)
        .limit(request.batchSize)
        .all()
      if (!rows.length) return { empty: true as const }
      let skipped = 0
      let bytes = 0
      for (const row of rows) {
        // 真实引用与删除共用事务，fork 增加的引用在这里参与判定。
        if (ownerCount(db, row.hash) === 0 && request.delete) {
          db.delete(ColdStorageTable).where(eq(ColdStorageTable.hash, row.hash)).run()
          bytes += row.compressed_bytes
        } else skipped++
      }
      return {
        empty: false as const,
        cursor: { stage: "payload" as const, lastHash: rows[rows.length - 1].hash },
        processed: rows.length,
        skipped,
        failed: 0,
        bytes,
      }
    },
    { behavior: "immediate" },
  )
}

function vacuum(db: TxOrDb) {
  const pagesBefore = pageCount(db)
  db.run(sql`VACUUM`)
  const checkpoint: unknown = db.get(sql`PRAGMA wal_checkpoint(TRUNCATE)`)
  // VACUUM 的 WAL 帧完成截断后，页数才对应实际回收结果。
  if (
    !isRecord(checkpoint) ||
    typeof checkpoint.busy !== "number" ||
    checkpoint.busy !== 0 ||
    typeof checkpoint.log !== "number" ||
    checkpoint.log > 0
  )
    throw new Error(`WAL checkpoint did not truncate after vacuum: ${JSON.stringify(checkpoint)}`)
  return { pagesBefore, pagesAfter: pageCount(db) }
}

export type ArchiveCursor =
  | { stage: "archive-event"; sid: string; after: number; through: number }
  | { stage: "archive-part"; lastID: string }

const archiveAge = (olderThanMs: number) => sql`(${olderThanMs} = 0 or case when s.parent_id is null then s.time_updated <= ${Date.now() - olderThanMs}
  else (select max(time_created) from message where session_id = s.id) <= ${Date.now() - SUBAGENT_IDLE_MS} end)`

const partSize = sql<number>`length(cast(data as blob)) + coalesce(length(cold_stats),0) + 256`
type Candidate = { id: string; seq?: number; bytes: number }
type ArchiveRequest = {
  sessionID?: SessionID
  olderThanMs: number
  batchSize: number
}

function partFilter({ sessionID, olderThanMs }: ArchiveRequest) {
  return and(
    sessionID ? eq(PartTable.session_id, sessionID) : undefined,
    sql`(select 1 from session s where s.id = part.session_id
      and ${archiveAge(olderThanMs)} limit 1)`,
    sql`(select 1 from message m where m.id = part.message_id
      and m.session_id = part.session_id
      and json_extract(m.data, '$.role') = 'assistant'
      and json_type(m.data, '$.time.completed') is not null limit 1)`,
      sql`(json_extract(${PartTable.data}, '$.type') in ('reasoning', 'step-start') or
        (json_extract(${PartTable.data}, '$.type') = 'tool' and json_extract(${PartTable.data}, '$.state.status') in ('completed', 'error')
          and coalesce(json_type(data, '$.metadata.executeParent'), '') != 'text'))`,
  )
}

function archiveParts(db: TxOrDb, scope: SQL) {
  return db.select().from(physicalParts)
    .where(scope).orderBy(PartTable.id).all()
    .map(row => [row.id, row.message_id, row.session_id, row.time_created, row.time_updated, row.data,
      row.cold_ref, row.cold_key?.toString("hex") ?? null, row.cold_stats] as const)
}

function archiveWindow<Row>(
  pending: Candidate[],
  busy: boolean,
  size: SQL,
  load: () => Candidate[],
  read: (scope: SQL, cached: boolean) => Row[],
): { rows: Row[]; exclusive: boolean; match: SQL } {
  const cached = pending.length > 0
  if (!cached) pending.push(...load())
  let bytes = 0
  const end = pending.findIndex((row, i) => {
    bytes += row.bytes
    return bytes > LIMIT && (i > 0 || busy)
  })
  const page = pending.splice(0, end < 0 ? pending.length : end)
  if (!page.length) return { rows: [], exclusive: false, match: sql`0` }
  const seq = page[0].seq === undefined ? sql`0` : sql`seq`
  const match = sql`(id, ${size}, ${seq}) in (
    select value ->> 'id', value ->> 'bytes', coalesce(value ->> 'seq', 0)
    from json_each(${JSON.stringify(page)}))`
  const rows = read(cached ? match : sql`id in ${memberList(page.map(row => row.id))}`, cached)
  if (!cached || rows.length === page.length)
    return { rows, match, exclusive: page[0].bytes > LIMIT }
  pending.length = 0
  return archiveWindow(pending, busy, size, load, read)
}

const eventTuple = (row: typeof EventTable.$inferSelect) => [row.id, row.aggregate_id, row.seq, row.type, row.data] as const

function archiveChunks<Row, Kind extends "part" | "event">(kind: Kind, rows: Row[], classify: (row: Row) => { sid: string; target: number }) {
  const snapshots = new Map<unknown, string>()
  const groups: Array<{ kind: Kind; sid: string; bytes: number; rows: Row[] }> = []
  for (const row of rows) {
    const item = classify(row)
    const snapshot = JSON.stringify(row)
    snapshots.set(row, snapshot)
    const bytes = Buffer.byteLength(snapshot) + 1
    const previous = groups.findLast(group => group.sid === item.sid)
    const group: (typeof groups)[number] = previous && previous.bytes + bytes <= item.target ? previous : { kind, sid: item.sid, bytes: 40, rows: [] }
    if (group !== previous) groups.push(group)
    group.rows.push(row)
    group.bytes += bytes
  }
  return { groups, snapshots }
}

const LIMIT = 8 * 1024 * 1024
const eventTypes = sql`('message.updated.1','message.part.updated.1')`
const last = sql`coalesce((select max(last_seq) from event_block where sid = q.aggregate_id), -1)`

function archiveTotal(db: TxOrDb, request: ArchiveRequest, cursor: ArchiveCursor) {
  if (cursor.stage === "archive-part") {
    return db.select({ n: sql<number>`count(*)` })
      .from(physicalParts)
      .where(and(cursor.lastID ? sql`part.id > ${cursor.lastID}` : undefined,
        request.sessionID ? partFilter(request) : undefined)).all()[0].n
  }
  return db.all<{ n: number }>(sql`
    select coalesce(sum((select count(*) from event e
      where e.aggregate_id = q.aggregate_id and e.type in ${eventTypes}
      and e.seq > iif(q.aggregate_id = ${cursor.sid}, ${cursor.after}, ${last})
      and e.seq <= iif(q.aggregate_id = ${cursor.sid}, ${cursor.through}, q.seq))),0) n
    from event_sequence q join session s on s.id = q.aggregate_id
    where q.aggregate_id >= ${cursor.sid} and ${archiveAge(request.olderThanMs)}
    and ${request.sessionID ? sql`s.id = ${request.sessionID}` : sql`1`}`)[0].n
}

function prepareArchive(db: TxOrDb, request: ArchiveRequest, cursor: ArchiveCursor,
  pending: Candidate[] = [], busy = false) {
  return db.transaction(tx => {
    if (cursor.stage === "archive-part") {
      const filter = partFilter(request)
      const { rows, exclusive, match } = archiveWindow(pending, busy, partSize, () =>
        tx.select({ id: PartTable.id, bytes: partSize }).from(physicalParts)
          .where(and(filter, sql`part.id > ${cursor.lastID}`))
          .orderBy(PartTable.id).limit(request.batchSize).all(),
        (where, cached) => archiveParts(tx, cached ? sql`${where} and ${filter}` : where))
      const scanned = () => request.sessionID || !rows.length ? rows.length : tx.all<{n:number}>(sql`
        select count(*) n from part where id > ${cursor.lastID} and id <= ${rows[rows.length-1][0]}`)[0].n
      const chunks = archiveChunks("part", rows, row => ({ sid: row[2], target: 1024 * 1024 }))
      return {
        kind: "part" as const, request, rows, exclusive, match, ...chunks,
        scanned: scanned(),
        next: { stage: "archive-part" as const, lastID: rows.at(-1)?.[0] ?? cursor.lastID }, done: rows.length === 0 }
    }
    const aggregate = cursor.through < 0 ? tx.get<{ sid: string; through: number; after: number }>(sql`
      select q.aggregate_id sid, q.seq through, coalesce((select max(last_seq) from event_block where sid = q.aggregate_id), -1) after
      from event_sequence q inner join session s on s.id = q.aggregate_id where q.aggregate_id > ${cursor.sid}
      and ${request.sessionID ? sql`q.aggregate_id = ${request.sessionID}` : sql`1`} and ${archiveAge(request.olderThanMs)}
      and exists(select 1 from event e where e.aggregate_id = s.id
        and e.type in ${eventTypes} and e.seq between ${last} + 1 and q.seq)
      order by q.aggregate_id limit 1`) : cursor
    if (!aggregate) return { kind: "event" as const, request, rows: [], groups: [],
      snapshots: undefined, scanned: 0, exclusive: false, done: false,
      next: { stage: "archive-part" as const, lastID: "" } }
    const size = sql<number>`length(cast(data as blob)) + 256`
    const scope = sql`aggregate_id = ${aggregate.sid} and type in ${eventTypes}
      and seq > ${aggregate.after} and seq <= ${aggregate.through}`
    const { rows, exclusive } = archiveWindow(pending, busy, size, () =>
      tx.select({ id: EventTable.id, seq: EventTable.seq, bytes: size })
        .from(EventTable).where(scope).orderBy(EventTable.seq).limit(request.batchSize).all(),
      where => tx.select().from(EventTable).where(and(scope, where))
        .orderBy(EventTable.seq).all().map(eventTuple))
    const chunks = archiveChunks("event", rows, row => ({ sid: row[1], target: LIMIT }))
    const end = () => rows.at(-1)?.[2] === aggregate.through || !rows.length && !pending.length
    return {
      kind: "event" as const, request, rows, exclusive, ...chunks,
      scanned: rows.length, done: false,
      next: { stage: "archive-event" as const, sid: aggregate.sid,
        after: rows.at(-1)?.[2] ?? aggregate.after, through: end() ? -1 : aggregate.through } }
  }, { behavior: "deferred" })
}

function commitArchive(db: TxOrDb, batch: ReturnType<typeof prepareArchive>, packs: ReturnType<typeof encodeArchive>[]) {
  return db.transaction(tx => {
    const current = batch.kind === "part"
      ? archiveParts(tx, sql`${batch.match} and ${partFilter(batch.request)}`)
      : tx.select({ event: EventTable }).from(EventTable).innerJoin(sql`session s`, sql`s.id = ${EventTable.aggregate_id}`)
        .where(and(inArray(EventTable.id, batch.rows.map(row => row[0])), archiveAge(batch.request.olderThanMs))).all().map(row => eventTuple(row.event))
    const live = new Map(current.map(row => [row[0], JSON.stringify(row)]))
    const outcome = { processed: batch.rows.length, skipped: batch.rows.length, rawBytes: 0, compressedBytes: 0 }
    packs.forEach((pack, index) => {
      const group = batch.groups[index]
      if (!group.rows.every(row => live.get(row[0]) === batch.snapshots?.get(row))) return
      const ids = inArray(sql`id`, group.rows.map(row => row[0]))
      const columns = group.kind === "part" ? sql`first_id, last_id` : sql`first_seq, last_seq, first_id, last_id`
      const values = group.kind === "part" ? sql`min(id), max(id)`
        : sql`${group.rows[0][2]}, ${group.rows[group.rows.length - 1][2]}, min(id), max(id)`
      const block = tx.all<{ b: number }>(sql`insert into ${sql.identifier(`${group.kind}_block`)}(sid, ${columns}, raw_bytes, payload)
        select ${group.sid}, ${values}, ${pack.raw_bytes}, ${Buffer.from(pack.payload)} from ${sql.identifier(group.kind)} where ${ids} limit 1 returning b`)[0]
      if (group.kind === "part") {
        tx.run(sql`insert into part_link select message_id, ${block.b}, row_number() over (order by message_id) - 1
          from part where ${ids} group by message_id`)
        tx.run(sql`insert into block_ref select cold_ref, ${block.b}, count(*) from part where ${ids} and cold_ref is not null group by cold_ref`)
      }
      tx.run(sql`insert into ${sql.identifier(`${group.kind}_loc`)} select id, ${block.b}
        ${group.kind === "part" ? sql`, (select parent from part_link where b = ${block.b} and message_id = part.message_id)` : sql``}
        from ${sql.identifier(group.kind)} where ${ids}`)
      if (group.kind === "event")
        tx.run(sql`insert into event_user select aggregate_id, json_extract(data, '$.info.id'), seq from event
          where ${ids} and type = 'message.updated.1' and json_extract(data, '$.info.role') = 'user'`)
      tx.run(sql`delete from ${sql.identifier(group.kind)} where ${ids}`)
      outcome.skipped -= group.rows.length
      outcome.rawBytes += pack.raw_bytes
      outcome.compressedBytes += pack.payload.byteLength
    })
    if (outcome.skipped < outcome.processed) tx.run(sql`PRAGMA optimize=0x10002`)
    return outcome
  }, { behavior: "immediate" })
}

// 维护接口以完整存储操作为单位，流程模块只负责执行顺序和任务生命周期。
export const maintenance = {
  archiveTotal,
  prepareArchive,
  commitArchive,
  SEVEN_DAYS_MS,
  countOwnerCandidates,
  restoreRepackIndex,
  cleanupBatch,
  vacuum,
  prepareFreezeBatch,
  commitFreezeBatch,
  expandOwnerBatch,
  readRepackSources,
  repackCandidates,
  commitPreparedRepackBatch,
}

function pragmaNumber(db: TxOrDb, name: "page_size" | "page_count" | "freelist_count") {
  const row: unknown = name === "page_size" ? db.get(sql`PRAGMA page_size`)
    : name === "page_count" ? db.get(sql`PRAGMA page_count`) : db.get(sql`PRAGMA freelist_count`)
  return isRecord(row) && typeof row[name] === "number" ? row[name] : 0
}

export function pages(db: TxOrDb) {
  const pageSize = pragmaNumber(db, "page_size")
  const pageCount = pragmaNumber(db, "page_count")
  const freelistPages = pragmaNumber(db, "freelist_count")
  const activeBytes = Math.max(0, pageCount - freelistPages) * pageSize
  return { pageSize, pageCount, freelistPages, activeBytes }
}

// 容量与共享量按元数据汇总，冻结资格复用存储规则。
export function status(db: TxOrDb): StatusReport {
    const archive = db.all<{ payloads: number; rawBytes: number; compressedBytes: number }>(sql`
      select count(*) payloads, coalesce(sum(raw_bytes), 0) rawBytes, coalesce(sum(bytes), 0) compressedBytes
      from (select raw_bytes, length(payload) bytes from part_block union all select raw_bytes, length(payload) bytes from event_block)`)[0]
    // 容量投影只持有每包的固定大小元数据，内存随包数增长。
    const payloads = db
      .select({
        hash: ColdStorageTable.hash,
        kind: ColdStorageTable.kind,
        raw_bytes: ColdStorageTable.raw_bytes,
        compressed_bytes: ColdStorageTable.compressed_bytes,
        ref_count: ColdStorageTable.ref_count,
      })
      .from(ColdStorageTable)
      .all()
    // 真实 owner 索引提供共享量，也作为持久 ref_count 的独立核对来源。
    const counts = ownerCounts(
      db,
      payloads.map((row) => row.hash),
    )
    const coldOwners =
      (db
        .select({ value: sql<number>`count(*)` })
        .from(MessageTable)
        .where(isNotNull(MessageTable.cold_ref))
        .get()?.value ?? 0) +
      (db
        .select({ value: sql<number>`count(*)` })
        .from(Archive.physicalParts)
        .where(isNotNull(PartTable.cold_ref))
        .get()?.value ?? 0) +
      (db.select({ value: sql<number>`count(*)` }).from(SessionMessageTable).where(isNotNull(SessionMessageTable.cold_ref)).get()?.value ?? 0)
    const summaryOwners =
      db
        .select({ value: sql<number>`count(*)` })
        .from(SessionTable)
        .where(isNotNull(SessionTable.summary_ref))
        .get()?.value ?? 0
    const summaryPayloads = payloads.filter((row) => row.kind === "session-summary")
    // distinct 定位键给出包内被引用的条目数，用于估算条目级共享倍率。
    const keyCounts = packKeyStats(
      db,
      payloads.map((row) => row.hash),
    )
    const rawBytes = payloads.reduce((total, row) => {
      const owners = counts.get(row.hash) ?? 0
      // 逻辑展开量针对有 owner 的内容；孤立帧的在库占用另计。
      if (owners === 0) return total
      if (row.kind === "message-pack" || row.kind === "part-pack" || row.kind === "session-message-pack") {
        const distinctKeys = keyCounts.get(row.hash) ?? 0
        // 有效定位键集合为空时，该包的引用完整性由 verify 诊断。
        if (distinctKeys <= 0) return total
        // raw_bytes 是整包大小；按 owners/keys 等分估算，各条目的实际长度可不同。
        // 保留浮点字节估计，展示层负责单位换算与舍入。
        return total + (row.raw_bytes * owners) / distinctKeys
      }
      // 摘要与 v1 envelope 的每个引用都对应整份内容。
      return total + row.raw_bytes * owners
    }, 0)
    // 帧字节总量包含待清理的孤立帧，SQLite 页开销通过 activeBytes 单列。
    const compressedBytes = payloads.reduce((total, row) => total + row.compressed_bytes, 0)
    const referencedRawBytes = payloads.reduce(
      (total, row) => total + ((counts.get(row.hash) ?? 0) > 0 ? row.raw_bytes : 0),
      0,
    )
    const refCountMismatches = payloads.filter((row) => row.ref_count !== (counts.get(row.hash) ?? 0)).length
    // 孤立帧依据真实引用判定，保留持久计数漂移时的可回收空间信息。
    const orphans = payloads.filter((row) => (counts.get(row.hash) ?? 0) === 0).length
    return {
      ...pages(db),
      // 报表容量参考值以十进制字节表示。
      targetBytes: 1_500_000_000,
      // 资格计数与默认维护共用 root 7d / subagent 24h 的时钟定义。
      eligibleOwners: eligibleOwnerCount(db, Date.now(), SEVEN_DAYS_MS),
      coldOwners: coldOwners + db.all<{ n: number }>(sql`select count(*) n from part_loc`)[0].n,
      summaryOwners,
      summaryPayloads: summaryPayloads.length,
      summaryRawBytes: summaryPayloads.reduce((total, row) => total + row.raw_bytes, 0),
      summaryCompressedBytes: summaryPayloads.reduce((total, row) => total + row.compressed_bytes, 0),
      payloads: payloads.length + archive.payloads,
      rawBytes: rawBytes + archive.rawBytes,
      compressedBytes: compressedBytes + archive.compressedBytes,
      // 共享收益是逻辑展开与唯一内容之差，物理回收另由 SQLite 页数报告。
      sharedBytes: Math.max(0, rawBytes - referencedRawBytes),
      refCountMismatches,
      orphans: orphans + db.all<{ n: number }>(sql`select count(*) n from part_block where b not in (select b from part_loc)`)[0].n,
    }
}

const physicalParts = new QueryBuilder().select().from(PartTable).as("part")
type ArchivedOwner = { id: string; message_id: string; cold_ref: string | null; b: number }
type PartScope = {
  hashes?: readonly string[]
  sessionID?: string | SQLWrapper
  messageIDs?: readonly string[] | SQL
  partIDs?: readonly PartID[]
}
const partWhere = (scope: PartScope) => and(
  scope.hashes && sql`part.cold_ref in ${memberList(scope.hashes)}`,
  scope.sessionID === undefined ? undefined : sql`${sql.raw(scope.messageIDs ? "+part.session_id" : "part.session_id")} = ${scope.sessionID}`,
  scope.messageIDs && sql`part.message_id in ${memberList(scope.messageIDs)}`,
  scope.partIDs && sql`part.id in ${memberList(scope.partIDs)}`,
) ?? sql`1`
const memberList = (ids: readonly (string | number)[] | SQL) => ids instanceof SQL ? ids : sql`(select value from json_each(${JSON.stringify(ids)}))`
const frameRows = (raw: SQL | Buffer) => sql`json_each(CAST(${raw} AS TEXT), '$.rows') j`
const blockRows = (kind: "part" | "event") => frameRows(sql`archive_decode(a.payload, a.raw_bytes, ${sql.raw(`'${kind}'`)})`)
const eventRows = sql`select j.value ->> '$[0]' id, j.value ->> '$[1]' aggregate_id, j.value ->> '$[2]' seq,
  j.value ->> '$[3]' type, j.value ->> '$[4]' data
  from event_block a cross join ${blockRows("event")}`
const partRows = (join = sql`inner join`) => sql`select l.id, k.message_id, a.sid session_id,
  j.value ->> '$[3]' time_created, j.value ->> '$[4]' time_updated,
  j.value ->> '$[5]' data, j.value ->> '$[6]' cold_ref, unhex(j.value ->> '$[7]') cold_key, j.value ->> '$[8]' cold_stats
  from part_block a ${join} ${blockRows("part")}
  ${join} part_loc l indexed by sqlite_autoindex_part_loc_1 on l.id = j.value ->> '$[0]' and l.b = a.b
  ${join} part_link k indexed by sqlite_autoindex_part_link_1 on k.message_id = j.value ->> '$[1]' and k.b = a.b`
// 按块写回时固定连接顺序，避免成员表驱动同一帧反复解压。
const blockInsert = (kind: "part" | "event") => sql`insert into ${sql.identifier(kind)}
  (${sql.join(Object.values(getTableColumns(kind === "part" ? PartTable : EventTable)).map(column => sql.identifier(column.name)), sql`, `)})
  ${kind === "part" ? partRows(sql`cross join`) : eventRows}`
function partRelation(scope: PartScope) {
  const blocks = and(
    scope.partIDs && sql`a.b in (select b from part_loc where id in ${memberList(scope.partIDs)})`,
    scope.partIDs && scope.sessionID !== undefined ? sql`a.sid = ${scope.sessionID}` : undefined,
    scope.messageIDs && sql`a.b in (select b from part_link where message_id in ${memberList(scope.messageIDs)})`,
    scope.hashes && sql`a.b in (select b from block_ref where hash in ${memberList(scope.hashes)})`,
  )
  // 按块连接，避免同一帧按消息重复解压。
  const join = blocks ? sql`cross join` : undefined
  return sql`(select part.* from part ${scope.messageIDs !== undefined ? sql`indexed by part_message_id_id_idx` : sql``}
    where ${partWhere(scope)} union all
    ${partRows(join)} where ${blocks ?? sql`1`})`
}
function partReader(db: TxOrDb) {
  const members = db.select({ id: sql<string>`l.id` }).from(sql`json_each(${sql.placeholder("ids")}) j
    cross join part_loc l on l.id = j.value`).where(sql`l.b = ${sql.placeholder("block")}`).prepare()
  return (block: number, rows: ReturnType<typeof decodeArchive<"part">>["value"]["rows"]) => {
    const live = new Set(members.all({ block, ids: JSON.stringify(rows.map(row => row[0])) }).map(row => row.id))
    return rows.filter(row => live.has(row[0])).map(row => ({ id: row[0], message_id: row[1], session_id: row[2],
      time_created: row[3], time_updated: row[4], data: row[5], cold_ref: row[6], cold_key: row[7] === null ? null : Buffer.from(row[7], "hex"), cold_stats: row[8] }))
  }
}
type PartFrame = {
  payload: Uint8Array
  raw_bytes: number
  rows: ReturnType<typeof decodeArchive<"part">>["value"]["rows"]
}

type DecodedField = { payload: ColdDecodeJob["payload"]; result: ColdDecodeResult }

export class ReadWindow {
  frames = new Map<number, PartFrame>()
  fields = new Map<string, DecodedField>()
}

function decodePage(jobs: ColdDecodeJob[], window?: ReadWindow) {
  return Effect.gen(function* () {
    const decoded: ColdDecodeResult[] = []
    const pending = window ? jobs.filter(({ owner, payload }) => {
      const prev = window.fields.get(payload.hash)
      if (!prev || prev.result.owner !== owner || prev.payload.kind !== payload.kind ||
        prev.payload.codec !== payload.codec || prev.payload.raw_bytes !== payload.raw_bytes ||
        prev.payload.compressed_bytes !== payload.compressed_bytes ||
        Buffer.compare(prev.payload.payload, payload.payload) !== 0) return true
      decoded.push(prev.result)
      return false
    }) : jobs
    if (pending.length) {
      const fresh = yield* Effect.promise(() => decodeColdPayloads(pending))
      for (const result of fresh) decoded.push(result)
    }
    if (!window) return decoded
    const values = new Map(decoded.map(result => [result.hash, result]))
    const next = new Map<string, DecodedField>()
    // 预算按原始字节计。恢复出的对象可能持有字段引用，不能与下一页共享。
    let remaining = 4 * 1024 * 1024
    for (const { payload } of jobs) {
      const result = values.get(payload.hash)
      if (!result || payload.raw_bytes > remaining) continue
      remaining -= payload.raw_bytes
      next.set(result.hash, { payload, result: structuredClone(result) })
    }
    window.fields = next
    return decoded
  })
}

type VisitScope = {
  sessionIDs?: SessionID[]
  messageIDs?: MessageID[]
  types?: (typeof PartTable.$inferSelect)["data"]["type"][]
}

function selectedBlocks(tx: TxOrDb, scope: VisitScope) {
  const sessions = scope.sessionIDs ? inArray(sql`a.sid`, scope.sessionIDs) : undefined
  if (!scope.messageIDs) {
    return tx.all<{ b: number }>(sql`select b from part_block a where ${sessions ?? sql`1`}`)
      .map(row => ({ block: row.b, parents: undefined }))
  }
  const links = tx.all<{ b: number; message_id: MessageID }>(sql`
    select k.b, k.message_id from part_link k cross join part_block a on a.b = k.b
    where ${and(sessions, inArray(sql`k.message_id`, scope.messageIDs))}`)
  return Array.from(Map.groupBy(links, row => row.b), ([block, rows]) => ({
    block,
    parents: new Set(rows.map(row => row.message_id)),
  }))
}

function frameRowsForPage(stored: Omit<PartFrame, "rows">, prev?: PartFrame) {
  if (prev && prev.raw_bytes === stored.raw_bytes && Buffer.compare(prev.payload, stored.payload) === 0) {
    return prev.rows
  }
  return decodeArchive(stored.payload, stored.raw_bytes, "part").value.rows
}

export function visitPartRows(
  db: TxOrDb,
  scope: VisitScope,
  consume: (rows: (typeof PartTable.$inferSelect)[]) => void,
  window?: ReadWindow,
) {
  const where = and(scope.sessionIDs ? inArray(PartTable.session_id, scope.sessionIDs) : undefined,
    scope.messageIDs ? inArray(PartTable.message_id, scope.messageIDs) : undefined,
    scope.types ? inArray(sql`json_extract(${PartTable.data}, '$.type')`, scope.types) : undefined)
  // 消息页按索引取整行，避免 SQLite 为大字段建临时排序树。统计路径仍按全局 ID 翻页。
  const order = scope.messageIDs ? [PartTable.message_id, PartTable.id] : [PartTable.id]
  const visitPhysical = (tx: TxOrDb) => {
    let after: SQL | undefined
    while (true) {
      const rows = tx.select().from(physicalParts).where(and(where, after))
        .orderBy(...order).limit(DEFAULT_BATCH_SIZE).all()
      consume(rows)
      if (rows.length < DEFAULT_BATCH_SIZE) break
      const last = rows[rows.length - 1]
      after = scope.messageIDs
        ? sql`(${PartTable.message_id}, ${PartTable.id}) > (${last.message_id}, ${last.id})`
        : gt(PartTable.id, last.id)
    }
  }
  return db.transaction(tx => {
    visitPhysical(tx)
    const blocks = selectedBlocks(tx, scope)
    if (!blocks.length) {
      window?.frames.clear()
      return false
    }
    const readParts = partReader(tx)
    const readBlock = tx.select({ raw_bytes: sql<number>`raw_bytes`, payload: sql<Buffer>`payload` }).from(sql`part_block`)
      .where(sql`b = ${sql.placeholder("block")}`).prepare()
    const next = new Map<number, PartFrame>()
    // 块号可重用，提升会改变成员。只复用相邻批次中内容未变的帧。
    let remaining = 1024 * 1024
    for (const { block, parents } of blocks) {
      const stored = readBlock.all({ block })[0]
      const rows = frameRowsForPage(stored, window?.frames.get(block))
      const selected = rows.filter(row =>
        (!parents || parents.has(row[1])) && (!scope.types || scope.types.includes(row[5].type)))
      const retain = window && stored.raw_bytes <= remaining
      if (retain) {
        remaining -= stored.raw_bytes
        next.set(block, { ...stored, rows })
      }
      consume(readParts(block, retain ? structuredClone(selected) : selected))
    }
    if (window) window.frames = next
    return true
  }, { behavior: "deferred" })
}
type EventScope = { aggregateID?: string | SQLWrapper; after?: number; id?: string | SQLWrapper; seq?: number }
const eventWhere = (scope: EventScope) => and(
  scope.aggregateID === undefined ? undefined : sql`event.aggregate_id = ${scope.aggregateID}`,
  scope.id === undefined ? undefined : sql`event.id = ${scope.id}`,
  scope.seq === undefined ? undefined : sql`event.seq = ${scope.seq}`,
  scope.after === undefined ? undefined : sql`event.seq > ${scope.after}`,
) ?? sql`1`

export const Archive = {
  physicalParts,
  register(native: unknown) {
    if (!isRecord(native) || typeof native.function !== "function") throw new Error("SQLite scalar registration is unavailable")
    native.function("archive_decode", { deterministic: true }, (payload: unknown, size: unknown, kind: unknown) => {
      if (!(payload instanceof Uint8Array) || typeof size !== "number" || (kind !== "part" && kind !== "event"))
        throw new CorruptionError({ message: "Archive metadata is invalid" })
      return decodeArchive(payload, size, kind).raw
    })
  },
  bind(sync: TxOrDb, effect: SQLiteDialect) {
    const dialect: unknown = Reflect.get(sync, "dialect")
    if (!is(dialect, SQLiteSyncDialect)) throw new Error("SQLite sync dialect is unavailable")
    const parts = sql`select * from ${partRelation({})}`
    const source = (table: SQLiteSelectConfig["table"]) =>
      isTable(table) && extractUsedTable(table)[0] === "part" ? new Subquery(parts, {}, getTableName(table)) : table
    for (const current of [dialect, effect]) {
      const select = current.buildSelectQuery.bind(current)
      current.buildSelectQuery = config => select({ ...config, table: source(config.table),
        joins: config.joins?.map(join => ({ ...join, table: source(join.table) })) })
    }
  },
  parts: (scope: PartScope = {}) => new QueryBuilder().select(getTableColumns(PartTable))
    .from(new Subquery(sql`select * from ${partRelation(scope)}`, {}, "part")).where(partWhere(scope)).as("part"),
  events(scope: EventScope = {}) {
    const where = eventWhere(scope)
    const blocks = and(
      scope.aggregateID === undefined ? undefined : sql`a.sid = ${scope.aggregateID}`,
      scope.id === undefined ? undefined : sql`a.b = (select b from event_loc where id = ${scope.id})`,
      scope.seq === undefined ? undefined : sql`${scope.seq} between a.first_seq and a.last_seq`,
      scope.after === undefined ? undefined : sql`a.last_seq > ${scope.after}`,
    ) ?? sql`1`
    return new QueryBuilder().select(getTableColumns(EventTable)).from(new Subquery(sql`
      select event.* from event where ${where} union all select event.* from (${eventRows} where ${blocks}) event where ${where}`, {}, "event")).as("event")
  },
  readEvents(db: TxOrDb, scope: { aggregateID?: string; after?: number; exclude?: Readonly<Record<string, number>> } = {}) {
    const exclude = new Map(Object.entries(scope.exclude ?? {}))
    const where = and(eventWhere(scope), ...[...exclude].map(([aggregate, after]) => sql`(event.aggregate_id != ${aggregate} or event.seq > ${after})`))
    return db.transaction(tx => {
      const rows = tx.select().from(EventTable).where(where).all()
      const blocks = tx.all<{ b: number; raw_bytes: number; payload: Buffer }>(sql`
        select b, raw_bytes, payload from (select *, sid aggregate_id, last_seq seq from event_block) event where ${where}`)
      for (const block of blocks) {
        const frame = decodeArchive(block.payload, block.raw_bytes, "event").value
        for (const row of frame.rows) {
          if (row[2] <= Math.max(scope.after ?? -1, exclude.get(row[1]) ?? -1)) continue
          rows.push({ id: EventTable.id.mapFromDriverValue(row[0]), aggregate_id: row[1], seq: row[2], type: row[3], data: row[4] })
        }
      }
      return rows.sort((a, b) => a.seq - b.seq)
    }, { behavior: "deferred" })
  },
  promote(db: TxOrDb, ids: string[], scope?: { cold?: boolean; sessionID?: SessionID }) {
    const blocks = db.all<{ b: number }>(sql`select b from part_loc where id in ${memberList(ids)}
      ${scope?.sessionID ? sql`and (select sid from part_block where b = part_loc.b) = ${scope.sessionID}` : sql``}`)
    if (!blocks.length) return
    const rows = db.all<ArchivedOwner>(sql`${blockInsert("part")} where a.b in ${memberList(blocks.map(row => row.b))}
      and l.id in ${memberList(ids)} ${scope?.cold ? sql`and j.value ->> '$[6]' is not null` : sql``}
      returning id, message_id, cold_ref, (select b from part_loc where id=part.id) b`)
    if (!scope?.cold && rows.length !== blocks.length) throw new CorruptionError({ message: "Archive locator has no live Part" })
    Archive.detach(db, rows)
  },
  assertVacant(db: TxOrDb, ids: readonly string[]) {
    if (db.get(sql`select 1 from part_loc where id in (${sql.join(ids.map(id => sql`${id}`), sql`, `)}) limit 1`))
      throw new ValidationError({ message: "Fork target Part ID already exists" })
  },
  detach(db: TxOrDb, scope: PartScope | ArchivedOwner[]) {
    const rows = Array.isArray(scope) ? scope : db.all<ArchivedOwner>(sql`select part.id, part.message_id, part.cold_ref, l.b
      from ${Archive.parts(scope)} inner join part_loc l on l.id = part.id`)
    db.run(sql`delete from part_loc where id in ${memberList(rows.map(row => row.id))}`)
    for (const group of Map.groupBy(rows.filter(row => row.cold_ref), row => `${row.b}:${row.cold_ref}`).values()) {
      const ref = group[0]
      db.run(sql`update block_ref set n = n - ${group.length} where hash = ${ref.cold_ref} and b = ${ref.b}`)
      db.run(sql`delete from block_ref where hash = ${ref.cold_ref} and b = ${ref.b} and n = 0`)
    }
    for (const row of new Map(rows.map(row => [`${row.b}:${row.message_id}`, row])).values()) db.run(sql`delete from part_link where message_id = ${row.message_id} and b = ${row.b}
      and not exists (select 1 from part_loc l where l.b = part_link.b and l.parent = part_link.parent
        and l.id between (select first_id from part_block where b = ${row.b}) and (select last_id from part_block where b = ${row.b}))`)
    return rows.flatMap(row => row.cold_ref ? [row.cold_ref] : [])
  },
  verify(db: TxOrDb, repair: boolean) {
    const drift = new Map<number, Map<string | null, (typeof PartTable.$inferSelect)[]>>()
    const result = { parts: new Array<typeof PartTable.$inferSelect>(), checkedPayloads: 0, corruptPayloads: 0, corruptOwners: 0 }
    const readParts = partReader(db)
    for (const kind of ["part", "event"] as const) {
      const failures = result.corruptPayloads
      let live = 0
      db.all<{ b: number }>(sql`select b from ${sql.identifier(`${kind}_block`)}`).forEach(block => {
        result.checkedPayloads++
        try {
          const stored = db.all<{ raw_bytes: number; payload: Buffer }>(sql`select raw_bytes, payload from ${sql.identifier(`${kind}_block`)} where b = ${block.b}`)[0]
          const frame = decodeArchive(stored.payload, stored.raw_bytes, kind)
          const directory = db.all<{ live: number; duplicates: number }>(sql`
            select count(distinct l.id) live, count(*) - count(distinct l.id) + count(distinct hot.id) +
              coalesce(sum(${kind === "part" ? sql`l.parent is not (select parent from part_link where b = l.b and message_id = j.value ->> '$[1]')` : sql`0`}), 0) duplicates
            from ${frameRows(frame.raw)}
            cross join ${sql.identifier(`${kind}_loc`)} l on l.id = j.value ->> '$[0]' and l.b = ${block.b}
            left join ${sql.identifier(kind)} hot on hot.id = l.id`)[0]
          live += directory.live
          result.corruptOwners += directory.duplicates + (kind === "event" ? frame.value.rows.length - directory.live : 0)
          if (frame.value.kind === "event") return
          const rows = readParts(block.b, frame.value.rows)
          if (rows.length !== directory.live) result.corruptOwners++
          const expected = Map.groupBy(rows.filter(row => row.cold_ref !== null), row => row.cold_ref)
          const refs = db.all<{ hash: string; n: number }>(sql`select hash, n from block_ref where b = ${block.b}`)
          if (refs.length !== expected.size || refs.some(row => expected.get(row.hash)?.length !== row.n)) drift.set(block.b, expected)
          result.parts.push(...rows)
        } catch {
          result.corruptPayloads++
        }
      })
      // 每类目录只扫描一次；块内用 tuple ID 点查，损坏块无法解码时只报告可证明的缺块定位。
      const directory = db.all<{ total: number; missing: number }>(sql`
        select count(*) total, coalesce(sum(a.b is null), 0) missing from ${sql.identifier(`${kind}_loc`)} l
        left join ${sql.identifier(`${kind}_block`)} a on a.b = l.b`)[0]
      result.corruptOwners += result.corruptPayloads === failures ? directory.total - live : directory.missing
    }
    if (repair && !result.corruptOwners && !result.corruptPayloads) drift.forEach((refs, b) => {
      db.run(sql`delete from block_ref where b = ${b}`)
      refs.forEach((group, hash) => db.run(sql`insert into block_ref (hash,b,n) values (${hash},${b},${group.length})`))
    })
    else result.corruptOwners += drift.size
    return result
  },
  cleanup(db: TxOrDb, remove: boolean) {
    const rows = db.all<{ bytes: number }>(remove
      ? sql`delete from part_block where b not in (select b from part_link) returning length(payload) bytes`
      : sql`select length(payload) bytes from part_block where b not in (select b from part_link)`)
    return { count: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0) }
  },
  expandBatch(db: TxOrDb, sessionID?: string) {
    return db.transaction(tx => {
      const scope = sessionID === undefined ? sql`1` : sql`sid = ${sessionID}`
      const block = tx.get<{ kind: "part" | "event"; b: number; sid: string; first_seq: number; last_seq: number }>(sql`
        select 'part' kind, b, sid, 0 first_seq, 0 last_seq from part_block where ${scope} union all
        select 'event' kind, b, sid, first_seq, last_seq from event_block where ${scope} limit 1`)
      if (!block) return false
      tx.run(sql`${blockInsert(block.kind)} where a.b = ${block.b}`)
      if (block.kind === "event") tx.run(sql`delete from event_user where sid = ${block.sid} and seq between ${block.first_seq} and ${block.last_seq}`)
      tx.run(sql`delete from ${sql.identifier(`${block.kind}_block`)} where b = ${block.b}`)
      return true
    }, { behavior: "immediate" })
  },
}

export * as ColdStore from "./cold-store"
