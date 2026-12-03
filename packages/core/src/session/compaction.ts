export * as SessionCompaction from "./compaction"

import { isContextOverflowFailure, InvalidProviderOutputReason, LLM, LLMError, LLMEvent, Message, type LLMRequest, type Model } from "@opencode-ai/llm"
import { Array, Cause, DateTime, Effect, Exit, Stream } from "effect"
import { and, eq, inArray } from "drizzle-orm"
import type { Config } from "../config"
import { EventV2 } from "../event"
import type { Database } from "../database/database"
import { EventTable } from "../event/sql"
import { SessionEvent } from "./event"
import { SessionMessage } from "./message"
import { SessionSchema } from "./schema"
import { Token } from "../util/token"
import { tokens } from "./runner/publish-llm-event"
import { ModelV2 } from "../model"
import { ProviderV2 } from "../provider"
import { SessionRunnerModel } from "./runner/model"
import { SessionRetry } from "./retry"
import { SessionV1 } from "../v1/session"
import { SessionMemento } from "./compaction-memento"
import { SessionHistory } from "./history"
import { truncateForCompaction } from "../util/output-notice"
import { FileEvidence } from "./file-evidence"
import type { FSUtil } from "../fs-util"
import type { SessionTodo } from "./todo"

const DEFAULT_BUFFER = 20_000
const DEFAULT_BUFFER_MIN = 5_000
const DEFAULT_KEEP_TOKENS = 8_000
const TOOL_OUTPUT_MAX_CHARS = 2_000
// 保留输出尾部错误信息；中部恢复引用由下方序列化器单独保留。
const TOOL_OUTPUT_TAIL_CHARS = 2_000
const SUMMARY_OUTPUT_TOKENS = 4_096
// 保留上游工作状态结构；文件定位与错误修复单列，避免恢复时重读文件或重复失败尝试。
// 原生 Core 摘要不经过 V1 agent，语言约束须放在共享模板；路径、符号和错误等字面值仍保持原样。
const SUMMARY_TEMPLATE = `Output exactly the Markdown structure shown inside <template> and keep the section order unchanged. Do not include the <template> tags in your response.
<template>
## Objective
- [one or two brief sentences describing what the user is trying to accomplish]

## Important Details
- [constraints/preferences, decisions and why, important facts/assumptions, exact context needed to continue, or "(none)"]

## Work State
### Completed
- [finished work, verified facts, or changes made; otherwise "(none)"]

### Active
- [current work, partial changes, or investigation state; otherwise "(none)"]

### Blocked
- [blockers, failing commands, or unknowns; otherwise "(none)"]

## Next Move
1. [immediate concrete action, or "(none)"]
2. [next action if known, or "(none)"]

## Files & Code
- [path: relevant symbols/sections and why they matter, or "(none)"]

## Errors & Fixes
- [exact error/output and fix or current status, or "(none)"]
</template>

Rules:
- Keep every section, even when empty.
- Use terse bullets, not prose paragraphs.
- Respond in the same language as the conversation.
- Preserve exact file paths, symbols, commands, error strings, URLs, identifiers, and line numbers when known.
- Prefer facts over speculation; remove stale or resolved details to keep the snapshot accurate.
- Files entries must include why they matter and relevant symbols.
- Errors entries must include the fix or current status so the next model does not repeat dead ends.
- No long file contents or large command outputs — reference them, do not reproduce them.
- Do not mention the summary process or that context was compacted.`
// 前次摘要会被丢弃；合并必须保留仍需继续的约束，并由较新对话纠正旧事实。
const SUMMARY_UPDATE_INSTRUCTIONS = `The <prior-summary> summarizes everything that happened before the <conversation>. Construct a new summary that combines both. The <prior-summary> is discarded after this: anything you do not carry into the new summary is lost.

When combining:
- Carry forward objectives, constraints, user directives, decisions, and parallel workstreams from the <prior-summary> even when the <conversation> does not mention them. Drop only what is finished, resolved, or no longer needed.
- The <conversation> is more recent than the <prior-summary>. Where they conflict, the conversation wins: state the corrected fact and drop the old claim.
- Add new progress, decisions, constraints, and context from the conversation.
- Move completed work from "Active" to "Completed".
- If a blocker has been resolved, update the summary to reflect that while keeping any details still needed to continue the work.
- Update "Objective" and "Next Move" to reflect the current work state.`

type Entry = {
  readonly seq: number
  readonly message: SessionMessage.Message
}

type Settings = {
  readonly auto: boolean
  // 保留缺省与显式零的区别，provider reserve 只抵消缺省输入缓冲。
  readonly buffer?: number
  readonly tokens?: number
}

type Dependencies = {
  // 唯一 runner 传入同一个 db；只验证本次 durable 身份，不查询或修改其他请求。
  readonly db: Database.Interface["db"]
  readonly events: EventV2.Interface
  readonly llm: {
    readonly stream: (request: LLMRequest, onPrepared?: (body: unknown) => Effect.Effect<void>) => Stream.Stream<LLMEvent, LLMError>
  }
  readonly config: readonly Config.Entry[]
  readonly fs: FSUtil.Interface
  readonly worktree: string
  readonly directory?: string
  // 读取同一Location的持久Todo，不从历史工具输出反推或创建第二份状态。
  readonly todos: SessionTodo.Interface["get"]
}

type Input = {
  readonly sessionID: SessionSchema.ID
  readonly entries: readonly Entry[]
  readonly model: Model
  // 私有调用输入保留同次采样的价格和选择，不向公共 LLM Model 增加元数据字段。
  readonly pricing: ModelV2.Info["cost"]
  readonly variant?: ModelV2.Ref["variant"]
  readonly request: LLMRequest
}

export const retainedTailNote = (count: number) => count
  ? `The last ${count} messages will be retained verbatim after this summary to form the next context.`
  : ""

const estimate = (value: unknown) => Token.estimate(JSON.stringify(value))

// 保留原2000字符头部并加尾部预算，用户原话与memento不经过此工具文本截断。
const truncate = (value: string) => truncateForCompaction(value, TOOL_OUTPUT_MAX_CHARS, TOOL_OUTPUT_TAIL_CHARS)

export const serializeToolContent = (content: SessionMessage.ToolStateCompleted["content"]) =>
  content
    .map((item) =>
      item.type === "text" ? item.text : `[Attached ${item.mime}${item.name === undefined ? "" : `: ${item.name}`}]`,
    )
    .join("\n")

export const serialize = (message: SessionMessage.Message) => {
  if (message.type === "user") {
    const files = message.files?.map((file) => `[Attached ${file.mime}: ${file.name ?? file.uri}]`) ?? []
    return [`[User]: ${message.text}`, ...files].join("\n")
  }
  if (message.type === "assistant") {
    return message.content
      .flatMap((part) => {
        if (part.type === "text") return [`[Assistant]: ${part.text}`]
        if (part.type === "reasoning") return part.text ? [`[Assistant reasoning]: ${part.text}`] : []
        const input = typeof part.state.input === "string" ? part.state.input : JSON.stringify(part.state.input)
        if (part.state.status === "completed")
          return [
            `[Assistant tool call]: ${part.name}(${input})`,
            `[Tool result]: ${truncate(serializeToolContent(part.state.content))}`,
            // 托管路径可能位于预览中部，不能随二次首尾截断丢失恢复入口。
            ...(part.state.outputPaths ?? []).map((path) => `[Full tool output]: ${path}`),
          ]
        if (part.state.status === "error")
          return [`[Assistant tool call]: ${part.name}(${input})`, `[Tool error]: ${part.state.error.message}`]
        return [`[Assistant tool call]: ${part.name}(${input})`]
      })
      .join("\n")
  }
  if (message.type === "system") return `[System update]: ${message.text}`
  if (message.type === "synthetic") return `[Synthetic context]: ${message.text}`
  if (message.type === "shell") return `[Shell]: ${message.command}\n${truncate(message.output)}`
  return ""
}

const settings = (documents: readonly Config.Entry[]) => {
  const configured = documents
    .filter((entry): entry is Config.Document => entry.type === "document")
    .flatMap((entry) => (entry.info.compaction ? [entry.info.compaction] : []))
  return configured.reduce<Settings>(
    (result, current) => ({
      auto: current.auto ?? result.auto,
      buffer: current.buffer ?? result.buffer,
      tokens: current.keep?.tokens ?? result.tokens,
    }),
    { auto: true },
  )
}

const select = (
  entries: readonly Entry[],
  tokens: number,
  manual = false,
) => {
  const conversation = entries
    .filter((entry) => entry.message.type !== "compaction")
    .map((entry) => ({ id: entry.message.id, text: serialize(entry.message) }))
    .filter((entry) => entry.text)
  if (conversation.length === 0) return
  let total = 0
  let split = conversation.length
  for (let index = conversation.length - 1; index >= 0; index--) {
    const next = total + Token.estimate(conversation[index].text)
    // 短会话也能手动摘要，但仍保留其余完整近期消息，而不是丢掉工具 tail。
    if (manual && index === 0) break
    if (next > tokens) break
    total = next
    split = index
  }
  return {
    head: conversation.slice(0, split).map((entry) => entry.text).join("\n\n"),
    recent: conversation.slice(split).map((entry) => entry.text).join("\n\n"),
    tail: conversation.slice(split).map((entry) => entry.id),
  }
}

// V1 与 V2 共用此入口，首次快照和前次摘要合并都使用同一模板，避免维护第二套 builder。
export const buildPrompt = (input: { readonly previousSummary?: string; readonly context: readonly string[] }) => {
  const conversation = `Use the conversation messages above and the retained context below as <conversation>.\n\n${input.context.join("\n\n")}`
  if (!input.previousSummary)
    return [
      conversation,
      "Create a new anchored summary from the conversation history in the <conversation> tags above so another coding agent can continue the work.",
      SUMMARY_TEMPLATE,
    ].join("\n\n")
  return [
    conversation,
    `Here is the summary of the conversation before the <conversation> above:\n\n<prior-summary>\n${input.previousSummary}\n</prior-summary>`,
    SUMMARY_UPDATE_INSTRUCTIONS,
    SUMMARY_TEMPLATE,
  ].join("\n\n")
}

export const make = (dependencies: Dependencies) => {
  const config = settings(dependencies.config)
  const inputBudget = (input: Pick<Input, "model"> & { readonly request?: LLMRequest }) => {
    const context = input.model.route.defaults.limits?.context ?? 0
    const output = input.request?.generation?.maxTokens ?? input.model.route.defaults.limits?.output ?? 0
    // 默认尾部扩大与触发压缩共用真实输入预算，不能越过input限制或重复扣输出。
    const usable = context - Math.max(output, config.buffer ?? DEFAULT_BUFFER)
    const inputLimit = input.model.route.defaults.limits?.input
    const inputUsable = inputLimit
      ? Math.max(0, inputLimit - (config.buffer ?? Math.max(DEFAULT_BUFFER_MIN, DEFAULT_BUFFER - Math.max(0, context - inputLimit))))
      : usable
    return Math.min(usable, inputUsable)
  }
  const compactAfterOverflow = Effect.fn("SessionCompaction.compactAfterOverflow")(function* (input: Input, reason: "auto" | "manual" = "auto") {
    const context = input.model.route.defaults.limits?.context
    if (reason === "auto" && (context === undefined || context <= 0)) return false
    const output = input.request.generation?.maxTokens ?? input.model.route.defaults.limits?.output ?? 0
    // 保留Native既有8K基线并承接source的16K长窗口收益；显式零仍关闭tail保留。
    const keep = config.tokens ?? Math.max(DEFAULT_KEEP_TOKENS, Math.min(16_000, Math.floor(Math.max(0, inputBudget(input)) / 4)))
    const selected = select(input.entries, keep, reason === "manual")
    const previousSummary = input.entries.find((entry) => entry.message.type === "compaction")?.message
    if (!selected || (selected.head.length === 0 && previousSummary?.type !== "compaction")) return false
    // 原话是额外交接通道：无input限制时按context-output，不能误扣自动压缩缓冲。
    const inputLimit = input.model.route.defaults.limits?.input
    const usable = inputLimit
      ? inputLimit - (config.buffer ?? Math.max(DEFAULT_BUFFER_MIN, DEFAULT_BUFFER - Math.max(0, (context ?? 0) - inputLimit)))
      : (context ?? 0) - output
    // 普通模型仍只读活动窗；原话单独读取真实历史，截止本次快照以免吞入并发新输入。
    const throughSeq = input.entries.reduce((seq, entry) => Math.max(seq, entry.seq), 0)
    const rawUsers = yield* SessionHistory.rawUserMessages(dependencies.db, input.sessionID, throughSeq)
    const evidence = yield* SessionHistory.evidence(dependencies.db, input.sessionID, throughSeq)
    const recentUserMessages = SessionMemento.collect(
      rawUsers.toReversed(), Math.min(20_000, Math.max(0, Math.floor(usable * 0.2))))
    const summaryPrompt = buildPrompt({
      previousSummary: previousSummary?.type === "compaction" ? previousSummary.summary : undefined,
      context: [previousSummary?.type === "compaction" ? previousSummary.recent : ""].filter(Boolean),
    })
    const summaryOutput = Math.min(output || SUMMARY_OUTPUT_TOKENS, SUMMARY_OUTPUT_TOKENS)
    const request = LLM.updateRequest(input.request, {
      messages: [
        ...Array.takeWhile(input.request.messages, message =>
          selected.tail.every(id => id !== message.id)),
        Message.user(summaryPrompt),
      ],
      generation: { maxTokens: summaryOutput },
    })
    const full = LLM.updateRequest(request, {
      messages: [...input.request.messages, Message.user([
        summaryPrompt, retainedTailNote(selected.tail.length),
      ].filter(Boolean).join("\n\n"))],
    })
    const samples = Token.inputHistory(input.entries.map((entry) => entry.message), input.model)
    // 摘要上传也用同模型确认密度；tail选择仍保留原来的粗略大小启发式。
    if (context !== undefined && context > 0 && Token.estimateRequest({
      system: request.system,
      messages: request.messages,
      tools: request.tools,
    }, samples).input >
      Math.min(input.model.route.defaults.limits?.input || context, context - summaryOutput)) return false
    const messageID = SessionMessage.ID.create()
    const startedEventID = EventV2.ID.create()
    const terminalEventID = EventV2.ID.create()
    // 一个现有压缩 stream 只有一个 provider turn，结算快照不另外驱动模型。
    let usage = { tokens: tokens(undefined), cost: 0, stepCount: 0 }
    const fail = Effect.fnUntraced(function* (aborted: boolean, message: string, finalizer = false) {
      yield* dependencies.events.publish(SessionEvent.Compaction.Failed, {
        sessionID: input.sessionID, messageID, timestamp: yield* DateTime.now,
        error: { type: "unknown", message }, aborted, usage,
      }, { id: terminalEventID, finalizer })
    })
    // 在 Started 之前注册，publish 的 commit 后 listener 与 terminal notify 都属于同一 scope。
    yield* Effect.addFinalizer((exit) => Effect.gen(function* () {
      if (Exit.isSuccess(exit)) return
      const committed = yield* dependencies.db.select({ id: EventTable.id }).from(EventTable)
        .where(and(eq(EventTable.aggregate_id, input.sessionID), inArray(EventTable.id, [startedEventID, terminalEventID]))).all().pipe(Effect.orDie)
      // commit hook 和返回前标志不能证明 SQL commit；已有 terminal 时不能重复 Ended/Failed。
      if (!committed.some(row => row.id === startedEventID) || committed.some(row => row.id === terminalEventID)) return
      // 只在真实 scope 退出启用短通知；运行时无摘要失败继续通知全部原 observer。
      yield* fail(Cause.hasInterrupts(exit.cause), String(Cause.squash(exit.cause)), true)
    }))
    const modelRef = { id: ModelV2.ID.make(input.model.id), providerID: ProviderV2.ID.make(input.model.provider),
      ...(input.variant === undefined ? {} : { variant: input.variant }) }
    yield* dependencies.events.publish(SessionEvent.Compaction.Started, {
      sessionID: input.sessionID,
      messageID,
      timestamp: yield* DateTime.now,
      reason,
      // Started 冻结真实调用的 variant；未选择时仍省略，不在 finish 时查询会话或猜默认值。
      model: modelRef,
    }, { id: startedEventID })

    const incomplete = new LLMError({ module: "SessionCompaction", method: "summary",
      reason: new InvalidProviderOutputReason({ message: "Provider returned incomplete completion (finish_reason: unknown)" }) })
    const attempt = (request: LLMRequest) => Effect.suspend(() => {
      // 摘要文字属于本次尝试，失败后局部变量自然释放，不复用或显式清空旧前缀。
      const chunks: string[] = []
      return dependencies.llm
        .stream(
          request,
          // 与普通上传复用真实compile回调，估算归压缩独立身份而不是当前用户输入。
          (body) => Effect.gen(function* () {
            yield* dependencies.events.publish(SessionEvent.RequestEstimated, {
              sessionID: input.sessionID, messageID, timestamp: yield* DateTime.now, model: modelRef,
              inputEstimate: { ...Token.estimateRequest(body, samples, []),
                contextLimit: input.model.defaults?.limits?.context ?? input.model.route.defaults.limits?.context ?? 0 },
            })
          }),
        )
        .pipe(
          Stream.runForEach((event) => Effect.gen(function* () {
            // 明确的 provider 语义立即交给共享策略，不能被随后断连覆盖。
            if (LLMEvent.is.providerError(event)) return yield* Effect.fail(event)
            if (LLMEvent.is.textDelta(event)) chunks.push(event.text)
            if (LLMEvent.is.stepFinish(event)) {
              // unknown 沿既有不完整完成重试；正常 stop 的空摘要仍走原不可用结果。
              if (event.reason === "unknown") return yield* incomplete
              const counted = tokens(event.usage)
              usage = { tokens: counted, cost: SessionRunnerModel.cost(input.pricing, counted), stepCount: 1 }
            }
          })),
          Effect.map(() => chunks.join("")),
        )
    }).pipe(
      SessionRetry.retry({
        provider: String(input.model.provider),
        parse: error => {
          if (error === incomplete) return new SessionV1.APIError({
            message: incomplete.reason.message, isRetryable: true, metadata: { finishReason: "unknown" },
          }).toObject()
          return undefined
        },
        // 压缩没有独立重试 UI 状态；资格与等待仍完全来自共享策略。
        set: () => Effect.void,
      }),
    )
    const summary = yield* attempt(full).pipe(
      Effect.catchIf(error => selected.tail.length > 0 && isContextOverflowFailure(error),
        () => attempt(request)),
      // 最终非重试事件保留原 false 合同；真实 LLMError 仍按 manual/auto 原规则传播。
      Effect.catchIf(LLMEvent.is.providerError, () => Effect.void),
      Effect.catchTag("LLM.Error", (error) => reason === "manual" ? Effect.fail(error) : Effect.void),
    )
    if (!summary || !summary.trim()) {
      yield* fail(false, "Compaction did not produce a usable summary")
      return false
    }
    // 只有可用摘要才stat当前磁盘；失败和取消不生成或替换旧交接快照。
    // 成功摘要才读取当前任务；失败和取消仍保留原交接快照。
    const todos = yield* dependencies.todos(input.sessionID)
    const fileEvidence = yield* FileEvidence.render(evidence.receipts, dependencies.fs, dependencies.worktree, { ...evidence, todos, directory: dependencies.directory })
    yield* dependencies.events.publish(SessionEvent.Compaction.Ended, {
      sessionID: input.sessionID,
      messageID,
      timestamp: yield* DateTime.now,
      reason,
      text: summary,
      recent: selected.recent,
      // 只有成功Ended携带本次快照，失败与取消继续保留旧压缩边界。
      recent_user_messages: recentUserMessages.length ? recentUserMessages : undefined,
      file_evidence: fileEvidence,
      usage,
    }, { id: terminalEventID })
    return true
    // 压缩返回前关闭自己的生命周期，不借用外层 prompt 的终态保护。
  }, Effect.scoped)
  const compactIfNeeded = Effect.fn("SessionCompaction.compactIfNeeded")(function* (input: Input) {
    if (!config.auto) return false
    const context = input.model.route.defaults.limits?.context
    if (context === undefined || context <= 0) return false
    if (
      // 媒体预算必须在压缩判定前生效，不能等 provider 准备完成才纠正 base64 的文本估值。
      Token.estimateRequest({ system: input.request.system, messages: input.request.messages, tools: input.request.tools },
        Token.inputHistory(input.entries.map((entry) => entry.message), input.model)).input <=
      inputBudget(input)
    )
      return false
    return yield* compactAfterOverflow(input)
  })
  return {
    compactIfNeeded,
    compact: (input: Input) => compactAfterOverflow(input, "manual"),
    compactAfterOverflow,
    inputBudget,
  }
}
