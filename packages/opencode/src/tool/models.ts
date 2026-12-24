import { Effect, Schema } from "effect"
import { Provider } from "@/provider/provider"
import { Tool } from "./tool"
import { Database } from "@opencode-ai/core/database/database"
import { MessageV2 } from "@/session/message-v2"

const parameters = Schema.Struct({
  query: Schema.optionalKey(Schema.String).annotate({ description: "Search model names and IDs." }),
  provider: Schema.optionalKey(Schema.String).annotate({ description: "Filter by provider ID or name." }),
  all: Schema.optionalKey(Schema.Boolean).annotate({ description: "Include older versions of each model family." }),
  limit: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 100 })).annotate({ description: "Page size; defaults to 20." }).pipe(Schema.withDecodingDefault(Effect.succeed(20))),
  offset: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).annotate({ description: "Number of matching models to skip." }).pipe(Schema.withDecodingDefault(Effect.succeed(0))),
})

const output = Schema.Struct({
  total: Schema.Int,
  next: Schema.NullOr(Schema.Int),
  providers: Schema.Array(Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    models: Schema.Array(Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      released: Schema.Int.annotate({ description: "Release date in Unix milliseconds, or 0 when unknown." }),
      variants: Schema.Array(Schema.String),
      cost: Provider.Model.fields.cost,
      status: Provider.Model.fields.status,
    })),
  })),
})

export const ModelsTool = Tool.define("models", Effect.gen(function* () {
  const provider = yield* Provider.Service
  const database = yield* Database.Service
  return {
    description: "Search available chat models to resolve a user-requested model into an exact providerID/modelID and variant. Check your own provider first.",
    parameters,
    output,
    execute: (input: typeof parameters.Type, ctx: Tool.Context) => Effect.gen(function* () {
      yield* ctx.ask({ permission: "models", patterns: ["*"], always: ["*"], metadata: {} })
      const providers = yield* provider.list()
      const message = yield* MessageV2.get({ sessionID: ctx.sessionID, messageID: ctx.messageID }).pipe(
        Effect.provideService(Database.Service, database),
        Effect.orDie,
      )
      const own = message.info.role === "assistant" ? message.info.providerID : undefined
      const filter = input.provider?.toLowerCase()
      const terms = input.query?.toLowerCase().split(/\s+/).filter(Boolean) ?? []
      const offset = input.offset
      const end = offset + input.limit
      const selected: Array<(typeof output.Type)["providers"][number]> = []
      let total = 0
      for (const [providerID, info] of Object.entries(providers)
        .filter(([id, info]) => filter === undefined || id.toLowerCase() === filter || info.name.toLowerCase() === filter)
        .sort(([a], [b]) => Number(b === own) - Number(a === own) || a.localeCompare(b))) {
        let rows = Object.entries(info.models)
          .filter(([id, model]) => Provider.isChatModel(model) &&
            terms.every(term => `${providerID}/${id} ${model.name}`.toLowerCase().includes(term)))
          .map(([id, model]) => ({ id, model, released: Date.parse(model.release_date) || 0 }))
          .sort((a, b) => b.released - a.released || a.id.localeCompare(b.id))
        if (!input.all && terms.length === 0) {
          const latest = new Map<string, number>()
          rows = rows.filter(row => {
            const family = row.model.family
            if (!family) return true
            if (!latest.has(family)) latest.set(family, row.released)
            return latest.get(family) === row.released
          })
        }
        const page = rows.slice(Math.max(0, offset - total), Math.max(0, end - total))
        total += rows.length
        if (page.length === 0) continue
        selected.push({
          id: providerID,
          name: info.name,
          models: page.map(row => ({
            id: `${providerID}/${row.id}`,
            name: row.model.name,
            released: row.released,
            variants: Object.keys(row.model.variants ?? {}),
            cost: row.model.cost,
            status: row.model.status,
          })),
        })
      }
      const value = { total, next: end < total ? end : null, providers: selected }
      return {
        title: "Available models",
        metadata: {},
        output: JSON.stringify(value),
        program: { value },
      }
    }),
  }
}))
