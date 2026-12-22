-- Adds the Sheikh's chosen topics to each decision (a JSON array of topic keys, or NULL to keep the suggestion).
-- Run once on a database made before topics: npx wrangler d1 execute sheikhmaher-tweet-review --remote --file migrations/0002_topics.sql
ALTER TABLE reviews ADD COLUMN topics TEXT;
