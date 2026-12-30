import { Context, Effect, Exit, Fiber, FiberSet, Option, Scope } from "effect"
import { SessionActivity } from "@/session/activity"
import type { SessionV1 } from "@opencode-ai/core/v1/session"
import type { SessionID } from "@/session/schema"
import type { Session } from "@/session/session"
import type { TaskPromptOps } from "@/tool/task"
import { escapeHtml } from "@/util/html"
import { BackgroundJob } from "./job"

export const render = (attributes: string, body: string) =>
  `<background-result ${attributes}>\n${body}\n</background-result>`

type Status = Exclude<BackgroundJob.Status, "running">

export const caller = (job: BackgroundJob.Info) =>
  job.type === "shell" ? job.metadata?.sessionId : job.metadata?.parentSessionId

export const subagent = Effect.fnUntraced(function* (
  jobs: BackgroundJob.Interface, id: SessionID, description: string, status: Status, text: string,
) {
  const running = (yield* jobs.list())
    .filter((job) => job.status === "running" && caller(job) === id)
    .map((job) => `- ${job.type} (${job.id}): ${job.title}`)
  const state = status === "completed" && running.length ? "running" : status
  const body = status === "cancelled" ? text : [
    `Background task ${status === "completed" ? "completed" : "failed"}: ${description}`,
    text,
    ...(running.length ? ["", "Background work still running:", ...running] : []),
  ].join("\n")
  return {
    type: "text" as const, synthetic: true,
    text: render(`kind="subagent" sessionID="${id}" state="${state}" description="${escapeHtml(description)}"`, body),
    metadata: { source: "subagent", childID: id, state: status },
  }
})

export const text = Effect.fnUntraced(function* (id: SessionID, result: SessionV1.WithParts) {
  if (result.info.role === "assistant" && result.info.error) {
    const data = result.info.error.data
    const message = "message" in data ? data.message : result.info.error.name
    return yield* Effect.fail(new Error(`Subagent failed (task_id: ${id}): ${message}`))
  }
  const failed = result.parts.findLast((item) => item.type === "tool" && item.state.status === "error")
  if (failed?.type === "tool" && failed.state.status === "error") {
    return yield* Effect.fail(new Error(`Subagent failed (task_id: ${id}): ${failed.state.error}`))
  }
  return result.parts.findLast((item) => item.type === "text")?.text ?? ""
})

export const limit = (body: string) =>
  body.length > 32_000 ? body.slice(0, 32_000) + "\n...[truncated]" : body

export type Run = { id: string; work: FiberSet.FiberSet }

export const Run = Context.Service<Run, Run | undefined>("@opencode/BackgroundResult/Run")

export const observe = Effect.fnUntraced(function* (work: Effect.Effect<unknown>, recipient?: Run) {
  const run = Option.getOrUndefined(yield* Effect.serviceOption(Run))
  for (const owner of new Set([run, recipient])) {
    if (owner) yield* FiberSet.run(owner.work, work)
  }
})

export const report = Effect.fnUntraced(function* (
  scope: Scope.Scope, parent: Report | undefined, owners: Report["owners"], notify: Report["notify"],
) {
  const run = Option.getOrUndefined(yield* Effect.serviceOption(Run))
  const dispatch = parent?.dispatch ?? Effect.fnUntraced(function* (work: Effect.Effect<unknown, unknown>) {
    const fiber = yield* work.pipe(Effect.provideService(Run, run), Effect.forkIn(scope, { startImmediately: true }))
    yield* observe(Fiber.await(fiber), run)
  })
  return { owners, notify, dispatch }
})

export const notify = Effect.fnUntraced(function* (jobs: BackgroundJob.Interface, id: string, target: Report) {
  const work = jobs.wait({ id }).pipe(Effect.flatMap(({ info }) => {
    if (info?.status === "completed") return target.notify(info.status, info.output)
    return info?.status === "error" ? target.notify(info.status, info.error) : Effect.void
  }))
  yield* target.dispatch(SessionActivity.track(`background:${id}`, work))
})

export type Report = NonNullable<BackgroundJob.StartInput["report"]> & {
  finish?: (exit: Exit.Exit<SessionV1.WithParts>) => Effect.Effect<void>
}

export const owners = (sessionID: SessionID, task?: Report) => [sessionID, ...task?.owners ?? []]

export const deliver = Effect.fnUntraced(function* (
  sessions: Session.Interface,
  ops: TaskPromptOps, owners: SessionID[],
  notice: SessionV1.TextPartInput & { metadata: { state: Status } },
  task?: { agent: string; variant?: string },
) {
  if (notice.metadata.state === "cancelled") return yield* ops.remind(owners, notice.text)
  return yield* ops.turn(owners[0], resume(ops.task), turn => Effect.gen(function* () {
    const current = yield* sessions.get(owners[0]).pipe(Effect.orDie)
    if (current.revert) return yield* ops.remind([current.id], notice.text)
    const variant = current.model?.variant
    return yield* ops.prompt({
      sessionID: current.id,
      agent: current.agent ?? task?.agent,
      variant: !task || [task.variant, variant].some(value => value?.includes("persistent"))
        ? variant : task.variant,
      parts: [notice],
    }, { ...turn, receipt: true }).pipe(Effect.asVoid)
  })).pipe(Effect.onInterrupt(() =>
    Effect.andThen(ops.remind([owners[0]], notice.text), ops.task?.notify("cancelled") ?? Effect.void)))
})

function resume(task?: Report): Report | undefined {
  return task && {
    ...task,
    finish: (exit) => Exit.hasInterrupts(exit) ? task.notify("cancelled") : task.dispatch(exit.pipe(
      Effect.flatMap((message) => text(message.info.sessionID, message)),
      Effect.matchEffect({
        onSuccess: (body) => task.notify("completed", limit(body)),
        onFailure: (error) => task.notify("error", error.message),
      }),
    )),
  }
}

export * as BackgroundResult from "./result"
