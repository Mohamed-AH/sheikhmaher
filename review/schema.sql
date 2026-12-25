CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,          -- tweet id
  year INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'skipped')),
  text TEXT,                    -- edited wording, or NULL to keep the tweet as written
  topics TEXT,                  -- JSON array of topic keys the Sheikh chose, or NULL to keep the suggestion
  at TEXT NOT NULL              -- when the decision was made (UTC)
);
CREATE INDEX IF NOT EXISTS reviews_year ON reviews (year);
CREATE TABLE IF NOT EXISTS logins (ip TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS logins_ip ON logins (ip, at);
-- anonymous counts from the site's tweets pages: one row per Makkah day, kind and key (see collect in worker.js)
CREATE TABLE IF NOT EXISTS stats (day TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, key));
CREATE TABLE IF NOT EXISTS group_picks (id TEXT PRIMARY KEY, pick INTEGER, sent TEXT, at TEXT NOT NULL);
