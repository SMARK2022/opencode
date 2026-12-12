import { Effect } from "effect"
import type { DatabaseMigration } from "../migration"

export default {
  id: "20261203080000_session_archive",
  up: tx => Effect.forEach([
      `CREATE TABLE event_block (b INTEGER PRIMARY KEY, sid TEXT NOT NULL REFERENCES event_sequence(aggregate_id) ON DELETE CASCADE,
        first_seq INTEGER NOT NULL, last_seq INTEGER NOT NULL, first_id TEXT NOT NULL, last_id TEXT NOT NULL,
        raw_bytes INTEGER NOT NULL, payload BLOB NOT NULL, UNIQUE(sid, first_seq))`,
      `CREATE TABLE event_loc (id TEXT PRIMARY KEY, b INTEGER NOT NULL) WITHOUT ROWID`,
      `CREATE TABLE event_user (sid TEXT NOT NULL REFERENCES event_sequence(aggregate_id) ON DELETE CASCADE,
        message_id TEXT NOT NULL, seq INTEGER NOT NULL, PRIMARY KEY(sid, message_id, seq)) WITHOUT ROWID`,
      `CREATE TABLE part_block (b INTEGER PRIMARY KEY, sid TEXT NOT NULL REFERENCES session(id) ON DELETE CASCADE,
        first_id TEXT NOT NULL, last_id TEXT NOT NULL,
        raw_bytes INTEGER NOT NULL, payload BLOB NOT NULL)`,
      `CREATE INDEX part_block_session_idx ON part_block(sid)`,
      `CREATE TABLE part_loc (id TEXT PRIMARY KEY, b INTEGER NOT NULL, parent INTEGER NOT NULL) WITHOUT ROWID`,
      `CREATE TABLE part_link (message_id TEXT NOT NULL REFERENCES message(id) ON DELETE CASCADE,
        b INTEGER NOT NULL, parent INTEGER NOT NULL, PRIMARY KEY(message_id, b)) WITHOUT ROWID`,
      `CREATE TABLE block_ref (hash TEXT NOT NULL REFERENCES cold_storage(hash) ON DELETE RESTRICT,
        b INTEGER NOT NULL REFERENCES part_block(b) ON DELETE CASCADE, n INTEGER NOT NULL, PRIMARY KEY(hash, b)) WITHOUT ROWID`,
      `CREATE INDEX block_ref_block_idx ON block_ref(b)`,
      // 退休只删除旧块的成员，保留同 ID 后续归档产生的新一代定位。
      `CREATE TRIGGER retire_event_block AFTER DELETE ON event_block BEGIN
        DELETE FROM event_loc WHERE b = old.b AND id BETWEEN old.first_id AND old.last_id;
      END`,
      // 父级和块退休共用成员目录，不依赖应用解码函数。
      `CREATE TRIGGER retire_part_block AFTER DELETE ON part_block BEGIN
        DELETE FROM part_loc WHERE b = old.b AND id BETWEEN old.first_id AND old.last_id;
        DELETE FROM part_link WHERE b = old.b AND message_id IN
          (SELECT id FROM message WHERE session_id = old.sid);
      END`,
      `CREATE TRIGGER retire_part_link AFTER DELETE ON part_link BEGIN
        DELETE FROM part_loc WHERE b = old.b AND parent = old.parent AND id BETWEEN
          (SELECT first_id FROM part_block WHERE b = old.b) AND (SELECT last_id FROM part_block WHERE b = old.b);
      END`,
    ], statement => tx.run(statement), { discard: true }),
} satisfies DatabaseMigration.Migration
