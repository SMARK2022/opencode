import type {
  AssistantMessage,
  Part,
  PermissionRequest,
  QuestionRequest,
  SessionMessageResponse,
  ToolPart,
  UserMessage,
} from "@opencode-ai/sdk/v2"
import { z } from "zod"
import { isDefaultTitle } from "@/session/title"
import { ShellID } from "@/tool/shell/id"

// Kettu 会把占位标题翻译后固定下来，后续真正的改名就不再生效。
export function sessionTitle(title: string) {
  return isDefaultTitle(title) ? undefined : title
}

// 供应商可能在同一轮的不同助手消息中复用调用 ID。
export function callID(tool: { messageID: string; callID: string }) {
  return `${tool.messageID}:${tool.callID}`
}

export function form(request: QuestionRequest) {
  const tool = request.tool && { messageID: request.tool.messageID, id: callID(request.tool) }
  return {
    id: request.id,
    sessionID: request.sessionID,
    title: request.questions.at(0)?.header ?? "Question",
    metadata: { kind: "question", tool },
    fields: request.questions.map((q, i) => ({
      key: String(i),
      title: q.header,
      description: q.question,
      type: q.multiple ? "multiselect" : "string",
      custom: q.custom !== false,
      required: true,
      options: q.options.map((o) => ({ ...o, value: o.label })),
    })),
  }
}

export function permission(p: PermissionRequest) {
  return {
    id: p.id,
    sessionID: p.sessionID,
    action: p.permission,
    resources: p.patterns,
    save: p.always,
    source: p.tool && { type: "tool", id: callID(p.tool), messageID: p.tool.messageID },
  }
}

const files = z.array(
  z.object({
    filePath: z.string(),
    movePath: z.string().nullish(),
    type: z.string(),
    patch: z.string(),
  }),
)
const edit = z.object({
  diff: z.string(),
  filepath: z.string().optional(),
  exists: z.boolean().optional(),
  filediff: z.object({ file: z.string() }).optional(),
})

// Kettu 优先展示这些落盘补丁，保留自动格式化后的实际结果。
function changed(meta: Record<string, unknown>) {
  const applied = files.safeParse(meta.files)
  if (applied.success)
    return applied.data.map((f) => ({
      file: f.movePath ?? f.filePath,
      status: f.type === "add" ? "added" : f.type,
      patch: f.patch,
    }))
  const result = edit.safeParse(meta)
  if (!result.success) return undefined
  const { diff, filediff, filepath, exists } = result.data
  const file = filediff?.file ?? filepath
  return file ? [{ file, status: exists === false ? "added" : "modified", patch: diff }] : undefined
}

const readDisplay = z.discriminatedUnion("type", [
  z.object({ type: z.literal("file"), text: z.string(), lineStart: z.number() }),
  z.object({ type: z.literal("directory"), entries: z.array(z.string()) }),
])
const review = z.object({
  status: z.string(),
  result: z.object({ risk_level: z.string() }).optional(),
})

function fenced(text: string, language = "") {
  const ticks = text.match(/`{3,}/g) ?? []
  const fence = "`".repeat(ticks.reduce((n, s) => Math.max(n, s.length + 1), 3))
  return `${fence}${language}\n${text}\n${fence}`
}

function toolText(name: string, state: Extract<ToolPart["state"], { status: "completed" }>) {
  const { output, input } = state
  if (name === "execute" && typeof input.code === "string") return `${fenced(input.code, "js")}\n\n${output}`
  if (name === "goal" && output.startsWith("{")) return fenced(output, "json")
  if (name !== "read") return output
  const { data } = readDisplay.safeParse(state.metadata.display)
  if (!data) return output
  if (data.type === "directory") return fenced(data.entries.join("\n"))
  // Kettu 根据首行行号定位源码偏移。
  return fenced(
    data.text
      .split("\n")
      .map((line, i) => `${data.lineStart + i}\t${line}`)
      .join("\n"),
  )
}

function toolInput(name: string, state: Exclude<ToolPart["state"], { status: "pending" }>): Record<string, unknown> {
  const input = state.input
  if (name === "subagent") return { ...input, agent: input.subagent_type }
  if (name !== "shell" || !state.metadata?.autoReview) return input
  const { data } = review.safeParse(state.metadata.autoReview)
  if (!data) return input
  const risk = data.result ? ` (${data.result.risk_level})` : ""
  const description = [input.description, `Auto: ${data.status}${risk}`].filter(Boolean).join(" · ")
  return { ...input, description }
}

function toolName(id: string) {
  if (id === ShellID.ToolID) return "shell"
  return id === "task" ? "subagent" : id
}

export function tool(part: ToolPart) {
  const state = part.state
  const name = toolName(part.tool)
  const base = { type: "tool", name, id: callID(part) }
  if (state.status === "pending") return { ...base, state: { status: "streaming" as const, input: state.raw } }
  const input = toolInput(name, state)
  const metadata =
    name === "subagent" && state.metadata?.sessionId
      ? { ...state.metadata, sessionID: state.metadata.sessionId }
      : state.metadata
  if (state.status === "running") return { ...base, state: { status: state.status, input, metadata } }
  if (state.status === "error")
    return { ...base, state: { status: state.status, input, metadata, error: { type: "tool", message: state.error } } }
  const patches = changed(state.metadata)
  const content = [
    { type: "text", text: toolText(name, state) },
    ...(state.attachments ?? []).map((f) => ({ type: "file", uri: f.url, mime: f.mime, name: f.filename })),
  ]
  return {
    ...base,
    state: { status: state.status, input, content, metadata: patches ? { ...metadata, files: patches } : metadata },
  }
}

export function model(info: AssistantMessage) {
  return { id: info.modelID, providerID: info.providerID, variant: info.variant }
}

export function errorOf(error: AssistantMessage["error"]) {
  if (!error) return undefined
  const message = error.data && "message" in error.data ? error.data.message : error.name
  return { type: error.name, message }
}

export function outcome(status: string | undefined, failure?: AssistantMessage["error"] | string) {
  const error = typeof failure === "string" ? { type: "error", message: failure } : errorOf(failure)
  if (status === "aborted" || error?.type === "MessageAbortedError") return { outcome: "interrupted", error }
  if (status === "error" || error) return { outcome: "failed", error }
  if (status === "completed") return { outcome: "succeeded", error }
  return undefined
}

type Anchor = { id: string; time: number | { created: number } }
export function compare(a: Anchor, b: Anchor) {
  const left = typeof a.time === "number" ? a.time : a.time.created
  const right = typeof b.time === "number" ? b.time : b.time.created
  return left - right || Buffer.compare(Buffer.from(a.id), Buffer.from(b.id))
}

export function isText(part: Part): part is Extract<Part, { type: "text" | "reasoning" }> {
  return !part.hidden && (part.type === "reasoning" || (part.type === "text" && !part.ignored && !part.synthetic))
}

const shell = z.object({ source: z.literal("shell"), state: z.unknown() })
const background = z.union([
  z.object({ source: z.literal("subagent"), childID: z.string(), state: z.unknown() }),
  shell.extend({ shellID: z.string(), jobID: z.string().optional() }),
  shell.extend({ jobID: z.string() }),
])

export function report(part: Part) {
  if (part.type !== "text" || !part.synthetic || part.hidden || part.ignored) return undefined
  return background.safeParse(part.metadata).data
}

export function isExecution(row: { info: SessionMessageResponse["info"]; parts?: Part[] }) {
  if (row.info.role === "assistant") return !row.info.summary
  if (row.info.goalTurnID) return false
  const parts = row.parts?.filter((p) => !p.hidden && !(p.type === "text" && p.ignored))
  if (!parts?.length) return true
  return parts.some((p) => p.type !== "compaction" && report(p)?.state !== "cancelled")
}

export const isManual = (p: Part) => p.type === "compaction" && !p.auto

export function recovery(rows: SessionMessageResponse[]) {
  const marker = rows.findLast((row) => row.parts.some(isManual))
  const last = rows.findLast((row) => row === marker || isExecution(row))
  const summaries = rows.flatMap(({ info, parts }) => (info.summary === true ? [{ info, parts }] : []))
  return { manual: marker, last: last === marker ? null : (last?.info ?? null), summaries }
}

export function wakes(metadata: ReturnType<typeof report>, info: UserMessage) {
  return !info.goalTurnID && (metadata?.state === "completed" || metadata?.state === "error")
}

function visible(part: Part) {
  if (part.hidden) return undefined
  if (part.type === "tool") return tool(part)
  if (isText(part)) return { type: part.type, text: part.text }
  return undefined
}

export function history(rows: SessionMessageResponse[]) {
  return rows
    .filter(
      (row) =>
        row.info.role !== "user" ||
        !row.parts.some(
          (p) => p.type === "compaction" || (p.type === "text" && p.synthetic && p.metadata?.compaction_continue),
        ),
    )
    .map(message)
}

export function summaryText(parts: Iterable<Part>) {
  return [...parts].flatMap((p) => (p.type === "text" && !p.hidden ? [p.text] : [])).join("\n\n")
}

export function message({ info, parts }: SessionMessageResponse) {
  if (info.role === "user") {
    const text = parts
      .filter(isText)
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("\n")
    const files = parts.flatMap((p) => {
      if (p.type !== "file" || p.hidden) return []
      const inline = p.url.startsWith("data:")
      return [
        {
          name: p.filename,
          mime: p.mime,
          data: inline ? p.url.slice(p.url.indexOf(",") + 1) : "",
          source: inline ? { type: "inline" } : { type: "uri", uri: p.url },
        },
      ]
    })
    const reports = parts.map(report).filter((item) => item !== undefined)
    if (text || files.length || !reports.length) return { id: info.id, type: "user", text, files }
    const waking = reports.filter((item) => wakes(item, info))
    return {
      id: info.id,
      type: "synthetic",
      time: info.time,
      text: summaryText(parts),
      metadata: { ...(waking.find((item) => item.source === "subagent") ?? waking[0]), reports },
    }
  }
  if (info.summary) {
    const summary = summaryText(parts)
    const status = info.error ? "failed" : info.time.completed ? "completed" : "running"
    return { type: "compaction", id: info.id, time: info.time, status, summary }
  }
  const content = parts.map(visible).filter((p) => p !== undefined)
  return {
    id: info.id,
    type: "assistant",
    model: model(info),
    content,
    tokens: info.tokens,
    cost: info.cost,
    time: info.time,
    finish: info.finish,
    error: errorOf(info.error),
  }
}
