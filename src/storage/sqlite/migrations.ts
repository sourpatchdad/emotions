/**
 * Schema migrations, applied in order. Index i moves the database from user_version i to i + 1.
 * Never edit a shipped migration; append a new one. Each runs in its own transaction, so a phone
 * that stops half way is still on the version before it, with everything in place.
 * Rows hold vocabulary ids only (e.g. "joy.excited"); names are looked up when they are shown.
 */
export const MIGRATIONS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS check_ins (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL,
    direction TEXT NOT NULL,
    who TEXT,
    what TEXT,
    place TEXT
  );
  CREATE TABLE IF NOT EXISTS check_in_entries (
    id TEXT PRIMARY KEY NOT NULL,
    check_in_id TEXT NOT NULL REFERENCES check_ins(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    core_id TEXT NOT NULL,
    nuance_id TEXT NOT NULL,
    symptom_id TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_check_ins_created_at ON check_ins(created_at);
  CREATE INDEX IF NOT EXISTS idx_check_in_entries_check_in_id ON check_in_entries(check_in_id);`,
  `ALTER TABLE check_ins ADD COLUMN all_day INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE check_ins ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;`,
  // A feeling no longer needs a body signal, nor a body signal a feeling. SQLite cannot lift
  // NOT NULL from a column, so the entries move to a new table with the same rows. An entry still
  // has to hold something.
  `CREATE TABLE check_in_entries_next (
    id TEXT PRIMARY KEY NOT NULL,
    check_in_id TEXT NOT NULL REFERENCES check_ins(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    core_id TEXT,
    nuance_id TEXT,
    symptom_id TEXT,
    CHECK (core_id IS NOT NULL OR nuance_id IS NOT NULL OR symptom_id IS NOT NULL)
  );
  INSERT INTO check_in_entries_next (id, check_in_id, position, core_id, nuance_id, symptom_id)
    SELECT id, check_in_id, position, core_id, nuance_id, symptom_id FROM check_in_entries;
  DROP TABLE check_in_entries;
  ALTER TABLE check_in_entries_next RENAME TO check_in_entries;
  CREATE INDEX idx_check_in_entries_check_in_id ON check_in_entries(check_in_id);`,
];
