import type { PermissionRequest, QuestionRequest } from "@opencode-ai/sdk/v2"
import { callID, form, permission } from "./view"

export type Kind = "questions" | "permissions"
export type Emit = (type: string, data: object) => void
type Request = PermissionRequest | QuestionRequest
type Tools = ReadonlyMap<string, { status?: string }>
type Wait = { id: string; tool?: string }

export class Pending {
  readonly questions = new Set<Wait>()
  readonly permissions = new Set<Wait>()

  constructor(readonly sessionID: string) {}

  show(request: Request, emit: Emit) {
    const kind = "questions" in request ? "questions" : "permissions"
    const { id, tool } = request
    if (this[kind].values().some((item) => item.id === id)) return
    this[kind].add({ id, tool: tool && callID(tool) })
    if ("questions" in request) emit("form.created", { form: form(request) })
    else emit("permission.asked", permission(request))
  }

  resolve(kind: Kind, id: string) {
    const item = this[kind].values().find((req) => req.id === id)
    if (item) this[kind].delete(item)
  }

  cancel(kind: Kind, item: Wait, emit: Emit) {
    this[kind].delete(item)
    const id = item.id
    const sessionID = this.sessionID
    if (kind === "questions") emit("form.cancelled", { sessionID, id })
    else emit("permission.replied", { sessionID, requestID: id, reply: "cancelled" })
  }

  snapshot(kind: Kind, items: Request[], emit: Emit, changed: Set<string>, tools: Tools) {
    const present = new Set(items.map((item) => item.id))
    for (const item of this[kind]) {
      if (present.has(item.id) || changed.has(item.id)) continue
      this.cancel(kind, item, emit)
    }
    for (const item of items) {
      if (changed.has(item.id)) continue
      const status = item.tool && tools.get(callID(item.tool))?.status
      if (status !== "completed") this.show(item, emit)
    }
  }

  clear(emit: Emit, tool?: string) {
    for (const kind of ["questions", "permissions"] as const) {
      for (const item of this[kind]) {
        if (!tool || item.tool === tool) this.cancel(kind, item, emit)
      }
    }
  }
}
