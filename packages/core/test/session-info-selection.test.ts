import { expect, test } from "bun:test"
import { Database } from "../src/database/database"
import { Effect } from "effect"
import { ProjectTable } from "../src/project/sql"
import { ProjectV2 } from "../src/project"
import { SessionTable } from "../src/session/sql"
import { AbsolutePath } from "../src/schema"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { SQLiteSyncDialect } from "drizzle-orm/sqlite-core"
import { CompactionBoundary } from "../src/session/compaction-boundary"
import { selection } from "../src/session/info"
import { SessionSchema } from "../src/session/schema"

test.each(["ses_projection_a", "ses_projection_b"])("binds request history to one Session identity: %s", (value) => {
  const id = SessionSchema.ID.make(value)
  const query = new SQLiteSyncDialect().sqlToQuery(selection(id).request)
  // 相关外层列会把同一历史CTE重复展开；真实参数是此性能回归的边界。
  expect(query.params.length).toBeGreaterThan(0)
  expect(query.params.every((parameter) => parameter === id)).toBe(true)
  expect(query.sql).not.toContain('"session"."id"')
})

test("keeps one prepared statement shape across Session identities", () => {
  const dialect = new SQLiteSyncDialect()
  const first = dialect.sqlToQuery(selection(SessionSchema.ID.make("ses_projection_a")).request)
  const second = dialect.sqlToQuery(selection(SessionSchema.ID.make("ses_projection_b")).request)
  expect(first.sql).toBe(second.sql)
  expect(first.params).not.toEqual(second.params)
})

test("request and boundary projections stay within indexed ranges", () => Effect.runPromise(Effect.gen(function* () {
  const database = yield* Database.Service
  const db = database.sync.$client
  database.sync.insert(ProjectTable).values({ id: ProjectV2.ID.global, worktree: AbsolutePath.make("/project"), sandboxes: [] }).run()
  database.sync.insert(SessionTable).values({ id: SessionSchema.ID.make("ses_projection_plan"), project_id: ProjectV2.ID.global,
    slug: "projection", directory: "/project", title: "projection", version: "test" }).run()
  const query = new SQLiteSyncDialect().sqlToQuery(selection(SessionSchema.ID.make("ses_projection_plan")).request)
  const plan = db.query<{ detail: string }, string[]>(`EXPLAIN QUERY PLAN SELECT ${query.sql}`).all(...query.params.map(String))
  // 验证访问范围而非毫秒阈值，慢 CI 主机不应改变正确性判断。
  expect(plan.filter(row => /SEARCH p USING INDEX part_session_idx/.test(row.detail))).toEqual([])
  expect(plan.filter(row => /SEARCH p USING INDEX part_message_id_id_idx/.test(row.detail)).length).toBeGreaterThanOrEqual(2)
  // a 只是存在性探针；真正读取助手集合的 m 也必须同时按 Session 和 parentID 点查。
  expect(plan.some(row => row.detail.includes("SEARCH m USING INDEX message_session_parent_time_created_id_idx (session_id=? AND <expr>=?)"))).toBe(true)
  // 在同一真实投影上改变生命周期，prepared 数值仍应可读；不是为测试复制 SQL 选择规则。
  const message = db.query("INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, 1, ?)")
  message.run("u", "ses_projection_plan", 1, JSON.stringify({ role: "user" }))
  message.run("a", "ses_projection_plan", 2, JSON.stringify({
    role: "assistant", parentID: "u", time: { created: 2 },
    inputEstimate: { input: 777, bodyChars: 3108, confirmed: false },
  }))
  const estimate = () => db.query<{ estimate: number | null }, string[]>(
    `SELECT json_extract(${query.sql}, '$.estimatedInput') AS estimate`,
  ).get(...query.params.map(String))
  expect(estimate()).toEqual({ estimate: 777 })
  db.exec("UPDATE message SET data = json_set(data, '$.time.completed', 3) WHERE id = 'a'")
  expect(estimate()).toEqual({ estimate: 777 })
  // 零报告与已有估算取最大值，不能把777输入估算清除。
  db.query("INSERT INTO part (id, session_id, message_id, time_created, time_updated, data) VALUES (?, ?, ?, 1, 1, ?)").run(
    "finish", "ses_projection_plan", "a", JSON.stringify({
      type: "step-finish", tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    }),
  )
  // 零记录及完成消息均保留已有估算，直到出现非零用量。
  expect(estimate()).toEqual({ estimate: 777 })
  db.exec("UPDATE message SET data = json_set(data, '$.inputEstimate.confirmed', json('true')) WHERE id = 'a'")
  expect(estimate()).toEqual({ estimate: 777 })
  // 执行历史中的子调用不属于下一次模型请求，不能把末步 1000/10 遮成 pending。
  db.exec("UPDATE part SET data = json_set(data, '$.tokens.input', 1000, '$.tokens.output', 10) WHERE id = 'finish'")
  expect(estimate()).toEqual({ estimate: null })
  db.query("INSERT INTO part (id, session_id, message_id, time_created, time_updated, data) VALUES (?, ?, ?, 1, 1, ?)").run(
    "z-child", "ses_projection_plan", "a", JSON.stringify({ type: "tool", metadata: { executeParent: "call" } }),
  )
  expect(db.query<{ input: number }, string[]>(`SELECT json_extract(${query.sql}, '$.stepInput') AS input`).get(...query.params.map(String))).toEqual({ input: 1000 })
  // 解释真实边界读取器发出的查询，不在测试中复制其业务筛选逻辑。
  const boundaryPlan: string[] = []
  CompactionBoundary.latest(drizzle({ client: db, logger: {
    logQuery(query, params) {
      boundaryPlan.push(...db.query<{ detail: string }, string[]>(`EXPLAIN QUERY PLAN ${query}`).all(...params.map(String)).map(row => row.detail))
    },
  } }), SessionSchema.ID.make("ses_projection_plan"))
  expect(boundaryPlan.some(detail => detail.includes("USING INDEX message_session_compaction_time_created_id_idx"))).toBe(true)
  db.clearQueryCache()
}).pipe(Effect.provide(Database.layerFromPath(":memory:")), Effect.scoped)))
