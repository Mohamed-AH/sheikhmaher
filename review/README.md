# Tweet review desk (Cloudflare Worker)

A password-locked page for the Sheikh's tweets (option A): every tweet worth keeping is on the site already, and here
he hides what he doesn't want, edits wording, and changes topics. Sensitive tweets (naming people, groups or politics)
and featured ones can be listed first. With `GH_TOKEN` set, **تحديث الموقع** commits `tweets/hidden.json`,
`tweets/edits.json` and `tweets/topic_edits.json` to `main` in one commit, and the site rebuilds without them.

Which tweets are "worth keeping" is decided by `tools/tweets_score.py` (featured and archive; short replies and lesson
announcements are left out), and `tools/tweets_publish.py` builds the site's list (`tools/build_site.py` calls it).

- `worker.js` — password check, the API, and the "Send to site" commit. Every request goes through it.
- `public/` — the review page (`index.html`, `app.js`). Arabic, with an English switch.
- `public/stats.html`, `stats.js` — **الإحصاءات**: how the site's tweets pages are used (see below).
- `schema.sql` — the D1 tables: `reviews` (one row per decided tweet), `logins` (failed sign-ins, for the lockout) and
  `stats` (anonymous daily counts from the site).
- Tweets are read from `tweets/collected/<year>.json` on `main`, so a new export only needs a commit, not a redeploy.

## One-time setup (from this folder)
1. The `database_id` in `wrangler.toml` is this project's database. For a fresh copy elsewhere:
   `npx wrangler d1 create sheikhmaher-tweet-review` and put the id it prints there instead.
2. `npx wrangler d1 execute sheikhmaher-tweet-review --remote --file schema.sql`
   (a database made earlier: run each file in `migrations/` it doesn't have yet instead, e.g. `--file migrations/0003_stats.sql`)
3. `npx wrangler secret put REVIEW_PASSWORD` (the password the Sheikh types)
4. `npx wrangler secret put SESSION_SECRET` (any long random string, e.g. `openssl rand -base64 32`)
5. `npx wrangler deploy`, then in Cloudflare → the Worker → Settings → Domains & Routes, add a custom domain
   such as `review.sheikhmaheralqahtani.com`.
6. Optional, for **Send approved to the site**: GitHub → Settings → Developer settings → Fine-grained tokens,
   only this repo, **Contents: Read and write**; then `npx wrangler secret put GH_TOKEN`. The button is **تحديث الموقع**.
   Without it the button says sending is off and the downloads still work.

## Statistics (الإحصاءات)
The site's tweets pages send one small batch per visit to `/e` on this Worker (`navigator.sendBeacon` when the page is hidden):
the views seen, the tweets opened, copied or shared and how, what was searched (and what found nothing), where the visit came
from, and whether that browser had been before. Links shared from the site carry `?s=wa` (or `x`, `tg`, `link`, `more`), so a
visit from a share is counted, and the site takes the parameter off the address. `/e` is the only route open without the
password; it accepts only the origins in `SITE_ORIGINS` and known kinds of counts, and keeps a count per Makkah day and key,
with no cookies, IP addresses or identifiers. Rows older than 400 days are dropped.

The site sends them to `STATS_URL` (default `https://review.sheikhmaheralqahtani.com/e`, set in `tools/build_site.py`;
`STATS_URL=` empty turns it off). Each visit costs one Worker request and a few D1 row writes, well inside the free plan.

Visits to the whole site, with countries and devices, come from Cloudflare Web Analytics: in Cloudflare → Workers & Pages →
the site's Pages project → Metrics, turn on Web Analytics (or set `CF_BEACON_TOKEN` for the build).

## Deploying from GitHub
In Cloudflare → Workers & Pages → `sheikhmaher-tweet-review` → Settings → Builds, connect this repo with **Root directory**
`review` (deploy command `npx wrangler deploy`). Cloudflare then redeploys the review desk after every merge to `main` (connected on 23 December 2026);
set **Build watch paths** to `review/*` to skip site-only changes. Secrets set with `wrangler secret put` stay as they are.
Database changes in `migrations/` still need running once, in the D1 database's **Console** tab or with
`npx wrangler d1 execute sheikhmaher-tweet-review --remote --file migrations/<file>`.

Sign-in: one shared password, a signed cookie for 30 days, and 8 wrong tries per IP lock that IP out for 15 minutes.
Changing `SESSION_SECRET` signs everyone out. The page is `noindex` and can't be framed.

## Adding a new export
`python3 -I tools/tweets_merge.py path/to/apify-export.json [more.json ...]`, then `python3 -I tools/tweets_topics.py`
and `python3 -I tools/tweets_score.py`, and commit `tweets/`.
Overlapping exports are fine: tweets are matched by id. Decisions live in D1 and are never touched by a merge.

## Local test
`.dev.vars` with `REVIEW_PASSWORD=...`, `SESSION_SECRET=...`, `TWEETS_BASE=http://127.0.0.1:8001/`; serve the repo
root on port 8001 (`python3 -m http.server 8001`), run `npx wrangler d1 execute sheikhmaher-tweet-review --local --file schema.sql`
and `npx wrangler dev --local`.
