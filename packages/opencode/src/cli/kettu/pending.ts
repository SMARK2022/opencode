import type { PermissionRequest, QuestionRequest } from "@opencode-ai/sdk/v2"
import { callID, form, permission } from "./view"

export type Kind = "questions" | "permissions"
export type Emit = (type: string, data: object) => void

export class Pending {
  readonly tools = new Map<string, { status: string; description?: unknown }>()
  readonly questions = new Map<string, string | undefined>()
  readonly permissions = new Map<string, string | undefined>()
  // SSE 写出不等于客户端消费；关闭身份保留到解绑，供换流补撤回。
  readonly closed = { questions: new Set<string>(), permissions: new Set<string>() }

  constructor(readonly sessionID: string) {}

  show(request: PermissionRequest | QuestionRequest, emit: Emit, refresh = false) {
    const kind = "questions" in request ? "questions" : "permissions"
    if (this.expired(request)) this.resolve(kind, request.id)
    if (this.closed[kind].has(request.id)) return
    if (this[kind].has(request.id)) {
      if (!refresh) return
      this.cancel(kind, request.id, emit)
    }
    this[kind].set(request.id, request.tool && callID(request.tool))
    if ("questions" in request) emit("form.created", { form: form(request) })
    else emit("permission.asked", permission(request))
  }

  expired(request: PermissionRequest | QuestionRequest) {
    if (!request.tool) return false
    const status = this.tools.get(callID(request.tool))?.status
    return status === "completed" || status === "error"
  }

  resolve(kind: Kind, id: string) {
    this[kind].delete(id)
    this.closed[kind].add(id)
  }

  cancel(kind: Kind, id: string, emit: Emit) {
    const sessionID = this.sessionID
    if (kind === "questions") emit("form.cancelled", { sessionID, id })
    else emit("permission.replied", { sessionID, requestID: id, reply: "cancelled" })
  }

  replay(emit: Emit) {
    for (const kind of ["questions", "permissions"] as const) {
      for (const id of this.closed[kind]) this.cancel(kind, id, emit)
    }
  }

  withdraw(kind: Kind, id: string, emit: Emit) {
    if (!this[kind].has(id)) return
    this.resolve(kind, id)
    this.cancel(kind, id, emit)
  }

  snapshot(kind: Kind, items: (PermissionRequest | QuestionRequest)[], before: Set<string>, emit: Emit) {
    this.reconcile(kind, items, before, emit)
    for (const item of items) this.show(item, emit, before.has(item.id))
  }

  reconcile(kind: Kind, items: { id: string }[], before: Set<string>, emit: Emit) {
    const present = new Set(items.map((item) => item.id))
    for (const id of before) if (!present.has(id)) this.withdraw(kind, id, emit)
  }

  resetLiveTools() {
    // 重放未完成工具的输入，保留终态用于过滤迟到待办。
    for (const [id, state] of this.tools) {
      if (state.status === "running" || state.status === "streaming") this.tools.delete(id)
    }
  }

  clear(emit: Emit) {
    for (const kind of ["questions", "permissions"] as const) {
      for (const id of this[kind].keys()) this.withdraw(kind, id, emit)
    }
    this.tools.clear()
  }

  end(tool: string, emit: Emit) {
    for (const kind of ["questions", "permissions"] as const) {
      for (const [id, source] of this[kind]) {
        if (source === tool) this.withdraw(kind, id, emit)
      }
    }
  }
}
