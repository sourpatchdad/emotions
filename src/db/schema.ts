export const CREATE_TABLES = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    who_was_there TEXT,
    what_happened TEXT,
    location TEXT,
    sync_status TEXT NOT NULL DEFAULT 'pending',
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS session_entries (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    core_emotion_id TEXT NOT NULL,
    core_emotion_label TEXT NOT NULL,
    nuanced_emotion_id TEXT NOT NULL,
    nuanced_emotion_label TEXT NOT NULL,
    physical_symptom_id TEXT NOT NULL,
    physical_symptom_label TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );
`;
