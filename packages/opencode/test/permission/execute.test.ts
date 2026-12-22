import { expect } from "bun:test"
import { Deferred, Effect, Exit, Fiber, Layer, Schema } from "effect"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { CrossSpawnSpawner } from "@opencode-ai/core/cross-spawn-spawner"
import { Permission } from "@/permission"
import { PermissionReviewer } from "@/permission/reviewer/service"
import { EventV2Bridge } from "@/event-v2-bridge"
import { Config } from "@/config/config"
import { InstanceStore } from "@/project/instance-store"
import { InstanceBootstrap } from "@/project/bootstrap"
import { SessionID, MessageID } from "@/session/schema"
import { TestInstance } from "../fixture/fixture"
import { TestConfig } from "../fixture/config"
import { awaitWithTimeout, pollWithTimeout, testEffect } from "../lib/effect"
import { PermissionV1 } from "@opencode-ai/core/v1/permission"

const it = testEffect(LayerNode.compile(LayerNode.group([
  Permission.node, EventV2Bridge.node, Config.node, InstanceStore.node, CrossSpawnSpawner.node,
]), [
  [InstanceStore.bootstrapNode, Layer.succeed(InstanceBootstrap.Service, { run: Effect.void })],
  [Config.node, TestConfig.layer()],
]))

it.instance("execute batches preflight while child AUTO requests use ordinary review", () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const permission = yield* Permission.Service
  const events = yield* EventV2Bridge.Service
  const starts: string[] = []
  const completed: string[] = []
  // 父级预审与子工具的原生审批分别发布各自身份的事件。
  const unsubscribe = yield* events.listen((event) => Effect.sync(() => {
    if (event.type === Permission.Event.ReviewStarted.type) starts.push(Schema.decodeUnknownSync(Permission.Event.ReviewStarted.data)(event.data).permission)
    if (event.type === Permission.Event.ReviewCompleted.type) completed.push(Schema.decodeUnknownSync(Permission.Event.ReviewCompleted.data)(event.data).outcome)
  }))
  yield* Effect.addFinalizer(() => unsubscribe)
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-review" }
  const ruleset = [{ permission: "*", pattern: "*", action: "auto" as const }]
  const request = (command: string) => ({ permission: "bash", patterns: [command], always: [], metadata: { command, cwd: instance.directory, shell: "bash" } })
  const code = 'await tools.$opencode.bash({command:"git push origin one"}); await tools.$opencode.bash({command:"git push origin two"});'
  const input = { sessionID, tool, ruleset, agent: "build", code,
    calls: [{ tool: "bash", input: { command: "git push origin one" } }, { tool: "bash", input: { command: "git push origin two" } }],
    stop: (reason: Error) => { throw reason } }
  const review = { review: (input: Parameters<PermissionReviewer.Interface["review"]>[0]) => Effect.sync(() => {
    expect(input.tool).toEqual(tool)
    if (input.permission === "execute") expect(input.metadata.code).toBe(code)
    return { action: "allow" as const, reason: "authorized test action", reviewID: input.reviewID, risk_level: "medium" as const, user_authorization: "high" as const }
  }) }
  yield* Effect.gen(function* () {
    const scope = yield* permission.beginExecute(input)
    // 两条已观察的命令合并为一次父级预审。
    expect(starts).toEqual(["execute"])
    yield* scope.ask({ ...request("git push origin one"), sessionID, tool, ruleset })
    yield* scope.ask({ ...request("git push origin two"), sessionID, tool, ruleset })
    expect(starts).toEqual(["execute", "bash", "bash"])
    expect(completed).toEqual(["allow", "allow", "allow"])
    // 同 Session 的下一段代码拥有新的审批寿命，不能借用上一段的批准。
    const next = yield* permission.beginExecute(input)
    expect(starts).toEqual(["execute", "bash", "bash", "execute"])
    yield* next.ask({ ...request("git push origin one"), sessionID, tool, ruleset })
    expect(starts).toEqual(["execute", "bash", "bash", "execute", "bash"])
    expect(completed).toEqual(["allow", "allow", "allow", "allow", "allow"])
  }).pipe(Effect.provideService(PermissionReviewer.Service, review))
}))

it.instance("execute preflight deduplicates overlapping atomic reasons", () => Effect.gen(function* () {
  const permission = yield* Permission.Service
  const reasons: string[] = []
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-atomic-reasons" }
  // 两个真实 Git 请求共享全局 flag，但各自拥有不同的状态变更原因。
  const calls = [
    { tool: "bash", input: { command: "git -c core.hooksPath=/tmp/x push origin main" } },
    { tool: "bash", input: { command: "git -c core.hooksPath=/tmp/y reset --hard HEAD" } },
  ]
  yield* permission.beginExecute({
    sessionID, tool, code: "atomic reason preflight", calls, agent: "build",
    ruleset: [{ permission: "*", pattern: "*", action: "auto" }],
    stop: (reason) => { throw reason },
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
    reasons.push(input.precheck.reason)
    return { action: "allow" as const, reason: "authorized test action", reviewID: input.reviewID, risk_level: "medium" as const, user_authorization: "high" as const }
  }) }))
  // 独立预期来自两条 Git 分类规则：全局 flag 只能保留一次，push/reset 不得丢失。
  expect(reasons).toHaveLength(1)
  expect(reasons[0]!.split("\n")).toEqual([
    "git state-changing command requires explicit approval",
    "git global flag injects configuration or binary path",
    "destructive git reset requires explicit approval",
  ])
}))

it.instance("execute child AUTO review receives final arguments without parent evidence", () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const permission = yield* Permission.Service
  const reviews: { permission: string; reason: string; metadata: Readonly<Record<string, unknown>> }[] = []
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-new-reason" }
  const ruleset = [{ permission: "*", pattern: "*", action: "auto" as const }]
  const command = "git push origin main"
  const request = (value: string) => ({
    sessionID, tool, ruleset, permission: "bash", patterns: [value], always: [],
    metadata: { command: value, cwd: instance.directory, shell: "bash" },
  })
  yield* Effect.gen(function* () {
    const scope = yield* permission.beginExecute({
      sessionID, tool, ruleset, agent: "build", code: "git push composition",
      calls: [{ tool: "bash", input: { command } }], stop: (reason) => { throw reason },
    })
    yield* scope.ask(request(command))
    const changed = "git -c core.hooksPath=/tmp/x push origin main"
    yield* scope.ask(request(changed))
    yield* scope.ask(request(changed))
    expect(reviews.map((review) => review.permission)).toEqual(["execute", "bash", "bash", "bash"])
    const review = reviews[2]
    expect(review.permission).toBe("bash")
    expect(review.reason.split("\n")).toEqual([
      "git state-changing command requires explicit approval",
      "git global flag injects configuration or binary path",
    ])
    expect(review.metadata).toMatchObject({ command: changed, cwd: instance.directory, shell: "bash" })
    expect(review.metadata.actual).toBeUndefined()
    // 最终审查证据不得重新嵌套宿主规则或已删除的 trigger。
    expect(JSON.stringify(review.metadata)).not.toContain("ruleset")
    expect(JSON.stringify(review.metadata)).not.toContain("trigger")
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
    reviews.push({ permission: input.permission, reason: input.precheck.reason, metadata: input.metadata })
    return { action: "allow" as const, reason: "authorized test action", reviewID: input.reviewID, risk_level: "medium" as const, user_authorization: "high" as const }
  }) }))
}))

it.instance("execute child AUTO requests retain their own risk and reasons", () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const permission = yield* Permission.Service
  const reviews: { level: string; reason: string }[] = []
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-reason-upper-bound" }
  const ruleset = [{ permission: "*", pattern: "*", action: "auto" as const }]
  const request = (command: string) => ({
    sessionID, tool, ruleset, permission: "bash", patterns: [command], always: [],
    metadata: { command, cwd: instance.directory, shell: "bash" },
  })
  yield* Effect.gen(function* () {
    const scope = yield* permission.beginExecute({ sessionID, tool, ruleset, agent: "build", code: "monotonic reasons", calls: [], stop: (reason) => { throw reason } })
    yield* scope.ask(request("shutdown -h now"))
    yield* scope.ask(request("git status"))
    yield* scope.ask(request("git push origin main"))
    expect(reviews.map((review) => review.level)).toEqual(["dangerous", "cautious"])
    expect(reviews[1].reason.split("\n")).toEqual([
      "git state-changing command requires explicit approval",
    ])
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
    reviews.push({ level: input.precheck.level, reason: input.precheck.reason })
    return { action: "allow" as const, reason: "authorized test action", reviewID: input.reviewID, risk_level: "high" as const, user_authorization: "high" as const }
  }) }))
}))

it.instance("execute uses ordinary AUTO classification and stops admission after denial", () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const permission = yield* Permission.Service
  const levels: string[] = []
  const stopped: Error[] = []
  const context = { sessionID: SessionID.descending(), tool: { messageID: MessageID.ascending(), callID: "execute-levels" },
    ruleset: [{ permission: "*", pattern: "*", action: "auto" as const }] }
  const request = (command: string) => ({ ...context, permission: "bash", patterns: [command], always: [], metadata: { command, cwd: instance.directory, shell: "bash" } })
  yield* Effect.gen(function* () {
    // 只向权限入口交事实；真实高危命令从未交给 Shell 执行。
    const scope = yield* permission.beginExecute({ ...context,
      code: "dynamic composition", calls: [], agent: "build", stop: (error) => { stopped.push(error) } })
    yield* scope.ask(request("git push origin main"))
    yield* scope.ask(request("shutdown -h now"))
    yield* scope.ask(request("git push origin next"))
    expect(levels).toEqual(["cautious", "dangerous", "cautious"])
    expect(Exit.isFailure(yield* scope.ask(request("rm -rf /")).pipe(Effect.exit))).toBe(true)
    expect(Exit.isFailure(yield* scope.ready().pipe(Effect.exit))).toBe(true)
    expect(stopped.length).toBeGreaterThan(0)
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
    levels.push(input.precheck.level)
    return { action: "allow" as const, reason: "fixture", reviewID: input.reviewID, risk_level: "high" as const, user_authorization: "high" as const }
  }) }))
}))

it.instance("execute child allow follows ordinary allow without an extra forbidden check", () => Effect.gen(function* () {
  const permission = yield* Permission.Service
  const instance = yield* TestInstance
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-allow-parity" }
  const ruleset = Permission.fromConfig({ "*": "allow" })
  const stopped: Error[] = []
  const reviews: string[] = []
  yield* Effect.gen(function* () {
    const scope = yield* permission.beginExecute({ sessionID, tool, ruleset, agent: "build",
      code: "permission-only comparison", calls: [], stop: (error) => { stopped.push(error) } })
    // 只提交分类字符串，不调用 Shell 或启动进程。
    const request = { sessionID, tool, ruleset, permission: "bash", patterns: ["rm -rf /"], always: [],
      metadata: { command: "rm -rf /", cwd: instance.directory, shell: "bash" } }
    yield* permission.ask(request)
    yield* scope.ask(request)
    expect(reviews).toEqual([])
    expect(stopped).toEqual([])
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
    reviews.push(input.permission)
    return { action: "allow" as const, reason: "unexpected review", reviewID: input.reviewID, risk_level: "low" as const, user_authorization: "high" as const }
  }) }))
}))

it.instance("strict execute reviews the initial general scope once", () => Effect.gen(function* () {
  // ruleset=allow 与 strict 同时存在，确保普通规则放行不会伪造本次整体批准。
  const permission = yield* Permission.Service
  const levels: string[] = []
  yield* Effect.gen(function* () {
    const scope = yield* permission.beginExecute({ sessionID: SessionID.descending(), tool: { messageID: MessageID.ascending(), callID: "execute-strict" },
      code: "return 1", calls: [], ruleset: [{ permission: "*", pattern: "*", action: "allow" }], agent: "build", stop: (error) => { throw error } })
    yield* scope.ready()
    // 等待入口只观察当前审批；strict 的首次审查不会因此再被发起。
    expect(levels).toEqual(["general"])
  }).pipe(
    Effect.provideService(Config.Service, TestConfig.make({ get: () => Effect.succeed({ permission: { auto_review: { strict: true } } }) })),
    Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
      levels.push(input.precheck.level)
      return { action: "allow" as const, reason: "fixture", reviewID: input.reviewID, risk_level: "low" as const, user_authorization: "high" as const }
    }) }),
  )
}))

it.instance("one human approval satisfies both AUTO routing and explicit parent ask", () => Effect.gen(function* () {
  const permission = yield* Permission.Service
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-parent-ask" }
  // user reviewer 是既有路由，父 execute 的显式 ask 应消费同一次人工批准。
  const pending = yield* permission.beginExecute({ sessionID, tool, code: "git push fixture", calls: [], agent: "build",
    ruleset: [{ permission: "*", pattern: "*", action: "allow" }, { permission: "execute", pattern: "*", action: "ask" }],
    stop: () => {},
  }).pipe(Effect.provideService(Config.Service, TestConfig.make({ get: () => Effect.succeed({ permission: {
    approvals_reviewer: "user", auto_review: { strict: true },
  } }) })), Effect.forkScoped)
  const request = yield* pollWithTimeout(permission.list().pipe(Effect.map((items) => items[0])), "parent approval not presented")
  expect(request.tool).toEqual(tool)
  yield* permission.reply({ requestID: request.id, reply: "once" })
  // 只回复一次；多弹一次窗会使 join 保持等待，而非伪造第二次自动回复。
  yield* awaitWithTimeout(Fiber.join(pending), "duplicate parent approval", "2 seconds")
  expect(yield* permission.list()).toEqual([])
}))

it.instance("execute honors read and external directory allows and reviews only auto patterns", () => Effect.gen(function* () {
  const permission = yield* Permission.Service
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-env-auto" }
  const ruleset = Permission.fromConfig({
    "*": "allow",
    bash: "auto",
    read: { "*": "auto", "*.env": "ask", "*.env.*": "ask", "*.env.example": "allow" },
    external_directory: { "*": "auto", "/tmp/opencode/*": "allow" },
  })
  // 末尾 .env.example allow 模拟真实默认规则，防止把含 ask 的混合 Read 误当整工具静态 allow。
  const scope = yield* permission.beginExecute({ sessionID, tool, code: "read env", calls: [], ruleset, agent: "auto", stop: (error) => { throw error } })
  const read = (pattern: string) => scope.ask({ sessionID, tool, permission: "read", patterns: [pattern], always: [], metadata: {}, ruleset })
  const reviews: string[] = []
  yield* Effect.gen(function* () {
    yield* read("config/jp/dashboard.env")
    expect(reviews).toEqual(["read"])
    reviews.length = 0
    // 静态 allow 使用独立 scope，避免复用前一 ENV 审批 reason 而形成假绿。
    const allowed = yield* permission.beginExecute({ sessionID, tool: { ...tool, callID: "execute-env-allow" }, code: "allowed env", calls: [], ruleset, agent: "auto", stop: (error) => { throw error } })
    yield* allowed.ask({ sessionID, tool, permission: "read", patterns: ["config/jp/dashboard.env.example"], always: [], metadata: {}, ruleset })
    const external = { sessionID, tool, permission: "external_directory", patterns: ["/tmp/opencode/*"], always: [], metadata: { action_kind: "tool", tool: "read" }, ruleset }
    yield* permission.ask(external)
    yield* allowed.ask(external)
    expect(reviews).toEqual([])
    yield* allowed.ask({ ...external, patterns: ["/tmp/other/*"] })
    expect(reviews).toEqual(["external_directory"])
    reviews.length = 0
    // 混合 patterns 只允许 autoPatterns 进入分类；静态 allow 的 ENV 不得搭另一资源的 reviewer 便车。
    const mixed = yield* permission.beginExecute({ sessionID, tool: { ...tool, callID: "execute-env-mixed" }, code: "mixed env", calls: [], ruleset, agent: "auto", stop: (error) => { throw error } })
    yield* mixed.ask({ sessionID, tool, permission: "read", patterns: ["note.txt", "config/jp/dashboard.env.example"], always: [], metadata: {}, ruleset })
    expect(reviews).toEqual([])
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
    reviews.push(input.permission)
    return { action: "allow" as const, reason: "bounded env read", reviewID: input.reviewID, risk_level: "medium" as const, user_authorization: "high" as const }
  }) }))
}))

it.instance("execute keeps non-auto env reads on the original manual path", () => Effect.gen(function* () {
  const permission = yield* Permission.Service
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-env-manual" }
  // 父 execute 的静态 allow 只覆盖脚本整体，不能替叶子 ENV 触发 reviewer 或取消人工。
  const scope = yield* permission.beginExecute({ sessionID, tool, code: "manual env", calls: [],
    ruleset: [{ permission: "execute", pattern: "*", action: "allow" }], agent: "build", stop: (error) => { throw error } })
  const reviews: string[] = []
  const pending = yield* scope.ask({ sessionID, tool, permission: "read", patterns: ["config/jp/dashboard.env"], always: [], metadata: {},
    ruleset: [{ permission: "read", pattern: "*", action: "ask" }] }).pipe(
      Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.sync(() => {
        reviews.push(input.permission)
        return { action: "allow" as const, reason: "unexpected reviewer", reviewID: input.reviewID, risk_level: "medium" as const, user_authorization: "high" as const }
      }) }),
      Effect.forkScoped,
    )
  // 先等待真实 pending 再断言 reviewer 次数，避免异步审查尚未登记就形成假绿。
  const request = yield* pollWithTimeout(permission.list().pipe(Effect.map((items) => items[0])), "manual env approval not presented")
  // 非 auto 的新 ENV 分类不得截获到 reviewer；人工审批仍由叶子的原 ask 负责。
  expect(reviews).toEqual([])
  yield* permission.reply({ requestID: request.id, reply: "once" })
  yield* Fiber.join(pending)
}))

it.instance("explicit child ask remains separate from whole-script AUTO approval", () => Effect.gen(function* () {
  // 先完成无风险父批准，再让叶子显式 ask；它们是两个不同授权渠道。
  const permission = yield* Permission.Service
  const events = yield* EventV2Bridge.Service
  const asked = yield* Deferred.make<PermissionV1.Request>()
  const unsubscribe = yield* events.listen((event) => event.type === Permission.Event.Asked.type
    ? Deferred.succeed(asked, Schema.decodeUnknownSync(Permission.Event.Asked.data)(event.data)).pipe(Effect.asVoid) : Effect.void)
  yield* Effect.addFinalizer(() => unsubscribe)
  const sessionID = SessionID.descending()
  const tool = { messageID: MessageID.ascending(), callID: "execute-ask" }
  const scope = yield* permission.beginExecute({ sessionID, tool, code: "read fixture", calls: [],
    ruleset: [{ permission: "*", pattern: "*", action: "allow" }], agent: "build", stop: (error) => { throw error } })
  const pending = yield* scope.ask({ sessionID, tool: { ...tool, callID: "execute-ask/1" }, permission: "read", patterns: ["note.txt"], always: [], metadata: {},
    ruleset: [{ permission: "read", pattern: "*", action: "ask" }] }).pipe(Effect.forkScoped)
  const request = yield* Deferred.await(asked)
  // 等真实 Asked 事件再回复，既验证身份，也避免测试先回复尚未登记的请求。
  expect(request.tool?.callID).toBe("execute-ask/1")
  expect(request.permission).toBe("read")
  yield* permission.reply({ requestID: request.id, reply: "once" })
  yield* Fiber.join(pending)
  // 完成后观察公开 pending 列表，确保询问 Deferred 的生命周期已经收尾。
  expect(yield* permission.list()).toEqual([])
  // race 败方撤销的是未获执行机会的申请；用户从未拒绝父脚本。
  const canceled = yield* scope.ask({ sessionID, tool, permission: "read", patterns: ["next.txt"], always: [], metadata: {},
    ruleset: [{ permission: "read", pattern: "*", action: "ask" }] }).pipe(Effect.forkScoped)
  yield* pollWithTimeout(permission.list().pipe(Effect.map((items) => items[0])), "child approval not presented")
  yield* Fiber.interrupt(canceled)
  expect(Exit.isSuccess(yield* scope.ready().pipe(Effect.exit))).toBe(true)
  expect(yield* permission.list()).toEqual([])
}))

it.instance("child denial stops subsequent tool admission before its body", () => Effect.gen(function* () {
  const instance = yield* TestInstance
  const permission = yield* Permission.Service
  const reviewing = yield* Deferred.make<void>()
  const release = yield* Deferred.make<void>()
  const entered = yield* Deferred.make<void>()
  const context = { sessionID: SessionID.descending(), tool: { messageID: MessageID.ascending(), callID: "execute-wait" },
    ruleset: [{ permission: "*", pattern: "*", action: "auto" as const }] }
  yield* Effect.gen(function* () {
    const scope = yield* permission.beginExecute({ ...context, code: "queued composition", calls: [], agent: "build", stop: () => {} })
    // 原分类器只分析命令；该测试的唯一真实效果是等待之后的自有临时文件。
    const pending = yield* scope.ask({ ...context, permission: "bash", patterns: ["git push"], always: [],
      metadata: { command: "git push", shell: "bash", cwd: instance.directory },
    }).pipe(Effect.exit, Effect.forkScoped)
    yield* Deferred.await(reviewing)
    yield* Deferred.succeed(release, undefined)
    expect(Exit.isFailure(yield* Fiber.join(pending))).toBe(true)
    const queued = yield* Effect.gen(function* () {
      yield* Deferred.succeed(entered, undefined)
      yield* scope.ready()
      yield* Effect.promise(() => Bun.write(`${instance.directory}/blocked.txt`, "unexpected"))
    }).pipe(Effect.exit, Effect.forkScoped)
    yield* Deferred.await(entered)
    expect(Exit.isFailure(yield* Fiber.join(queued))).toBe(true)
    // 后续工具的宿主准入仍观察 terminal 写入的停止状态。
    expect(yield* Effect.promise(() => Bun.file(`${instance.directory}/blocked.txt`).exists())).toBe(false)
  }).pipe(Effect.provideService(PermissionReviewer.Service, { review: (input) => Effect.gen(function* () {
    yield* Deferred.succeed(reviewing, undefined)
    yield* Deferred.await(release)
    return { action: "deny", reason: "fixture denied", reviewID: input.reviewID, risk_level: "medium", user_authorization: "low" }
  }) }))
}))
