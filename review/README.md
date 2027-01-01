# Tweet review desk (Cloudflare Worker)

A password-locked page for the Sheikh's tweets (option A): every tweet worth keeping is on the site already, and here
he hides what he doesn't want, edits wording, and changes topics. Sensitive tweets (naming people, groups or politics)
and featured ones can be listed first. With `GH_TOKEN` set, **تحديث الموقع** commits `tweets/hidden.json`,
`tweets/edits.json` and `tweets/topic_edits.json` to `main` in one commit, and the site rebuilds without them.

Which tweets are "worth keeping" is decided by `tools/tweets_score.py` (featured and archive; short replies and lesson
announcements are left out), and `tools/tweets_publish.py` builds the site's list (`tools/build_site.py` calls it).

- `worker.js` — password check, the API, and the "Send to site" commit. Every request goes through it.
- `public/` — the review page (`index.html`, `app.js`). Arabic, with an English switch.
- `public/stats.html`, `stats.js` — **الإحصاءات**: how the whole site is used, in four tabs (see below).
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
6. Optional, for the two buttons: GitHub → Settings → Developer settings → Fine-grained tokens, only this repo,
   **Contents: Read and write** (for **تحديث الموقع**) and **Actions: Read and write** (for **جلب الجديد**); then
   `npx wrangler secret put GH_TOKEN`, or Cloudflare → the Worker → Settings → Variables and Secrets.
   Without it the buttons say they're off and the downloads still work.

## New tweets from X (automatic)
`tools/tweets_fetch.py` reads the Sheikh's new posts from X's own API (retweets left out), merges them, suggests topics and
scores only the new ones, so the tweets already on the site keep their groups. It runs every night inside
"Refresh catalog and deploy" (`.github/workflows/tweets.yml`, called from `site.yml`), and when **جلب الجديد** is pressed.
A new tweet waits a day before it is read, so its likes count in its score. It goes live straight away, like the rest:
short replies and lesson announcements stay out, and the Sheikh can hide any tweet here.

X charges per post read (pay-per-use, about $0.005 each, no subscription); he posts about 30 a month that aren't retweets,
so it costs well under a dollar a month. One-time setup:
1. Sign in at https://console.x.com with any X account (it needn't be the Sheikh's), make a project and an app, add a
   card, buy a few dollars of credit, and set a spending limit per month (for example $5).
2. In the app's **Keys and tokens**, generate the **Bearer Token**.
3. GitHub → the repo → Settings → Secrets and variables → Actions → **New repository secret**: name `X_BEARER`, value the token.
4. GitHub → Actions → **Fetch new tweets** → **Run workflow** to test it (or press **جلب الجديد** here). Its log says how
   many new tweets X returned; a wrong key, no credit or no read access each say so in plain words.
Without `X_BEARER` the nightly run just notes that it is missing. The first run looks up his numeric X id once and keeps it
in `tweets/x_user.json`.

## For the groups (للمجموعات)
`/groups` sorts the last 60 days of published tweets for the Sheikh's WhatsApp groups. `tools/tweets_score.py` suggests the
ones that suit them (the fifth value in `tweets/scores.json`): his own words, not sensitive, on a teaching topic, featured or
quoting the Quran, hadith or a scholar, with no rebuttal. Replies, rebuttals, announcements, rulers and anything sensitive stay
under «للموقع فقط». Nothing is offered for the groups until someone taps «للمجموعات» (stored in D1 `group_picks`, which the
Worker creates by itself). «رسالة الأسبوع» puts the picked tweets that haven't gone out yet into one message, each with its link
(`?s=wa`, so الإحصاءات counts visits from it), ready to copy or share, plus a picture of the first one. «أُرسلت» marks them sent,
so the next message starts after them. WhatsApp doesn't let a site post into groups, so sending stays one tap.

On the site, «جديد الشيخ» shows his newest tweets on the tweets page and the home page, and the tweets link shows how many
came since that browser last opened the tweets (`tw-latest` in every page, `tw-last` in the browser).

## Lessons (الدروس)
`/lessons` reviews the scans of maheralqahtani.org (see "Scan for review" in the main README): what the newest scan found
new, not found, moved, or with a new title or audio link, grouped by series, each to accept or skip (D1 `lesson_reviews`,
which the Worker creates by itself). «في تصميمهم الجديد فقط» lists pages only their new layout shows, such as its fatwa
section, for information. «تطبيق على الموقع» commits `data/lesson_decisions.json` to `main`, and the "Apply reviewed
lesson changes" workflow applies just those. «فحص جديد» starts the scan workflow. Both buttons use `GH_TOKEN` (Contents and
Actions: Read and write). Scans are read from the `lesson-scans` branch (`SCANS_BASE` overrides it for a local test).

## Statistics (الإحصاءات)
Every page of the site sends one small batch per visit to `/e` on this Worker (`navigator.sendBeacon` when the page is hidden):
the pages seen (home, the library, each section, text and book, and the tweets pages), each lesson started and each heard to
the end, downloads, video plays per book, opens of the 24-hour channel, the tweets opened, copied or shared and how, what was
searched in the library and in the tweets (and what found nothing), where the visit came from, and whether that browser had
been before. A lesson counts once per page load when it starts and once when it ends. Links shared from the site carry `?s=wa` (or `x`, `tg`, `link`, `more`), so a
visit from a share is counted, and the site takes the parameter off the address. `/e` is the only route open without the
password; it accepts only the origins in `SITE_ORIGINS` and known kinds of counts, and keeps a count per Makkah day and key,
with no cookies, IP addresses or identifiers. Rows older than 400 days are dropped.

The site sends them to `STATS_URL` (default `https://review.sheikhmaheralqahtani.com/e`, set in `tools/build_site.py`;
`STATS_URL=` empty turns it off). Each visit costs one Worker request and up to 40 D1 row writes (usually under 15), so the
free plan's 100,000 row writes a day cover about 7,000 visits a day. The report reads the names of books and lessons from
`data/catalog.json` on GitHub through the Worker (`/api/catalog`, passed on as is), and the words of tweets the same way.
Tabs: overview (visits, sources, top pages), lessons (books and lessons listened to, finished and downloaded, videos,
the 24-hour channel), tweets, and search (library and tweets, with the searches that found nothing).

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

## Adding an export by hand
Only needed for tweets older than the nightly fetch, or without `X_BEARER`:
`python3 -I tools/tweets_merge.py path/to/apify-export.json [more.json ...]`, then `python3 -I tools/tweets_topics.py`
and `python3 -I tools/tweets_score.py`, and commit `tweets/`.
Overlapping exports are fine: tweets are matched by id. Decisions live in D1 and are never touched by a merge.

## Local test
`.dev.vars` with `REVIEW_PASSWORD=...`, `SESSION_SECRET=...`, `TWEETS_BASE=http://127.0.0.1:8001/`; serve the repo
root on port 8001 (`python3 -m http.server 8001`), run `npx wrangler d1 execute sheikhmaher-tweet-review --local --file schema.sql`
and `npx wrangler dev --local`.
