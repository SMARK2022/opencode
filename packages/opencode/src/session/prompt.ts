import { CompactionBoundary } from "@opencode-ai/core/session/compaction-boundary"
import { SessionGoalProgress } from "@opencode-ai/core/session/goal-progress"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { PermissionV1 } from "@opencode-ai/core/v1/permission"
import path from "path"
import { SessionV1 } from "@opencode-ai/core/v1/session"
import os from "os"
import { SessionID, MessageID, PartID } from "./schema"
import { MessageV2 } from "./message-v2"
import { PromptWindowCache } from "./prompt-window-cache"
import { InstanceRef } from "@/effect/instance-ref"
import { SessionRequestUsage } from "@opencode-ai/core/session/request-usage"
import { SessionRevert } from "./revert"
import { Session } from "./session"
import { createDefaultTitle } from "./title"
import { Agent } from "../agent/agent"
import { Provider } from "@/provider/provider"

import { type ModelMessage, type Tool as AITool, tool, jsonSchema } from "ai"
import type { JSONSchema7 } from "@ai-sdk/provider"
import { SessionCompaction } from "./compaction"
import { SessionGoal } from "./goal"
import { SystemPrompt } from "./system"
import { Instruction } from "./instruction"
import { Plugin } from "../plugin"
import { MAX_STEPS_PROMPT } from "@opencode-ai/core/session/runner/max-steps"
import { ToolRegistry } from "@/tool/registry"
import { MCP } from "../mcp"
import { LSP } from "@/lsp/lsp"
import { ulid } from "ulid"
import { ChildProcess, ChildProcessSpawner } from "effect/unstable/process"
import { CrossSpawnSpawner } from "@opencode-ai/core/cross-spawn-spawner"
import * as Stream from "effect/Stream"
import { Command } from "../command"
import { pathToFileURL, fileURLToPath } from "url"
import { Config } from "@/config/config"
import { ConfigMarkdown } from "@/config/markdown"
import { SessionSummary } from "./summary"
import { NamedError } from "@opencode-ai/core/util/error"
import { SessionProcessor } from "./processor"
import { Tool } from "@/tool/tool"
import { ToolProgress } from "@/tool/progress"
import { Permission } from "@/permission"
import { SessionStatus } from "./status"
import { LLM } from "./llm"
import { ProviderTransform } from "../provider/transform"
import { Shell } from "@opencode-ai/core/shell"
import { ShellID } from "@/tool/shell/id"
import { FSUtil } from "@opencode-ai/core/fs-util"
import { Truncate } from "@/tool/truncate"
import { Image } from "@/image/image"
import { decodeDataUrl } from "@/util/data-url"
import { Process } from "@/util/process"
import { Cause, Deferred, Effect, Exit, Latch, Layer, Option, Scope, Context, Schema, Types } from "effect"
import { InstanceState } from "@/effect/instance-state"
import { TaskTool, type TaskPromptOps } from "@/tool/task"
import { cancelWork } from "@/tool/cancel"
import { EventV2 } from "@opencode-ai/core/event"
import { KeyedMutex } from "@opencode-ai/core/effect/keyed-mutex"
import { BackgroundJob } from "@/background/job"
import { BackgroundResult } from "@/background/result"
import { SessionRunState } from "./run-state"
import { RuntimeFlags } from "@/effect/runtime-flags"
import { GOAL_BLOCKED_PENDING_TRANSITION, type GoalTurnContext } from "@/tool/goal"
import { EventV2Bridge } from "@/event-v2-bridge"
import { Database } from "@opencode-ai/core/database/database"
import { SessionContextEpoch } from "./context-epoch"
import { ModelV2 } from "@opencode-ai/core/model"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { eq } from "drizzle-orm"
import { SessionTable } from "@opencode-ai/core/session/sql"
import { SessionReminders } from "./reminders"
import { SessionTools } from "./tools"
import { LLMEvent } from "@opencode-ai/llm"
// #159：decide 窗口裁剪用 usable 上限（与 overflow 同一口径）
import { usable } from "./overflow"
// #194：改用 TokenEstimate 统一上传估算
import { TokenEstimate } from "@/token/estimate"
import { Token } from "@opencode-ai/core/util/token"
import { formatExecutionNotice, formatLongExecutionNotice } from "@/util/output-notice"

// #159：decide 最近轮目标占用区间（相对 usable）
// LATEST_MIN：最新一轮已≥60% 则不再向历史扩展
// CONTINUE_BELOW：最新一轮<50% 才继续扩
// TARGET：扩到≥70% 即停
// MAX：≥100% 视为溢出，回退 fallback
const DECIDE_LATEST_MIN = 0.6
const DECIDE_CONTINUE_BELOW = 0.5
const DECIDE_TARGET = 0.7
const DECIDE_MAX = 1

// 仅按 agent 名判定，不读 mode/config 别名
function isDecideAgent(agent: Agent.Info) {
  return agent.name === "decide"
}

// 过长 thinking 只保留首尾，避免 decide 上下文被推理占满
// 阈值 400：中段用省略号替换，保留语义锚点
// #0500：Goal continuity 只需要 hot 定位字段——chronology 不触 payload，也未裁剪的持久化顺序保持不变。
function deriveGoalTurn(
  messages: Iterable<MessageV2.ChronologyMessage | MessageV2.WithParts>,
): GoalTurnContext | undefined {
  const turns = Array.from(messages)
    .flatMap((message) => {
      // technical wrapper 的 goalTurnID 只表达 lineage，不是新的 canonical source；
      // 在这里排除它，才能让 late wrapper 不影响 current/previous chronology。
      if (message.info.role !== "user" || message.info.goalTurnID) return []
      const continuation = message.parts.some(
        (part) => part.type === "text" && part.synthetic && part.metadata?.goal_continuation === true,
      )
      // 真实用户资格来自至少一个非 technical part，不能只依据 role=user；
      // 否则 Compaction marker 和全 synthetic replay 会获得恢复授权或 blocked 次数。
      const userInitiated = message.parts.some(
        (part) => part.type !== "compaction" && !("synthetic" in part && part.synthetic === true),
      )
      // 无 lineage 的 technical Message 不得自创 Goal turn；Goal continuation 是唯一
      // 允许以 synthetic content 建立 canonical source 的内部 producer。
      if (!continuation && !userInitiated) return []
      return [{ id: message.info.id, created: message.info.time.created, userInitiated }]
    })
    // caller 可以自选 MessageID，因此 chronology 必须先看持久化时间；ID 只处理同毫秒 tie。
    // #0584：tie 复用 SQLite BINARY 的 UTF-8 字节序，不再用 JS locale 字典序。
    .toSorted((a, b) => MessageV2.compareChronology({ id: a.id, time: { created: a.created } }, { id: b.id, time: { created: b.created } }))
  const current = turns.at(-1)
  if (!current) return
  // turns 已经只含 canonical source，因此相邻两项就是 distinct eligible turns；
  // 不需要再把 wrapper lineage 去重，也不会回退到 provider-compacted window。
  return {
    id: current.id,
    previousID: turns.at(-2)?.id,
    userInitiated: current.userInitiated,
  }
}

function truncateThinking(text: string) {
  if (text.length <= 400) return text
  return `${text.slice(0, 200)}...${text.slice(-200)}`
}

// 把历史 tool part 压成文本，避免 decide 路径出现 tool-call/tool role
// 按 status 分支输出，保证 completed/error/pending/running 均可读
function formatDecideToolPart(part: SessionV1.ToolPart) {
  const body = (() => {
    switch (part.state.status) {
      case "completed":
        // 完成态：保留 output 供决断参考
        return ["output:", part.state.output]
      case "error":
        // 错误态：保留 error 字符串
        return ["error:", part.state.error]
      case "pending":
        // 挂起态：用 raw 输入串，避免半结构化 input
        return ["raw_input:", part.state.raw]
      case "running":
        // 运行中：仅标题/状态，无完整输出
        return ["status:", part.state.title ?? "running"]
    }
  })()
  return [
    `<tool-context tool="${part.tool}" status="${part.state.status}">`,
    `input: ${JSON.stringify(part.state.input)}`,
    ...body,
    "</tool-context>",
  ].join("\n")
}

// 消毒：reasoning 截断 + tool→synthetic text，供 decide 只读上下文
// 不改写 info，仅映射 parts；synthetic 标记避免 UI 当用户原文
function sanitizeDecideMessages(messages: SessionV1.WithParts[]) {
  return messages.map((msg) => ({
    info: msg.info,
    parts: msg.parts.map((part): SessionV1.Part => {
      // reasoning：截断后仍保留 type=reasoning
      if (part.type === "reasoning") return { ...part, text: truncateThinking(part.text) }
      // tool：降级为 text，阻断模型侧 tool role 重建
      if (part.type === "tool") {
        return {
          id: part.id,
          sessionID: part.sessionID,
          messageID: part.messageID,
          type: "text",
          text: formatDecideToolPart(part),
          synthetic: true,
        }
      }
      // 其余 part 原样透传
      return part
    }),
  }))
}

function adoptUserVariant(user: SessionV1.User, source: SessionV1.Info | undefined) {
  if (!source || source.role !== "user") return user
  if (source.id === user.goalTurnID && source.model.variant === user.model.variant &&
    source.model.modelID === user.model.modelID && source.model.providerID === user.model.providerID) return { ...user, system: source.system }
  return { ...user, model: source.model, system: source.system, goalTurnID: source.id }
}

function minimumDecideMessages(messages: SessionV1.WithParts[], limit: number, handoff?: number) {
  if (limit <= 0) return messages
  if (handoff !== undefined) return messages.slice(handoff)
  return undefined
}

function stopOutcome(message: SessionV1.Assistant, handoff?: number) {
  if (handoff !== undefined && SessionV1.ContextOverflowError.isInstance(message.error)) return "continue" as const
  if (message.error && (SessionV1.APIError.isInstance(message.error) || NamedError.Unknown.isInstance(message.error)))
    return "terminal-error" as const
  return "break" as const
}

// @ts-ignore
globalThis.AI_SDK_LOG_WARNINGS = false

const decodeMessageInfo = Schema.decodeUnknownExit(SessionV1.Info)
const decodeMessagePart = Schema.decodeUnknownExit(SessionV1.Part)
const MAX_MCP_RESOURCE_BLOB_BYTES = 10 * 1024 * 1024
const SUPPORTED_MCP_RESOURCE_ATTACHMENT_MIMES = new Set([
  "application/pdf",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
])

const STRUCTURED_OUTPUT_DESCRIPTION = `Use this tool to return your final response in the requested structured format.

IMPORTANT:
- You MUST call this tool exactly once at the end of your response
- The input must be valid JSON matching the required schema
- Complete all necessary research and tool calls BEFORE calling this tool
- This tool provides your final answer - no further actions are taken after calling it`

const STRUCTURED_OUTPUT_SYSTEM_PROMPT = `IMPORTANT: The user has requested structured output. You MUST use the StructuredOutput tool to provide your final response. Do NOT respond with plain text - you MUST call the StructuredOutput tool with your answer formatted according to the schema.`

function mcpResourceBase64Size(value: string) {
  const trimmed = value.replace(/\s/g, "")
  const padding = trimmed.endsWith("==") ? 2 : trimmed.endsWith("=") ? 1 : 0
  return Math.max(0, Math.floor((trimmed.length * 3) / 4) - padding)
}

function formatMcpResourceBytes(value: number) {
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`
  return `${Math.ceil(value / (1024 * 1024))} MB`
}

function isOrphanedInterruptedTool(part: SessionV1.ToolPart) {
  // cleanup() marks abandoned tool_use blocks this way after retries/aborts.
  // They are not pending work and must not trigger an assistant-prefill request.
  return part.state.status === "error" && part.state.metadata?.interrupted === true
}
// [local-smark] 检查历史消息中是否使用了当前被 disabled 的工具，返回事前提醒文本。
// 场景：GPT 模型在历史中用了 apply_patch，切换到 Claude（apply_patch 被 deny）后，
// 新模型看到历史中的 apply_patch 调用可能也尝试使用，但工具不可用会浪费一轮。
// 此函数在 reminders 阶段调用，在模型生成下一轮回复之前注入提醒。
// 纯函数，无副作用，可直接单元测试。
export function disabledToolNotice(
  messages: SessionV1.WithParts[],
  agentPermission: PermissionV1.Ruleset,
  sessionPermission: PermissionV1.Ruleset,
): string | undefined {
  // 从历史消息中提取所有出现过的工具名
  const toolNames = new Set<string>()
  for (const msg of messages) {
    for (const part of msg.parts) {
      if (part.type === "tool") toolNames.add(part.tool)
    }
  }
  const mergedRuleset = Permission.merge(agentPermission, sessionPermission)
  // Permission.disabled 返回在这些工具中被 ruleset deny 的子集；
  // 因为 toolNames 本身来自历史消息，所以 disabled.size > 0 蕴含
  // "历史中确实使用了被 disable 的工具"，无需额外检查
  const disabled = Permission.disabled([...toolNames], mergedRuleset)
  if (disabled.size === 0) return undefined
  // [local-smark] 已知工具的替代建议映射；替代工具可能在当前 ruleset 下也被 deny
  // （如 edit: deny * 会同时禁用 edit/write/apply_patch），需单独检查替代工具的可用性
  const substituteMap: Record<string, string[]> = {
    apply_patch: ["edit", "write"],
  }
  // 检查所有可能的替代工具是否也被 disable
  const allSubstitutes = [...new Set(Object.values(substituteMap).flat())]
  const substituteDisabled = Permission.disabled(allSubstitutes, mergedRuleset)
  const notices = [...disabled].map((tool) => {
    const substitutes = substituteMap[tool]
    if (substitutes) {
      // 过滤掉同样被 disabled 的替代工具，避免建议不可用的工具
      const available = substitutes.filter((s) => !substituteDisabled.has(s))
      if (available.length > 0) {
        return `${tool} is not available in this session. Use ${available.join(" or ")} instead.`
      }
    }
    return `${tool} is not available in this session. Use an available tool instead.`
  })
  return `<system-reminder>${notices.join("\n")}</system-reminder>`
}


// 公共失败只暴露三种稳定原因，调用方无需解析 Provider 的私有错误体。
// 自动命名仍忽略这些失败，手动生成则必须能把同一原因映射到 HTTP/UI。
export class TitleError extends Schema.TaggedErrorClass<TitleError>()("SessionPrompt.TitleError", {
  message: Schema.String,
  reason: Schema.Literals(["no_user_message", "unavailable", "failed"]),
}) {}

// upstream 的 2000/8000 是字符预算；recent 超顶保留尾部，初始 messagePrompt 不截断首条全文。
const MAX_CONTEXT_LENGTH = 8_000
const MAX_FIRST_MESSAGE_LENGTH = 2_000

// 原始请求作为待命名文本包装，避免模型沿原 user 角色继续执行任务。
const messagePrompt = (text: string) =>
  `Here is the first message of the conversation:\n\n<message>\n${text}\n</message>\n\nReply with only the title.`
// 重生成把 original 与 recent 放在同一个 conversation 容器内，不再展开为可执行角色消息。
const conversationPrompt = (text: string) =>
  `Here is the conversation so far:\n\n<conversation>\n${text}\n</conversation>\n\nReply with only the title.`

function titleUserText(message: SessionV1.WithParts) {
  const subtasks = message.parts.filter((part): part is SessionV1.SubtaskPart => part.type === "subtask")
  // subtask-only 没有普通 text part，继续以原 subtask prompt 作为用户请求。
  if (subtasks.length > 0 && message.parts.every((part) => part.type === "subtask")) {
    return subtasks.map((part) => part.prompt).join("\n")
  }
  // 混合 subtask/text 只取显式文本，保持原 onlySubtasks 分支与普通文本消息的语义边界。
  // real-user 允许混合消息，标题文本还需逐 part 排除附件展开、Read/agent 指令等 synthetic 内容。
  return message.parts
    .flatMap((part) => (part.type === "text" && !part.ignored && !part.synthetic ? [part.text] : []))
    .join("\n")
    .trim()
}

export type Turn = { report?: BackgroundResult.Report; reply?: SessionRunState.Reply; receipt?: boolean }

export interface Interface {
  readonly generateTitle: (sessionID: SessionID) => Effect.Effect<Session.Info, TitleError | Session.NotFound>
  readonly cancel: (sessionID: SessionID) => Effect.Effect<void>
  readonly taskOps: () => Effect.Effect<TaskPromptOps>
  readonly prompt: (input: PromptInput) => Effect.Effect<SessionV1.WithParts, Image.Error>
  readonly loop: (input: LoopInput) => Effect.Effect<SessionV1.WithParts>
  readonly compact: (input: {
    sessionID: SessionID
    agent: string
    model: SessionV1.User["model"]
    auto?: boolean
    overflow?: boolean
    accepted?: Deferred.Deferred<void>
  }) => Effect.Effect<SessionV1.WithParts, Session.BusyError>
  readonly shell: (input: ShellInput) => Effect.Effect<SessionV1.WithParts, Session.BusyError>
  readonly command: (input: CommandInput) => Effect.Effect<SessionV1.WithParts, Image.Error>
  readonly resolvePromptParts: (template: string) => Effect.Effect<PromptInput["parts"]>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/SessionPrompt") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const status = yield* SessionStatus.Service
    const sessions = yield* Session.Service
    const agents = yield* Agent.Service
    const provider = yield* Provider.Service
    const processor = yield* SessionProcessor.Service
    const compaction = yield* SessionCompaction.Service
    const plugin = yield* Plugin.Service
    const commands = yield* Command.Service
    const config = yield* Config.Service
    const permission = yield* Permission.Service
    const fsys = yield* FSUtil.Service
    const mcp = yield* MCP.Service
    const lsp = yield* LSP.Service
    const registry = yield* ToolRegistry.Service
    const truncate = yield* Truncate.Service
    const image = yield* Image.Service
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
    const scope = yield* Scope.Scope
    const instruction = yield* Instruction.Service
    const state = yield* SessionRunState.Service
    const jobs = yield* BackgroundJob.Service
    const turns = yield* KeyedMutex.make<SessionID>()
    const revert = yield* SessionRevert.Service
    const summary = yield* SessionSummary.Service
    const sys = yield* SystemPrompt.Service
    const llm = yield* LLM.Service
    const events = yield* EventV2Bridge.Service
    const flags = yield* RuntimeFlags.Service
    // #364：goal 服务：用于 break 点检查 active goal 并注入续跑 prompt
    const goalSvc = yield* SessionGoal.Service
    // 重叠取消共享同一Exit，不能排队后重新读取replacement runner。
    const cancelFlights = new Map<SessionID, () => Effect.Effect<void>>()
    // Service级单槽继续warm复用；删除/dispose与Service退出按各自生命周期退休其强引用。
    const promptCache = PromptWindowCache.acquire()
    yield* Effect.addFinalizer(() => Effect.sync(() => PromptWindowCache.release(promptCache)))

    const database = yield* Database.Service
    const { db } = database
    type Origin = Turn & { scope: Scope.Scope; run?: BackgroundResult.Run }
    const origins = new Map<MessageID, Origin>()
    const publish = Effect.fnUntraced(function* (message: Effect.Success<ReturnType<typeof createUserMessage>>, origin?: Origin) {
      const info = message.info
      if (origin) {
        if (origin.receipt) {
          const current = yield* sessions.get(info.sessionID, { request: false }).pipe(Effect.orDie)
          info.agent = current.agent ?? info.agent
          info.model = yield* currentModel(info.sessionID)
        }
        if (origin.reply) info.time.created = Date.now()
        origins.set(info.id, { scope: origin.scope, run: origin.run, report: origin.report })
        yield* Scope.addFinalizer(origin.scope, Effect.gen(function* () {
          origins.delete(info.id)
          const usage = origin.reply && Option.getOrUndefined(yield* Effect.serviceOption(SessionRequestUsage.Service))
          if (!usage) return
          const key = { sessionID: info.sessionID, requestID: info.id }
          const request = yield* usage.get(key)
          if (request?.status === "running" && !request.assistantCount) yield* usage.complete({ ...key, status: "aborted" })
        }))
      }
      yield* sessions.updateMessage(info)
      yield* Effect.forEach(message.parts, part => sessions.updatePart(part), { discard: true })
    })
    const forTurn = (user: SessionV1.User) => {
      const origin = origins.get(user.goalTurnID ?? user.id)
      return { origin, report: origin?.report, provide: Effect.provideService(BackgroundResult.Run, origin?.run) }
    }
    const remind = Effect.fnUntraced(function* (ids: SessionID[], text: string) {
      for (const sessionID of ids) {
        const { revert } = yield* sessions.get(sessionID).pipe(Effect.orDie)
        const boundary = yield* Database.withSync(database, db => CompactionBoundary.latest(db, sessionID))
        const rows = yield* sessions.messages({
          sessionID, fromMessageID: revert ? undefined : boundary?.tailStartID ?? boundary?.markerID,
        }).pipe(Effect.orDie)
        const end = revert && rows.findIndex(m => m.info.id === revert.messageID) + Number(!!revert.partID)
        const tail = MessageV2.filterCompacted(rows.slice(0, end)).at(-1)
        if (tail) yield* sys.remind(sessionID, tail.info.id, text)
      }
    })
    const turn: TaskPromptOps["turn"] = (id, report, work) => Effect.gen(function* () {
      const task = report && !report.finish
      const reply = yield* state.reply(id, task ? undefined : report?.owners ?? [])
      const run = work({ report, reply })
      return yield* turns.withLock(id)(task ? run.pipe(Effect.onInterrupt(() => cancelSession(id, reply.cancel))) : run)
    }).pipe(Effect.scoped)
    const ops = Effect.fn("SessionPrompt.ops")(function* (task?: BackgroundResult.Report) {
      return {
        task, turn, remind,
        cancel: (id, caller) => cancelWork(jobs, caller, id).pipe(Effect.asVoid),
        resolvePromptParts: (template: string) => resolvePromptParts(template),
        prompt: (input, turn) => startPrompt(input, turn).pipe(Effect.orDie),
      } satisfies TaskPromptOps
    })

    // #216：复用取消owner递归收尾子会话，保留冻结ID、runner等待与原子结算順序。
    const cancelSession = Effect.fn("SessionPrompt.cancel")((sessionID: SessionID, stop?: Effect.Effect<void>): Effect.Effect<void> =>
      Effect.uninterruptibleMask((restore) => {
        const inFlight = cancelFlights.get(sessionID)
        if (inFlight) return stop ?? restore(inFlight())
        // 登记后由共享清理持有完整生命周期；首发请求断开也必须完成消息、用量和后代结算。
        const flight = Deferred.makeUnsafe<Exit.Exit<void>>()
        const request = { stop, whole: !stop }
        cancelFlights.set(sessionID, () => {
          request.whole = true
          return Deferred.await(flight).pipe(Effect.flatten)
        })
        return Effect.gen(function* () {
          yield* Effect.logInfo("cancel", { "session.id": sessionID })
          // SessionRunState 提供真实活动身份，Session.children 只追溯其祖先链，保留空闲中间节点。
          // 等待 runner 前冻结这批子会话，已结束历史不进入流程，也不在 idle 后误取消新工作。
          const children = yield* sessions.children(sessionID, yield* state.active())
          // pending与queued孤儿身份从同次读取冻结，旧cancel不得重新扫描replacement请求。
          // 只读 hot 定位，已完成助手的冷 Tool 不因取消而持久预热；后续仍沿现有逐 ID 收尾 owner。
          // 隐藏只改变展示，不撤销旧消息上的执行权与计费责任。
          const snapshot = yield* MessageV2.cancelSnapshot(sessionID, { includeHidden: true }).pipe(Effect.provideService(Database.Service, database))
          const pending = snapshot.pendingAssistantIDs
          const orphanIDs = snapshot.orphanUserIDs
          yield* state.cancel(sessionID, request, children.map(child => cancelSession(child.id)))
          if (!request.whole) return
          yield* Effect.forEach(pending, (messageID) => abortPendingAssistant(sessionID, messageID).pipe(Effect.ignore), {
            discard: true,
          })
          const usage = Option.getOrUndefined(yield* Effect.serviceOption(SessionRequestUsage.Service))
          if (usage) {
            yield* Effect.forEach(orphanIDs, Effect.fnUntraced(function* (requestID) {
              const request = yield* usage.get({ sessionID, requestID })
              // noReply或已完成请求仍可能没有assistant，只有running项属于待取消队列。
              if (request?.status !== "running") return
              yield* usage.complete({ sessionID, requestID, status: "aborted", timeCompleted: Date.now() })
            }), { discard: true })
          }
        }).pipe(
          Effect.onExit((exit) =>
            Effect.gen(function* () {
              // 先发布完整Exit再删登记，重叠caller只能消费相同的取消结果。
              yield* Deferred.succeed(flight, exit)
              cancelFlights.delete(sessionID)
            }),
          ),
        )
      }),
    )

    const abortPendingAssistant = Effect.fn("SessionPrompt.abortPendingAssistant")(function* (sessionID: SessionID, messageID: MessageID) {
      // 仅重读冻结 ID 的最新快照，processor/ownAssistant 的终态不得被取消前的旧对象覆盖。
      const match = yield* MessageV2.get({ sessionID, messageID, includeHidden: true }).pipe(
        Effect.provideService(Database.Service, database),
        Effect.option,
      )
      if (Option.isNone(match)) return

      const now = Date.now()
      const assistant = match.value.info
      // 真实 owner 若已完成收尾就保留其 error/finish 与账本提交，不做第二次终态写入。
      if (assistant.role !== "assistant" || assistant.time.completed) return
      assistant.time.completed = now
      assistant.error ??= new SessionV1.AbortedError({ message: "Aborted" }).toObject()
      // 用户取消不是 provider finish，准备窗口只保存 AbortedError/completed，不伪造模型结束原因。
      // 空体残留不占可见时间线，仍沿原子 publishAssistant 提交其账本终态。
      if (match.value.parts.length === 0) assistant.hidden = { time: now, reason: "repair-empty-dangling-assistant" }

      // 只关闭旧消息仍未终态的工具，已成功完成的结果不能因取消被改写成 error。
      yield* Effect.forEach(
        match.value.parts,
        (part) => {
          if (part.type !== "tool") return Effect.void
          if (part.state.status !== "pending" && part.state.status !== "running") return Effect.void
          // 修复只记录本次取消的真实起点，旧记录不追溯伪造耗时。
          const start = part.state.status === "running" ? part.state.time.start : now
          // 重读 parts 保留运行时已提交的 input 与 metadata，不使用取消前的工具快照。
          // 退出发布沿用同一 durable part 事件，跳过可能阻塞的普通 listener，实时流仍收到终态。
          return events.publish(SessionV1.Event.PartUpdated, {
            sessionID,
            time: now,
            part: structuredClone({
              ...part,
              state: {
                status: "error",
                input: part.state.input,
                // #216：空闲修复与活动processor共用中止信封，reviewing必须变成aborted。
                error: SessionProcessor.TOOL_ABORTED_ERROR,
                metadata: SessionProcessor.interruptedToolMetadata(part.state.status === "running" ? part.state.metadata : undefined, now - start),
                // pending 尚无真实 start，使用取消时刻；running 的计时起点保持不变。
                time: {
                  start,
                  end: now,
                },
              },
            } satisfies SessionV1.ToolPart),
          }, { finalizer: true }).pipe(Effect.asVoid, Effect.uninterruptible)
        },
        { discard: true },
      )
      // 工具先终态，再原子提交助手与 recordAssistant；准备窗口退出也不会留下 running 账本。
      yield* SessionProcessor.publishAssistant(assistant, events, true).pipe(Effect.uninterruptible)
    })

    const resolvePromptParts = Effect.fn("SessionPrompt.resolvePromptParts")(function* (template: string) {
      const ctx = yield* InstanceState.context
      const parts: Types.DeepMutable<PromptInput["parts"]> = [{ type: "text", text: template }]
      const files = ConfigMarkdown.files(template)
      const seen = new Set<string>()
      yield* Effect.forEach(
        files,
        Effect.fnUntraced(function* (match) {
          const name = match[1]
          if (!name) return
          if (seen.has(name)) return
          seen.add(name)

          const filepath = name.startsWith("~/")
            ? path.join(os.homedir(), name.slice(2))
            : path.resolve(ctx.worktree, name)

          const info = yield* fsys.stat(filepath).pipe(Effect.option)
          if (Option.isNone(info)) {
            const found = yield* agents.get(name)
            if (found) parts.push({ type: "agent", name: found.name })
            return
          }
          const stat = info.value
          parts.push({
            type: "file",
            url: pathToFileURL(filepath).href,
            filename: name,
            mime: stat.type === "Directory" ? "application/x-directory" : "text/plain",
          })
        }),
        { concurrency: "unbounded", discard: true },
      )
      return parts
    })

    const title = Effect.fn("SessionPrompt.ensureTitle")(function* (input: {
      session: Session.Info
      history: SessionV1.WithParts[]
      providerID?: ProviderV2.ID
      modelID?: ModelV2.ID
      manual?: boolean
    }) {
      // 手动生成只跳过自动触发 guard；real-user、模型、标题请求与清理算法仍走原路径。
      if (!input.manual && input.session.parentID) return input.session
      if (!input.manual && !Session.isDefaultTitle(input.session.title)) return input.session

      // compaction-only 和全 synthetic 消息都没有真实用户授权，不能触发标题写回。
      // 混合消息只要保留一个真实 part 就仍是用户输入，不能按 every(synthetic) 误删。
      const real = (m: SessionV1.WithParts) =>
        m.info.role === "user" && m.parts.some((p) => p.type !== "compaction" && !("synthetic" in p && p.synthetic))
      const idx = input.history.findIndex(real)
      if (idx === -1 && !input.manual)
        return yield* new TitleError({
          message: "No user message is available for title generation",
          reason: "no_user_message",
        })
      // exactly-one 只约束首轮自动命名；手动 Generate 允许在多轮 Session 上重新生成。
      if (!input.manual && input.history.filter(real).length !== 1) return input.session

      const activeUser = idx === -1 ? undefined : input.history[idx]
      // 全历史 original 让手动重生成不再依赖 active real user；全历史也为空时仍拒绝伪造标题。
      const originalUser = (yield* sessions.messages({ sessionID: input.session.id })).find(real)
      if (!originalUser || originalUser.info.role !== "user" || (activeUser && activeUser.info.role !== "user")) {
        return yield* new TitleError({
          message: "No user message is available for title generation",
          reason: "no_user_message",
        })
      }
      // active real user 继续拥有模型选择；只有 active 空缺才由当前 Session 的模型 owner 解析。
      const model = activeUser?.info.role === "user" ? activeUser.info.model : yield* currentModel(input.session.id)
      const titleUser =
        activeUser?.info.role === "user" ? activeUser.info : { ...originalUser.info, model }
      // active 空缺的请求身份也要补齐当前模型，避免通用 LLM 请求契约回读到 unavailable 的旧模型。

      const ag = yield* agents.get("title")
      if (!ag)
        return yield* new TitleError({ message: "Title generation is currently unavailable", reason: "unavailable" })
      const providerID = input.providerID ?? model.providerID
      const modelID = input.modelID ?? model.modelID
      // 模型顺序保持 title agent、小模型、首个真实用户模型；缺省解析不得换成别的 Provider。
      // ModelNotFound 只表示当前标题能力不可用，不能伪装成上游生成失败。
      const mdl = yield* Effect.gen(function* () {
        if (ag.model) return yield* provider.getModel(ag.model.providerID, ag.model.modelID)
        return (yield* provider.getSmallModel(providerID)) ?? (yield* provider.getModel(providerID, modelID))
      }).pipe(
        Effect.catchIf(Provider.ModelNotFoundError.isInstance, () =>
          Effect.fail(new TitleError({ message: "Title generation is currently unavailable", reason: "unavailable" })),
        ),
      )
      // original 是全历史第一条真实用户，即使它已离开 active window 也继续提供会话主题。
      const originalText = titleUserText(originalUser)
      // recent 只来自 active window，并排除 original 自身；summary assistant 保留，技术 marker 不进入。
      // 用户与助手分别复用 upstream 的文本投影和 trim/join 规则，媒体、reasoning 与 tool output 不混入材料。
      const recent = input.history
        .flatMap((message) => {
          if (message.info.id === originalUser.info.id) return []
          if (real(message)) return [`User: ${titleUserText(message)}`]
          if (message.info.role !== "assistant") return []
          const text = message.parts
            .flatMap((part) => (part.type === "text" ? [part.text.trim()] : []))
            .filter(Boolean)
            .join("\n")
          return text ? [`Assistant: ${text}`] : []
        })
        .join("\n\n")
      // 重生成只截取 original 前 2000 字符作为主题锚点，不把完整压缩前 transcript 注入请求。
      const original = `Original request:\n${originalText.slice(0, MAX_FIRST_MESSAGE_LENGTH)}`
      // 只有 root 且标题精确匹配本 Session 创建时间才走初始模板，child 与相似自定义标题都保留 recent。
      const initial =
        !input.session.parentID && input.session.title === createDefaultTitle(false, input.session.time.created)
      // 8000 预算同时包含模板与 original 前缀，限制的是 Provider 实际收到的完整材料长度。
      const prefix = `${original}\n\nRecent conversation:\n`
      const budget = MAX_CONTEXT_LENGTH - conversationPrompt("").length - prefix.length
      // 初始与重生成只改变材料模板，Provider 始终收到一个待命名 user 消息。
      const prompt = initial
        ? messagePrompt(originalText)
        : conversationPrompt(recent ? `${prefix}${recent.slice(-budget)}` : original)
      const text = yield* llm
        .stream({
          agent: ag,
          // 标题专用副本剥离用户级 system；通用主回复仍使用持久化原值。
          user: { ...titleUser, system: undefined },
          system: [],
          small: true,
          tools: {},
          model: mdl,
          sessionID: input.session.id,
          retries: 2,
          messages: [{ role: "user", content: prompt }],
        })
        .pipe(
          Stream.filter(LLMEvent.is.textDelta),
          Stream.map((e) => e.text),
          Stream.mkString,
          // 上游或转换错误只映射为安全公共失败，不能把 raw provider body 暴露给 UI。
          Effect.mapError(() => new TitleError({ message: "Title generation failed", reason: "failed" })),
        )
      const cleaned = text
        .replace(/<think>[\s\S]*?<\/think>\s*/g, "")
        .split("\n")
        .map((line) => line.trim())
        .find((line) => line.length > 0)
      // 空输出不能覆盖旧标题；固定 100/97 截断保留既有标题长度合同。
      if (!cleaned) return yield* new TitleError({ message: "Title generation failed", reason: "failed" })
      const t = cleaned.length > 100 ? cleaned.substring(0, 97) + "..." : cleaned
      if (input.manual) {
        // 手动响应必须返回持久化后的快照，不能把请求前 Session 当成已写回结果。
        yield* sessions.setTitle({ sessionID: input.session.id, title: t })
        return yield* sessions.get(input.session.id)
      }
      // 自动写回保持 best-effort：持久化失败只记日志，主 Agent 回复不被标题分支拖失败。
      yield* sessions
        .setTitle({ sessionID: input.session.id, title: t })
        .pipe(Effect.catchCause((cause) => Effect.logError("failed to generate title", { error: Cause.squash(cause) })))
      return input.session
    })

    const generateTitle = Effect.fn("SessionPrompt.generateTitle")(function* (sessionID: SessionID) {
      const session = yield* sessions.get(sessionID)
      // wrapper 只加载既有 active window；Database 由当前实例层提供，不新建跨目录连接。
      const history = yield* MessageV2.filterCompactedEffect(sessionID).pipe(Effect.provideService(Database.Service, database))
      return yield* title({ session, history, manual: true })
    })

    const handleSubtask = Effect.fn("SessionPrompt.handleSubtask")(function* (input: {
      task: SessionV1.SubtaskPart
      report?: BackgroundResult.Report
      model: Provider.Model
      lastUser: SessionV1.User
      sessionID: SessionID
      session: Session.Info
      msgs: SessionV1.WithParts[]
    }) {
      const { task, model, lastUser, sessionID, session, msgs } = input
      const ctx = yield* InstanceState.context
      const promptOps = yield* ops(input.report)
      const { task: taskTool } = yield* registry.named()
      const taskModel = task.model ? yield* getModel(task.model.providerID, task.model.modelID, sessionID) : model
      // #139：agent 校验在创建 running part 之前，避免未知 agent 留下粘滞 running 工具
      const taskAgent = yield* agents.get(task.agent)
      if (!taskAgent) {
        const available = (yield* agents.list()).filter((a) => !a.hidden).map((a) => a.name)
        const hint = available.length ? ` Available agents: ${available.join(", ")}` : ""
        const error = new NamedError.Unknown({ message: `Agent not found: "${task.agent}".${hint}` })
        yield* events.publish(Session.Event.Error, { sessionID, error: error.toObject() })
        throw error
      }
      const assistantMessage: SessionV1.Assistant = yield* sessions.updateMessage({
        id: MessageID.ascending(),
        role: "assistant",
        parentID: lastUser.id,
        sessionID,
        mode: task.agent,
        agent: task.agent,
        variant: ProviderTransform.inheritedVariant(model, lastUser.model.variant),
        path: { cwd: ctx.directory, root: ctx.worktree },
        cost: 0,
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
        modelID: taskModel.id,
        providerID: taskModel.providerID,
        time: { created: Date.now() },
      })
      let part: SessionV1.ToolPart = yield* sessions.updatePart({
        id: PartID.ascending(),
        messageID: assistantMessage.id,
        sessionID: assistantMessage.sessionID,
        type: "tool",
        callID: ulid(),
        tool: TaskTool.id,
        state: {
          status: "running",
          input: {
            prompt: task.prompt,
            description: task.description,
            subagent_type: task.agent,
            command: task.command,
          },
          time: { start: Date.now() },
        },
      })
      const taskArgs = {
        prompt: task.prompt,
        description: task.description,
        subagent_type: task.agent,
        command: task.command,
      }

      let error: Error | undefined
      const taskAbort = new AbortController()
      // #139：running 后 before+execute 统一保护，setup 失败也终端化可见 tool part
      const result = yield* Effect.gen(function* () {
        yield* plugin.trigger(
          "tool.execute.before",
          { tool: TaskTool.id, sessionID, callID: part.id },
          { args: taskArgs },
        )
        return yield* taskTool.execute(taskArgs, {
          // handleSubtask 必须把父会话当前 agent 名传给 TaskTool，而不是
          // SubtaskPart.agent（子 agent 名）。task.ts 用 ctx.agent 解析
          // parentAgentName 来派生子会话的 permission ceiling：如果传子 agent
          // 名，parentAgent 会被解析为子 agent 自己的 permission，auto 父会话
          // 的 external_directory/bash/edit auto 规则不会出现在 ceilings 中。
          // lastUser.agent 与 Path A（resolveTools 的 input.agent.name）一致，
          // 都来自 createUserMessage 写入的 user message agent 字段。
          agent: lastUser.agent,
          messageID: assistantMessage.id,
          sessionID,
          abort: taskAbort.signal,
          callID: part.callID,
          extra: { bypassAgentCheck: true, promptOps, model: taskModel },
          messages: msgs,
          metadata: (val: {
            title?: string
            metadata?: Record<string, any>
            delivery?: "durable" | "ephemeral"
          }) =>
            Effect.gen(function* () {
              // delivery 是传输指令不是 ToolState 字段；混入会让进度快照污染持久化 metadata。
              const { delivery, ...rest } = val
              const next = {
                ...part,
                type: "tool",
                state: { ...part.state, ...rest },
              } satisfies SessionV1.ToolPart
              // ephemeral 进度只广播不落盘；durable（含 title/终态）照旧走 updatePart。
              if (delivery === "ephemeral") {
                yield* sessions.publishPartProgress(next)
                return
              }
              part = yield* sessions.updatePart(next)
            }),
          ask: (req: any) =>
            permission
              .ask({
                ...req,
                // 审计元数据也必须用父 agent 名，与 Path A 的
                // metadata.agent: input.agent.name 保持一致
                metadata: { ...req.metadata, agent: lastUser.agent },
        // #230：prompt 适配层统一写入 agent 标识——工具实现无需各自复制 ctx.agent
                sessionID,
                ruleset: Permission.merge(taskAgent.permission, session.permission ?? []),
              })
              .pipe(Effect.orDie),
        })
      })
        .pipe(
          Effect.catchCause((cause) => {
            const defect = Cause.squash(cause)
            error = defect instanceof Error ? defect : new Error(String(defect))
            // #139：setup/execute 失败路径写入 error，供后续 terminalize
            return Effect.logError("subtask execution failed", {
              error,
              agent: task.agent,
              description: task.description,
            })
          }),
          Effect.onInterrupt(() =>
            Effect.gen(function* () {
              taskAbort.abort()
              assistantMessage.finish = "tool-calls"
              assistantMessage.time.completed = Date.now()
              yield* sessions.updateMessage(assistantMessage)
              if (part.state.status === "running") {
                yield* sessions.updatePart({
                  ...part,
                  state: {
                    status: "error",
                    error: "Cancelled",
                    time: { start: part.state.time.start, end: Date.now() },
                    metadata: part.state.metadata,
                    input: part.state.input,
                  },
                } satisfies SessionV1.ToolPart)
              }
            }),
          ),
        )

      const attachments = result?.attachments?.map((attachment) => ({
        ...attachment,
        id: PartID.ascending(),
        sessionID,
        messageID: assistantMessage.id,
      }))

      assistantMessage.finish = "tool-calls"
      assistantMessage.time.completed = Date.now()
      yield* sessions.updateMessage(assistantMessage)

      if (result && part.state.status === "running") {
        // 独立subtask不经过普通adapter，在最终写入点追加长成功提示。
        const taskNotice = formatLongExecutionNotice("tool", Date.now() - part.state.time.start)
        yield* sessions.updatePart({
          ...part,
          state: {
            status: "completed",
            input: part.state.input,
            title: result.title,
            metadata: result.metadata,
            output: taskNotice ? result.output + "\n\n" + taskNotice : result.output,
            attachments,
            time: { ...part.state.time, end: Date.now() },
          },
        } satisfies SessionV1.ToolPart)
      }

      if (!result) {
        yield* sessions.updatePart({
          ...part,
          state: {
            status: "error",
            error: error ? `Tool execution failed: ${error.message}` : "Tool execution failed",
            time: {
              start: part.state.status === "running" ? part.state.time.start : Date.now(),
              end: Date.now(),
            },
            metadata: part.state.status === "pending" ? undefined : part.state.metadata,
            input: part.state.input,
          },
        } satisfies SessionV1.ToolPart)
      }

      // #139：终态提交后记录并吞掉 after 缺陷，中断仍原样传播。
      yield* plugin
        .trigger("tool.execute.after", { tool: TaskTool.id, sessionID, callID: part.id, args: taskArgs }, result)
        .pipe(
          Effect.catchCause((cause) => {
            if (Cause.hasInterrupts(cause)) return Effect.failCause(cause)
            return Effect.logError("tool.execute.after failed", { cause })
          }),
        )

      if (!task.command) return

      const summaryUserMsg: SessionV1.User = {
        id: MessageID.ascending(),
        sessionID,
        role: "user",
        time: { created: Date.now() },
        agent: lastUser.agent,
        model: lastUser.model,
        // [local-smark] Task summary 继承当前 Goal turn，不产生新 eligible turn
        goalTurnID: lastUser.goalTurnID ?? lastUser.id,
      }
      yield* sessions.updateMessage(summaryUserMsg)
      yield* sessions.updatePart({
        id: PartID.ascending(),
        messageID: summaryUserMsg.id,
        sessionID,
        type: "text",
        text: "Summarize the task tool output above and continue with your task.",
        synthetic: true,
      } satisfies SessionV1.TextPart)
    })

    const shellImpl = Effect.fn("SessionPrompt.shellImpl")(function* (input: ShellInput, ready?: Latch.Latch) {
      return yield* Effect.uninterruptibleMask((restore) =>
        Effect.gen(function* () {
          const markReady = ready ? ready.open.pipe(Effect.asVoid) : Effect.void
          const { msg, part, cwd } = yield* Effect.gen(function* () {
            const ctx = yield* InstanceState.context
            const session = yield* sessions.get(input.sessionID).pipe(Effect.orDie)
            if (session.revert) {
              yield* revert.cleanup(session)
            }
            const agent = yield* agents.get(input.agent)
            if (!agent) {
              const available = (yield* agents.list()).filter((a) => !a.hidden).map((a) => a.name)
              const hint = available.length ? ` Available agents: ${available.join(", ")}` : ""
              const error = new NamedError.Unknown({ message: `Agent not found: "${input.agent}".${hint}` })
              yield* events.publish(Session.Event.Error, { sessionID: input.sessionID, error: error.toObject() })
              throw error
            }
            const model = input.model ?? agent.model ?? (yield* currentModel(input.sessionID))
            const userMsg: SessionV1.User = {
              id: input.messageID ?? MessageID.ascending(),
              sessionID: input.sessionID,
              time: { created: Date.now() },
              role: "user",
              agent: input.agent,
              model: { providerID: model.providerID, modelID: model.modelID },
            }
            yield* sessions.updateMessage(userMsg)
            // shell 用户消息已解析模型与 agent，不能再次用输入默认值覆盖实际保存的身份。
            const shellReqUsage = Option.getOrUndefined(yield* Effect.serviceOption(SessionRequestUsage.Service))
            if (shellReqUsage) {
              yield* shellReqUsage.begin({ sessionID: input.sessionID, requestID: userMsg.id, rootRequestID: userMsg.id, source: "shell", agent: userMsg.agent, providerID: userMsg.model.providerID, modelID: userMsg.model.modelID, timeCreated: userMsg.time.created })
            }
            const userPart: SessionV1.Part = {
              type: "text",
              id: PartID.ascending(),
              messageID: userMsg.id,
              sessionID: input.sessionID,
              text: "The following tool was executed by the user",
              synthetic: true,
            }
            yield* sessions.updatePart(userPart)

            const msg: SessionV1.Assistant = {
              id: MessageID.ascending(),
              sessionID: input.sessionID,
              parentID: userMsg.id,
              mode: input.agent,
              agent: input.agent,
              cost: 0,
              path: { cwd: ctx.directory, root: ctx.worktree },
              time: { created: Date.now() },
              role: "assistant",
              tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
              modelID: model.modelID,
              providerID: model.providerID,
            }
            yield* sessions.updateMessage(msg)
            const started = Date.now()
            const part: SessionV1.ToolPart = {
              type: "tool",
              id: PartID.ascending(),
              messageID: msg.id,
              sessionID: input.sessionID,
              tool: ShellID.ToolID,
              callID: ulid(),
              state: {
                status: "running",
                time: { start: started },
                input: { command: input.command },
                // direct shell 与 AI ShellTool 使用同一 legacy-compatible version 基线。
                metadata: { output: "", progressVersion: 0 },
              },
            }
            yield* sessions.updatePart(part)
            return { msg, part, cwd: ctx.directory }
          }).pipe(Effect.ensuring(markReady))

          const cfg = yield* config.get()
          const sh = Shell.preferred(cfg.shell)
          const args = Shell.args(sh, input.command, cwd)
          let output = ""
          let aborted = false

          const finish = Effect.uninterruptible(
            Effect.gen(function* () {
              // [local-smark] direct shell 终态 elapsed；cancel 可能已把 status 改为 error，
              // 但 time.start 被保留——只要 time 存在就回溯原始开始时间
              const shellElapsedMs = Date.now() - ("time" in part.state ? part.state.time.start : Date.now())
              // #536：双面板分离——raw 是流式累计的原始输出，notice/诊断只进模型面板。
              const raw = output
              let modelOutput = raw
              if (aborted) {
                // #282：prompt.shell 不经过 ShellTool 的收尾格式化；这里必须直接写入
                // 同一种 notice，保证取消路径不会重新引入旧的 <metadata> 包裹。
                modelOutput += "\n\n" + formatExecutionNotice({ severity: "warning", reason: "user_abort", elapsed_ms: shellElapsedMs })
              } else {
                // [local-smark] direct shell 长成功：非 abort 且达到阈值时追加 completed Notice，
                // 与 Bash 工具的 formatShellExecutionNotice 阈值/措辞保持一致
                const notice = formatLongExecutionNotice("shell", shellElapsedMs)
                if (notice) modelOutput += "\n\n" + notice
              }
              // #536：空输出的用户面板是精确占位符，不是空串也不是 notice 散文。
              const userOutput = raw.length > 0 ? raw : "(no output)"
              const completed = Date.now()
              if (!msg.time.completed) {
                msg.time.completed = completed
                yield* sessions.updateMessage(msg)
              }
              if (part.state.status === "running") {
                part.state = {
                  status: "completed",
                  time: { ...part.state.time, end: completed },
                  input: part.state.input,
                  title: "",
                  // #536：metadata.output 只承载用户面板；模型 harness 文本在 state.output。
                  metadata: { output: userOutput },
                  output: modelOutput,
                }
                yield* sessions.updatePart(part)
              }
            }),
          )

          const exit = yield* restore(
            Effect.gen(function* () {
              const shellEnv = yield* plugin.trigger(
                "shell.env",
                { cwd, sessionID: input.sessionID, callID: part.callID },
                { env: {} },
              )
              const cmd = ChildProcess.make(sh, args, {
                cwd,
                extendEnv: true,
                env: { ...shellEnv.env, TERM: "dumb" },
                stdin: "ignore",
                // 手工shell与工具取消共用底层升级机制，仍等待退出和输出收尾。
                forceKillAfter: "500 millis",
              })
              const handle = yield* spawner.spawn(cmd)
              // coordinator 与 child stream 共用这个 scoped lifetime；scope close 会先
              // flush trailing running snapshot，外层 finish 随后才提交 terminal Part。
              const progress = yield* ToolProgress.make({
                live: (metadata) => {
                  if (part.state.status !== "running") return Effect.void
                  return sessions.publishPartProgress({
                    ...part,
                    state: { ...part.state, metadata },
                  })
                },
                durable: (metadata) => {
                  if (part.state.status !== "running") return Effect.void
                  return sessions.updatePart({
                    ...part,
                    state: { ...part.state, metadata },
                  }).pipe(Effect.asVoid)
                },
              })
              yield* Stream.runForEach(Stream.decodeText(handle.all), (chunk) =>
                Effect.gen(function* () {
                  output += chunk
                  if (part.state.status !== "running") return
                  // direct shell 的 snapshot 是完整 raw 累计输出；coordinator 只负责
                  // cadence/version，不解释 TerminalDisplay 或改变最终 output。
                  yield* progress.update({ output })
                }),
              )
              yield* handle.exitCode
            }).pipe(Effect.scoped, Effect.orDie),
          ).pipe(Effect.exit)

          if (Exit.isFailure(exit) && Cause.hasInterrupts(exit.cause) && !Cause.hasDies(exit.cause)) {
            aborted = true
          }
          yield* finish

          // finish 已保存助手终态；shell 没有 step-finish，也必须区分中断、执行缺陷与成功。
          const shellCompleteUsage = Option.getOrUndefined(yield* Effect.serviceOption(SessionRequestUsage.Service))
          if (shellCompleteUsage) {
            yield* shellCompleteUsage.complete({ sessionID: input.sessionID, requestID: msg.parentID, status: aborted ? "aborted" : Exit.isFailure(exit) ? "error" : "completed", timeCompleted: Date.now() })
          }

          if (Exit.isFailure(exit) && !aborted && !Cause.hasInterruptsOnly(exit.cause)) {
            return yield* Effect.failCause(exit.cause)
          }

          return { info: msg, parts: [part] }
        }),
      )
    })

    const getModel = Effect.fn("SessionPrompt.getModel")(function* (
      providerID: ProviderV2.ID,
      modelID: ModelV2.ID,
      sessionID: SessionID,
    ) {
      const exit = yield* provider.getModel(providerID, modelID).pipe(Effect.exit)
      if (Exit.isSuccess(exit)) return exit.value
      const err = Cause.squash(exit.cause)
      if (Provider.ModelNotFoundError.isInstance(err)) {
        const hint = err.suggestions?.length ? ` Did you mean: ${err.suggestions.join(", ")}?` : ""
        yield* events.publish(Session.Event.Error, {
          sessionID,
          error: new NamedError.Unknown({
            message: `Model not found: ${err.providerID}/${err.modelID}.${hint}`,
          }).toObject(),
        })
      }
      return yield* Effect.die(err)
    })

    const currentModel = Effect.fnUntraced(function* (sessionID: SessionID) {
      const current = yield* db
        .select({ model: SessionTable.model })
        .from(SessionTable)
        .where(eq(SessionTable.id, sessionID))
        .get()
        .pipe(Effect.orDie)
      if (current?.model) {
        return {
          providerID: ProviderV2.ID.make(current.model.providerID),
          modelID: ModelV2.ID.make(current.model.id),
          ...(current.model.variant && current.model.variant !== "default" ? { variant: current.model.variant } : {}),
        }
      }
      const match = yield* sessions
        // #493：model fallback predicate 只依赖 role/model 热字段——扫描旧 session 不为 summary.diffs 或 Parts 预热。
        .findMessage(sessionID, (info) => info.role === "user" && !!info.model)
        .pipe(Effect.orDie)
      if (Option.isSome(match) && match.value.info.role === "user") return match.value.info.model
      return yield* provider.defaultModel().pipe(Effect.orDie)
    })

    const createUserMessage = Effect.fn("SessionPrompt.createUserMessage")(function* (input: PromptInput) {
      const agentName = input.agent
      const ag = agentName ? yield* agents.get(agentName) : yield* agents.defaultInfo()
      if (!ag) {
        const available = (yield* agents.list()).filter((a) => !a.hidden).map((a) => a.name)
        const hint = available.length ? ` Available agents: ${available.join(", ")}` : ""
        const error = new NamedError.Unknown({ message: `Agent not found: "${agentName}".${hint}` })
        yield* events.publish(Session.Event.Error, { sessionID: input.sessionID, error: error.toObject() })
        throw error
      }

      const model = input.model ?? ag.model ?? (yield* currentModel(input.sessionID))
      const same = ag.model && model.providerID === ag.model.providerID && model.modelID === ag.model.modelID
      const full =
        !input.variant && ag.variant && same
          ? yield* provider
              .getModel(model.providerID, model.modelID)
              .pipe(Effect.catchIf(Provider.ModelNotFoundError.isInstance, () => Effect.succeed(undefined)))
          : undefined
      const variant = input.variant ?? (ag.variant && full?.variants?.[ag.variant] ? ag.variant : undefined)

      const info: SessionV1.User = {
        id: input.messageID ?? MessageID.ascending(),
        role: "user",
        sessionID: input.sessionID,
        time: { created: Date.now() },
        tools: input.tools,
        agent: ag.name,
        model: {
          providerID: model.providerID,
          modelID: model.modelID,
          variant,
        },
        system: input.system,
        format: input.format,
      }

      const current = yield* sessions.get(input.sessionID).pipe(Effect.orDie)
      if (
        current.agent !== info.agent ||
        current.model?.providerID !== info.model.providerID ||
        current.model?.id !== info.model.modelID ||
        (current.model?.variant === "default" ? undefined : current.model?.variant) !== info.model.variant
      ) {
        yield* sessions.setAgentModel({
          sessionID: input.sessionID,
          agent: info.agent,
          model: {
            id: info.model.modelID,
            providerID: info.model.providerID,
            variant: info.model.variant ?? "default",
          },
          time: info.time.created,
        })
      }

      yield* Effect.addFinalizer(() => instruction.clear(info.id))

      type Draft<T> = T extends SessionV1.Part ? Omit<T, "id"> & { id?: string } : never
      const assign = (part: Draft<SessionV1.Part>): SessionV1.Part => ({
        ...part,
        id: part.id ? PartID.make(part.id) : PartID.ascending(),
      })

      const resolvePart: (part: PromptInput["parts"][number]) => Effect.Effect<Draft<SessionV1.Part>[]> = Effect.fn(
        "SessionPrompt.resolveUserPart",
      )(function* (part) {
        if (part.type === "file") {
          if (part.source?.type === "resource") {
            const { clientName, uri } = part.source
            yield* Effect.logInfo("mcp resource", { clientName, uri, mime: part.mime })
            const pieces: Draft<SessionV1.Part>[] = [
              {
                messageID: info.id,
                sessionID: input.sessionID,
                type: "text",
                synthetic: true,
                text: `Reading MCP resource: ${part.filename} (${uri})`,
              },
            ]
            const exit = yield* mcp.readResource(clientName, uri).pipe(Effect.exit)
            if (Exit.isSuccess(exit)) {
              const content = exit.value
              if (!content) throw new Error(`Resource not found: ${clientName}/${uri}`)
              const items = Array.isArray(content.contents) ? content.contents : [content.contents]
              for (const c of items) {
                if (!c || typeof c !== "object") continue
                if ("text" in c && typeof c.text === "string" && c.text) {
                  pieces.push({
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: c.text,
                  })
                } else if ("blob" in c && typeof c.blob === "string" && c.blob) {
                  const mime = "mimeType" in c && typeof c.mimeType === "string" ? c.mimeType : part.mime
                  const filename = "uri" in c && typeof c.uri === "string" ? c.uri : part.filename
                  const size = mcpResourceBase64Size(c.blob)
                  if (!SUPPORTED_MCP_RESOURCE_ATTACHMENT_MIMES.has(mime)) {
                    pieces.push({
                      messageID: info.id,
                      sessionID: input.sessionID,
                      type: "text",
                      synthetic: true,
                      text: `[Binary MCP resource omitted: ${filename ?? uri} (${mime}, ${formatMcpResourceBytes(size)}) is not a supported attachment type]`,
                    })
                    continue
                  }
                  if (size > MAX_MCP_RESOURCE_BLOB_BYTES) {
                    pieces.push({
                      messageID: info.id,
                      sessionID: input.sessionID,
                      type: "text",
                      synthetic: true,
                      text: `[Binary MCP resource omitted: ${filename ?? uri} (${mime}, ${formatMcpResourceBytes(size)}) exceeds ${formatMcpResourceBytes(MAX_MCP_RESOURCE_BLOB_BYTES)}]`,
                    })
                    continue
                  }
                  pieces.push({
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: `[Binary MCP resource attached: ${filename ?? uri} (${mime})]`,
                  })
                  pieces.push({
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "file",
                    mime,
                    filename,
                    url: `data:${mime};base64,${c.blob}`,
                  })
                }
              }
            } else {
              const error = Cause.squash(exit.cause)
              yield* Effect.logError("failed to read MCP resource", { error, clientName, uri })
              const message = error instanceof Error ? error.message : String(error)
              pieces.push({
                messageID: info.id,
                sessionID: input.sessionID,
                type: "text",
                synthetic: true,
                text: `Failed to read MCP resource ${part.filename}: ${message}`,
              })
            }
            return pieces
          }
          const url = new URL(part.url)
          switch (url.protocol) {
            case "data:":
              if (part.mime === "text/plain") {
                return [
                  {
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: `Called the Read tool with the following input: ${JSON.stringify({ filePath: part.filename })}`,
                  },
                  {
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: decodeDataUrl(part.url),
                  },
                  { ...part, messageID: info.id, sessionID: input.sessionID },
                ]
              }
              break
            case "file:": {
              yield* Effect.logInfo("file", { mime: part.mime })
              const filepath = fileURLToPath(part.url)
              const mime = (yield* fsys.isDir(filepath)) ? "application/x-directory" : part.mime

              const { read } = yield* registry.named()
              const execRead = (args: Parameters<typeof read.execute>[0], extra?: Tool.Context["extra"]) => {
                const controller = new AbortController()
                return read
                  .execute(args, {
                    sessionID: input.sessionID,
                    abort: controller.signal,
                    agent: input.agent!,
                    messageID: info.id,
                    extra: { bypassCwdCheck: true, ...extra },
                    messages: [],
                    metadata: () => Effect.void,
                    ask: () => Effect.void,
                  })
                  .pipe(Effect.onInterrupt(() => Effect.sync(() => controller.abort())))
              }

              if (mime === "text/plain") {
                let offset: number | undefined
                let limit: number | undefined
                const range = { start: url.searchParams.get("start"), end: url.searchParams.get("end") }
                if (range.start != null) {
                  const filePathURI = part.url.split("?")[0]
                  let start = parseInt(range.start)
                  let end = range.end ? parseInt(range.end) : undefined
                  if (start === end) {
                    const symbols = yield* lsp.documentSymbol(filePathURI).pipe(Effect.catch(() => Effect.succeed([])))
                    for (const symbol of symbols) {
                      let r: LSP.Range | undefined
                      if ("range" in symbol) r = symbol.range
                      else if ("location" in symbol) r = symbol.location.range
                      if (r?.start?.line && r?.start?.line === start) {
                        start = r.start.line
                        end = r?.end?.line ?? start
                        break
                      }
                    }
                  }
                  offset = Math.max(start, 1)
                  if (end) limit = end - (offset - 1)
                }
                const args = { filePath: filepath, offset, limit }
                const pieces: Draft<SessionV1.Part>[] = [
                  {
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: `Called the Read tool with the following input: ${JSON.stringify(args)}`,
                  },
                ]
                const exit = yield* provider.getModel(info.model.providerID, info.model.modelID).pipe(
                  Effect.flatMap((mdl) => execRead(args, { model: mdl })),
                  Effect.exit,
                )
                if (Exit.isSuccess(exit)) {
                  const result = exit.value
                  pieces.push({
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: result.output,
                  })
                  if (result.attachments?.length) {
                    pieces.push(
                      ...result.attachments.map((a) => ({
                        ...a,
                        synthetic: true,
                        filename: a.filename ?? part.filename,
                        messageID: info.id,
                        sessionID: input.sessionID,
                      })),
                    )
                  } else {
                    pieces.push({ ...part, mime, messageID: info.id, sessionID: input.sessionID })
                  }
                } else {
                  const error = Cause.squash(exit.cause)
                  yield* Effect.logError("failed to read file", { error, filepath })
                  const message = error instanceof Error ? error.message : String(error)
                  yield* events.publish(Session.Event.Error, {
                    sessionID: input.sessionID,
                    error: new NamedError.Unknown({ message }).toObject(),
                  })
                  pieces.push({
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: `Read tool failed to read ${filepath} with the following error: ${message}`,
                  })
                }
                return pieces
              }

              if (mime === "application/x-directory") {
                const args = { filePath: filepath }
                const exit = yield* execRead(args).pipe(Effect.exit)
                if (Exit.isFailure(exit)) {
                  const error = Cause.squash(exit.cause)
                  yield* Effect.logError("failed to read directory", { error, filepath })
                  const message = error instanceof Error ? error.message : String(error)
                  yield* events.publish(Session.Event.Error, {
                    sessionID: input.sessionID,
                    error: new NamedError.Unknown({ message }).toObject(),
                  })
                  return [
                    {
                      messageID: info.id,
                      sessionID: input.sessionID,
                      type: "text",
                      synthetic: true,
                      text: `Read tool failed to read ${filepath} with the following error: ${message}`,
                    },
                  ]
                }
                return [
                  {
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: `Called the Read tool with the following input: ${JSON.stringify(args)}`,
                  },
                  {
                    messageID: info.id,
                    sessionID: input.sessionID,
                    type: "text",
                    synthetic: true,
                    text: exit.value.output,
                  },
                  { ...part, mime, messageID: info.id, sessionID: input.sessionID },
                ]
              }

              return [
                {
                  messageID: info.id,
                  sessionID: input.sessionID,
                  type: "text",
                  synthetic: true,
                  text: `Called the Read tool with the following input: {"filePath":"${filepath}"}`,
                },
                {
                  id: part.id,
                  messageID: info.id,
                  sessionID: input.sessionID,
                  type: "file",
                  url:
                    `data:${mime};base64,` +
                    Buffer.from(yield* fsys.readFile(filepath).pipe(Effect.catch(Effect.die))).toString("base64"),
                  mime,
                  filename: part.filename!,
                  source: part.source,
                },
              ]
            }
          }
        }

        if (part.type === "agent") {
          const perm = Permission.evaluate("task", part.name, ag.permission)
          const hint = perm.action === "deny" ? " . Invoked by user; guaranteed to exist." : ""
          return [
            { ...part, messageID: info.id, sessionID: input.sessionID },
            {
              messageID: info.id,
              sessionID: input.sessionID,
              type: "text",
              synthetic: true,
              text:
                " Use the above message and context to generate a prompt and call the task tool with subagent: " +
                part.name +
                hint,
            },
          ]
        }

        return [{ ...part, messageID: info.id, sessionID: input.sessionID }]
      })

      const resolvedParts = yield* Effect.forEach(input.parts, resolvePart, { concurrency: "unbounded" }).pipe(
        Effect.map((x) => x.flat().map(assign)),
      )

      yield* plugin.trigger(
        "chat.message",
        {
          sessionID: input.sessionID,
          agent: input.agent,
          model: input.model,
          messageID: input.messageID,
          variant: input.variant,
        },
        { message: info, parts: resolvedParts },
      )

      const parts = yield* Effect.forEach(resolvedParts, (part) =>
        Effect.gen(function* () {
          if (part.type !== "file" || !part.mime.startsWith("image/")) return part
          const proof = Image.consumeNormalized(part)
          // #534：匹配 proof 避免 @image/ReadTool 成功结果被重复 decode；插件改写 MIME/URL 后 proof 自动失效。
          // proof 在 chat.message hook 之后消费，插件看到的是正常附件，但不能让旧 payload 的验证覆盖新 payload。
          // direct user file 没有 proof，因此与任意外部附件一样始终进入完整 normalize。
          if (proof.valid) return proof.attachment
          const normalized = yield* image.normalize(proof.attachment).pipe(Effect.exit)
          if (Exit.isSuccess(normalized)) return normalized.value
          // #534：用户直接附件失败同样降级为可持久化文本，坏 bytes 不进入 provider 请求，后续消息仍可继续。
          // 替换沿用原 part identity，保证消息排序稳定；不保留 filename/url 摘要，避免复制损坏或超大 data URL。
          return {
            id: part.id,
            messageID: part.messageID,
            sessionID: part.sessionID,
            type: "text" as const,
            synthetic: true,
            text: "[Image omitted: could not be decoded or resized within the image size limit.]",
          }
        }),
      )

      const parsed = decodeMessageInfo(info, { errors: "all", propertyOrder: "original" })
      if (Exit.isFailure(parsed)) {
        yield* Effect.logError("invalid user message before save", {
          sessionID: input.sessionID,
          messageID: info.id,
          agent: info.agent,
          model: info.model,
          cause: Cause.pretty(parsed.cause),
        })
      }
      for (const [index, part] of parts.entries()) {
        const p = decodeMessagePart(part, { errors: "all", propertyOrder: "original" })
        if (Exit.isSuccess(p)) continue
        yield* Effect.logError("invalid user part before save", {
          sessionID: input.sessionID,
          messageID: info.id,
          partID: part.id,
          partType: part.type,
          index,
          cause: Cause.pretty(p.cause),
          part,
        })
      }
      return { info, parts }
    }, Effect.scoped)

    const startPrompt = Effect.fnUntraced(function* (input: PromptInput, turn?: Turn) {
      const run = Option.getOrUndefined(yield* Effect.serviceOption(BackgroundResult.Run))
      const origin = run || turn ? { scope: yield* Effect.scope, run, ...turn } : undefined
      const session = yield* sessions.get(input.sessionID).pipe(Effect.orDie)
      yield* revert.cleanup(session)
      const message = yield* createUserMessage(input)
      const reply = origin?.reply
      const work = prompt(input, session, message, origin, reply ? runLoop(session.id) : loop({ sessionID: session.id }))
      if (!reply || input.noReply) return yield* work
      const finish = turn?.report?.finish
      return yield* state.ensureRunning(
        session.id, lastAssistant(session.id), finish ? work.pipe(Effect.onExit(finish)) : work, reply,
      )
    }, Effect.scoped)

    const prompt = Effect.fn(
      "SessionPrompt.prompt",
    )(function* (
      input: PromptInput, session: Session.Info, message: Effect.Success<ReturnType<typeof createUserMessage>>,
      origin: Origin | undefined, run: Effect.Effect<SessionV1.WithParts>,
    ) {
      yield* publish(message, origin).pipe(write => origin?.receipt ? EventV2.withDeferredListeners(write) : write)
      // begin 位于用户消息保存之后，读取插件处理及默认模型解析后的真实消息描述。
      const reqUsage = Option.getOrUndefined(yield* Effect.serviceOption(SessionRequestUsage.Service))
      if (reqUsage) {
        yield* reqUsage.begin({ sessionID: input.sessionID, requestID: message.info.id,
        // 压缩调用传入原始请求根身份，其余请求以已保存用户消息为根，保留因果链。
        rootRequestID: input.rootRequestID ?? message.info.id,
        source: input.source ?? "prompt", agent: message.info.agent, providerID: message.info.model.providerID, modelID: message.info.model.modelID, variant: message.info.model.variant, timeCreated: message.info.time.created })
      }
      yield* sessions.touch(input.sessionID)

      const permissions: PermissionV1.Rule[] = []
      for (const [t, enabled] of Object.entries(input.tools ?? {})) {
        permissions.push({ permission: t, action: enabled ? "allow" : "deny", pattern: "*" })
      }
      if (permissions.length > 0) {
        // 子会话的 permission 由 TaskTool 通过 deriveSubagentSessionPermission
        // 派生（含父 agent 的 auto/ask/deny ceiling 和默认 task/todowrite deny）。
        // 这里的 tool override（如 task: false、todowrite: false）必须追加到
        // 已有 permission 之后（last-match-wins），而不是替换整个 ruleset。
        // 替换会擦除 TaskTool 派生的 auto ceiling，导致子会话的
        // external_directory/bash 等权限从 auto 降级到子 agent 自己的默认 ask。
        const merged = Permission.compact([...(session.permission ?? []), ...permissions])
        session.permission = merged
        yield* sessions.setPermission({ sessionID: session.id, permission: merged })
      }

      if (input.noReply === true) {
        // noReply 不启动 provider，零费用请求仍须有终态，不能永远等待不存在的助手。
        if (reqUsage) {
          yield* reqUsage.complete({ sessionID: input.sessionID, requestID: message.info.id, status: "completed" })
        }
        return message
      }
      const result = yield* run
      // 只有被更新parent合并的旧请求需要零计费闭合，既有终态不可二次覆盖。
      if (reqUsage && result.info.role === "assistant" && !result.info.summary) {
        const request = yield* reqUsage.get({ sessionID: input.sessionID, requestID: message.info.id })
        if (request?.status === "running") {
          // 仅待结算请求需要解析实际 parent；缺行响亮失败，不回退 raw ID 或猜测合并关系。
          const parent = yield* MessageV2.get({ sessionID: input.sessionID, messageID: result.info.parentID }).pipe(
            Effect.provideService(Database.Service, database),
            Effect.orDie,
          )
          if (MessageV2.compareChronology(message.info, parent.info) >= 0) return result
          // 不复制assistant账单；取消与provider失败分别保留aborted/error语义。
          yield* reqUsage.complete({
            sessionID: input.sessionID, requestID: message.info.id,
            status: SessionV1.AbortedError.isInstance(result.info.error) ? "aborted" : result.info.error ? "error" : "completed",
            timeCompleted: result.info.time.completed,
          })
        }
      }
      return result
    })

    const lastAssistant = Effect.fnUntraced(function* (sessionID: SessionID) {
      // #493：compact 只需定位最新 assistant——热 predicate 避免为每个历史候选读取 tool/reasoning output。
      // 找到后返回完整 WithParts，compact caller 继续消费真实 message。
      const match = yield* sessions.findMessage(sessionID, (info) => info.role !== "user").pipe(Effect.orDie)
      if (Option.isSome(match)) return match.value
      const msgs = yield* sessions.messages({ sessionID, limit: 1 }).pipe(Effect.orDie)
      if (msgs.length > 0) return msgs[0]
      throw new Error("Impossible")
    })

    // #242：compact 走与普通 prompt 相同的 runner/cancel 边界，但直调生产者——
    // 持久化 compact 标记只会是已完成边界，不会成为后续 loop 从旧历史拾取的排队命令
    const compact: Interface["compact"] = Effect.fn("SessionPrompt.compact")(function* (input) {
      return yield* state.startExclusive(
        input.sessionID,
        lastAssistant(input.sessionID),
        Effect.gen(function* () {
          // 受理属于本次已取得独占权的 work，不能由其他压缩的事件代为确认。
          if (input.accepted) yield* Deferred.succeed(input.accepted, undefined)
          // cleanup与compaction在同一exclusive边界内，维护结束才交接已排队的普通loop。
          yield* revert.cleanup(yield* sessions.get(input.sessionID).pipe(Effect.orDie))
          yield* compaction.run({
            sessionID: input.sessionID,
            agent: input.agent,
            model: input.model,
            auto: input.auto ?? false,
            overflow: input.overflow,
            prepare: (request) => Effect.gen(function* () {
              const session = yield* sessions.get(input.sessionID, { request: false }).pipe(Effect.orDie)
              const agent = yield* agents.get(input.agent)
              const boundary = yield* Database.withSync(database, sync =>
                JSON.stringify(CompactionBoundary.latest(sync, input.sessionID) ?? null))
              const user = MessageV2.latest(request.messages).user
              const resolved = isDecideAgent(agent) ? { tools: {}, instructions: [] }
                : yield* SessionTools.resolve({
                agent, session, model: request.model,
                processor: request.processor,
                userTools: user?.tools,
                bypassAgentCheck: false,
                messages: request.messages,
                promptOps: yield* ops(),
                goalSvc,
              }).pipe(
                Effect.provideService(Plugin.Service, plugin),
                Effect.provideService(Permission.Service, permission),
                Effect.provideService(ToolRegistry.Service, registry),
                Effect.provideService(MCP.Service, mcp),
                Effect.provideService(Truncate.Service, truncate),
                Effect.provideService(Session.Service, sessions),
                Effect.provideService(RuntimeFlags.Service, flags),
              )
              const tools: Record<string, AITool> = resolved.tools
              const [skills, env, instructions, mcpInstructions] = yield* Effect.all([
                isDecideAgent(agent) ? Effect.succeed(undefined) : sys.skills(agent),
                sys.environment({
                  sessionID: input.sessionID, model: request.model,
                  history: { boundary, messageIDs: request.messages.map(message => message.info.id) },
                }).pipe(Effect.orDie),
                instruction.system().pipe(Effect.orDie),
                isDecideAgent(agent) ? Effect.succeed(undefined) : sys.mcp(agent, session.permission),
              ])
              const system = [
                ...env.system, ...instructions, ...resolved.instructions,
                ...(mcpInstructions ? [mcpInstructions] : []),
                ...(skills ? [skills] : []),
              ]
              if (user?.format?.type === "json_schema") {
                system.push(STRUCTURED_OUTPUT_SYSTEM_PROMPT)
                if (!isDecideAgent(agent)) tools.StructuredOutput = createStructuredOutputTool({
                  schema: user.format.schema, onSuccess() {},
                })
              }
              return {
                user: {
                  ...request.user,
                  system: (yield* workingUser(request.user)).system,
                },
                agent,
                permission: session.permission,
                tools,
                system,
                ...yield* compactionMessages(request.messages, request.model,
                  agent, session, system, env.epoch, request.tail),
              }
            }),
          })
          return yield* lastAssistant(input.sessionID)
        }).pipe(
          Effect.tapCause((cause) =>
            input.accepted && !Cause.hasInterrupts(cause)
              ? events.publish(Session.Event.Error, {
                  sessionID: input.sessionID,
                  error: new NamedError.Unknown({ message: "Compaction failed" }).toObject(),
                })
              : Effect.void,
          ),
        ),
      )
    })

    // #159：从最近 user 起点向后试窗口；ratio 相对 usable，估量用 #194 TokenEstimate
    const selectDecideMessages = Effect.fn("SessionPrompt.selectDecideMessages")(function* (input: {
      messages: SessionV1.WithParts[]
      model: Provider.Model
      systemText: string
      contextReminders: string
      handoff?: number
    }) {
      const sanitized = sanitizeDecideMessages(input.messages)
      const limit = usable({ cfg: yield* config.get(), model: input.model })
      // limit<=0：无上下文预算时原样返回消毒后全量
      // 技术续接本身没有任务正文，最小窗口要覆盖来源或压缩交接。
      const minimum = minimumDecideMessages(sanitized, limit, input.handoff)
      if (minimum) return minimum

      // 仅从非 compaction 的 user 消息作为窗口起点，自新到旧
      const starts = sanitized
        .map((msg, index) => ({ msg, index }))
        .filter((item) => item.msg.info.role === "user")
        .filter((item) => !item.msg.parts.some((part) => part.type === "compaction"))
        .map((item) => item.index)
        .toReversed()

      let fallback: SessionV1.WithParts[] | undefined
      const samples = TokenEstimate.inputHistory(input.messages, input.model)
      for (const [position, start] of starts.entries()) {
        const candidate = sanitized.slice(start)
        const modelMessages = yield* MessageV2.toModelMessagesEffect(candidate, input.model)
        // decide与正常请求使用同一个Core估算器，完整JSON保留reasoning、媒体和工具载荷分类。
        // systemText与contextReminders组成本次候选窗口的系统部分，二者各出现一次。
        const ratio = Token.estimateRequest({
          system: [input.systemText, input.contextReminders].filter(Boolean).join("\n"),
          messages: modelMessages,
        }, samples).input / limit
        // 超满：退回上一个可容纳窗口
        if (ratio >= DECIDE_MAX) return fallback ?? candidate

        fallback = candidate
        // 最新一轮已够用：直接采用，避免无谓扩历史
        if (position === 0 && ratio >= DECIDE_LATEST_MIN) return candidate
        // 最新一轮过小：继续向历史扩展以补上下文
        if (position === 0 && ratio < DECIDE_CONTINUE_BELOW) continue
        // 达到目标占用：停扩，防止再吞旧轮
        if (ratio >= DECIDE_TARGET) return candidate
      }

      // 历史全扫后仍无命中阈值：用最大可容纳或全量消毒
      return fallback ?? sanitized
    })

    const reminderMessage = (text: string) =>
      ({ role: "user", content: `<system-reminder>\n${text}\n</system-reminder>` } satisfies ModelMessage)

    const projectMessages = (
      messages: SessionV1.WithParts[], blocks: ModelMessage[][],
      updates: SessionContextEpoch.UpdatePlacement[], limit = messages.length,
      extra: readonly ModelMessage[] = [],
    ) => {
      const at = (type: "before" | "after" | "end", id?: MessageID) => updates
        .filter(update => update.placement.type === type &&
          (update.placement.type === "end" || update.placement.id === id))
        .map((update): ModelMessage => {
          if (!update.astra) return reminderMessage(update.text)
          return {
            role: "system", content: update.text,
            providerOptions: { openai: { persistentMode: true, ...(update.astra.effort && { effortUpdate: update.astra.effort }) } },
          }
        })
      return [...messages.slice(0, limit).flatMap((message, index) => [
        ...at("before", message.info.id), ...blocks[index], ...at("after", message.info.id),
      ]), ...(limit < messages.length
        ? at("before", messages[limit].info.id) : [...at("end"), ...extra])]
    }

    const compactionMessages = Effect.fnUntraced(function* (
      messages: SessionV1.WithParts[], model: Provider.Model,
      agent: Agent.Info, session: Session.Info, system: string[],
      epoch: SessionContextEpoch.Stored, tail: MessageID[],
      extra: readonly ModelMessage[] = [],
    ) {
      const key = `${model.providerID}/${model.id}`
      const updates = SessionContextEpoch.forModel(epoch, key)
      const msgs = yield* SessionReminders.apply({ messages: structuredClone(messages), agent, session }).pipe(
        Effect.provideService(RuntimeFlags.Service, flags),
        Effect.provideService(FSUtil.Service, fsys),
        Effect.provideService(Session.Service, sessions),
      )
      const user = msgs.findLast(message => message.info.role === "user")
      const notice = disabledToolNotice(msgs, agent.permission, session.permission ?? [])
      if (notice && user) user.parts.push({
        id: PartID.ascending(),
        messageID: user.info.id,
        sessionID: user.info.sessionID,
        type: "text",
        text: notice,
        synthetic: true,
      })
      if (!isDecideAgent(agent)) {
        yield* plugin.trigger("experimental.chat.messages.transform", {}, { messages: msgs })
      }
      const visible = MessageV2.visible(msgs)
      const requestMsgs = isDecideAgent(agent) ? yield* selectDecideMessages({
        messages: visible, model,
        systemText: [(agent.prompt ? [agent.prompt] : SystemPrompt.provider(model)).join("\n"),
          ...system, MessageV2.latest(messages).user?.system ?? ""].join("\n"),
        contextReminders: updates.map(update => reminderMessage(update.message.text).content).join("\n"),
      }) : visible
      const boundary = requestMsgs.findIndex(message => tail.includes(message.info.id))
      const blocks = yield* MessageV2.toModelMessageChunksEffect(requestMsgs, model)
      const project = (updates: typeof epoch.updates) => projectMessages(requestMsgs, blocks,
        SessionContextEpoch.projectUpdates({ updates,
          canonicalIDs: messages.map(message => message.info.id),
          retainedIDs: new Set(requestMsgs.map(message => message.info.id)),
        }), boundary < 0 ? requestMsgs.length : boundary, extra)
      const history = project(updates)
      const astra: LLM.StreamInput["astra"] = ProviderTransform.isAstra(model) ? selection => {
        const effort = selection.effort ?? "medium"
        return Effect.succeed({
          messages: [
            ...(selection.freeze ? history : project(updates.flatMap(SessionContextEpoch.withoutEffort))),
            {
              role: "system", content: selection.active ? SessionContextEpoch.PERSISTENT_INSTRUCTIONS : SessionContextEpoch.exit,
              providerOptions: { openai: { persistentMode: true, ...(selection.freeze && { effortUpdate: effort }) } },
            },
          ],
          updates: selection.freeze ? [
            ...updates.flatMap(update => update.astra?.effort ? [update.astra] : []),
            { previous: epoch.astra?.model === key && epoch.astra.freeze ? epoch.astra.effort : selection.effort, effort },
          ] : [],
        })
      } : undefined
      return { messages: history, astra }
    })

    const workingUser = Effect.fn("SessionPrompt.workingUser")(function* (user: SessionV1.User) {
      if (!user.goalTurnID) return user
      const source = Option.getOrUndefined(yield* sessions.findMessage(user.sessionID, info =>
        info.role === "user" && !info.goalTurnID && !info.hidden && MessageV2.compareChronology(info, user) <= 0,
      ).pipe(Effect.orDie))
      return adoptUserVariant(user, source?.info)
    })

    const runLoop: (sessionID: SessionID) => Effect.Effect<SessionV1.WithParts> = Effect.fn("SessionPrompt.run")(
      function* (sessionID: SessionID) {
        let requestID: MessageID | undefined
        let existingAssistantID: MessageID | undefined
        // 只在真实 work fiber 结算；加入同一 runner 的调用方取消不能替它关闭请求。
        yield* Effect.addFinalizer((exit) => Effect.gen(function* () {
          const id = requestID
          if (Exit.isSuccess(exit) || id === undefined) return
          const usage = Option.getOrUndefined(yield* Effect.serviceOption(SessionRequestUsage.Service))
          if (!usage) return
          const request = yield* usage.get({ sessionID, requestID: id })
          if (!request || request.assistantCount !== 0 || request.status !== "running") return
          // 旧助手身份在准备前冻结；新助手与账本同事务创建，无需退出时扫描历史。
          if (existingAssistantID !== undefined) return
          const failure = Cause.squash(exit.cause)
          // complete 仅闭合冻结的请求；原 cause 继续退出，确认消费和根身份均不改。
          yield* usage.complete({ sessionID, requestID: id, status: Cause.hasInterrupts(exit.cause) ? "aborted" : "error",
            error: failure instanceof Error ? failure.message : String(failure), timeCompleted: Date.now() })
        }))
        const ctx = yield* InstanceState.context
        let structured: unknown
        let step = 0
        // #364：goal 续跑计数器：独立于 step，
        // 防止 step++ 在 continue 路径被跳过导致无限循环
        let goalTurns = 0
        // #517：run-local progress gate：跨 continuation 保持，但新 runLoop 从 ordinary 开始；
        // 用户重新触发 session 时不能继承上一轮未完成任务的瞬时 frontier。
        const goalProgressLedger = SessionGoalProgress.createGoalProgressLedger()
        const goalProgressGate = { noProgressTurns: 0, replanRequired: false }
        // #517：noProgressTurns 只统计没有任何合格 evidence 的 eligible turn，
        // 不把 provider step、tool-call 数量或模型文字长度当作进度。
        // marker只属于本次loop的eligible错误，下一次迭代消费即清空。
        // 不持久化错误内容，也不让历史助手错误触发新的续跑。
        let pendingTerminalError: { assistantID: string } | undefined
        let background: Effect.Success<ReturnType<SessionCompaction.Interface["start"]>> | undefined
        let backgroundSample: MessageID | undefined
        // 后台沿用主请求已观察的上下文，避免用冻结历史回退实时 Epoch。
        let backgroundFrame: Deferred.Deferred<SessionCompaction.Prepare> | undefined
        const finishCompaction = (input: Parameters<SessionCompaction.Interface["run"]>[0]) =>
          background ? background.finish : compaction.run(input)
        // [local-smark] 当前 eligible Goal turn 的受信上下文。
        // 同一 eligible user 下的 assistant/provider steps 共享同一个 context 和 read snapshot。
        // 新 eligible user turn 时重建，确保 blocked streak 不被同一 user 的多个 step 伪造。
        let goalTurn: GoalTurnContext | undefined

        while (true) {
          yield* status.set(sessionID, { type: "busy" })
          yield* Effect.logInfo("loop", { "session.id": sessionID, step })

          // #557：busy 期间 queued prompt 可更新 Permission；每 step 必须在 resolveTools 前重读 control-plane 状态。
          // lease在读取Session/proof之前取得；失效后本轮仍可完成，但不能重新成为长期缓存owner。
          const lease = PromptWindowCache.lease(promptCache)
          const instance = yield* InstanceRef
          const session = yield* sessions.get(sessionID).pipe(Effect.orDie)

          // #557：proof 只读原始 tuple（不 thaw）；boundary 不同直接丢弃旧窗口，禁止 cache 复制 Compaction 规则。
          // #557：proof 命中前不触碰 hydrate——cache miss 的代价被限制在 raw tuple 读取。
          const proof = yield* MessageV2.promptWindowProof(sessionID).pipe(
            Effect.provideService(Database.Service, database),
          )
          const slotEntry = PromptWindowCache.read(promptCache, sessionID)
          const cached =
            slotEntry?.proof.boundary === proof.boundary
              ? slotEntry
              : undefined
          // common prefix 覆盖 full hit、append、原地 mutation 与 A-G→A-E contraction；首个 key 不同即停。
          const common = cached
            ? proof.messages.findIndex((item, index) => item.key !== cached.proof.messages[index]?.key)
            : 0
          const matched = cached ? (common < 0 ? proof.messages.length : common) : 0
          const matchedIDs = new Set(proof.messages.slice(0, matched).map((item) => item.id))
          const suffixID = proof.messages[matched]?.id
          // full hit 没有 suffix I/O；miss=0 则从首条 Message 走同一 inclusive loader。
          const canonical = cached
            ? MessageV2.filterCompacted([
                // retained prefix 只按 exact proof ID admission；suffix 从 mismatch inclusive 重载。
                ...cached.canonical.filter((message) => matchedIDs.has(message.info.id)),
                ...(suffixID
                  ? yield* MessageV2.promptWindowSuffix(sessionID, suffixID).pipe(
                      Effect.provideService(Database.Service, database),
                    )
                  : []),
              ])
            : yield* MessageV2.filterCompactedEffect(sessionID).pipe(
                Effect.provideService(Database.Service, database),
              )
          // 缓存suffix命中也经最终窗口owner，不只在全量cache miss时预热。
          if (cached) yield* MessageV2.warmExecutionWindow(canonical).pipe(
            Effect.provideService(Database.Service, database),
          )
          let msgs = canonical

          const { user, assistant: lastAssistant, tasks } = MessageV2.latest(msgs)

          if (!user) throw new Error("No user message found in stream. This should never happen.")
          // 压缩期间可以提交新输入。技术消息仍拥有账本与授权，但不能用旧档位覆盖后到的选择。
          const lastUser = yield* workingUser(user)
          const turn = forTurn(lastUser)
          const modelKey = `${lastUser.model.providerID}/${lastUser.model.modelID}/${lastUser.model.variant ?? ""}`
          // #557：model identity 改变 reasoning/media conversion，raw canonical 仍可复用但 chunks 必须清空。
          const nextEntry = {
            sessionID,
            model: modelKey,
            proof,
            canonical,
            chunks:
              cached?.model === modelKey
                // 只保留 exact matched IDs 的 chunks，mutation suffix 不得沿用旧转换。
                ? new Map([...cached.chunks].filter(([id]) => matchedIDs.has(id)))
                : new Map(),
            instance,
          }
          // #557：chunks 与 canonical 同生命周期——request-only decoration 永不回写 DB。
          // 当前Provider迭代局部持有entry；被失效的租约只阻止长期发布，不改变真实请求输入。
          PromptWindowCache.publish(promptCache, lease, nextEntry)
          const messageEntry = nextEntry

          // #557：Goal chronology 延迟到真实 goal Tool adapter，普通对话不支付这次历史查询；
          // 同一 Provider step 内 read/transition 共享 loader 结果。
          const currentUserMessage = msgs.find((message) => message.info.id === lastUser.id)
          if (!currentUserMessage || currentUserMessage.info.role !== "user")
            throw new Error(`Current user message missing from prompt window: ${lastUser.id}`)
          // #557：Goal 受信上下文随 eligible user 更换——late technical wrapper 不得复活旧 turn。
          if (goalTurn?.id !== lastUser.id) goalTurn = undefined
          const loadGoalTurn = yield* Effect.cached(
            Effect.gen(function* () {
              const current = yield* goalSvc.get(sessionID).pipe(Effect.orDie)
              const next =
                current._tag === "Some" && current.value.status === "active"
                  ? deriveGoalTurn(
                      yield* MessageV2.goalChronology(sessionID).pipe(
                        Effect.provideService(Database.Service, database),
                      ),
                    )
                  : current._tag === "Some" && ["complete", "blocked"].includes(current.value.status)
                    ? deriveGoalTurn([currentUserMessage])
                    : undefined
              if (!next) return
              // 同一 eligible user 的多次 Goal 调用共享 read snapshot；新 user 才替换受信对象。
              if (!goalTurn || goalTurn.id !== next.id) goalTurn = next
              return goalTurn
            }),
          )

          const lastAssistantMsg = msgs.findLast(
            (msg) => msg.info.role === "assistant" && msg.info.id === lastAssistant?.id,
          )
          // Some providers return "stop" even when the assistant message contains
          // tool calls. Keep the loop running so tool results can be sent back to
          // the model, but ignore cleanup-marked interrupted orphans.
          const hasToolCalls =
            lastAssistantMsg?.parts.some(
              (part) => part.type === "tool" && !part.metadata?.providerExecuted && !isOrphanedInterruptedTool(part),
            ) ?? false

          // 消费本轮错误身份；新用户消息不能继承前一个请求的续跑资格。
          const terminalError = pendingTerminalError
          pendingTerminalError = undefined
          const normalCompletion =
            lastAssistant?.finish !== undefined &&
            !["tool-calls", "unknown"].includes(lastAssistant.finish) &&
            !hasToolCalls &&
            (yield* Effect.suspend(() => currentUserMessage.parts.some((p) => p.type === "compaction") ? sessions.findMessage(sessionID, (m) => m.role === "user" && MessageV2.compareChronology(m, lastUser) < 0).pipe(Effect.map((s) => [lastUser.id, Option.getOrUndefined(s)?.info.id === requestID ? requestID : undefined].includes(lastAssistant.parentID)), Effect.orDie) : Effect.succeed(lastAssistant.parentID === lastUser.id)))
          // 相同精确allowlist复核marker指向的助手，其他终止路径仍保持退出。
          const errorCompletion =
            terminalError !== undefined &&
            lastAssistant?.error !== undefined &&
            lastAssistant.id === terminalError.assistantID &&
            (yield* Effect.suspend(() => currentUserMessage.parts.some((p) => p.type === "compaction") ? sessions.findMessage(sessionID, (m) => m.role === "user" && MessageV2.compareChronology(m, lastUser) < 0).pipe(Effect.map((s) => [lastUser.id, Option.getOrUndefined(s)?.info.id === requestID ? requestID : undefined].includes(lastAssistant.parentID)), Effect.orDie) : Effect.succeed(lastAssistant.parentID === lastUser.id))) &&
            (SessionV1.APIError.isInstance(lastAssistant.error) ||
              NamedError.Unknown.isInstance(lastAssistant.error))

          if (normalCompletion || errorCompletion) {
            // 仅本轮获准错误跳过旧错误退出，不能把一般错误重新送入模型。
            if (lastAssistant.error && !errorCompletion) break
            const orphan = lastAssistantMsg?.parts.find(
              (part): part is SessionV1.ToolPart => part.type === "tool" && isOrphanedInterruptedTool(part),
            )
            if (orphan) {
              yield* Effect.logWarning("loop exit with orphaned interrupted tool", {
                "session.id": sessionID,
                messageID: lastAssistant.id,
                tool: orphan.tool,
                callID: orphan.callID,
              })
            }
            // #364：goal 续跑检查：assistant 正常结束后，
            // 如果 session 有 active goal 且未达上限，注入续跑 prompt 并 continue。
            // 续跑 prompt 作为 synthetic user message 注入，保留 synthetic=true
            // 避免 <system-reminder> 包裹和 title 生成干扰。
            // TUI 通过 goalText 渲染为 "↻ Goal continuation" 标签消息。
            // 使用独立 goalTurns 计数器防止无限循环（step++ 在 continue 后跳过）。
            // 仅对主 session（无 parentID）和非 decide agent 生效。
            const cfg = yield* config.get()
            // [local-smark] goal 续跑不再需要 experimental 开关，始终可用；
            // goal_max_turns 已提升为顶层 config 字段（0367）
            const maxGoalTurns = cfg.goal_max_turns ?? 32
            // 长程督促与续跑上限在同一处定义：超过八次才附加提示，不改变 replan 判断。
            const GOAL_LONG_RUN_TURN_THRESHOLD = 8
            // [0386] 默认 32 轮：与 config schema description 同源；源提交本即 32
            if (
              maxGoalTurns > 0 &&
              !session.parentID &&
              goalTurns < maxGoalTurns
            ) {
              const goalOpt = yield* goalSvc.get(sessionID).pipe(Effect.orDie)
              if (goalOpt._tag === "Some") {
                const goal = goalOpt.value
                // 读取 lastUser 的 agent 以判断是否 decide agent
                const goalAgent = yield* agents.get(lastUser.agent)
                // decide agent 用于路由决策，不参与 goal 续跑
                // maxSteps 限制同样适用于 goal 续跑，防止超出 agent 步数预算
                const maxSteps = goalAgent?.steps ?? Infinity
                if (
                  goal.status === "active" &&
                  goalAgent &&
                  !isDecideAgent(goalAgent) &&
                  step < maxSteps &&
                  // [local-smark] 错误续跑路径要求 continueOnError=true；
                  // 正常完成路径（errorCompletion=false）始终允许
                  (!errorCompletion || goal.continueOnError)
                ) {
                  goalTurns++
                  // #517：先吸收本轮 structured tool/patch 证据，再决定 ordinary/replan 文案；
                  // 判断发生在 synthetic message 写入前，避免当前 continuation 反向污染自己。
                  const signal = SessionGoalProgress.absorbGoalTurnEvidence(msgs
                    .filter((message) => message.info.role === "assistant" && message.info.parentID === lastUser.id)
                    .map((message) => message.parts.filter((part) => part.type === "tool" || part.type === "patch")), ctx.directory, goalProgressLedger)
                  SessionGoalProgress.updateGoalProgressGate(goalProgressGate, signal)
                  // ctx.directory 与真实 search producer 共用 instance 根目录，保证 scope identity 一致。
                  const continuationMode: SessionGoal.ContinuationMode = goalProgressGate.replanRequired
                    ? "replan"
                    : "ordinary"
                  // #520：TUI 需要历史上这一条 continuation 的模式和当前 run-local 计数；
                  // 这些值在 Message 落库时快照化，不能由后续可变 Goal 状态反推。
                  // 一个 eligible user 可以拥有多个 assistant/tool steps，必须扫描整棵子树。
                  // parentID 才是同一 eligible turn 的边界，最新 assistant ID 不能代表整轮历史。
                  // 只接受 completed ToolPart，避免把仍在流式更新的临时 metadata 当成持久事实。
                  const blockedCheck = msgs.some(
                    (message) =>
                      message.info.role === "assistant" &&
                      message.info.parentID === lastUser.id &&
                      message.parts.some(
                        (part) =>
                          part.type === "tool" &&
                          part.tool === "goal" &&
                          part.state.status === "completed" &&
                          part.state.metadata.goal_transition === GOAL_BLOCKED_PENDING_TRANSITION,
                      ),
                  )
                  const continuationViewMode = blockedCheck
                    ? "block-check"
                    : continuationMode === "replan"
                      ? "replan"
                      : "continue"
                  // #520：优先级在 producer 处只决议一次，历史 TUI 不会重新组合 BLOCK CHECK 与 REPLAN。
                  // pending blocked 仍保持 Goal active，因此这里只生成展示模式，不写入新的 Goal Status。
                  // 注入 synthetic user message 作为续跑 prompt；ordinary/replan 只是同一操作的文本模式。
                  // noReply=true 避免递归触发 loop；source="system_continue" 供 request usage 追踪
                  // orDie 将 Image.Error 转为 defect，保持 runLoop 的 error 类型为 never
                  yield* startPrompt({
                    sessionID,
                    noReply: true,
                    source: "system_continue",
                    agent: lastUser.agent,
                    variant: lastUser.model.variant,
                    model: { providerID: lastUser.model.providerID, modelID: lastUser.model.modelID },
                    system: lastUser.system,
                    parts: [
                      {
                        type: "text",
                        synthetic: true,
                        // [local-smark] goal_continuation marker 标识此 synthetic user
                        // 为新的 eligible Goal turn，与 compaction/task technical user 区分。
                        // blocked streak 依赖此 marker 判断连续性。
                        metadata: {
                          // marker 继续承担 turn 身份；新增字段只是同一 Message 的不可变展示快照。
                          goal_continuation: true,
                          // #520：mode 已包含 BLOCK CHECK > REPLAN > CONTINUE 的最终选择，consumer 不再读取 Tool 历史。
                          goal_continuation_mode: continuationViewMode,
                          // #520：goalTurns 在创建 Message 前刚递增，保存它可避免 TUI 使用下一轮的计数。
                          goal_continuation_turn: goalTurns,
                          // #520：max 来自本次 runLoop 已采用的配置，与 turn 共享同一 reset 边界。
                          goal_continuation_max_turns: maxGoalTurns,
                        },
                        text: SessionGoal.continuationPrompt(goal, continuationMode, goalTurns > GOAL_LONG_RUN_TURN_THRESHOLD),
                      },
                    ],
                  }, turn.origin).pipe(Effect.orDie)
                  yield* Effect.logInfo("goal continuation", {
                    goalTurns,
                    step,
                    continuationMode,
                    noProgressTurns: goalProgressGate.noProgressTurns,
                    exploration: signal.exploration,
                    advancement: signal.advancement,
                  })
                  // #517：continue 直接回到同一 runLoop，保留 ledger、blocked context 与 usage accounting。
                  continue
                }
              }
            }
            // max_turns 到达时将 active goal 暂停，避免 UI 误导用户以为 goal 仍在运行。
            // maxGoalTurns=0 表示禁用续跑，不 pause；complete/blocked goal 不 pause。
            // Resume 后 goal 回到 active，用户发送新消息时新 loop 以 goalTurns=0 开始。
            if (maxGoalTurns > 0 && !session.parentID && goalTurns >= maxGoalTurns) {
              const goalOpt = yield* goalSvc.get(sessionID).pipe(Effect.orDie)
              if (goalOpt._tag === "Some" && goalOpt.value.status === "active") {
                yield* goalSvc.set(sessionID, { status: "paused" }).pipe(Effect.orDie)
              }
            }
            yield* Effect.logInfo("exiting loop", { "session.id": sessionID })
            break
          }

          // 首次派发时，已有回答的消息不能在恢复后被盲目重答；新用户消息直接执行。
          // step 限定恢复入口，避免正常 tool-calls 的后续 step 被当成再次恢复。
          if (step === 0 && !session.parentID && lastAssistant?.parentID === lastUser.id) {
            const cfg = yield* config.get()
            const maxGoalTurns = cfg.goal_max_turns ?? 32
            // 0 是既有禁用合同；恢复动作不能绕过用户关闭续跑的配置。
            if (maxGoalTurns > 0) {
              const goal = yield* goalSvc.get(sessionID).pipe(Effect.orDie)
              const goalAgent = yield* agents.get(lastUser.agent)
              if (goal._tag === "Some" && goal.value.status === "active" && goalAgent && !isDecideAgent(goalAgent)) {
                goalTurns++
                // 恢复不吸收一次新的完成证据，正文用 ordinary；展示仍保留 pending 复查身份。
                const blockedCheck = msgs.some(
                  (message) =>
                    message.info.role === "assistant" &&
                    message.info.parentID === lastUser.id &&
                    message.parts.some(
                      (part) =>
                        part.type === "tool" &&
                        part.tool === "goal" &&
                        part.state.status === "completed" &&
                        part.state.metadata.goal_transition === GOAL_BLOCKED_PENDING_TRANSITION,
                    ),
                )
                // marker 是 Goal 确认计数的身份依据；其余字段是同一消息的不可变展示快照。
                yield* startPrompt({
                  sessionID,
                  noReply: true,
                  source: "system_continue",
                  agent: lastUser.agent,
                  variant: lastUser.model.variant,
                  model: { providerID: lastUser.model.providerID, modelID: lastUser.model.modelID },
                  system: lastUser.system,
                  parts: [
                    {
                      type: "text",
                      synthetic: true,
                      metadata: {
                        goal_continuation: true,
                        goal_continuation_mode: blockedCheck ? "block-check" : "continue",
                        goal_continuation_turn: goalTurns,
                        goal_continuation_max_turns: maxGoalTurns,
                      },
                      text: SessionGoal.continuationPrompt(goal.value, "ordinary"),
                    },
                  ],
                }, turn.origin).pipe(Effect.orDie)
                // 新 continuation 尚无回答，下一次迭代自然直派，不能再次补发。
                continue
              }
            }
          }

          if (yield* Effect.gen(function* () {
            if (!background) return false
            if (!(yield* background.ready)) return false
            yield* background.finish
            yield* background.close
            background = undefined
            backgroundSample = msgs.findLast(message =>
              message.info.role === "assistant" && !message.info.summary && message.info.finish &&
              !message.info.error && message.info.inputEstimate)?.info.id
            return true
          })) continue

          // 本轮选中的 user 在模型/agent/上下文准备前冻结，失败时不重读后来保存的 steer。
          requestID = lastUser.id
          existingAssistantID = lastAssistant?.parentID === lastUser.id ? lastAssistant.id : undefined
          step++
          if (step === 1)
            yield* title({
              session,
              modelID: lastUser.model.modelID,
              providerID: lastUser.model.providerID,
              history: msgs,
            }).pipe(Effect.ignore, Effect.forkIn(scope))

          const model = yield* getModel(lastUser.model.providerID, lastUser.model.modelID, sessionID)
          const task = tasks.pop()

          if (task?.type === "subtask") {
            yield* handleSubtask({ task, model, lastUser, sessionID, session, msgs, report: turn.report }).pipe(turn.provide)
            continue
          }

          const lastSummary = MessageV2.latest(canonical.filter(message =>
            message.info.role === "assistant" && message.info.summary)).assistant
          function windowInput() {
            const confirmed = canonical.findLast((m): m is typeof m & { info: SessionV1.Assistant } =>
              m.info.role === "assistant" && !!TokenEstimate.windowInput(m.info, model, lastUser.agent, lastSummary).previousID)
            return TokenEstimate.windowInput(confirmed?.info ?? lastAssistant, model, lastUser.agent, lastSummary)
          }
          const prior = windowInput()

          const agent = yield* Effect.gen(function* () {
            const agent = yield* agents.get(lastUser.agent)
            if (!agent) {
              const available = (yield* agents.list()).filter((a) => !a.hidden).map((a) => a.name)
              const hint = available.length ? ` Available agents: ${available.join(", ")}` : ""
              const error = new NamedError.Unknown({ message: `Agent not found: "${lastUser.agent}".${hint}` })
              yield* events.publish(Session.Event.Error, { sessionID, error: error.toObject() })
              throw error
            }
            if (background) return agent
            const cfg = yield* config.get()
            const limit = usable({ cfg, model })
            if (cfg.compaction?.auto !== false && limit > 0 && prior.finish &&
              prior.id !== backgroundSample && prior.input >= limit * 0.95) {
              backgroundSample = prior.id
              const frame = yield* Deferred.make<SessionCompaction.Prepare>()
              backgroundFrame = frame
              background = yield* compaction.start({
                sessionID, agent: lastUser.agent, model: lastUser.model, auto: true,
                prepare: (request) => Deferred.await(frame).pipe(Effect.flatMap((prepare) => prepare(request))),
              })
            }
            return agent
          })
          const maxSteps = agent.steps ?? Infinity
          const isLastStep = step >= maxSteps
          // #557：current-user 起的 mutable tail；plugin transform 存在时全量 clone 且 dirty=0。
          const currentUserIndex = msgs.findIndex((message) => message.info.id === lastUser.id)
          if (currentUserIndex < 0) throw new Error(`Current user message missing from prompt window: ${lastUser.id}`)
          const hasMessageTransform = (yield* plugin.list()).some(
            (hooks) => hooks["experimental.chat.messages.transform"] !== undefined,
          )
          // #557：mutable tail 边界——plugin transform 存在时必须全量 clone（dirty=0）。
          msgs = hasMessageTransform
            ? structuredClone(msgs)
            : [...msgs.slice(0, currentUserIndex), ...structuredClone(msgs.slice(currentUserIndex))]
          // #557：conversionDirty 标记稳定前缀长度；reminder/queued wrapper 只接触 current-user 起的 tail。
          let conversionDirty = msgs.length
          const currentUserParts = msgs[currentUserIndex]?.parts.length ?? 0
          msgs = yield* SessionReminders.apply({ messages: msgs, agent, session }).pipe(
            Effect.provideService(RuntimeFlags.Service, flags),
            Effect.provideService(FSUtil.Service, fsys),
            Effect.provideService(Session.Service, sessions),
          )
          // reminder 通过 Part 数变化声明 dirty boundary，不扫描或序列化稳定 prefix。
          if ((msgs[currentUserIndex]?.parts.length ?? 0) !== currentUserParts) conversionDirty = currentUserIndex

          const msg: SessionV1.Assistant = {
            id: MessageID.ascending(),
            parentID: lastUser.id,
            contextSummaryID: prior.contextSummaryID,
            role: "assistant",
            mode: agent.name,
            agent: agent.name,
            variant: lastUser.model.variant,
            path: { cwd: ctx.directory, root: ctx.worktree },
            cost: 0,
            tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
            modelID: model.id,
            providerID: model.providerID,
            time: { created: Date.now() },
            sessionID,
          }
          const own = yield* SessionProcessor.ownAssistant({ sessionID, requestID: msg.parentID }, { events, db })
          own(msg)
          // 首笔快照由真实prepared回调原子提交；更早的失败沿已有owner闭合账本，不制造零用量助手。

          const handle = yield* processor
            .create({
              assistantMessage: msg,
              sessionID,
              model,
            })

          // [local-smark] outcome 增加 "terminal-error"：仅 eligible 错误返回此值
          const outcome: "break" | "continue" | "terminal-error" = yield* Effect.gen(function* () {
            const lastUserMsg = msgs.findLast((m) => m.info.role === "user")
            const bypassAgentCheck = lastUserMsg?.parts.some((p) => p.type === "agent") ?? false
            // [local-smark] 事前提醒：当历史记录中使用了当前被 disable 的工具时，
            // 在用户消息中注入 system-reminder，让模型在生成下一轮回复前就知道
            // 该工具不可用及替代方案。所有 agent 模式共用此循环，注入覆盖全路径。
            const notice = disabledToolNotice(msgs, agent.permission, session.permission ?? [])
            if (notice && lastUserMsg) {
              // 此producer晚于reminder，必须独立失效请求装饰，不能缓存旧权限提示。
              conversionDirty = Math.min(conversionDirty, msgs.indexOf(lastUserMsg))
              lastUserMsg.parts.push({
                id: PartID.ascending(),
                messageID: lastUserMsg.info.id,
                sessionID: lastUserMsg.info.sessionID,
                type: "text",
                text: notice,
                synthetic: true,
              } as SessionV1.Part)
            }
            const promptOps = yield* ops(turn.report)
            // #159：decide 路径工具表恒为空，不 resolve 注册表
            // 空表同时驱动 system 的 WITHOUT any tools 文案
            const decide = isDecideAgent(agent)

            // 非 decide：沿用 SessionTools.resolve 完整权限/插件管线
            const resolved = decide
              ? { tools: {}, instructions: [] }
              : yield* SessionTools.resolve({
                  agent,
                  session,
                  model,
                  processor: handle,
                  userTools: lastUser.tools,
                  bypassAgentCheck,
                  messages: msgs,
                  promptOps,
                  goalSvc,
                  // [local-smark] 注入当前 Goal turn context，使 GoalTool 能校验 read snapshot
                  goalTurn,
                  // #557：Goal chronology 延迟到真实 goal Tool adapter 才查询；同 step 共享 loader。
                  loadGoalTurn,
                }).pipe(
                  Effect.provideService(Plugin.Service, plugin),
                  Effect.provideService(Permission.Service, permission),
                  Effect.provideService(ToolRegistry.Service, registry),
                  Effect.provideService(MCP.Service, mcp),
                  Effect.provideService(Truncate.Service, truncate),
                  Effect.provideService(Session.Service, sessions),
                  Effect.provideService(RuntimeFlags.Service, flags),
                )
            const tools: Record<string, AITool> = resolved.tools

            // decide 不挂 StructuredOutput 工具；json_schema 仅非 decide
            if (!decide && lastUser.format?.type === "json_schema") {
              tools["StructuredOutput"] = createStructuredOutputTool({
                schema: lastUser.format.schema,
                onSuccess(output) {
                  structured = output
                },
              })
            }

            if (step === 1)
              yield* summary.summarize({ sessionID, messageID: lastUser.id }).pipe(Effect.ignore, Effect.forkIn(scope))

            // decide 跳过插件 transform，避免外部改写只读上下文
            if (!decide) {
              yield* plugin.trigger("experimental.chat.messages.transform", {}, { messages: msgs })
              // #557：arbitrary transform 可改写任意历史，兼容 seam 必须全量重转（dirty=0）。
              if (hasMessageTransform) conversionDirty = 0
            }
            // #553：plugin 是第二个 Message producer；先收敛到同一 visible projection，避免 wire、usage 和 overflow 分叉。
            msgs = MessageV2.visible(msgs)

            // decide 跳过 skills/MCP 指令，只保留 env + instructions
            // canonical在插件改写前已捕获，epoch不把临时wire裁剪当作持久历史删除。
            const key = `${model.providerID}/${model.id}`
            const astra = ProviderTransform.isAstra(model) ? key : null
            const epochHistory = { boundary: proof.boundary, messageIDs: canonical.map(message => message.info.id), astra }
            const [skills, env, instructions, mcpInstructions] = yield* Effect.all([
              decide ? Effect.succeed(undefined) : sys.skills(agent),
              sys.environment({ sessionID, model, history: epochHistory }).pipe(Effect.orDie),
              instruction.system().pipe(Effect.orDie),
              decide ? Effect.succeed(undefined) : sys.mcp(agent, session.permission),
            ])
            const system = [
              ...env.system,
              ...instructions,
              // 目录属于当前provider turn，工具开关变化后不能沿用前轮可调用性。
              ...resolved.instructions,
              ...(mcpInstructions ? [mcpInstructions] : []),
              ...(skills ? [skills] : []),
            ]
            const format = lastUser.format ?? { type: "text" as const }
            if (format.type === "json_schema") system.push(STRUCTURED_OUTPUT_SYSTEM_PROMPT)
            // 只选择发送窗口，原始历史和 prepared 统计仍由各自 owner 管理。
            const systemText = [(agent.prompt ? [agent.prompt] : SystemPrompt.provider(model)).join("\n"), ...system, lastUser.system ?? ""].join("\n")
            const anchor = canonical[canonical.length - 1].info.id
            const limit = usable({ cfg: yield* config.get(), model })
            const high = !isLastStep && prior.id ? limit > 0 && prior.input >= Math.floor(limit * 0.85) : undefined
            const frame = { sent: env.epoch, next: SessionContextEpoch.pressure(env.epoch, key, anchor, high) }
            const updates = SessionContextEpoch.forModel(frame.next, key)
            const contextReminders = updates.map(update => update.astra ? update.message.text : reminderMessage(update.message.text).content)
            const handoff = (() => {
              if (!decide || !lastUser.goalTurnID || !astra) return undefined
              if (![user, lastUser].some(message => message.model.variant?.includes("persistent"))) return undefined
              const marker = msgs.findLastIndex(m => m.parts.some(part => part.type === "compaction"))
              if (marker < 0) return undefined
              if (lastUser.model === user.model && !currentUserMessage.parts.some(part => part.type === "text" && part.metadata?.compaction_continue)) return undefined
              const origin = msgs.findIndex(m => m.info.id === lastUser.goalTurnID)
              return origin < 0 ? marker : origin
            })()
            const requestMsgs = decide
              ? yield* selectDecideMessages({ messages: msgs, model, systemText, contextReminders: contextReminders.join("\n"), handoff })
              : msgs
            const blocks = decide
              ? yield* MessageV2.toModelMessageChunksEffect(requestMsgs, model)
              : yield* Effect.gen(function* () {
                  // #557：stable prefix 只用本轮 admitted canonical IDs 的已转换块，不从 working clone 写回。
                  const stable = requestMsgs.slice(0, conversionDirty)
                  const missing = stable.filter((message) => !messageEntry.chunks.has(message.info.id))
                  // #557：只转换 missing 块——matched prefix 复用唯一 entry 的已转换结果。
                  const converted = yield* MessageV2.toModelMessageChunksEffect(missing, model)
                  // missing 与 converted 保持 index 对齐，Map 只写 canonical Message ID。
                  for (const [index, message] of missing.entries()) {
                    messageEntry.chunks.set(message.info.id, converted[index] ?? [])
                  }
                  // working rewrite 只能使 suffix 变脏；canonical prefix 继续复用唯一 entry 的已转换块。
                  return [
                    ...stable.map((message) => messageEntry.chunks.get(message.info.id) ?? []),
                    ...(conversionDirty < requestMsgs.length
                      ? yield* MessageV2.toModelMessageChunksEffect(requestMsgs.slice(conversionDirty), model)
                      : []),
                  ]
                })
            // 按完整转换块插入，不能拆开tool-call/result；稳定块继续复用原缓存。
            const project = (updates: readonly SessionContextEpoch.Update[]) => projectMessages(requestMsgs, blocks,
              SessionContextEpoch.projectUpdates({ updates,
                canonicalIDs: epochHistory.messageIDs,
                retainedIDs: new Set(requestMsgs.map(message => message.info.id)),
              }))
            const modelMsgs = project(updates)
            function confirmedInput() {
              if (hasMessageTransform) return undefined
              return blocks[requestMsgs.findIndex(message => message.info.id === prior.previousID)]
                ?.findLast((message: ModelMessage) => message.role === "assistant")
            }
            const projected = modelMsgs.length
            // dispatch固定请求的Goal代际，后续终态仍结算，objective编辑或clear则不串账。
            const preDispatchGoal = yield* goalSvc.get(sessionID).pipe(Effect.orDie)
            const expectedUsage =
              preDispatchGoal._tag === "Some" && preDispatchGoal.value.status === "active"
                ? { goalID: preDispatchGoal.value.id, generation: preDispatchGoal.value.generation }
                : undefined
            if (isLastStep) modelMsgs.push({ role: "assistant", content: MAX_STEPS_PROMPT })
            const snapshot = backgroundFrame && frame.sent
            const prepare: SessionCompaction.Prepare = (request) => Effect.gen(function* () {
              return {
                user: { ...lastUser, model: request.user.model }, agent, system, tools, permission: session.permission,
                ...yield* compactionMessages(request.messages, request.model,
                  agent, session, system, snapshot ?? frame.sent, request.tail, modelMsgs.slice(projected)),
              }
            })
            yield* Effect.gen(function* () {
              if (!backgroundFrame) return
              yield* Deferred.succeed(backgroundFrame, prepare)
              backgroundFrame = undefined
            })
            const result = yield* handle.process({
              history: canonical,
              previousID: prior.previousID,
              confirmed: confirmedInput(),
              requiredHandoff: handoff !== undefined,
              onRequestPrepared: () => SessionContextEpoch.commit(sessionID, frame).pipe(
                Effect.provideService(Database.Service, database),
              ),
              astra: astra ? selection => Effect.gen(function* () {
                yield* SessionContextEpoch.advanceAstra(frame, {
                  ...selection, sessionID, model: astra, anchor,
                  root: !session.parentID, turn: lastUser.goalTurnID ?? lastUser.id,
                }).pipe(Effect.provideService(Database.Service, database))
                frame.next = SessionContextEpoch.pressure(frame.next, key, anchor, high)
                const updates = SessionContextEpoch.forModel(frame.next, key)
                return {
                  messages: [...project(updates), ...modelMsgs.slice(projected)],
                  updates: updates.flatMap(update => update.astra?.effort ? [update.astra] : []),
                }
              }) : undefined,
              user: lastUser,
              agent,
              permission: session.permission,
              sessionID,
              parentSessionID: session.parentID,
              // 只交付已有 source 的原文归属；字符与 token 仍在唯一 prepared 回调计算。
              inputSections: [
                // 交付单条实际包装文本，由唯一prepared估算器从userText转入system，不另加字符总数。
                ...contextReminders.map(text => ({ kind: "system" as const, text })),
                ...instructions.map(text => ({ kind: "instructions" as const, text })),
                ...(lastUser.system ? [{ kind: "instructions" as const, text: lastUser.system }] : []),
                ...(skills ? [{ kind: "skills" as const, text: skills }] : []),
              ],
              system,
              messages: modelMsgs,
              tools,
              model,
              toolChoice: !decide && format.type === "json_schema" ? "required" : undefined,
            })

            // 在structured/stop/error/compact分支之前归账，保留已确认的最终消耗。
            if (expectedUsage && handle.message.tokens && handle.message.time.completed) {
              const tokenDelta =
                handle.message.tokens.input +
                handle.message.tokens.output +
                handle.message.tokens.reasoning
              const timeDelta = Math.max(0, Math.floor((handle.message.time.completed - handle.message.time.created) / 1000))
              // 诊断数据库defect，不伪报计账成功，也不改写provider结果。
              yield* goalSvc.accountUsage(sessionID, tokenDelta, timeDelta, expectedUsage).pipe(
                Effect.catchDefect((defect) => Effect.logError("goal accountUsage defect", { defect: String(defect) })),
              )
            }

            if (structured !== undefined) {
              handle.message.structured = structured
              handle.message.finish = handle.message.finish ?? "stop"
              yield* sessions.updateMessage(handle.message)
              return "break" as const
            }

            const finished = handle.message.finish && !["tool-calls", "unknown"].includes(handle.message.finish)
            if (finished && !handle.message.error) {
              // Surface any content-filter finish (e.g. Anthropic stop_reason:
              // refusal) as an error. These turns may have produced no visible
              // output at all — previously the session went idle silently — or
              // partial text that was cut off by the provider's filter.
              if (handle.message.finish === "content-filter") {
                handle.message.error = new SessionV1.ContentFilterError({
                  message: "The response was blocked by the provider's content filter",
                }).toObject()
                // 共用助手 owner 原子修订过滤错误，保留确认消费与通知可中断性。
                yield* SessionProcessor.publishAssistant(handle.message, events)
                yield* events.publish(Session.Event.Error, { sessionID, error: handle.message.error })
                return "break" as const
              }
              if (format.type === "json_schema") {
                handle.message.error = new SessionV1.StructuredOutputError({
                  message: "Model did not produce structured output",
                  retries: 0,
                }).toObject()
                // 格式终验沿用同一 owner；已完成助手仍须同步错误到原请求账本。
                yield* SessionProcessor.publishAssistant(handle.message, events)
                return "break" as const
              }
            }

            if (result === "stop") {
              // [local-smark] eligible terminal error 检查：只有 APIError 和
              // UnknownError 才允许进入错误续跑路径。其他错误
              //（Abort/Auth/Overflow/StructuredOutput）仍返回普通 break。
              // APIError 覆盖 provider API 终止错误，UnknownError 覆盖
              // cyber_policy 等未分类错误
              return stopOutcome(handle.message, handoff)
            }
            if (result === "compact") {
              // #242：provider overflow 发生在真实 assistant 尝试后——直接对当前会话快照
              // 执行 compaction，不留可重放标记给下一轮 loop
              const compacted = yield* finishCompaction({
                sessionID,
                agent: lastUser.agent,
                model: lastUser.model,
                auto: true,
                overflow: !handle.message.finish,
                prepare,
              })
              if (compacted === "stop") return "break" as const
            }
            return "continue" as const
          }).pipe(
            turn.provide,
            Effect.ensuring(instruction.clear(handle.message.id)),
          )
          if (outcome === "break") break
          // 下一轮复用active/策略/agent/共享额度检查，不在错误分支重复调度。
          if (outcome === "terminal-error") {
            pendingTerminalError = { assistantID: handle.message.id }
            continue
          }
          continue
        }

        if (background) yield* background.close
        yield* compaction.prune({ sessionID }).pipe(Effect.ignore, Effect.forkIn(scope))
        return yield* lastAssistant(sessionID)
      },
      Effect.scoped,
    )

    const loop: (input: LoopInput) => Effect.Effect<SessionV1.WithParts> = Effect.fn("SessionPrompt.loop")(function* (
      input: LoopInput,
    ) {
      // 只处理恢复入口：普通 prompt 已经在 createUserMessage 前清理，不能在创建后再清理。
      if (input.cleanupRevert) {
        const session = yield* sessions.get(input.sessionID).pipe(Effect.orDie)
        if (session.revert) yield* revert.cleanup(session)
        const user = yield* sessions.findMessage(input.sessionID, (info) => info.role === "user").pipe(Effect.orDie)
        // 全撤后不启动空循环；恢复调用方忽略返回值，隐藏的持久消息只履行返回类型合同。
        // cleanup 不删除记录，且恢复入口已确认历史存在，故这里不调用要求可见消息的 lastAssistant。
        if (Option.isNone(user)) {
          const tail = yield* MessageV2.page({ sessionID: input.sessionID, limit: 1, includeHidden: true }).pipe(
            Effect.provideService(Database.Service, database),
            Effect.orDie,
          )
          return tail.items[0]
        }
      }
      return yield* state.ensureRunning(input.sessionID, lastAssistant(input.sessionID), runLoop(input.sessionID))
    })

    const shell: (input: ShellInput) => Effect.Effect<SessionV1.WithParts, Session.BusyError> = Effect.fn(
      "SessionPrompt.shell",
    )(function* (input: ShellInput) {
      const ready = yield* Latch.make()
      return yield* state.startShell(input.sessionID, lastAssistant(input.sessionID), shellImpl(input, ready), ready)
    })

    const command = Effect.fn("SessionPrompt.command")(function* (input: CommandInput) {
      yield* Effect.logInfo("command", {
        "session.id": input.sessionID,
        command: input.command,
        agent: input.agent,
      })
      const cmd = yield* commands.get(input.command)
      if (!cmd) {
        const available = (yield* commands.list()).map((c) => c.name)
        const hint = available.length ? ` Available commands: ${available.join(", ")}` : ""
        const error = new NamedError.Unknown({ message: `Command not found: "${input.command}".${hint}` })
        yield* events.publish(Session.Event.Error, { sessionID: input.sessionID, error: error.toObject() })
        throw error
      }
      const agentName = cmd.agent ?? input.agent

      const raw = input.arguments.match(argsRegex) ?? []
      const args = raw.map((arg) => arg.replace(quoteTrimRegex, ""))
      const templateCommand = yield* Effect.promise(async () => cmd.template)

      const placeholders = templateCommand.match(placeholderRegex) ?? []
      let last = 0
      for (const item of placeholders) {
        const value = Number(item.slice(1))
        if (value > last) last = value
      }

      const withArgs = templateCommand.replaceAll(placeholderRegex, (_, index) => {
        const position = Number(index)
        const argIndex = position - 1
        if (argIndex >= args.length) return ""
        if (position === last) return args.slice(argIndex).join(" ")
        return args[argIndex]
      })
      const usesArgumentsPlaceholder = templateCommand.includes("$ARGUMENTS")
      let template = withArgs.replaceAll("$ARGUMENTS", input.arguments)

      if (placeholders.length === 0 && !usesArgumentsPlaceholder && input.arguments.trim()) {
        template = template + "\n\n" + input.arguments
      }

      const shellMatches = ConfigMarkdown.shell(template)
      if (shellMatches.length > 0) {
        const cfg = yield* config.get()
        const sh = Shell.preferred(cfg.shell)
        const results = yield* Effect.promise(() =>
          Promise.all(
            shellMatches.map(async ([, cmd]) => (await Process.text([cmd], { shell: sh, nothrow: true })).text),
          ),
        )
        let index = 0
        template = template.replace(bashRegex, () => results[index++])
      }
      template = template.trim()

      const taskModel = yield* Effect.gen(function* () {
        if (cmd.model) return Provider.parseModel(cmd.model)
        if (cmd.agent) {
          const cmdAgent = yield* agents.get(cmd.agent)
          if (cmdAgent?.model) return cmdAgent.model
        }
        if (input.model) return Provider.parseModel(input.model)
        return yield* currentModel(input.sessionID)
      })

      yield* getModel(taskModel.providerID, taskModel.modelID, input.sessionID)

      const agent = agentName ? yield* agents.get(agentName) : yield* agents.defaultInfo()
      if (!agent) {
        const available = (yield* agents.list()).filter((a) => !a.hidden).map((a) => a.name)
        const hint = available.length ? ` Available agents: ${available.join(", ")}` : ""
        const error = new NamedError.Unknown({ message: `Agent not found: "${agentName}".${hint}` })
        yield* events.publish(Session.Event.Error, { sessionID: input.sessionID, error: error.toObject() })
        throw error
      }

      const templateParts = yield* resolvePromptParts(template)
      const inputFiles = new Set(
        input.parts?.filter((part) => new URL(part.url).protocol === "file:").map((part) => fileURLToPath(part.url)),
      )
      const uniqueTemplateParts = templateParts.filter(
        (part) => part.type !== "file" || !inputFiles.has(fileURLToPath(part.url)),
      )
      const isSubtask = (agent.mode === "subagent" && cmd.subtask !== false) || cmd.subtask === true
      const parts = isSubtask
        ? [
            {
              type: "subtask" as const,
              agent: agent.name,
              description: cmd.description ?? "",
              command: input.command,
              model: { providerID: taskModel.providerID, modelID: taskModel.modelID },
              prompt: templateParts.find((y) => y.type === "text")?.text ?? "",
            },
          ]
        : [...uniqueTemplateParts, ...(input.parts ?? [])]

      const userAgent = isSubtask ? (input.agent ?? (yield* agents.defaultInfo()).name) : agent.name
      const userModel = isSubtask
        ? input.model
          ? Provider.parseModel(input.model)
          : yield* currentModel(input.sessionID)
        : taskModel

      yield* plugin.trigger(
        "command.execute.before",
        { command: input.command, sessionID: input.sessionID, arguments: input.arguments },
        { parts },
      )

      const result = yield* startPrompt({
        sessionID: input.sessionID,
        messageID: input.messageID,
        model: userModel,
        agent: userAgent,
        parts,
        variant: input.variant,
        // 命令复用 prompt 执行，但入口身份仍是 command，不能被默认 prompt 来源覆盖。
        source: "command",
      })
      yield* events.publish(Command.Event.Executed, {
        name: input.command,
        sessionID: input.sessionID,
        arguments: input.arguments,
        messageID: result.info.id,
      })
      return result
    })

    return Service.of({
      generateTitle,
      // 公开 API 只转发会话 ID，集合回调附带的索引不能变成私有作业参数。
      cancel: (sessionID) => cancelSession(sessionID),
      taskOps: () => ops(),
      prompt: (input) => startPrompt(input),
      loop,
      compact,
      shell,
      command,
      resolvePromptParts,
    })
  }),
)

const ModelRef = Schema.Struct({
  providerID: ProviderV2.ID,
  modelID: ModelV2.ID,
})

export const PromptInput = Schema.Struct({
  sessionID: SessionID,
  messageID: Schema.optional(MessageID),
  // 根身份保留内部因果关联；HttpApi payload 排除该字段，不能接受客户端伪造根链。
  rootRequestID: Schema.optional(MessageID),
  // 内部调用也使用闭合来源 Schema，存储和公开响应不出现任意新来源字符串。
  source: Schema.optional(SessionRequestUsage.SourceSchema),
  model: Schema.optional(ModelRef),
  agent: Schema.optional(Schema.String),
  noReply: Schema.optional(Schema.Boolean),
  tools: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)).annotate({
    description:
      "@deprecated tools and permissions have been merged, you can set permissions on the session itself now",
  }),
  format: Schema.optional(SessionV1.Format),
  system: Schema.optional(Schema.String),
  variant: Schema.optional(Schema.String),
  parts: Schema.Array(
    Schema.Union([
      SessionV1.TextPartInput,
      SessionV1.FilePartInput,
      SessionV1.AgentPartInput,
      SessionV1.SubtaskPartInput,
    ]).annotate({ discriminator: "type" }),
  ),
})
export type PromptInput = Schema.Schema.Type<typeof PromptInput>

export class LoopInput extends Schema.Class<LoopInput>("SessionPrompt.LoopInput")({
  sessionID: SessionID,
  // 内部恢复调用参数，不改变工具输入、结果或持久化消息结构。
  cleanupRevert: Schema.optional(Schema.Boolean),
}) {}

export const ShellInput = Schema.Struct({
  sessionID: SessionID,
  messageID: Schema.optional(MessageID),
  agent: Schema.String,
  model: Schema.optional(ModelRef),
  command: Schema.String,
})
export type ShellInput = Schema.Schema.Type<typeof ShellInput>

export const CommandInput = Schema.Struct({
  messageID: Schema.optional(MessageID),
  sessionID: SessionID,
  agent: Schema.optional(Schema.String),
  model: Schema.optional(Schema.String),
  arguments: Schema.String,
  command: Schema.String,
  variant: Schema.optional(Schema.String),
  // Inlined (no identifier annotation) to keep the original SDK output — the
  // PromptInput call site below references FilePartInput by ref via the
  // Schema export in message-v2.ts.
  parts: Schema.optional(
    Schema.Array(
      Schema.Union([
        Schema.Struct({
          id: Schema.optional(PartID),
          type: Schema.Literal("file"),
          mime: Schema.String,
          filename: Schema.optional(Schema.String),
          url: Schema.String,
          source: Schema.optional(SessionV1.FilePartSource),
        }),
      ]).annotate({ discriminator: "type" }),
    ),
  ),
})
export type CommandInput = Schema.Schema.Type<typeof CommandInput>

/** @internal Exported for testing */
export function createStructuredOutputTool(input: {
  schema: Record<string, any>
  onSuccess: (output: unknown) => void
}): AITool {
  // Remove $schema property if present (not needed for tool input)
  const { $schema: _, ...toolSchema } = input.schema

  return tool({
    description: STRUCTURED_OUTPUT_DESCRIPTION,
    inputSchema: jsonSchema(toolSchema as JSONSchema7),
    async execute(args) {
      // AI SDK validates args against inputSchema before calling execute()
      input.onSuccess(args)
      return {
        output: "Structured output captured successfully.",
        title: "Structured Output",
        metadata: { valid: true },
      }
    },
    toModelOutput({ output }) {
      return {
        type: "text",
        value: output.output,
      }
    },
  })
}
const bashRegex = /!`([^`]+)`/g
// Match [Image N] as single token, quoted strings, or non-space sequences
const argsRegex = /(?:\[Image\s+\d+\]|"[^"]*"|'[^']*'|[^\s"']+)/gi
const placeholderRegex = /\$(\d+)/g
const quoteTrimRegex = /^["']|["']$/g

export const node = LayerNode.make({
  service: Service,
  layer: layer,
  deps: [
    SessionStatus.node,
    Session.node,
    Agent.node,
    Provider.node,
    SessionProcessor.node,
    SessionCompaction.node,
    SessionGoal.node,
    Plugin.node,
    Command.node,
    Config.node,
    Permission.node,
    FSUtil.node,
    MCP.node,
    LSP.node,
    ToolRegistry.node,
    Truncate.node,
    Image.node,
    CrossSpawnSpawner.node,
    Instruction.node,
    SessionRunState.node,
    BackgroundJob.node,
    SessionRevert.node,
    SessionSummary.node,
    SystemPrompt.node,
    LLM.node,
    EventV2Bridge.node,
    RuntimeFlags.node,
    Database.node,
  ],
})

export * as SessionPrompt from "./prompt"
