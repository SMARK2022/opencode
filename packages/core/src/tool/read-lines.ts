export * as ReadLines from "./read-lines"

import { createReadStream } from "fs"

// 256 KiB 足以让常见小尾部保留精确 total，同时把多 MB 头读的重复 I/O 固定在较低上界。
export const AUXILIARY_SCAN_BYTES = 256 * 1024
// 读取按 16 KiB chunk 进行，因此物理上界允许最后一个已请求 chunk 越过逻辑额度。
export const AUXILIARY_READ_AHEAD_BYTES = 16 * 1024
const MAX_CONTENT_BYTES = 16 * 1024
// 辅助行仍受共享扫描上限约束，但预算内长声明不能被固定短前缀丢弃。
const MAX_AUXILIARY_LINE_CHARS = AUXILIARY_SCAN_BYTES

// 同一次 read execute 的 page accounting 与 outline 共用此对象，任何消费者都不能重置额度。
export type AuxiliaryBudget = {
  remaining: number
}

// 物理字节统计只服务于内部回归测试，不进入 Tool metadata、消息 schema 或持久化数据。
export type ReadPage = {
  raw: string[]
  count: number
  totalExact: boolean
  cut: boolean
  more: boolean
  offset: number
  physicalBytesRead: number
  postWindowBytes: number
}

type ReadTextPageOptions = {
  limit: number
  offset: number
  budget?: AuxiliaryBudget
  signal?: AbortSignal
  // Native 只验证实际内容窗口；辅助计数不得因页外坏字节推翻已交付正文。
  strictUtf8?: boolean
  ignoreBOM?: boolean
  onContentChunk?: (bytes: Uint8Array) => void
  // outline 从首字节起就是辅助消费者，因此它的全部输入都计入共享额度。
  auxiliaryFromStart?: boolean
  // outline 只消费 callback，不复制扫描文本到 raw，避免第二份 3000 行缓冲。
  captureRaw?: boolean
  // page 使用固定 16 KiB；outline 传 Infinity 仅关闭返回窗口限制，仍受共享物理预算约束。
  contentBytesLimit?: number
  firstLineAdmitsBytes?: (utf8Bytes: number) => boolean
  onLine?: (line: string, lineNumber: number) => boolean | void
}

export function createAuxiliaryBudget(): AuxiliaryBudget {
  return { remaining: AUXILIARY_SCAN_BYTES }
}

export function createTextPageParser(opts: ReadTextPageOptions) {
  const budget = opts.budget ?? createAuxiliaryBudget()
  const { firstLineAdmitsBytes = () => false } = opts
  const captureRaw = opts.captureRaw ?? true
  const contentBytesLimit = opts.contentBytesLimit ?? MAX_CONTENT_BYTES
  const auxiliaryFromStart = opts.auxiliaryFromStart ?? false
  // 流式 decoder 保留跨 chunk 的 UTF-8 状态，不能按独立 Buffer 逐块解码。
  const decoder = new TextDecoder("utf-8", { fatal: opts.strictUtf8, ignoreBOM: opts.ignoreBOM ?? true })
  const auxiliaryDecoder = new TextDecoder("utf-8")
  const raw: string[] = []
  const start = opts.offset - 1
  let lineText = ""
  // 该计数按 Unicode code point 增量维护，必须与 Buffer.byteLength 的 UTF-8 结果一致。
  let lineEncodedBytes = 0
  // offset 前不保存 lineText，另用此位保证末尾未终止前缀行仍能在 EOF 时计数。
  let lineHasContent = false
  let contentBytes = 0
  let count = 0
  let returnedLines = 0
  let cut = false
  let more = false
  // content 模式负责可返回窗口；auxiliary 模式只改进 total 下界，绝不追加 raw。
  let mode: "content" | "auxiliary" = auxiliaryFromStart ? "auxiliary" : "content"
  // CR 必须延迟到看见下一字符后定性，才能同时兼容 CRLF 与孤立 CR。
  let pendingCR = false
  // 辅助边界可能截在未终止行中；该标记保证这条可观察行恰好计数一次。
  let auxiliaryLineObserved = false
  // 额度在 chunk 内耗尽时仍处理已读取 chunk，但不会请求普通后续 chunk。
  let stopAfterChunk = false
  // 唯一例外是边界恰好落在 CR 后：允许一个 chunk 判断后续是否为 LF。
  let resolveCRReadAhead = false
  let stopped = false
  let totalExact = false
  let physicalBytesRead = 0
  let postWindowBytes = 0
  let firstLineBeyondWindow = false
  const fitsContent = (bytes: number) => bytes <= contentBytesLimit ||
    (returnedLines === 0 && firstLineAdmitsBytes(bytes))

  const markAuxiliaryLine = () => {
    // total 在早停时是下界；看到一条未返回行的首字符就足以将下界推进一行。
    if (auxiliaryLineObserved) return
    auxiliaryLineObserved = true
    count += 1
  }

  const inAuxiliary = () => mode === "auxiliary"

  const chargeChunk = (size: number) => {
    // chunk 可能横跨窗口边界，整块扣费是保守上界，确保实际读取不会逃逸共享预算。
    postWindowBytes += size
    budget.remaining = Math.max(0, budget.remaining - size)
    if (budget.remaining === 0) stopAfterChunk = true
  }

  const enterAuxiliary = (size: number, lineAlreadyCounted = false) => {
    if (mode === "auxiliary") return
    mode = "auxiliary"
    // more 描述返回内容仍不完整；后续即使在额度内到达 EOF，也必须保持为 true。
    more = true
    auxiliaryLineObserved = lineAlreadyCounted
    markAuxiliaryLine()
    chargeChunk(size)
  }

  const resetLine = () => {
    lineText = ""
    lineEncodedBytes = 0
    lineHasContent = false
    auxiliaryLineObserved = false
  }

  const finishLine = (chunkSize = 0) => {
    if (mode === "auxiliary") {
      // 空行只有分隔符没有正文，仍需在完成分隔符时建立一条行下界。
      markAuxiliaryLine()
      const callbackResult = opts.onLine?.(lineText, count)
      if (callbackResult === true) {
        more = true
        stopped = true
      }
      resetLine()
      return
    }

    count += 1
    const lineNumber = count
    // offset 之前是请求必需的前缀，不消耗返回内容预算，也不属于 post-window 预算。
    if (lineNumber <= start) {
      resetLine()
      return
    }

    const separatorBytes = returnedLines > 0 ? 1 : 0
    const candidateBytes = lineEncodedBytes
    // 行数窗口已满时，当前完整行只用于证明仍有内容，不能进入 raw。
    if (returnedLines >= opts.limit) {
      enterAuxiliary(chunkSize, true)
      resetLine()
      return
    }

    // 16 KiB 按最终 join 语义累计：后续行还要计一个换行分隔字节。
    if (!fitsContent(contentBytes + separatorBytes + candidateBytes)) {
      cut = true
      enterAuxiliary(chunkSize, true)
      resetLine()
      return
    }

    if (captureRaw) raw.push(lineText)
    returnedLines += 1
    contentBytes += separatorBytes + candidateBytes
    const callbackResult = opts.onLine?.(lineText, lineNumber)
    if (callbackResult === true) {
      more = true
      stopped = true
    }
    resetLine()
  }

  const enterAuxiliaryIfWindowFilled = (chunkSize: number, characterBytes: number) => {
    if (mode === "auxiliary") return
    if (returnedLines >= opts.limit) {
      enterAuxiliary(chunkSize)
      return
    }
    if (Number.isFinite(contentBytesLimit) && count + 1 > start) {
      // 增量字节数避免每个字符重复编码整行，否则超长行会退化为平方复杂度。
      const candidateBytes = lineEncodedBytes + characterBytes
      const separatorBytes = returnedLines > 0 ? 1 : 0
      const bytes = contentBytes + separatorBytes + candidateBytes
      if (bytes <= contentBytesLimit) return
      if (fitsContent(bytes)) {
        firstLineBeyondWindow = true
      } else {
        cut = true
        enterAuxiliary(chunkSize)
      }
    }
  }

  const appendCharacter = (character: string, characterBytes: number, chunkSize: number) => {
    lineHasContent = true
    // offset 前只需要行边界和计数，保留正文既无输出价值，也会放大高 offset 的 CPU 与内存成本。
    if (mode === "content" && count + 1 <= start) return
    enterAuxiliaryIfWindowFilled(chunkSize, characterBytes)
    if (mode === "auxiliary") {
      markAuxiliaryLine()
      // 只有 outline 回调需要辅助正文；page 计数不为未返回行继续积累文本。
      if (opts.onLine && lineText.length < MAX_AUXILIARY_LINE_CHARS) lineText += character
      return
    }
    lineText += character
    lineEncodedBytes += characterBytes
  }

  const processText = (text: string, chunkSize: number) => {
    let index = 0
    while (index < text.length && !stopped) {
      // 四字节 UTF-8 字符在 JS 中是 surrogate pair；拆成两个 code unit 会错误累计为 6 字节。
      const code = text.charCodeAt(index)
      const pair =
        code >= 0xd800 &&
        code <= 0xdbff &&
        index + 1 < text.length &&
        text.charCodeAt(index + 1) >= 0xdc00 &&
        text.charCodeAt(index + 1) <= 0xdfff
      const character = pair ? text.slice(index, index + 2) : text[index]!
      const characterBytes = code <= 0x7f ? 1 : code <= 0x7ff ? 2 : pair ? 4 : 3

      if (auxiliaryFromStart && count >= opts.limit && !auxiliaryLineObserved) {
        // outline 的 3000 行上限在观察到下一行时才置 truncated，文件恰好结束则保持完整。
        more = true
        markAuxiliaryLine()
        stopped = true
        break
      }

      if (pendingCR) {
        pendingCR = false
        if (character === "\n") {
          // CRLF 是一个逻辑分隔符，消费 LF 后不能再产生空行。
          finishLine(chunkSize)
          index += character.length
          continue
        }
        // 非 LF 证明前一个 CR 是孤立分隔符；当前字符留给下一轮重新处理。
        finishLine(chunkSize)
        continue
      }

      if (character === "\r") {
        // chunk 末尾 CR 的归属未知，保留状态到下一 chunk 或物理 EOF。
        pendingCR = true
        if (mode === "auxiliary") markAuxiliaryLine()
        index += character.length
        continue
      }

      if (character === "\n") {
        finishLine(chunkSize)
        index += character.length
        continue
      }

      appendCharacter(character, characterBytes, chunkSize)
      index += character.length
    }
  }

  const skipPrefix = (chunk: Uint8Array) => {
    const bytes = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)
    const separator = (byte: number, from: number) => {
      const found = bytes.indexOf(byte, from)
      return found < 0 ? bytes.length : found
    }
    let index = 0
    if (pendingCR) {
      pendingCR = false
      if (bytes[0] === 10) index++
      finishLine()
    }

    let lf = separator(10, index)
    let cr = separator(13, index)
    while (count + 1 <= start) {
      const next = Math.min(lf, cr)
      if (next === bytes.length) {
        lineHasContent ||= index < next
        return next
      }
      index = next + 1
      if (next === cr) {
        if (index === bytes.length) {
          pendingCR = true
          return index
        }
        if (index === lf) lf = separator(10, ++index)
        cr = separator(13, index)
      } else {
        lf = separator(10, index)
      }
      finishLine()
    }
    return index
  }

  const processPermissiveChunk = (chunk: Uint8Array) => {
    // 跳过前缀仍须保留正文开头的 BOM，只有文件头才允许剥离。
    const skipping =
      mode === "content" && count + 1 <= start && opts.ignoreBOM !== false
    const from = skipping && chunk.length ? skipPrefix(chunk) : 0
    if (from === chunk.length) return
    const bytes = from ? chunk.subarray(from) : chunk
    processText(decoder.decode(bytes, { stream: true }), chunk.byteLength)
  }

  const processChunk = (chunk: Uint8Array) => {
    if (!opts.strictUtf8) return processPermissiveChunk(chunk)
    let from = 0
    while (from < chunk.length && !stopped) {
      let end = from
      while (end < chunk.length && chunk[end] !== 10 && chunk[end] !== 13) end++
      if (end < chunk.length) end++
      const bytes = chunk.subarray(from, end)
      if (pendingCR && bytes[0] !== 10) {
        pendingCR = false
        finishLine(chunk.byteLength)
      }
      // 按物理行分段校验，使 one\n 后的坏字节不属于已经完成的单行窗口。
      if (mode === "content" && returnedLines >= opts.limit && !pendingCR) enterAuxiliary(chunk.byteLength)
      if (mode === "content") opts.onContentChunk?.(bytes)
      processText((mode === "content" ? decoder : auxiliaryDecoder).decode(bytes, { stream: true }), chunk.byteLength)
      from = end
    }
  }

  const settleFirstLineChunk = (size: number) => {
    if (!inAuxiliary() && firstLineBeyondWindow) {
      chargeChunk(size)
      if (stopAfterChunk) {
        cut = returnedLines === 0
        enterAuxiliary(0, !cut)
      }
      if (returnedLines > 0) firstLineBeyondWindow = false
    }
  }

  if (mode === "auxiliary" && budget.remaining === 0) stopped = true
  return {
    get done() { return stopped || stopAfterChunk },
    push(chunk: Uint8Array) {
      if (stopped || stopAfterChunk) return
      physicalBytesRead += chunk.byteLength
      if (resolveCRReadAhead) {
        postWindowBytes += chunk.byteLength
        const text = auxiliaryDecoder.decode(chunk, { stream: true })
        pendingCR = false
        finishLine()
        if (text.length > (text.startsWith("\n") ? 1 : 0)) markAuxiliaryLine()
        stopped = true
        return
      }
      if (mode === "auxiliary") chargeChunk(chunk.byteLength)
      processChunk(chunk)
      settleFirstLineChunk(chunk.byteLength)
      if (stopAfterChunk && pendingCR) {
        resolveCRReadAhead = true
        stopAfterChunk = false
      }
    },
    finish(): ReadPage {
      if (!stopped && !stopAfterChunk && !resolveCRReadAhead) {
        // 仅真实 EOF 刷 decoder；辅助早停不能恢复成精确总行数。
        totalExact = true
        processText((opts.strictUtf8 && mode === "auxiliary" ? auxiliaryDecoder : decoder).decode(), 0)
        if (pendingCR) {
          pendingCR = false
          finishLine()
        } else if (lineHasContent || auxiliaryLineObserved) {
          finishLine()
        }
      }
      if (mode === "auxiliary" && (budget.remaining === 0 || stopAfterChunk || stopped)) more = true
      return { raw, count, totalExact, cut, more, offset: opts.offset, physicalBytesRead, postWindowBytes }
    },
  }
}

export async function readTextPage(filepath: string, opts: ReadTextPageOptions): Promise<ReadPage> {
  const parser = createTextPageParser(opts)
  if (parser.done) return parser.finish()
  const stream = createReadStream(filepath, { highWaterMark: AUXILIARY_READ_AHEAD_BYTES, signal: opts.signal })
  try {
    for await (const chunk of stream) {
      parser.push(chunk)
      if (parser.done) break
    }
    return parser.finish()
  } finally {
    stream.destroy()
  }
}
