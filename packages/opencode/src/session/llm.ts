import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { llmClient } from "@opencode-ai/core/effect/app-node-platform"
import { PermissionV1 } from "@opencode-ai/core/v1/permission"
import { Provider } from "@/provider/provider"
import { SessionV1 } from "@opencode-ai/core/v1/session"
import { serviceUse } from "@opencode-ai/core/effect/service-use"
import { Context, Effect, Layer } from "effect"
import * as Stream from "effect/Stream"
import {
  APICallError, createDownload, streamText,
  wrapLanguageModel, type ModelMessage, type Tool,
} from "ai"
import type { LLMEvent } from "@opencode-ai/llm"
import { LLMClient } from "@opencode-ai/llm/route"
import type { LLMClientService } from "@opencode-ai/llm/route"
import { GitLabWorkflowLanguageModel } from "gitlab-ai-provider"
import { ProviderTransform } from "@/provider/transform"
import { Config } from "@/config/config"
import type { Agent } from "@/agent/agent"
import { Plugin } from "@/plugin"
import { Permission } from "@/permission"
import { EventV2Bridge } from "@/event-v2-bridge"
import { EventV2 } from "@opencode-ai/core/event"
import { Wildcard } from "@/util/wildcard"
import { SessionID } from "@/session/schema"
import { Auth } from "@/auth"
import { EffectBridge } from "@/effect/bridge"
import { RuntimeFlags } from "@/effect/runtime-flags"
import * as Option from "effect/Option"
import * as OtelTracer from "@effect/opentelemetry/Tracer"
import { LLMAISDK } from "./llm/ai-sdk"
import { LLMNativeRuntime } from "./llm/native-runtime"
import { LLMRequestPrep } from "./llm/request"
import { FreeformTools } from "./llm/freeform"
import type { Token } from "@opencode-ai/core/util/token"
import { FetchHttpClient } from "effect/unstable/http"
import { PURPOSE_HEADER, type SessionRequest, title } from "@opencode-ai/core/provider/openai/ws-pool"

export const OUTPUT_TOKEN_MAX = ProviderTransform.OUTPUT_TOKEN_MAX

export type StreamInput = {
  user: SessionV1.User
  sessionID: string
  parentSessionID?: string
  model: Provider.Model
  agent: Agent.Info
  permission?: PermissionV1.Ruleset
  system: string[]
  messages: ModelMessage[]
  astra?: LLMRequestPrep.Astra
  small?: boolean
  background?: boolean
  tools: Record<string, Tool>
  retries?: number
  toolChoice?: "auto" | "required" | "none"
  // 回调属于 processor，LLM 只交付已解析的最终请求体，不写账本。
  confirmed?: ModelMessage
  onRequestPrepared?: (body: unknown, prepared?: Pick<LLMRequestPrep.Prepared, "messages" | "messageTransformOptions">) => Effect.Effect<void>
  inputSections?: ReadonlyArray<Token.SystemSection>
}

export type StreamRequest = StreamInput & {
  abort: AbortSignal
}

export interface Interface {
  readonly stream: (input: StreamInput) => Stream.Stream<LLMEvent, unknown>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/LLM") {}

export const use = serviceUse(Service)

const live: Layer.Layer<
  Service,
  never,
  | Auth.Service
  | Config.Service
  | Provider.Service
  | Plugin.Service
  | Permission.Service
  | EventV2Bridge.Service
  | LLMClientService
  | RuntimeFlags.Service
> = Layer.effect(
  Service,
  Effect.gen(function* () {
    const auth = yield* Auth.Service
    const config = yield* Config.Service
    const provider = yield* Provider.Service
    const plugin = yield* Plugin.Service
    const perm = yield* Permission.Service
    const events = yield* EventV2Bridge.Service
    const llmClient = yield* LLMClient.Service
    const flags = yield* RuntimeFlags.Service

    const run = Effect.fn("LLM.run")(function* (input: StreamRequest) {
      // 这些合法标识没有 schema 长度上限；在 observability owner 限制 bytes，避免 prefix 绕过整行预算。
      yield* Effect.logInfo("stream", {
        providerID: utf8Prefix(input.model.providerID, 128),
        modelID: utf8Prefix(input.model.id, 256),
        "session.id": utf8Prefix(input.sessionID, 128),
        small: (input.small ?? false).toString(),
        agent: utf8Prefix(input.agent.name, 128),
        mode: utf8Prefix(input.agent.mode, 32),
      })

      const [language, cfg, item, info] = yield* Effect.all(
        [
          provider.getLanguage(input.model),
          config.get(),
          provider.getProvider(input.model.providerID),
          auth.get(input.model.providerID),
        ],
        { concurrency: "unbounded" },
      )

      const transport: SessionRequest = {
        [title]: input.agent.name === "title",
      }
      const isWorkflow = language instanceof GitLabWorkflowLanguageModel
      const prepared = yield* LLMRequestPrep.prepare({
        ...input,
        provider: item,
        auth: info,
        plugin,
        flags,
        native: nativeAstra(input, flags, item, info),
        isWorkflow,
      }).pipe(
        Effect.tap(prepared =>
          Effect.sync(() => {
            if (input.background) Object.assign(prepared.headers, { [PURPOSE_HEADER]: "compaction" })
          })
        )
      )

      // Wire up toolExecutor for DWS workflow models so that tool calls
      // from the workflow service are executed via opencode's tool system
      // and results sent back over the WebSocket.
      const bridge = yield* EffectBridge.make()
      if (language instanceof GitLabWorkflowLanguageModel) {
        const workflowModel = language as GitLabWorkflowLanguageModel & {
          sessionID?: string
          sessionPreapprovedTools?: string[]
          approvalHandler?: (approvalTools: { name: string; args: string }[]) => Promise<{ approved: boolean }>
        }
        workflowModel.sessionID = input.sessionID
        workflowModel.systemPrompt = prepared.system.join("\n")
        workflowModel.toolExecutor = async (toolName, argsJson, _requestID) => {
          const t = prepared.tools[toolName]
          const startedAt = Date.now()
          const timing = {
            source: "workflow",
            tool: toolName,
            sessionID: input.sessionID,
            callID: _requestID,
          }
          // GitLab workflow 模型会绕过 tools.ts 的 local/MCP tool adapter，
          // 所以这里补同一组 daemon-log milestone。只记录 phase/source、
          // sessionID、工具名、callID、status 和耗时；不记录 argsJson、结果、
          // metadata，避免 workflow 参数或输出进入日志。
          // 非业务日志不能阻塞真实 execute 的同步登记，否则断流会漏掉在途工具。
          bridge.fork(Effect.logInfo("tool timing", { phase: "tool.start", ...timing }))
          if (!t || !t.execute) {
            await bridge.promise(Effect.logInfo("tool timing", {
              phase: "tool.end",
              ...timing,
              status: "error",
            // #237：durationMs 只度量本轮工具执行墙钟——不含排队与权限等待，保证 timing 口径一致
              durationMs: Date.now() - startedAt,
            }))
            return { result: "", error: `Unknown tool: ${toolName}` }
          }
          try {
            const result = await t.execute!(JSON.parse(argsJson), {
              toolCallId: _requestID,
              messages: input.messages,
              abortSignal: input.abort,
            })
            const output = typeof result === "string" ? result : (result?.output ?? JSON.stringify(result))
            await bridge.promise(Effect.logInfo("tool timing", {
              phase: "tool.end",
              ...timing,
              status: "completed",
              durationMs: Date.now() - startedAt,
            }))
            return {
              result: output,
              metadata: typeof result === "object" ? result?.metadata : undefined,
              title: typeof result === "object" ? result?.title : undefined,
            }
          } catch (e: any) {
            await bridge.promise(Effect.logInfo("tool timing", {
              phase: "tool.end",
              ...timing,
              status: "error",
              durationMs: Date.now() - startedAt,
            }))
            return { result: "", error: e.message ?? String(e) }
          }
        }

        const ruleset = Permission.merge(input.agent.permission ?? [], input.permission ?? [])
        workflowModel.sessionPreapprovedTools = Object.keys(prepared.tools).filter((name) => {
          const match = ruleset.findLast((rule) => Wildcard.match(name, rule.permission))
          return !match || match.action !== "ask"
        })

        const approvedToolsForSession = new Set<string>()
        workflowModel.approvalHandler = bridge.bind(async (approvalTools) => {
          const uniqueNames = [...new Set(approvalTools.map((t: { name: string }) => t.name))] as string[]
          // Auto-approve tools that were already approved in this session
          // (prevents infinite approval loops for server-side MCP tools)
          if (uniqueNames.every((name) => approvedToolsForSession.has(name))) {
            return { approved: true }
          }

          const id = PermissionV1.ID.ascending()
          let unsub: EventV2.Unsubscribe | undefined
          try {
            unsub = await bridge.promise(
              events.listen((event) => {
                if (event.type !== Permission.Event.Replied.type) return Effect.void
                const data = event.data as EventV2.Data<typeof Permission.Event.Replied>
                if (data.requestID !== id) return Effect.void
                void data.reply
                return Effect.void
              }),
            )
            const toolPatterns = approvalTools.map((t: { name: string; args: string }) => {
              try {
                const parsed = JSON.parse(t.args) as Record<string, unknown>
                const title = (parsed?.title ?? parsed?.name ?? "") as string
                return title ? `${t.name}: ${title}` : t.name
              } catch {
                return t.name
              }
            })
            const uniquePatterns = [...new Set(toolPatterns)] as string[]
            await bridge.promise(
              perm.ask({
                id,
                sessionID: SessionID.make(input.sessionID),
                permission: "workflow_tool_approval",
                patterns: uniquePatterns,
                metadata: { tools: approvalTools },
                always: uniquePatterns,
                ruleset: [],
              }),
            )
            for (const name of uniqueNames) approvedToolsForSession.add(name)
            workflowModel.sessionPreapprovedTools = [...(workflowModel.sessionPreapprovedTools ?? []), ...uniqueNames]
            return { approved: true }
          } catch {
            return { approved: false }
          } finally {
            if (unsub) await bridge.promise(unsub)
          }
        })
      }

      const tracer = cfg.experimental?.openTelemetry
        ? Option.getOrUndefined(yield* Effect.serviceOption(OtelTracer.OtelTracer))
        : undefined
      const telemetryTracer = tracer
        ? new Proxy(tracer, {
            get(target, prop, receiver) {
              if (prop !== "startSpan") return Reflect.get(target, prop, receiver)
              return (...args: Parameters<typeof target.startSpan>) => {
                const span = target.startSpan(...args)
                span.setAttribute("session.id", input.sessionID)
                return span
              }
            },
          })
        : undefined

      const onRequestPrepared = (body: unknown) => input.onRequestPrepared?.(body, prepared) ?? Effect.void

      // Runtime seam: native is an opt-in adapter over @opencode-ai/llm. It
      // either returns a ready LLMEvent stream or a concrete fallback reason.
      if (flags.experimentalNativeLlm) {
        const native = LLMNativeRuntime.stream({
          model: input.model,
          provider: item,
          auth: info,
          llmClient,
          messages: prepared.messages,
          tools: prepared.tools,
          toolChoice: input.toolChoice,
          temperature: prepared.params.temperature,
          topP: prepared.params.topP,
          topK: prepared.params.topK,
          maxOutputTokens: prepared.params.maxOutputTokens,
          providerOptions: prepared.params.options,
          headers: prepared.headers,
          abort: input.abort,
          onRequestPrepared,
        })
        if (native.type === "supported") {
          yield* Effect.logInfo("llm runtime selected", {
            "llm.runtime": "native",
            // native 选路同样共用 byte 预算，实验开关路径不能成为绕过点。
            "llm.provider": utf8Prefix(input.model.providerID, 128),
            "llm.model": utf8Prefix(input.model.id, 256),
          })
          return {
            type: "native" as const,
            stream: native.stream.pipe(
              Stream.provideService(FetchHttpClient.RequestInit, transport),
            ),
          }
        }
        yield* Effect.logInfo("llm runtime selected", {
          "llm.runtime": "ai-sdk",
          // 运行时选择诊断与 stream 站点共用同一组 byte 预算，避免选路日志成为绕过点。
          "llm.provider": utf8Prefix(input.model.providerID, 128),
          "llm.model": utf8Prefix(input.model.id, 256),
          "llm.native_unsupported_reason": utf8Prefix(native.reason, 128),
        })
        yield* Effect.logInfo("native runtime unavailable; falling back to ai-sdk", {
          small: (input.small ?? false).toString(),
          providerID: utf8Prefix(input.model.providerID, 128),
          modelID: utf8Prefix(input.model.id, 256),
          "session.id": utf8Prefix(input.sessionID, 128),
          agent: utf8Prefix(input.agent.name, 128),
          mode: utf8Prefix(input.agent.mode, 32),
          reason: utf8Prefix(native.reason, 128),
        })
      }

      yield* Effect.logInfo("llm runtime selected", {
        "llm.runtime": "ai-sdk",
        "llm.provider": utf8Prefix(input.model.providerID, 128),
        "llm.model": utf8Prefix(input.model.id, 256),
      })
      // Default runtime path: AI SDK owns provider execution and tool dispatch;
      // LLMAISDK.toLLMEvents below normalizes fullStream parts for the processor.
      const wire = FreeformTools.adapter(
        prepared.tools,
        FreeformTools.selected(input.model, item, info),
        language.provider,
      )
      return {
        type: "ai-sdk" as const,
        result: streamText({
          onError(event) {
            bridge.fork(
              // 错误路径标识同样没有 schema 上限；与 stream 站点共用同一组 byte 预算，
              // 错误摘要只保留分类字段，不落盘 provider 控制的 message/URL/body。
              Effect.logError("stream error", {
                providerID: utf8Prefix(input.model.providerID, 128),
                modelID: utf8Prefix(input.model.id, 256),
                "session.id": utf8Prefix(input.sessionID, 128),
                small: (input.small ?? false).toString(),
                agent: utf8Prefix(input.agent.name, 128),
                mode: utf8Prefix(input.agent.mode, 32),
                error: streamErrorSummary(event.error),
              }),
            )
          },
          // Copilot returns the authoritative billed amount only in provider-specific response fields.
          includeRawChunks: input.model.providerID.includes("github-copilot"),
          async experimental_repairToolCall(failed) {
            const lower = failed.toolCall.toolName.toLowerCase()
            if (lower !== failed.toolCall.toolName && prepared.tools[lower]) {
              return {
                ...failed.toolCall,
                toolName: lower,
              }
            }
            return {
              ...failed.toolCall,
              input: JSON.stringify({
                tool: failed.toolCall.toolName,
                error: failed.error.message,
              }),
              toolName: "invalid",
            }
          },
          temperature: prepared.params.temperature,
          topP: prepared.params.topP,
          topK: prepared.params.topK,
          providerOptions: ProviderTransform.providerOptions(input.model, prepared.params.options),
          activeTools: Object.keys(prepared.tools).filter((x) => x !== "invalid"),
          tools: prepared.tools,
          toolChoice: input.toolChoice,
          maxOutputTokens: prepared.params.maxOutputTokens,
          abortSignal: input.abort,
          headers: prepared.headers,
          maxRetries: input.retries ?? 0,
          messages: prepared.messages,
          experimental_download: (items) => Promise.all(items.map((item) => {
            if (item.isUrlSupportedByModel) return null
            const url = item.url.href
            if (
              /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(url) &&
              (url.length - url.indexOf(",") - 1) % 4 === 0
            ) return null
            return createDownload()(item)
          })),
          model: wrapLanguageModel({
            model: language,
            middleware: [
              {
                specificationVersion: "v3" as const,
                async wrapStream({ doStream }) {
                  const result = await doStream()
                  return { ...result, stream: wire.stream(result.stream) }
                },
                async transformParams(args) {
                  if (args.type === "stream") {
                    // @ts-expect-error
                    args.params.prompt = ProviderTransform.message(
                      args.params.prompt,
                      input.model,
                      prepared.messageTransformOptions,
                    )
                    if (transport[title]) {
                      args.params.abortSignal = Object.assign(
                        AbortSignal.any([args.params.abortSignal ?? input.abort]),
                        transport,
                      )
                    }
                    wire.prepare(args.params)
                  }
                  if (args.type === "stream") {
                    // middleware 此处已得到 SDK 的 JSON Schema 工具与变换后消息。
                    // workflow 的 system 单独传递，其他请求的固定规则已在消息前缀中。
                    await bridge.promise(onRequestPrepared({
                      system: isWorkflow ? prepared.system : [],
                      messages: args.params.prompt, tools: args.params.tools, providerOptions: args.params.providerOptions,
                    }))
                  }
                  return args.params
                },
              },
            ],
          }),
          experimental_telemetry: {
            isEnabled: cfg.experimental?.openTelemetry,
            functionId: "session.llm",
            tracer: telemetryTracer,
            metadata: {
              userId: cfg.username ?? "unknown",
              sessionId: input.sessionID,
            },
          },
        }),
      }
    })

    const stream: Interface["stream"] = (input) =>
      Stream.scoped(
        Stream.unwrap(
          Effect.gen(function* () {
            const ctrl = yield* Effect.acquireRelease(
              Effect.sync(() => new AbortController()),
              (ctrl) => Effect.sync(() => ctrl.abort()),
            )

            const result = yield* run({ ...input, abort: ctrl.signal })

            if (result.type === "native") return result.stream

            // Adapter seam: both runtimes expose the same LLMEvent stream. Native
            // already returns one; AI SDK streams are converted here.
            const state = LLMAISDK.adapterState()
            // 先释放 reader，外层既有 scope 才能 abort 运输；等 tee 的 iterator.return 会反向等该 abort。
            return Stream.fromReadableStream({
              evaluate: () => result.result.fullStream,
              // #192：保留结构化错误 cause；reader 的既有释放责任不随错误转换迁移。
              onError: (e) => e instanceof Error ? e : new Error(String(e), { cause: e }),
              releaseLockOnEnd: true,
            }).pipe(
              Stream.mapEffect((event) => LLMAISDK.toLLMEvents(state, event)),
              Stream.flatMap((events) => Stream.fromIterable(events)),
            )
          }),
        ),
      )

    return Service.of({ stream })
  }),
)

export const hasToolCalls = LLMRequestPrep.hasToolCalls

function nativeAstra(
  input: StreamInput,
  flags: RuntimeFlags.Info,
  provider: Provider.Info,
  auth: Auth.Info | undefined,
) {
  return !!input.astra && flags.experimentalNativeLlm &&
    LLMNativeRuntime.status({ model: input.model, provider, auth }).type === "supported"
}

export function streamErrorSummary(error: unknown) {
  // provider-controlled message/URL/body/cause 都不得落盘；原始 error 仍由 fullStream 交给 processor。
  if (!APICallError.isInstance(error)) return { name: "UnknownError", message: "Provider stream failed" }
  return {
    name: "APICallError",
    message: "Provider API call failed",
    statusCode: error.statusCode,
    isRetryable: error.isRetryable,
    responseBytes: error.responseBody === undefined ? undefined : Buffer.byteLength(error.responseBody, "utf8"),
  }
}

function utf8Prefix(value: string, bytes: number) {
  const buffer = Buffer.from(value)
  if (buffer.length <= bytes) return value
  return buffer
    .subarray(0, bytes)
    .toString("utf8")
    .replace(/\uFFFD+$/, "")
}

export const node = LayerNode.make({
  service: Service,
  layer: live,
  deps: [
    Auth.node,
    Config.node,
    Provider.node,
    Plugin.node,
    Permission.node,
    EventV2Bridge.node,
    llmClient,
    RuntimeFlags.node,
  ],
})

export * as LLM from "./llm"
