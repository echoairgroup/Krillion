CREATE TABLE IF NOT EXISTS run_puzzles (
  run_id TEXT PRIMARY KEY REFERENCES runs(id) ON DELETE CASCADE,
  content TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS unlimited_seen (
  player TEXT NOT NULL,
  prompt_id TEXT NOT NULL,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY(player, prompt_id)
);
CREATE INDEX IF NOT EXISTS unlimited_seen_player ON unlimited_seen(player, seen_at);
