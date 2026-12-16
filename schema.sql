-- CF-TextRelay SQLite Schema (100% 兼容原 D1 表结构，支持平滑迁移)

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  type TEXT DEFAULT 'text',
  file_key TEXT,
  file_name TEXT,
  file_size INTEGER,
  mime_type TEXT,
  pinned INTEGER DEFAULT 0,
  starred INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_starred_created ON messages(starred DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS shares (
  token TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  title TEXT,
  passcode_hash TEXT,
  passcode_salt TEXT,
  encoding TEXT DEFAULT 'utf8-bom',
  max_downloads INTEGER DEFAULT 0,
  download_count INTEGER DEFAULT 0,
  expires_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shares_message_id ON shares(message_id);
CREATE INDEX IF NOT EXISTS idx_shares_expires_at ON shares(expires_at);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  device_name TEXT NOT NULL,
  client_type TEXT DEFAULT 'web',
  ip_hint TEXT,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_attempts (
  ip TEXT PRIMARY KEY,
  fail_count INTEGER DEFAULT 0,
  window_end INTEGER NOT NULL,
  locked_until INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS app_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
