import { isRecord } from "./util/record"

// 整轮从 WAV 完成后计时，上传和锁等待也消耗同一份预算。
export const VOICE_TRANSCRIBE_TIMEOUT_MS = 120_000
// voice 提示标签(footer "alt+v voice")的显示宽度阈值：promptWidth 超过该值才显示。
// 比usage分拆阈值(>90)更晚出现，确保窄终端优先保留usage/commands等更高频信息。
export const VOICE_HINT_MIN_PROMPT_WIDTH = 120

export async function submitVoice(file: string, signal: AbortSignal, sdk: {
  url: string; directory?: string; fetch: (input: string | URL, init?: RequestInit) => Promise<Response>
}): Promise<string> {
  signal.throwIfAborted()
  // standalone + native addon 的 Bun.file 正文释放会触发运行时崩溃；先取得独立字节所有权保护上传完成点。
  const bytes = await Bun.file(file).arrayBuffer()
  // 文件读取本身不可中断，但读取完成后的取消必须阻止请求进入认证传输。
  signal.throwIfAborted()
  // 每次提交读取当前连接，重连后的端口与 attach 认证沿 SDK 一起生效。
  const url = new URL("/tui/voice/transcribe", sdk.url)
  if (sdk.directory) url.searchParams.set("directory", sdk.directory)
  const response = await sdk.fetch(url, { method: "POST", headers: { "content-type": "audio/wav" }, body: bytes, signal })
  // 响应正文仍归本轮信号；取消优先于响应解析和文字交付。
  const body: unknown = await response.json().catch(() => undefined)
  signal.throwIfAborted()
  if (!response.ok) throw new Error(isRecord(body) && typeof body.message === "string" ? body.message : `Voice request returned HTTP ${response.status}`)
  // 只接收文字，凭据始终停留在共享后端的响应处理和配置中。
  if (!isRecord(body) || typeof body.text !== "string") throw new Error("Voice response must contain text")
  return body.text
}

export type VoiceInputStatus =
  | { type: "idle" }
  | { type: "starting" }
  | { type: "recording"; startedAt: number }
  | { type: "reconnecting" }
  | { type: "stopping" }
  | { type: "transcribing" }
  | { type: "retry" }

export type VoiceRecorderHandle = {
  file: string
  stop: () => Promise<void>
  abort: () => Promise<void>
}

export function createVoiceInputController(input: {
  startRecorder: (onReconnect: (waiting: boolean, recordedMs: number) => void) => Promise<VoiceRecorderHandle>
  // signal 让外部 controller 可以中断长时间挂起的转写（如空音频导致浏览器 hang）。
  transcribe: (file: string, signal: AbortSignal) => Promise<string>
  insertText: (text: string) => void
  onStatus?: (status: VoiceInputStatus) => void
  onError?: (message: string) => void
  now?: () => number
}) {
  let status: VoiceInputStatus = { type: "idle" }
  let recorder: VoiceRecorderHandle | undefined
  let generation = 0
  // 持有当前转写的 AbortController，让 toggle/abort 能中断卡死的外部转写器进程。
  let transcribeAbort: AbortController | undefined

  const setStatus = (next: VoiceInputStatus) => {
    status = next
    // 状态只通过 onStatus 向 Prompt 暴露，controller 内部不直接操作 TUI renderable。
    input.onStatus?.(next)
  }

  const finish = async (active: VoiceRecorderHandle, current: number) => {
    try {
      await active.abort()
    } catch {
      console.warn("Voice recording cleanup failed")
    }
    if (generation !== current) return
    recorder = undefined
    setStatus({ type: "idle" })
  }

  const request = async (file: string) => {
    transcribeAbort = new AbortController()
    const signal = AbortSignal.any([transcribeAbort.signal, AbortSignal.timeout(VOICE_TRANSCRIBE_TIMEOUT_MS)])
    setStatus({ type: "transcribing" })
    const text = await input.transcribe(file, signal).catch((error) => {
      signal.throwIfAborted()
      throw error
    })
    signal.throwIfAborted()
    return text
  }

  const report = (error: unknown) => {
    if (error instanceof Error && error.name === "TimeoutError") {
      input.onError?.("语音转录超时（120 秒）")
      return
    }
    input.onError?.(error instanceof Error ? error.message : String(error))
  }

  const submit = async (active: VoiceRecorderHandle) => {
    const current = generation
    let keep = false
    try {
      if (status.type !== "retry") {
        setStatus({ type: "stopping" })
        await active.stop()
        if (generation !== current) return
      }
      const text = await request(active.file)
      if (generation !== current) return
      transcribeAbort = undefined
      if (text.trim()) input.insertText(text)
    } catch (error) {
      if (generation !== current) return
      // 只有提交失败才保留已写完的 WAV；保存和插入错误都不能重新发送。
      if (transcribeAbort) {
        transcribeAbort = undefined
        keep = true
        setStatus({ type: "retry" })
      }
      report(error)
    } finally {
      if (!keep) await finish(active, current)
    }
  }

  // 先解除本轮共享引用，再等待清理；stop/上传中的局部句柄由原调用 finally 收尾。
  // generation 使迟到结果自然退出，避免旧取消清空已经开始的新录音。
  const cancel = async () => {
    const current = ++generation
    const active = recorder
    const closeHere = status.type === "recording" || status.type === "reconnecting" || status.type === "retry"
    const abort = transcribeAbort
    recorder = undefined
    transcribeAbort = undefined
    setStatus({ type: closeHere ? "stopping" : "idle" })
    abort?.abort()
    try {
      if (closeHere) await active?.abort()
    } finally {
      if (generation === current) setStatus({ type: "idle" })
    }
  }

  return {
    status: () => status,
    abort: cancel,
    retry: async () => {
      if (status.type === "retry" && recorder) await submit(recorder)
    },
    toggle: async () => {
      if (status.type === "recording" || status.type === "reconnecting") {
        if (recorder) await submit(recorder)
        return
      }
      // transcribing 表示转写正在运行（可能 hang）；用户再次按快捷键时直接取消，让 TUI 恢复可操作。
      // 不调 onError：用户主动取消不是错误，不应弹出 error toast。
      if (status.type === "transcribing") {
        await cancel()
        return
      }
      if (status.type !== "idle") return

      const startGeneration = ++generation
      try {
        setStatus({ type: "starting" })
        let capture: VoiceInputStatus | undefined
        const started = await input.startRecorder((waiting, recordedMs) => {
          if (startGeneration !== generation) return
          capture = waiting
            ? { type: "reconnecting" }
            : { type: "recording", startedAt: (input.now?.() ?? Date.now()) - recordedMs }
          if (status.type === "recording" || status.type === "reconnecting") setStatus(capture)
        })
        const stillStarting = (status as VoiceInputStatus).type === "starting"
        if (startGeneration !== generation || !stillStarting) {
          // 启动期间用户可能已 abort 或切换上下文；迟到的 recorder 不能接管 UI，只能释放自己的 native/临时文件资源。
          await started.abort().catch(() => {})
          return
        }
        recorder = started
        setStatus(capture ?? { type: "recording", startedAt: input.now?.() ?? Date.now() })
      } catch (error) {
        if (startGeneration !== generation) return
        setStatus({ type: "idle" })
        input.onError?.(error instanceof Error ? error.message : String(error))
      }
    },
  }
}

// 语音后端由 daemon 统一选择；footer 只根据可用宽度展示快捷键。
export function voiceHintVisible(promptWidth: number): boolean {
  return promptWidth > VOICE_HINT_MIN_PROMPT_WIDTH
}

export function voiceInputStatusText(status: VoiceInputStatus, shortcut: string, now = Date.now(), options: { compact?: boolean } = {}) {
  // 这些文案直接显示在 footer；compact 是主 Prompt / DialogPrompt / QuestionPrompt 的统一 short profile。
  // #491/#505：默认长文案保留作兼容 profile，避免未来非 UI consumer 被静默改写。
  if (status.type === "starting") return options.compact ? "Starting..." : "Starting voice..."
  // recording 必须显示停止快捷键，用户不需要记住开始录音时按了哪个绑定。
  if (status.type === "recording") return `${options.compact ? "Rec" : "Recording"} ${formatClock(now - status.startedAt)} · ${shortcut} stop`
  // #491：compact 的 Rec 前缀省出 6 列给录音时钟，兜底快捷键提示仍不可省略。
  if (status.type === "reconnecting") return `Reconnecting... · ${shortcut} stop`
  if (status.type === "stopping") return options.compact ? "Saving..." : "Saving voice..."
  // #491：transcribing 压缩文案预示即将注入，完整文案保留在 dialog/question 等宽裕场景。
  if (status.type === "transcribing") return options.compact ? "Transcribing..." : "Transcribing voice..."
  return ""
}

function formatClock(ms: number) {
  // 计时只向下取整，避免录音开始瞬间出现负数或跳秒。
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`
}

export * as PromptVoiceInput from "./prompt-voice-input"
