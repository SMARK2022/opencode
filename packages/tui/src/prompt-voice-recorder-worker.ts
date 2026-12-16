import { createRequire } from "module"

// #558：native PvRecorder 的同步生命周期（init/start/read/stop/delete）全部由本 Worker 持有——
// TUI 主线程只消费消息序，渲染/输入阻塞不再导致 native circular buffer 溢出丢尾。
type NativePvRecorder = {
  init(frameLength: number, deviceIndex: number, bufferedFrames: number): { status: number; handle: bigint }
  read(handle: bigint, frame: Int16Array): number
  start(handle: bigint): number
  stop(handle: bigint): number
  delete(handle: bigint): void
}

  // #558：start 命令携带 native 路径与共享原子位——资源所有权在 postMessage 时移交。
type StartCommand = {
  type: "start"
  native: string
  frameLength: number
  bufferedFrames: number
  control: SharedArrayBuffer
}
// #558：probe 是 compiled 冒烟专用——只验证入口可启动，不加载 native。
type Command = StartCommand | { type: "probe" }

self.onmessage = ({ data }: MessageEvent<Command>) => {
  if (data.type === "probe") {
    // 只确认 compiled bunfs entrypoint 可启动，不加载 native 或伪造录音成功。
    self.postMessage({ type: "probe" })
    self.close()
    return
  }
  record(data)
}

function record(command: StartCommand) {
  const control = new Int32Array(command.control)
  const stopped = () => Atomics.load(control, 0) !== 0
  let ready = false
  let delay = 0

  function read(recorder: NativePvRecorder, handle: bigint) {
    while (!stopped()) {
      const frame = new Int16Array(command.frameLength)
      const status = recorder.read(handle, frame)
      // 同步读取期间发出的停止优先于设备失效，末帧不越过停止边界。
      if (stopped()) return
      if (status === 3 || status === 7) return
      if (status !== 0) throw new Error(`PvRecorder read failed with status ${status}`)
      delay = 0
      self.postMessage({ type: "frame", frame }, [frame.buffer])
    }
  }

  // 只有已启动过的录音才等待默认输入恢复。打开设备时 4、8 分别表示后端和运行时错误。
  function available(stage: string, status: number) {
    if (status === 0) return true
    if (ready && (status === 4 || status === 8)) return false
    throw new Error(`PvRecorder ${stage} failed with status ${status}`)
  }

  function capture(recorder: NativePvRecorder) {
    const device = recorder.init(command.frameLength, -1, command.bufferedFrames)
    if (!available("initialize", device.status)) return
    let started = false
    try {
      if (stopped()) return
      started = available("start", recorder.start(device.handle))
      if (!started) return
      if (!ready) self.postMessage({ type: "started" })
      ready = true
      read(recorder, device.handle)
    } finally {
      if (started) release(recorder, device.handle, "stop")
      release(recorder, device.handle, "delete")
    }
  }

  let recorder: NativePvRecorder | undefined
  async function next() {
    try {
      if (!stopped()) {
        const native: NativePvRecorder = recorder ?? createRequire(import.meta.url)(command.native)
        recorder = native
        capture(native)
      }
      if (stopped()) {
        self.postMessage({ type: "stopped" })
        self.close()
        return
      }
      if (!delay) self.postMessage({ type: "reconnecting" })
      await Atomics.waitAsync(control, 0, 0, delay).value
      delay = Math.min(delay ? delay * 2 : 250, 2_000)
      void next()
    } catch (error) {
      self.postMessage({ type: "error", message: error instanceof Error ? error.message : String(error) })
      self.close()
    }
  }
  void next()
}

function release(recorder: NativePvRecorder, handle: bigint, action: "stop" | "delete") {
  try {
    recorder[action](handle)
  } catch {
    console.warn(`PvRecorder ${action} failed during cleanup`)
  }
}
