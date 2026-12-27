/**
 * V1的确认样本适配器。
 * 消息字段在此转换为Core输入，附件预算与tail/prune的固定密度估算继续复用原有实现。
 */
export {
  estimateAttachment,
  parseDataUrl,
  type AttachmentInput,
  type AttachmentTokenEstimate,
  type SanitizedTextEstimate,
} from "@opencode-ai/core/util/attachment-token"
// #194：别名
export { sanitizeModelMessagesForTokenEstimate as sanitizeModelMessages } from "@opencode-ai/core/util/attachment-token"
import type { AttachmentTokenEstimate } from "@opencode-ai/core/util/attachment-token"
import { Token } from "@opencode-ai/core/util/token"
import type { SessionV1 } from "@opencode-ai/core/v1/session"
export function emptyAttachmentEstimate(): AttachmentTokenEstimate {
  return { tokens: 0, rawChars: 0, textChars: 0, count: 0, imageTokens: 0, pdfTokens: 0, otherTokens: 0 }
}

const DEFAULT_CHARS_PER_TOKEN = 4

type HistoryMessage = {
  info: {
    id: string
    time: { created: number }
    role: string
    providerID?: string
    modelID?: string
    hidden?: unknown
    tokens?: HistoryPart["tokens"]
    // assistant上的inputEstimate与tokens是最近一次provider确认形成的热快照。
    inputEstimate?: { confirmed?: boolean; bodyChars: number; inputBreakdown?: Token.InputSample["inputBreakdown"] }
  }
  parts: ReadonlyArray<HistoryPart>
}

type HistoryPart = {
  type: string
  inputChars?: number
  inputBreakdown?: Token.InputSample["inputBreakdown"]
  tokens?: { input: number; cache: { read: number; write: number } }
}

/** 为tail/prune等保留预算提供固定密度的文本估算，默认沿用4字符/token。 */
export function estimateText(input: string, charsPerToken = DEFAULT_CHARS_PER_TOKEN) { return Math.max(0, Math.round((input || "").length / charsPerToken)) }

// 后台摘要可能晚于主请求完成，沿用本轮实际加载的摘要身份。
export function windowInput(
  last: SessionV1.Assistant | undefined,
  model: { providerID: string; id: string },
  agent: string,
  summary?: SessionV1.Assistant
) {
  const contextSummaryID = summary?.id
  if (!last || last.summary || last.error || last.contextSummaryID !== contextSummaryID ||
    last.agent !== agent || agent === "decide" || last.providerID !== model.providerID || last.modelID !== model.id)
    return { contextSummaryID, input: 0, finish: undefined, id: undefined, previousID: undefined }
  return stepInput(last)
}

function stepInput(last: SessionV1.Assistant) {
  const tokens = last.tokens
  const input = last.inputEstimate?.confirmed ? tokens.input + tokens.cache.read + tokens.cache.write : 0
  return { contextSummaryID: last.contextSummaryID, id: last.id, finish: last.finish,
    previousID: input > 0 ? last.id : undefined, input: input > 0 ? input : last.inputEstimate?.input ?? 0 }
}

/** 将V1历史转换为同provider/model、按时间从新到旧排列的Core确认样本。 */
export function inputHistory(
  messages: ReadonlyArray<HistoryMessage>,
  model: { providerID: string; id: string },
): Token.InputSample[] {
  const history = modelHistory(messages, model)
  if (Token.learnInputRatios(history)) return history
  const peers = messages.filter(message =>
    message.info.providerID === model.providerID && message.info.modelID !== model.id &&
    Token.family(String(message.info.modelID)) ===
      Token.family(model.id),
  ).filter(message => modelHistory([message], {
    ...model, id: String(message.info.modelID),
  }).some(Token.hasEncryptedInput))
    .toSorted((a, b) => a.info.time.created - b.info.time.created ||
      a.info.id.localeCompare(b.info.id))
  const peer = peers.at(-1)
  if (peer) return modelHistory(peers, {
    ...model, id: String(peer.info.modelID),
  })
  return messages.some(message => message.info.role === "assistant")
    ? history : Object.assign(history, { first: true })
}

function modelHistory(messages: ReadonlyArray<HistoryMessage>, model: { providerID: string; id: string }) {
  const history: Token.InputSample[] = []
  // 每个助手优先读取热快照，缺少有效热快照时从最近finish恢复同一请求的测量值。
  for (let index = messages.length - 1; index >= 0 && history.length < Token.INPUT_RATIO_HISTORY_SAMPLES; index--) {
    const message = messages[index]
    const info = message.info
    // 当前会话、可见性和API身份共同决定样本能否校准这次请求。
    if (info.role !== "assistant" || info.hidden || info.providerID !== model.providerID || info.modelID !== model.id) continue
    const confirmed = confirmedInputSample(info)
    if (confirmed) {
      history.push(confirmed)
      continue
    }
    // 新prepared会更新carrier；finish仍保存旧请求自己的字符和usage，读取时保持这份配对。
    for (let part = message.parts.length - 1; part >= 0; part--) {
      const sample = inputSample(message.parts[part])
      if (!sample || !Token.inputRatioSample(sample)) continue
      history.push(sample)
      break
    }
  }
  return Object.assign(history,
    { family: Token.family(model.id) })
}

export function confirmedInputSample(info: HistoryMessage["info"]) {
  if (!info.inputEstimate?.confirmed || !info.tokens) return
  const sample = { bodyChars: info.inputEstimate.bodyChars, inputBreakdown: info.inputEstimate.inputBreakdown,
    input: info.tokens.input + info.tokens.cache.read + info.tokens.cache.write }
  return Token.inputRatioSample(sample) ? sample : undefined
}

/** 从step-finish提取完整原始测量值，媒体字符与输入的分离在Core统一完成。 */
export function inputSample(part: HistoryPart): Token.InputSample | undefined {
  if (part.type !== "step-finish" || part.inputChars === undefined || !part.tokens) return undefined
  return { bodyChars: part.inputChars, inputBreakdown: part.inputBreakdown,
    input: part.tokens.input + part.tokens.cache.read + part.tokens.cache.write }
}

// 保持现有TokenEstimate命名空间入口，调用方共享上面的适配逻辑。
export * as TokenEstimate from "./estimate"

