import { test, expect, spyOn } from "bun:test"
import { ImportCommand, formatImportFileError } from "../../src/cli/cmd/import"
import { FSUtil } from "@opencode-ai/core/fs-util"
import { Effect, PlatformError } from "effect"
import yargs from "yargs"
import path from "path"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { Database } from "@opencode-ai/core/database/database"
import { ColdMaintain } from "@opencode-ai/core/storage/cold-maintain"
import { SessionProjector } from "@opencode-ai/core/session/projector"
import { ModelV2 } from "@opencode-ai/core/model"
import { ProviderV2 } from "@opencode-ai/core/provider"
import { Session } from "@/session/session"
import { MessageV2 } from "@/session/message-v2"
import { MessageID, PartID } from "@/session/schema"
import { TestInstance } from "../fixture/fixture"
import { testEffectShared } from "../lib/effect"

const it = testEffectShared(LayerNode.compile(LayerNode.group([Session.node, MessageV2.node, Database.node, SessionProjector.node])))

it.instance("import preserves archived and hot duplicate parts and adds new parts", () =>
  Effect.gen(function* () {
    const tmp = yield* TestInstance
    const database = yield* Database.Service
    const sessions = yield* Session.Service
    const session = yield* sessions.create({ title: "import duplicates" })
    const message = {
      id: MessageID.ascending(), sessionID: session.id, role: "assistant" as const,
      parentID: MessageID.ascending(), modelID: ModelV2.ID.make("test"), providerID: ProviderV2.ID.make("test"),
      mode: "build", agent: "build", path: { cwd: tmp.directory, root: tmp.directory },
      cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      time: { created: 1, completed: 2 },
    }
    yield* sessions.updateMessage(message)
    const archived = { id: PartID.make("prt_import_archived"), sessionID: session.id, messageID: message.id,
      type: "reasoning" as const, text: "original archived", time: { start: 1, end: 2 } }
    const hot = { ...archived, id: PartID.make("prt_import_hot"), type: "text" as const, text: "original hot" }
    yield* sessions.updatePart(archived)
    yield* sessions.updatePart(hot)
    yield* Effect.promise(() => ColdMaintain.maintain(database.sync,
      ColdMaintain.prepareMaintenance({ operation: "compress", sessionID: session.id, olderThanMs: 0, batchSize: 1 }),
      { lease: { assertOwned() {} }, checkpoint: async () => {}, run: body => Effect.runPromise(Database.withSync(database, body)) }))
    const file = path.join(tmp.directory, "import.json")
    yield* Effect.promise(() => Bun.write(file, JSON.stringify({ info: session, messages: [{ info: message,
      parts: [{ ...archived, text: "replacement" }, { ...hot, text: "replacement" },
        { ...hot, id: "prt_import_new", text: "new text" }],
    }] })))
    const cwd = spyOn(process, "cwd").mockReturnValue(tmp.directory)
    try {
      yield* Effect.promise(() => yargs(["import", file]).command(ImportCommand).exitProcess(false).parseAsync())
    } finally {
      cwd.mockRestore()
    }
    const result = yield* MessageV2.get({ sessionID: session.id, messageID: message.id })
    expect(result.parts).toEqual([
      archived,
      hot,
      { ...hot, id: PartID.make("prt_import_new"), text: "new text" },
    ])
    yield* sessions.remove(session.id)
  }),
  { config: { formatter: false, lsp: false } },
)

test("formats import file errors", () => {
  expect(
    formatImportFileError(
      "test.json",
      new PlatformError.PlatformError(
        new PlatformError.SystemError({
          _tag: "NotFound",
          module: "FileSystem",
          method: "readFileString",
        }),
      ),
    ),
  ).toBe("File not found: test.json")
  expect(
    formatImportFileError(
      "test.json",
      new PlatformError.PlatformError(
        new PlatformError.SystemError({
          _tag: "PermissionDenied",
          module: "FileSystem",
          method: "readFileString",
        }),
      ),
    ),
  ).toBe("Failed to read file: Permission denied")
  expect(
    formatImportFileError(
      "test.json",
      new FSUtil.FileSystemError({ method: "readJson", cause: new SyntaxError("Unexpected token") }),
    ),
  ).toBe("Invalid JSON in test.json: Unexpected token")
})
