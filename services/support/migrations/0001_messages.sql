CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  app TEXT NOT NULL,
  -- '<app>:<hash of the sender token>'. The token itself is never stored.
  ref TEXT NOT NULL,
  -- 1: a reply from the inbox. 0: from the sender.
  team INTEGER NOT NULL,
  kind TEXT NOT NULL,
  subject TEXT,
  text TEXT NOT NULL,
  platform TEXT NOT NULL,
  version TEXT,
  build INTEGER,
  language TEXT,
  at INTEGER NOT NULL,
  -- null: Starlings does not have it yet.
  forwarded_at INTEGER,
  tried_at INTEGER
);
CREATE INDEX messages_thread ON messages (app, ref, at);
CREATE INDEX messages_at ON messages (at);
CREATE INDEX messages_pending ON messages (at) WHERE forwarded_at IS NULL;
