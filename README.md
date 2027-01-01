# مكتبة دروس الشيخ ماهر القحطاني — skin site

A read-only, modern front end over https://maheralqahtani.org/. It doesn't change the original site:
it reads its public pages, builds a clean catalog, and links/streams the original audio files.

## Files
- `index.html`, `styles.css`, `app.js` — the static site (no build step; host on any static host)
- `icons/icon.svg`, `icons/maskable.svg` → home screen icons; after editing either, run `node tools/make_icons.js` to re-render `icon-512.png`, `icons/*.png` and `favicon.ico` (`icons/preview.png` shows them on iOS and Android). `manifest.webmanifest` and the Apple tags in `index.html` make «إضافة إلى الشاشة الرئيسية» open the site as its own app, named «معرفة السنن»
- `data/catalog.json` — every section, series, chapter and lesson found on the original site
- `data/report.json` — notes where section counts differ from the lessons in sub-chapters, and which lessons were grouped by title (useful to share privately with the site-team)
- `tools/crawl.py` — crawls all listing pages (sections, series, sub-chapters, pagination)
- `tools/prefetch.py` — parallel page fetcher (used for detail pages / speeding up long paginations)
- `tools/build_catalog.py` — turns the crawl into `data/catalog.json`
- `tools/titles.json` — display names for series (scholar's title and «رحمه الله»), keyed by the original site's name
- `tools/books.json` — texts (المتون) explained more than once; all their explanations are shown together on one page, each with a short label (place, course or year). Add a text or fix a label here
- `tools/youtube.py` → `data/youtube.json` — the Sheikh's live lessons from the Rajhi mosque in Makkah's YouTube channel (only titles naming him), checked weekly by `.github/workflows/youtube.yml`; they show first among the videos, one series per book
- `tools/video_titles.py` → `data/video_titles.json` — YouTube titles for the videos the original site embeds without a name (nightly, new videos only)
- `tools/video_groups.json` — the topics the video series are shown under, by the original site's series id; a new series lands in «مرئيات متنوعة» until it is placed (listed in `data/report.json` → `video_groups_unplaced`)

- `tweets/collected/<year>.json` — the Sheikh's tweets from X (@MAAHERALQAHTANY), one file per year, merged from Apify exports by `tools/tweets_merge.py`; new ones arrive every night through `tools/tweets_fetch.py` (X's API, see `review/README.md`)
- `tools/tweets_topics.py` → `tweets/topics.json` (10 topics, suggested per tweet), `tools/tweets_score.py` → `tweets/scores.json` (featured / archive / short replies / announcements)
- `tools/tweets_publish.py` builds what the site shows: every featured and archive tweet except `tweets/hidden.json`, with `tweets/edits.json` and `tweets/topic_edits.json` applied. `build_site.py` writes it as `data/tw.<hash>.json` and makes `/tweets/` («فائدة اليوم»), `/tweets/<topic>/` and `/tweets/time/`
- `review/` — the password-locked desk on Cloudflare where the Sheikh hides or edits tweets (setup in `review/README.md`)

## Refresh the data
`tools/refresh.sh` re-crawls the site and rebuilds `data/catalog.json` (it refuses to overwrite the
catalog if the new crawl has fewer than 90% of the previous items). The GitHub Actions workflow in
`.github/workflows/site.yml` runs it daily, commits any new lessons, and deploys to GitHub Pages.

**Paused since 2027-01-01.** maheralqahtani.org moved to a new layout and is still changing, so the nightly lesson
update is off (tweets, YouTube and the site build still run). Set the repository variable `LESSON_AUTO_UPDATE` to `on`
to turn it back on. The crawler reads the site's old pages, which it still serves behind `?legacy_view=1`
(`LEGACY_VIEW=0` turns that off).

## Scan for review
`.github/workflows/scan.yml` (**Run workflow**, and Fridays) runs `tools/scan.sh`: a full crawl built into a catalog of
its own, compared with `data/catalog.json` and with the previous scan by `tools/scan_compare.py`, and cross-checked with
the site's new layout by `tools/scan_newview.py` (its sitemap, counts and every listing there, which is how lessons
only the new layout shows, such as its new fatwa section, are found; choose **light** for the counts alone). It never changes the catalog. Each scan is saved on the `lesson-scans` branch under
`scans/<date>/`: `report.md` (also on the run's summary page), `changes.json` (every added, missing, moved, renamed or
re-linked lesson and series), the scan's `catalog.json`, `newview.json` and the raw crawl.

## Review and apply
The review desk's **الدروس** page (`review/public/lessons.html`) shows the newest scan's changes to accept or skip. New
lessons and series come accepted; removals, moves and new titles or links wait for a tap. Decisions are kept in D1 and
carry over to later scans. **تطبيق على الموقع** commits `data/lesson_decisions.json` (the scan and the accepted keys) to
`main`; `.github/workflows/apply-scan.yml` then applies only those to `data/catalog.json` with `tools/scan_apply.py`
(with the same 90% backstop), commits it and starts the site build. **فحص جديد** there starts a scan.

One-time setup on GitHub: Settings → Pages → Source: **GitHub Actions**.

## Cloudflare Pages (second host)
Cloudflare redeploys automatically on every push to `main`, so the nightly catalog refresh reaches it too.
In Cloudflare: Workers & Pages → your project → Settings → Build:
- Production branch: `main`
- Framework preset: None
- Build command: `python3 -I tools/build_site.py --out _site --base /`
- Build output directory: `_site`
- Environment variable `SITE_URL`: the canonical address (see below)

Cloudflare Pages also serves `_headers` (security headers). Turn on Web Analytics under the project's
Metrics tab; the site's security policy already allows its script.

## Search engines
Every section and book has its own page (`/book/16/`, `/section/fiqh/`), plus `sitemap.xml` and `robots.txt`.
- **Canonical address:** set `SITE_URL` (GitHub: Settings → Secrets and variables → Actions → Variables;
  Cloudflare: project environment variables) to override the one address Google should index. It
  defaults to `https://sheikhmaheralqahtani.com/` on both hosts, so the GitHub Pages copy and
  sheikhmaher.pages.dev point search engines at the domain. Send visitors there too with a 301 for
  `sheikhmaher.pages.dev` and `www.sheikhmaheralqahtani.com` (Cloudflare Bulk Redirects, keeping the
  path and query); branch previews (`<branch>.sheikhmaher.pages.dev`) are not affected.
- **Search Console:** add the canonical address as a property. Verify with the HTML-tag method by putting
  the token in a `GSC_VERIFICATION` variable (both hosts), or with DNS once the domain is on Cloudflare.
  Then submit `sitemap.xml`.

## Local preview
`python3 -I tools/build_site.py --out /tmp/site --base /` then serve `/tmp/site` with any static server.
Serving the repo folder itself (without the build step) also works, with `#c-16` style links.

## Nightly alarm (Cloudflare Worker)

GitHub's scheduler sometimes skips a night. `worker/nightly.js` runs on a Cloudflare cron at 00:30 UTC and
asks GitHub to start the refresh workflow (the same as pressing **Run workflow**). GitHub's own schedule
stays as a backup; the workflow's `concurrency` group queues the runs, and a second run that night finds
nothing new.

One-time setup:
1. GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**.
   Repository access: only `Mohamed-AH/sheikhmaher`. Permissions: **Actions: Read and write** (nothing else).
   Expiration: the longest allowed; note the date to renew it.
2. Cloudflare → Workers & Pages → **Create** → Worker → name it `sheikhmaher-nightly` → Deploy, then
   **Edit code**, replace it with `worker/nightly.js`, and Deploy.
3. The Worker → Settings → Variables and Secrets → **Add** → type Secret, name `GH_TOKEN`, value the token.
4. The Worker → Settings → Trigger events → **Add** → Cron trigger → `30 0 * * *`.
5. To test, open the Worker's schedule (cron) tab and run it once, then check that a new run
   appeared in GitHub → Actions.

(Or from this folder: `npx wrangler deploy -c worker/wrangler.toml` and `npx wrangler secret put GH_TOKEN -c worker/wrangler.toml`.)

## Backup to Cloudflare R2

`.github/workflows/backup.yml` runs after each nightly refresh (and by hand). `tools/r2_backup.py` copies to the
bucket every audio file the catalog links to that isn't there yet (newest first, up to 30 GB / 5 hours a night,
3 at a time, so the first full copy takes a few nights), and a full git bundle of this repo
(`repo/daily/<date>.bundle`, and `repo/monthly/<yyyy-mm>.bundle` on the 1st). Audio keeps its original path, so
`https://maheralqahtani.org/lfm/files/x.mp3` is backed up as `lfm/files/x.mp3`. Settings: `tools/backup.json`.

One-time setup:
1. Cloudflare → R2 → **Create bucket** `sheikhmaher-audio`.
2. The bucket → Settings → **Custom domains** → connect e.g. `audio.sheikhmaheralqahtani.com`.
3. The bucket → Settings → **Object lifecycle rules**: delete objects with prefix `repo/daily/` after 30 days,
   and `repo/monthly/` after 365 days.
4. R2 → **Manage API tokens** → Create → *Object Read & Write*, only this bucket. Copy the Access Key ID, the
   Secret Access Key, and your Account ID.
5. GitHub → the repo → Settings → Secrets and variables → Actions → add `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`. Then Actions → **Back up to R2** → Run workflow, to start the first copy.
6. Put the custom domain in `tools/backup.json` as `public_url` (e.g. `https://audio.sheikhmaheralqahtani.com/`).
   From then on the player plays the R2 copy whenever an original file fails to load.

To restore the repo: download any bundle and `git clone sheikhmaher.bundle sheikhmaher`.
