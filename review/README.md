# Tweet review desk (Cloudflare Worker)

A password-locked page where the Sheikh approves, edits or skips each of his tweets, year by year.
Approved tweets download as JSON or CSV, and with `GH_TOKEN` set, **Send approved to the site**
writes them to `data/tweets.json` on `main` (which redeploys the site).

- `worker.js` — password check, the API, and the "Send to site" commit. Every request goes through it.
- `public/` — the review page (`index.html`, `app.js`). Arabic, with an English switch.
- `schema.sql` — the D1 tables: `reviews` (one row per decided tweet) and `logins` (failed sign-ins, for the lockout).
- Tweets are read from `tweets/collected/<year>.json` on `main`, so a new export only needs a commit, not a redeploy.

## One-time setup (from this folder)
1. `npx wrangler d1 create sheikhmaher-tweet-review` and paste the `database_id` it prints into `wrangler.toml`.
2. `npx wrangler d1 execute sheikhmaher-tweet-review --remote --file schema.sql`
3. `npx wrangler secret put REVIEW_PASSWORD` (the password the Sheikh types)
4. `npx wrangler secret put SESSION_SECRET` (any long random string, e.g. `openssl rand -base64 32`)
5. `npx wrangler deploy`, then in Cloudflare → the Worker → Settings → Domains & Routes, add a custom domain
   such as `review.sheikhmaheralqahtani.com`.
6. Optional, for **Send approved to the site**: GitHub → Settings → Developer settings → Fine-grained tokens,
   only this repo, **Contents: Read and write**; then `npx wrangler secret put GH_TOKEN`.
   Without it the button says sending is off and the downloads still work.

Sign-in: one shared password, a signed cookie for 30 days, and 8 wrong tries per IP lock that IP out for 15 minutes.
Changing `SESSION_SECRET` signs everyone out. The page is `noindex` and can't be framed.

## Adding a new export
`python3 -I tools/tweets_merge.py path/to/apify-export.json [more.json ...]`, then commit `tweets/collected/`.
Overlapping exports are fine: tweets are matched by id. Decisions live in D1 and are never touched by a merge.

## Local test
`.dev.vars` with `REVIEW_PASSWORD=...`, `SESSION_SECRET=...`, `TWEETS_BASE=http://127.0.0.1:8001/`; serve the repo
root on port 8001 (`python3 -m http.server 8001`), run `npx wrangler d1 execute sheikhmaher-tweet-review --local --file schema.sql`
and `npx wrangler dev --local`.
