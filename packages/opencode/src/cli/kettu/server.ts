import type { OpencodeClient, Session } from "@opencode-ai/sdk/v2"
import { InstallationVersion } from "@opencode-ai/core/installation/version"
import { parseGoalSlashInput } from "@opencode-ai/tui/util/parse-goal-slash"
import { timingSafeEqual } from "node:crypto"
import { z } from "zod"
import { MessageID } from "@/session/schema"
import { Events, page, executionResult } from "./events"
import { isExecution, history, message, sessionTitle } from "./view"

// 接口版本用于客户端握手，和已安装 daemon 的版本独立。
export const adapterVersion = "2.3.2+kettu"
const strict = { throwOnError: true } as const
const viewer = { ...strict, headers: { "x-opencode-tui-message-projection": "viewer" } }
const model = z.object({ id: z.string(), providerID: z.string(), variant: z.string().optional() })
const prompt = z.object({
  text: z.string(),
  files: z.array(z.object({ uri: z.string(), name: z.string().optional() })).default([]),
})
const command = z.object({ name: z.string(), text: z.string() })
const selection = z.object({ agent: z.string().optional(), model: model.optional() })
const decision = z.object({ decision: z.enum(["once", "always", "reject"]), message: z.string().optional() })
const reply = z.object({ answer: z.record(z.string(), z.union([z.string(), z.array(z.string())])) })
const directorySchema = z.object({ directory: z.string().min(1) })
const id = z.string().regex(/^msg_[a-zA-Z0-9_]+$/)
const json = (data: unknown) => Response.json({ data })
const failure = (status: number, _tag: string, message: string) => Response.json({ _tag, message }, { status })
type Location = { directory: string; sessionID: string }
type Options = z.infer<typeof selection>
type Choice = { value: Options; model: number; agent: number }

function info(session: Session, options?: Options) {
  const { id, parentID, directory, time, agent, model, tokens, cost, revert } = session
  const title = sessionTitle(session.title)
  return { id, parentID, title, location: { directory }, time, agent, model, tokens, cost, revert, ...options }
}

function decodeCursor<T>(value: string, schema: z.ZodType<T>) {
  return schema.parse(JSON.parse(Buffer.from(value, "base64url").toString()))
}

async function list(sdk: OpencodeClient, query: URLSearchParams) {
  const cursor = query.get("cursor")
  const { directory, offset } = cursor
    ? decodeCursor(cursor, directorySchema.extend({ offset: z.number().int().nonnegative() }))
    : { directory: query.get("directory") ?? undefined, offset: 0 }
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(600)
    .parse(query.get("limit") ?? 100)
  const { data } = await sdk.session.list({ directory, roots: true, limit: offset + limit + 1 }, strict)
  const rows = data.filter((s) => !s.time.archived && !s.parentID)
  const next =
    rows.length > offset + limit
      ? Buffer.from(JSON.stringify({ directory, offset: offset + limit })).toString("base64url")
      : null
  return Response.json({ data: rows.slice(offset, offset + limit).map((s) => info(s)), cursor: { next } })
}

const cursorSchema = z.union([
  z.object({ id: z.string(), time: z.number() }),
  z.object({ id: z.string().startsWith("msg"), order: z.literal("desc"), direction: z.literal("next") }),
])

async function messages(sdk: OpencodeClient, target: Location, query: URLSearchParams, revert: Session["revert"]) {
  // 原生驱动会读尽升序分页，因此只限制首次窗口，不截断后台历史。
  const asc = query.get("order") === "asc"
  const cursor = query.get("cursor")
  const limit = asc
    ? 1200
    : z.coerce
        .number()
        .int()
        .min(1)
        .max(1200)
        .transform((n) => (cursor === null && n === 100 ? 160 : n))
        .parse(query.get("limit") ?? 120)
  const hint = cursor ? { ...decodeCursor(cursor, cursorSchema), cursor } : undefined
  const { data, response } = await page(sdk, target, limit, revert, hint)
  const last = !asc && !cursor ? data.findLast(isExecution) : undefined
  const rows: object[] = history(data)
  if (last) {
    const result = await executionResult(sdk, target, last.info)
    if (result) rows.push({ id: `idle:${last.info.id}`, type: "idle", ...result })
  }
  const next = asc ? null : response.headers.get("x-next-cursor")
  return Response.json({ data: asc ? rows : rows.reverse(), cursor: { next } })
}

async function goal(sdk: OpencodeClient, target: Location, text: string) {
  const intent = parseGoalSlashInput(`/goal ${text}`)
  const api = sdk.session
  if (!intent || intent.type === "dialog") return (await api.goal(target, strict)).data.goal
  if (intent.type === "clear") {
    await api.goal2.clear(target, strict)
    return undefined
  }
  if (intent.type === "continue")
    return (await api.goal2.set({ ...target, continueOnError: intent.continueOnError }, strict)).data.goal
  if (intent.type === "set-objective")
    return (await api.goal2.set({ ...target, objective: intent.objective }, strict)).data.goal
  if (intent.type === "start")
    return (await api.goal2.set({ ...target, objective: intent.objective, status: "active" }, strict)).data.goal
  return (await api.goal2.set({ ...target, status: intent.type === "pause" ? "paused" : "active" }, strict)).data.goal
}

async function send(sdk: OpencodeClient, target: Location, chosen: Options, body: unknown, system?: string) {
  const input = prompt.parse(body)
  const messageID = MessageID.ascending()
  const selected = chosen.model
  const files = input.files.map((file) => ({
    type: "file" as const,
    filename: file.name,
    url: file.uri,
    mime: /^data:([^;,]+)/.exec(file.uri)?.[1] ?? "text/plain",
  }))
  await sdk.session.promptAsync(
    {
      ...target,
      messageID,
      agent: chosen.agent,
      system,
      model: selected && { providerID: selected.providerID, modelID: selected.id },
      variant: selected?.variant,
      parts: [...files, ...(input.text ? [{ type: "text" as const, text: input.text }] : [])],
    },
    strict,
  )
  return json({ id: messageID })
}

async function runCommand(sdk: OpencodeClient, target: Location, chosen: Options, body: unknown) {
  const { name, text } = command.parse(body)
  if (name === "goal") {
    const current = await goal(sdk, target, text)
    const summary = current
      ? `Goal [${current.status}] ${current.objective}\nContinue on error: ${current.continueOnError ? "on" : "off"}`
      : "No active goal"
    // Kettu 将命令的直接返回和模型轮次分开展示。
    if (!text.trim()) return failure(400, "CommandExecutionError", summary)
    return json(current ?? null)
  }
  const available = await sdk.command.list({ directory: target.directory }, strict)
  if (!available.data.some((c) => c.name === name)) return failure(404, "CommandNotFoundError", name)
  const m = chosen.model
  await sdk.session.command(
    {
      ...target,
      command: name,
      arguments: text,
      agent: chosen.agent,
      model: m && `${m.providerID}/${m.id}`,
      variant: m?.variant,
    },
    strict,
  )
  return json(true)
}

function catalog(sdk: OpencodeClient, directory: string | undefined) {
  const input = { directory }
  return {
    "/api/model": async () => {
      const { data } = await sdk.config.providers(input, strict)
      return json(
        data.providers.flatMap((provider) =>
          Object.values(provider.models).map((m) => ({
            id: m.id,
            providerID: provider.id,
            name: m.name,
            family: m.family,
            limit: m.limit,
            variants: Object.keys(m.variants ?? {}).map((id) => ({ id })),
          })),
        ),
      )
    },
    "/api/model/default": async () => {
      const value = (await sdk.config.get(input, strict)).data.model
      if (!value) return json(null)
      const slash = value.indexOf("/")
      return json({ providerID: value.slice(0, slash), id: value.slice(slash + 1) })
    },
    "/api/agent": async () =>
      json(
        (await sdk.app.agents(input, strict)).data.map((a) => ({
          id: a.name,
          name: a.name,
          description: a.description,
          mode: a.mode,
          hidden: a.hidden,
        })),
      ),
    "/api/skill": async () =>
      json(
        (await sdk.app.skills(input, strict)).data.map((s) => ({
          id: s.name,
          name: s.name,
          description: s.description,
        })),
      ),
    "/api/command": async () => {
      const { data } = await sdk.command.list(input, strict)
      return json([...data.filter((c) => c.name !== "goal"), { name: "goal", description: "Manage the session goal" }])
    },
  }
}

async function answer(sdk: OpencodeClient, target: Location, requestID: string, body: unknown) {
  const { answer } = reply.parse(body)
  const pending = (await sdk.question.list(target, strict)).data.find((q) => q.id === requestID)
  if (!pending) return failure(404, "NotFoundError", "Question already resolved")
  const answers = pending.questions.map((_, i) => [answer[String(i)] ?? []].flat())
  return json((await sdk.question.reply({ ...target, requestID, answers }, strict)).data)
}

export function handler(sdk: OpencodeClient, authorization: string) {
  const choices = new Map<string, Choice>()
  let order = 0
  const instructions = new Map<string, { key: string; value: string }>()
  const api = sdk.session
  const feed = new Events(sdk)

  async function session(req: Request, url: URL, sessionID: string, resource: string, key: string) {
    // 删除客户端记录不能删除共享 daemon 的原会话和子会话。
    if (req.method === "DELETE" && !resource) {
      choices.delete(sessionID)
      instructions.delete(sessionID)
      feed.forget(sessionID)
      return json(true)
    }
    const current: Choice = choices.get(sessionID) ?? { value: {}, model: 0, agent: 0 }
    choices.set(sessionID, current)
    const write = ++order
    const used = { ...current }
    const row = (await api.get({ sessionID }, viewer)).data
    const target = { directory: row.directory, sessionID }
    feed.track(target, row.parentID, req.method === "POST" && resource === "prompt")
    if (req.method === "GET" && resource) feed.rename(row)
    const chosen = { model: row.model, agent: row.agent, ...used.value }
    const choose = async () => {
      const input = selection.parse(await req.json())
      for (const key of ["model", "agent"] as const) {
        if (input[key] === undefined || current[key] >= write) continue
        current[key] = write
        current.value = { ...current.value, [key]: input[key] }
      }
      return json(info(row, current.value))
    }
    const routes: Record<string, () => Promise<Response> | Response> = {
      "GET ": () => {
        feed.attach(target)
        return json(info(row, chosen))
      },
      "GET message": async () =>
        key
          ? json(message((await api.message({ ...target, messageID: id.parse(key) }, viewer)).data))
          : messages(sdk, target, url.searchParams, row.revert),
      // 此 daemon 直接接纳消息，没有独立的新版收件箱。
      "GET inbox": () => json([]),
      "GET form": async () => json(await feed.waiting(target, "questions")),
      "GET permission": async () => json(await feed.waiting(target, "permissions")),
      "POST permission": async () => {
        const { decision: value, message } = decision.parse(await req.json())
        const pending = (await sdk.permission.list(target, strict)).data
        if (!pending.some((p) => p.sessionID === sessionID && p.id === key))
          return failure(404, "NotFoundError", "Permission already resolved")
        return json(
          (await sdk.permission.reply({ directory: row.directory, requestID: key, reply: value, message }, strict))
            .data,
        )
      },
      "POST form": async () => answer(sdk, target, key, await req.json()),
      "DELETE form": async () => json((await sdk.question.reject({ ...target, requestID: key }, strict)).data),
      "POST model": choose,
      "POST agent": choose,
      "POST prompt": async () => {
        const body = await req.json()
        const result = await send(sdk, target, chosen, body, instructions.get(sessionID)?.value)
        if (used.model === current.model) delete current.value.model
        if (used.agent === current.agent) delete current.value.agent
        return result
      },
      "POST command": async () => runCommand(sdk, target, chosen, await req.json()),
      "POST interrupt": async () => json((await api.abort(target, strict)).data),
      "POST move": async () => {
        const destination = directorySchema.parse(await req.json())
        await sdk.experimental.controlPlane.moveSession({ sessionID, destination, moveChanges: false }, strict)
        feed.track({ sessionID, directory: destination.directory })
        return json(true)
      },
      "POST compact": async () => {
        const selected = chosen.model
        if (!selected) return failure(400, "InvalidModel", "Select a model first")
        await api.summarize(
          {
            ...target,
            modelID: selected.id,
            providerID: selected.providerID,
            variant: selected.variant,
          },
          { ...strict, headers: { Prefer: "respond-async" } },
        )
        return new Response(null, { status: 202 })
      },
      "POST fork": async () => {
        const { before } = z.object({ before: id.optional() }).parse(await req.json())
        return json(info((await api.fork({ ...target, messageID: before }, strict)).data))
      },
      "POST revert": async () => {
        if (key === "commit") return row.revert ? json(info(row)) : failure(409, "NoRevert", "No staged rewind")
        const input = z.object({ messageID: id, files: z.boolean() }).parse(await req.json())
        if (!input.files) return failure(409, "UnsupportedRevert", "This daemon reverts files together with messages")
        const reverted = (await api.revert({ ...target, messageID: input.messageID }, strict)).data
        if (!reverted.revert) return failure(404, "MessageNotFoundError", "Message not found")
        return json(info(reverted))
      },
      "DELETE revert": async () => json(info((await api.unrevert(target, strict)).data)),
    }
    const route = routes[`${req.method} ${resource}`]
    return route ? route() : failure(404, "NotFoundError", "Unsupported session action")
  }

  function entry(req: Request, sessionID: string, key: string) {
    if (req.method === "DELETE") instructions.delete(sessionID)
    if (req.method === "PUT")
      return req.json().then((body) => {
        const { value } = z.object({ value: z.string() }).parse(body)
        instructions.set(sessionID, { key, value })
        return json(true)
      })
    return json(instructions.has(sessionID) ? [instructions.get(sessionID)] : [])
  }

  async function dispatch(req: Request) {
    const url = new URL(req.url)
    const path = url.pathname
    const query = url.searchParams
    const directory = query.get("location[directory]") ?? undefined
    const routes: Record<string, () => Response | Promise<Response>> = {
      ...catalog(sdk, directory),
      "/api/info": () => Response.json({ version: adapterVersion, daemonVersion: InstallationVersion }),
      "/api/event": () => feed.response(req.signal),
      "/api/session": () => list(sdk, query),
      "/api/session/active": async () => json(await feed.active()),
    }
    if (req.method === "GET" && routes[path]) return routes[path]()
    if (req.method === "POST" && path === "/api/session") {
      const { location } = z.object({ location: directorySchema }).parse(await req.json())
      const { data } = await api.create(location, strict)
      feed.track({ directory: data.directory, sessionID: data.id })
      return json(info(data))
    }
    const item = /^\/api\/experimental\/session\/(ses_\w+)\/instructions\/entries(?:\/([^/]+))?$/.exec(path)
    if (item) return entry(req, item[1], item[2])
    const match = /^\/api\/session\/(ses_\w+)(?:\/(\w+)(?:\/([\w-]+)(?:\/reply)?)?)?$/.exec(path)
    if (!match) return failure(404, "NotFoundError", "Unsupported server operation")
    return session(req, url, match[1], match[2] ?? "", match[3])
  }

  const expected = Buffer.from(authorization)
  return async (req: Request) => {
    const given = Buffer.from(req.headers.get("authorization") ?? "")
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
      return new Response(null, { status: 401 })
    return dispatch(req)
  }
}

const sdkFailure = z.object({
  status: z.number().int().min(400).max(599),
  body: z.object({ name: z.string().optional() }),
})

export function errorResponse(error: unknown) {
  if (error instanceof z.ZodError || error instanceof SyntaxError) return failure(400, "InvalidRequest", error.message)
  if (!(error instanceof Error)) return failure(500, "ServerError", "OpenCode request failed")
  const { data } = sdkFailure.safeParse(error.cause)
  if (data) return failure(data.status, data.body.name ?? "RequestError", error.message)
  return failure(500, "ServerError", error.message)
}
