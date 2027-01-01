#!/usr/bin/env bash
# One full scan of maheralqahtani.org, for review: builds a catalog from a fresh crawl into OUT_DIR and compares it
# with data/catalog.json (and with PREVIOUS_DIR's scan, when given). It never changes data/catalog.json.
# usage: tools/scan.sh OUT_DIR [PREVIOUS_DIR]     env: NEWVIEW=full also reads every series in their new layout
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$(realpath -m "$1"); PREV=${2:+$(realpath -m "$2")}
mkdir -p "$OUT"; W=$(mktemp -d)
python3 -I tools/crawl.py "$W/cache" "$W/data.json"
python3 -I tools/date_urls.py "$W/data.json" > "$W/urls.txt"
mkdir -p "$W/dcache" && python3 -I tools/prefetch.py "$W/dcache" "$W/urls.txt" 4
python3 -I tools/build_catalog.py "$W/data.json" "$W/dcache" "$W/catalog.json" "$W/report.json"
# titles for videos new since the last lookup go into this checkout's data/video_titles.json, which the scan job
# never commits to main; then rebuild with them
python3 -I tools/video_titles.py "$W/catalog.json" data/video_titles.json
python3 -I tools/build_catalog.py "$W/data.json" "$W/dcache" "$OUT/catalog.json" "$OUT/build-report.json"
python3 -I tools/scan_newview.py "$W/nvcache" "$OUT/newview.json" ${NEWVIEW:+$([ "$NEWVIEW" = full ] && echo --lessons)}
gzip -c "$W/data.json" > "$OUT/crawl.json.gz"
python3 -I tools/scan_compare.py data/catalog.json "$OUT/catalog.json" "$OUT/newview.json" "$OUT" ${PREV:+"$PREV/catalog.json"} --crawl="$W/data.json"
