import { Effect } from "effect"
import type { DatabaseMigration } from "../migration"
import { sessionArchiveV1 } from "../../session/sql"

export default {
  id: "20261203080000_session_archive",
  up: tx => Effect.forEach(sessionArchiveV1, statement => tx.run(statement), { discard: true }),
} satisfies DatabaseMigration.Migration
