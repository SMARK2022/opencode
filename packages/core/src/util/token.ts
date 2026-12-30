export * as Token from "./token"
export { requestEstimate as estimateRequest }

import type { SessionMessage } from "@opencode-ai/schema/session-message"
import { AttachmentToken } from "./attachment-token"

export type SystemSection = { readonly kind: "system" | "instructions" | "skills"; readonly text: string }
type Bucket = Exclude<keyof SessionMessage.InputBreakdown, "messages" | "media" | "encrypted" | "encryptedFit"> | Exclude<keyof SessionMessage.InputBreakdown["messages"], "total">
type Node = {
  bucket: Bucket
  section: "body" | "system" | "messages" | "tools" | "options"
  role?: string
  entries: number
  media?: boolean
  literal?: boolean
  mime?: string
}
const CHARS_PER_TOKEN = 4
// 使用最近20个助手确认点描述当前模型，窗口大小同时限定每次估算的学习工作量。
export const INPUT_RATIO_HISTORY_SAMPLES = 20
export const family = (id: string) => id.split("-")[0]

/** 一次已发送请求的测量值：序列化字符、provider确认输入和载荷分类来自同一个step。 */
export type InputSample = {
  readonly bodyChars: number
  // input已经包含普通输入与cache.read/cache.write，表示该请求完整上下文的使用量。
  readonly input: number
  readonly inputBreakdown?: {
    readonly encrypted?: number
    readonly encryptedFit?: SessionMessage.InputBreakdown["encryptedFit"]
    // reasoning按序列化字符记录加密和可见推理；旧数据可以没有这些分类字段。
    readonly messages?: { readonly reasoning?: number; readonly attachments?: number }
    // media把二进制载荷的原始字符、模型可见占位字符和独立token预算联系起来。
    readonly media?: { readonly rawChars: number; readonly textChars: number; readonly tokens: number }
  }
}

export const estimate = (input: string) => Math.max(0, Math.round(input.length / CHARS_PER_TOKEN))

/** 从native历史提取同API的已确认输入，返回按时间从新到旧排列的可重复消费数组。 */
export function inputHistory(
  messages: ReadonlyArray<SessionMessage.Message>,
  model: { provider: string; id: string },
) {
  const history = modelHistory(messages, model)
  if (learnInputRatios(history)) return history
  const peers = messages.filter(
    (message): message is SessionMessage.Assistant =>
      message.type === "assistant" && message.model.providerID === model.provider &&
      family(message.model.id) === family(model.id),
  ).filter(message => modelHistory([message], { ...model, id: message.model.id })
    .some(hasEncryptedInput))
  const peer = peers.findLast(message => message.model.id !== model.id)
  if (peer) return modelHistory(peers, { ...model, id: peer.model.id })
  return messages.some(message => ["assistant", "compaction"].includes(message.type))
    ? history : Object.assign(history, { first: true })
}

function modelHistory(messages: ReadonlyArray<SessionMessage.Message>,
  model: { provider: string; id: string }) {
  const history: InputSample[] = []
  for (let index = messages.length - 1; index >= 0 && history.length < INPUT_RATIO_HISTORY_SAMPLES; index--) {
    const message = messages[index]
    // provider/model共同标识API编码和模型行为，只有同组确认量能校准当前请求。
    if (message.type !== "assistant" || String(message.model.providerID) !== String(model.provider) || String(message.model.id) !== String(model.id)
      || !message.inputEstimate?.confirmed || !message.tokens) continue
    // confirmed标记把这次bodyChars与本次usage绑定，缓存读写也计入上下文分母。
    const sample = { bodyChars: message.inputEstimate.bodyChars, inputBreakdown: message.inputEstimate.inputBreakdown,
      input: message.tokens.input + message.tokens.cache.read + message.tokens.cache.write }
    if (inputRatioSample(sample)) history.push(sample)
  }
  return Object.assign(history,
    { family: family(model.id) })
}

export function hasEncryptedInput(sample: InputSample) {
  return sample.inputBreakdown?.encrypted !== undefined
}

/** 将确认点归一为非媒体总字符数、非媒体输入 token 数和可选的密文字符数。 */
export function inputRatioSample(item: InputSample) {
  // 有限正用量和至少100字符提供稳定的密度观测，过短文本不承担模型校准。
  if (!Number.isFinite(item.input) || !Number.isFinite(item.bodyChars) || item.input <= 0 || item.bodyChars < 100) return undefined
  const media = item.inputBreakdown?.media
  const input = media ? item.input - media.tokens : item.input
  // 已知媒体预算从文本分母分离，正文只使用模型可见的占位字符。
  // 旧附件缺少media.tokens时无法完成这项分离，因此该点保留在历史中而不参与学习。
  if (input <= 0 || (!media && (item.inputBreakdown?.messages?.attachments ?? 0) > 0)) return undefined
  return { chars: Math.max(0, media ? item.bodyChars - media.rawChars + media.textChars : item.bodyChars), input,
    encrypted: item.inputBreakdown?.encrypted }
}

function calibrationSample(item: InputSample) {
  const sample = inputRatioSample(item)
  const { chars = 0, floor = 0 } = item.inputBreakdown?.encryptedFit ?? {}
  if (!sample || sample.input <= floor || sample.encrypted && !item.inputBreakdown?.encryptedFit) return undefined
  return { chars: sample.chars - (sample.encrypted ?? 0) + chars,
    input: sample.input - floor, encrypted: sample.encrypted === undefined ? undefined : chars }
}

/**
 * 从确认历史分别学习明文和密文的字符/token 密度。
 *
 * 完整分类样本求解 I = a*T + b*E，T 包含正文和可读思考，E 只计密文，a、b 为各自密度的倒数。
 * 学习结果再用最近确认点的真实输入缩放，使载荷组成变化与provider的绝对使用量同时进入估算。
 */
export function learnInputRatios(history: Iterable<InputSample>) {
  const all = { count: 0, chars: 0 }
  // fit累加二元正规方程所需的平方项和交叉项，避免逐请求重复处理正文。
  const fit = { chars: 0, tt: 0, ee: 0, te: 0, ti: 0, ei: 0 }
  let latest: ReturnType<typeof inputRatioSample>
  for (const item of history) {
    const sample = calibrationSample(item)
    if (!sample) continue
    latest ??= sample
    all.chars += sample.chars
    if (sample.encrypted !== undefined) {
      const text = sample.chars - sample.encrypted
      fit.chars += sample.chars
      fit.tt += text * text
      fit.ee += sample.encrypted * sample.encrypted
      fit.te += text * sample.encrypted
      fit.ti += text * sample.input
      fit.ei += sample.encrypted * sample.input
    }
    // 缺少 encrypted 的旧样本仍参与总量门槛和最近点选择，二元拟合只使用有密文计数的样本。
    if (++all.count >= INPUT_RATIO_HISTORY_SAMPLES) break
  }
  if (!latest || all.chars <= 500) return undefined
  // 含密文的单一比例不能校准两个分量，交由调用方选择同族样本。
  const plain = latest.encrypted ? undefined
    : { text: Math.min(8, Math.max(2, latest.chars / latest.input)), encrypted: 16 }
  const det = fit.tt * fit.ee - fit.te * fit.te
  if (latest.encrypted === undefined || fit.chars <= 500 || !(det / (fit.tt * fit.ee) >= 0.01)) return plain
  const encrypted = Math.min(1 / 2, Math.max(1 / 32, (fit.ei * fit.tt - fit.ti * fit.te) / det))
  const text = (fit.ti - fit.te * encrypted) / fit.tt
  if (text <= 0) return plain
  const ratio = { text: Math.min(8, Math.max(2, 1 / text)), encrypted: Math.min(32, Math.max(2, 1 / encrypted)) }
  // scale让拟合公式在最近bodyChars上重算的输入与该点provider usage相等。
  // 两个密度同乘 scale，保留明文与密文的相对比例，同时跟随最近的绝对使用量。
  const scale = ((latest.chars - latest.encrypted) / ratio.text + latest.encrypted / ratio.encrypted) / latest.input
  return { text: Math.min(8, Math.max(2, ratio.text * scale)), encrypted: Math.min(32, Math.max(2, ratio.encrypted * scale)) }
}

export function charsPerTokenFromHistory(history: Iterable<InputSample>) {
  // scalar 合同用于文本尾部增量，与请求估算共用学习结果。
  return learnInputRatios(history)?.text ?? CHARS_PER_TOKEN
}

function inputTokens<T extends InputSample>(text: number, encrypted: number, full: number, previous: T | undefined, increment: (previous: T) => number): number {
  const prior = previous && inputRatioSample(previous)
  // 裁剪后的载荷要重新计量；只有两个分量都延续时才保留前次非媒体确认量。
  if (previous && prior?.encrypted !== undefined && prior.encrypted <= encrypted && prior.chars - prior.encrypted <= text)
    return increment(previous)
  return full
}

function requestEstimate(...args: Parameters<typeof estimateRequest>): SessionMessage.InputEstimate {
  const { charsPerToken, inputBreakdown, ...result } = estimateRequest(...args)
  return args[2] === undefined ? result : { ...result, charsPerToken, inputBreakdown }
}

/** 在一次JSON遍历中测量实际请求，再按学习到的两类密度折算输入token。 */
function estimateRequest(
  body: unknown,
  history: Iterable<InputSample> & { first?: boolean; family?: string },
  sections?: ReadonlyArray<SystemSection>,
  ratio = learnInputRatios(history) ?? { text: history.first ? 4.5 : CHARS_PER_TOKEN, encrypted: 16 },
  previous?: InputSample & { total: number; overhead: number; tail: readonly unknown[] },
) {
  let cipherTokens = 0
  const counts = {
    encrypted: 0, encryptedFit: { chars: 0, floor: 0 },
    system: 0, instructions: 0, skills: 0, tools: 0,
    messages: { userText: 0, assistantText: 0, reasoning: 0, toolInput: 0, toolOutput: 0, attachments: 0, total: 0 },
  } satisfies SessionMessage.InputBreakdown
  const nodes = new WeakMap<object, Node>()
  // 媒体沿同一个 JSON visitor 统计；getter、toJSON 与原 provider body 仍只观察一次。
  const media = AttachmentToken.estimateAttachment({})
  // 唯一 stringify 的 visitor 同时计数，既不重跑 Schema parser，也不按子树再次序列化。
  let removedChars = 0
  const bodyChars = JSON.stringify(body, function(this: object, key: string, value: unknown) {
    const parent = nodes.get(this)
    // 对象的 undefined/function/symbol 不上 wire；数组同值是 null，必须沿 JSON 的两种规则计数。
    const absent = value === undefined || typeof value === "function" || typeof value === "symbol"
    if (absent && !Array.isArray(this)) return value
    let bucket = parent?.bucket ?? "system"
    let section = parent?.section ?? "body"
    // 子片段继承父载荷，工具结果里的附件还能细分，不能把包装字段重归用户正文。
    let role = parent?.role
    // 工具参数和JSON结果保留正文语义，其中的MIME、data或文件路径不能变成媒体预算。
    const literal = parent?.literal || key === "providerOptions" || (parent?.bucket === "toolInput" && ["input", "args", "arguments"].includes(key))
      || (parent?.bucket === "toolOutput" && ["json", "response"].includes(key))
      || (key === "value" && "type" in this && (this.type === "json" || this.type === "error-json"))
    if (parent?.section === "body") {
      // 只在请求根识别广告与历史，工具参数里同名 messages/tools 字段不能跨桶。
      if (key === "tools") { section = "tools"; bucket = "tools" }
      if (key === "messages" || key === "input" || key === "contents") { section = "messages"; bucket = "userText" }
      if (key === "system" || key === "instructions" || key === "systemInstruction") section = "system"
      if (key === "providerOptions") section = "options"
      if (section === "body") section = "options"
    }
    // SDK 的 OAuth instructions 与 native 的 system 都来自已经准备完成的正文。
    if (section === "options" && (key === "instructions" || key === "system")) section = "system"
    if (section === "messages" && !literal) {
      // Anthropic 的工具结果包在 user 消息中，角色只决定默认桶，片段身份随后覆盖它。
      if (value !== null && typeof value === "object" && "role" in value && typeof value.role === "string") {
        role = value.role
        bucket = role === "assistant" || role === "model" ? "assistantText" : role === "tool" ? "toolOutput" : "userText"
      }
      // Chat 的 system/developer 消息不再重复进入 messages.total。
      if (role === "system" || role === "developer") { section = "system"; bucket = "system" }
      if (section === "messages") {
        const type = value !== null && typeof value === "object" && "type" in value ? value.type : undefined
        // Responses 的独立 function_call 与 Chat.tool_calls 都是历史调用，不属于工具定义广告。
        if (
          ["tool-call", "tool_use", "function_call", "custom_tool_call"].includes(typeof type === "string" ? type : "") ||
          key === "tool_calls" || key === "function_call"
        ) bucket = "toolInput"
        // 返回片段按自己的身份归下一轮输入，即使外层协议角色不是 tool。
        if (
          ["tool-result", "tool_result", "function_call_output", "custom_tool_call_output"].includes(typeof type === "string" ? type : "")
        ) bucket = "toolOutput"
        // 签名或加密的 reasoning 结构也属于实际载荷，不能只计可见思考正文。
        if (["reasoning", "thinking", "redacted_thinking", "reasoning_text"].includes(typeof type === "string" ? type : "") || key === "reasoning_content") bucket = "reasoning"
        // 附件只记录实际 JSON 字符，不再次解码 base64 或套用客户端视觉 token 启发式。
        if (["image", "image_url", "input_image", "input_file", "file", "document", "media", "audio", "input_audio", "video"].includes(typeof type === "string" ? type : "") || key === "inlineData" || key === "fileData") bucket = "attachments"
        // Gemini 的调用/结果使用不同字段判别，不能因缺少共享 type 就退回正文桶。
        if (key === "functionCall" || key === "toolUse") bucket = "toolInput"
        if (key === "functionResponse" || key === "toolResult") bucket = "toolOutput"
      }
    }
    // 属性名、冒号和逗号归同一载荷；遗漏这些结构会让 JSON-heavy 输入的分类总和偏小。
    const prefix = parent ? (parent.entries++ > 0 ? 1 : 0) + (Array.isArray(this) ? 0 : stringChars(key) + 1) : 0
    // JSON 原生会拆箱 Number/String/Boolean，不能把它们误计成空对象的两个字符。
    const scalar = value instanceof String || value instanceof Number || value instanceof Boolean ? value.valueOf() : value
    const chars = absent || scalar === null ? 4 : typeof scalar === "string" ? stringChars(scalar)
      : typeof scalar === "number" ? Number.isFinite(scalar) ? String(scalar).length : 4
      : typeof scalar === "boolean" ? scalar ? 4 : 5 : 2
    // 只分离协议密文值，摘要、字段名及 JSON 包装继续使用正文密度。
    if (chars > 2 && encryptedValue(this, key, scalar, bucket, parent)) {
      const excess = chars - 2 - 4096
      counts.encrypted += chars - 2
      cipherTokens += Math.max(13, excess / ratio.encrypted)
      counts.encryptedFit.chars += excess * Number(excess > 26)
      counts.encryptedFit.floor += 13 * Number(excess <= 26)
    }
    // Buffer 在 JSON visitor 前已执行 toJSON，必须识别其原生字节形态而非再序列化。
    const bytes = value instanceof Uint8Array ? value
      : value !== null && typeof value === "object" && "type" in value && value.type === "Buffer" && "data" in value && Array.isArray(value.data)
        ? Buffer.from(value.data) : undefined
    const source = this as Record<string, unknown>
    const mime = [source.mediaType, source.mimeType, source.media_type, source.mime, parent?.mime].find((value): value is string => typeof value === "string")
    // MIME和载荷确定媒体身份；内联base64直接计量，data URL与远程引用沿用原解析。
    if (section === "messages" && !literal && mime && ["data", "image", "url", "image_url", "file_data", "bytes"].includes(key)) bucket = "attachments"
    const binary = bucket === "attachments" && bytes !== undefined && ["data", "image", "bytes"].includes(key)
    const attachment = binary
      ? AttachmentToken.estimateAttachment({ type: "media", data: Buffer.from(bytes).toString("base64"),
          mediaType: mime ?? "image/png" }, history.family)
      : bucket === "attachments" && typeof scalar === "string" && ["data", "image", "url", "image_url", "file_data", "bytes"].includes(key)
        ? AttachmentToken.estimateAttachment({ type: scalar.includes(":") || scalar.startsWith("//") ? "file" : "media", url: scalar, data: scalar,
            // Anthropic 的已校验 source 使用 media_type，不能把图片预算退成 base64 文本预算。
            mediaType: mime }, history.family) : undefined
    if (attachment?.count) {
      for (const field of ["tokens", "textChars", "count", "imageTokens", "pdfTokens", "otherTokens"] as const)
        media[field] += attachment[field]
      // 字符串外引号保留；二进制对象的实际 JSON 长度由后续子节点计入，不另做 stringify。
      if (!binary) media.rawChars += chars - 2
    }
    if (parent?.media) media.rawChars += prefix + chars
    if ((section === "system" || section === "messages" && bucket === "userText") && typeof scalar === "string" && sections) {
      // 仅匹配服务端 source 真正渲染的片段；插件删除或改写的文本不会凭本地文件重新补回。
      const spans = sections.flatMap((item) => {
        const found: Array<{ start: number; end: number; kind: SystemSection["kind"]; text: string }> = []
        // user历史仅接受明确的系统reminder归属，不能把普通用户文字认作指令或skill。
        if (!item.text || section !== "system" && item.kind !== "system") return found
        for (let start = scalar.indexOf(item.text); start >= 0; start = scalar.indexOf(item.text, start + item.text.length))
          found.push({ start, end: start + item.text.length, kind: item.kind, text: item.text })
        return found
      }).toSorted((a, b) => a.start - b.start || b.end - a.end)
      let end = 0
      let attributed = 0
      for (const span of spans) {
        // 同一 source 的重叠/重复来源只能消费一遍，system 保留分隔符与未归属默认正文。
        if (span.start < end) continue
        const size = stringChars(span.text) - 2
        counts[span.kind] += size
        attributed += size
        end = span.end
      }
      // 只转移匹配的转义后正文；原消息结构和未匹配字符仍留user桶，实际body总长不变。
      if (section === "system") counts.system += prefix + chars - attributed
      else counts.messages.userText += prefix + chars - attributed
    } else if (bucket === "system" || bucket === "instructions" || bucket === "skills" || bucket === "tools") {
      counts[bucket] += prefix + chars
    } else {
      counts.messages[bucket] += prefix + chars
    }
    // 同一对象在请求内重复引用时每次重新开始计数，WeakMap 不能成为省略第二次载荷的缓存。
    if (value !== null && typeof value === "object") nodes.set(value, { bucket, section, role, entries: 0, media: binary || parent?.media, literal,
      mime: key === "image" && "format" in value ? `image/${value.format}` : key === "document" && "format" in value ? value.format === "pdf" ? "application/pdf" : "application/octet-stream" : mime,
    })
    // 分类已使用原字符串；只缩短计量中间结果，省去正文字符再补回精确JSON长度。
    if (typeof value === "string") {
      removedChars += chars - 2
      return ""
    }
    return value
  }).length + removedChars
  // total 只求和六个消息桶，不能用 bodyChars 补残差来掩盖 system 或转义计数的遗漏。
  counts.messages.total = counts.messages.userText + counts.messages.assistantText + counts.messages.reasoning + counts.messages.toolInput + counts.messages.toolOutput + counts.messages.attachments
  // 媒体使用AttachmentToken的独立预算，包装与占位字符仍留在正文折算中。
  const text = bodyChars - media.rawChars + media.textChars - counts.encrypted
  const input = Math.max(0, Math.round(inputTokens(text, counts.encrypted,
    text / ratio.text + cipherTokens + media.tokens, previous, previous => {
      const tail = estimateRequest({ messages: previous.tail }, history, sections, ratio)
      return previous.total + tail.input + (bodyChars - counts.messages.total -
        previous.overhead - tail.bodyChars + tail.inputBreakdown.messages.total) / ratio.text
    })))
  // 不请求细分时保留原有返回形状；显式传入sections时一并交付文本密度和分类测量。
  return { input, bodyChars, confirmed: false,
    charsPerToken: ratio.text, inputBreakdown: {
      ...counts, ...(media.count > 0 ? { media } : {}),
    } }
}

function stringChars(value: string) {
  // 原生序列化直接给出 JSON 字符串长度，避免大请求里逐码点分配 matchAll 数组。
  return JSON.stringify(value).length
}

function encryptedValue(owner: object, key: string, value: unknown, bucket: Bucket, parent?: Node) {
  if (bucket !== "reasoning" || typeof value !== "string") return false
  if (key === "reasoningEncryptedContent") return true
  return key === "encrypted_content" && "type" in owner && owner.type === "reasoning" && !parent?.literal
}
