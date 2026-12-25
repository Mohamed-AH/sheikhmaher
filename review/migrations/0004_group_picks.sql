-- «للمجموعات»: tweets picked for the Sheikh's WhatsApp groups (worker.js also creates this table by itself if it's missing)
CREATE TABLE IF NOT EXISTS group_picks (id TEXT PRIMARY KEY, pick INTEGER, sent TEXT, at TEXT NOT NULL);
