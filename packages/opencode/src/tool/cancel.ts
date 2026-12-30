import { Effect, Schema } from "effect"
import { BackgroundJob } from "@/background/job"
import { BackgroundResult } from "@/background/result"
import type { SessionID } from "@/session/schema"
import { Tool } from "./tool"

export const Input = Schema.Struct({
  ids: Schema.Array(Schema.String).annotate({ description: "Ids of the background work to cancel." }),
})

export const cancelWork = Effect.fnUntraced(function* (
  jobs: BackgroundJob.Interface, caller: SessionID, id: string,
) {
  const work = (yield* jobs.running).filter(job => {
    const index = job.owners.indexOf(caller)
    if (job.type === "shell" && job.metadata?.parentSessionId === caller && job.id === id) return true
    return (index === 0 ? job.id : job.owners[index - 1]) === id
  })
  if (!work.length) return false
  yield* Effect.forEach(work, job => job.cancel, { concurrency: "unbounded", discard: true })
  return true
})

export const CancelTool = Tool.define("cancel", Effect.gen(function* () {
  const jobs = yield* BackgroundJob.Service
  return {
    description: "Cancel background work by the id from its <background-result> tag or the call that started it.",
    parameters: Input,
    output: Schema.String,
    execute: (input: typeof Input.Type, ctx: Tool.Context) => Effect.gen(function* () {
      const output = yield* Effect.forEach(new Set(input.ids), Effect.fnUntraced(function* (id: string) {
        if (yield* cancelWork(jobs, ctx.sessionID, id)) return `Cancelled ${id}.`
        const job = yield* jobs.get(id)
        return job && job.status !== "running" &&
          [job.metadata?.parentSessionId, BackgroundResult.caller(job)].includes(ctx.sessionID)
          ? `${id} had already finished.`
          : `No running background work with id ${id}.`
      }))
      return { title: "Cancel background work", output: output.join("\n"), metadata: {} }
    }),
  }
}))
