"""Compare a lesson scan with the catalog the site shows now, and with the scan before it. Reads only; writes a report.

usage: python3 -I tools/scan_compare.py CURRENT_catalog.json SCAN_catalog.json SCAN_newview.json OUT_DIR [PREVIOUS_catalog.json]
       [--crawl=SCAN_crawl.json]   (the raw crawl: every page id the old layout lists, before our catalog's rules)

CURRENT is data/catalog.json. SCAN is the catalog built from a fresh crawl (tools/scan.sh), never copied over CURRENT
here. OUT_DIR gets changes.json (every change, one entry per lesson or series, for the review page) and report.md.
"""
import json, os, sys, time
from collections import Counter

args = [a for a in sys.argv[1:] if not a.startswith('--crawl=')]
crawl_p = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--crawl=')), None)
cur_p, scan_p, nv_p, out_dir = args[:4]
prev_p = args[4] if len(args) > 4 and os.path.exists(args[4]) else None
os.makedirs(out_dir, exist_ok=True)


def flatten(c):
    """items: (kind, id) -> {t, u, d, at: sorted holders}; series: id -> {t, n, up, p}"""
    items, series = {}, {}

    def add(kind, x, holder):
        key = f'{kind}:{x[0]}'
        it = items.setdefault(key, {'kind': kind, 'id': x[0], 't': x[1], 'u': '', 'd': '', 'at': []})
        if kind != 'article' and len(x) > 2 and isinstance(x[2], str):
            if kind == 'video':
                it['d'] = it['d'] or x[2]
            else:
                it['u'] = it['u'] or x[2]
        if len(x) > 3 and isinstance(x[3], str):
            it['d'] = it['d'] or x[3]
        it['at'].append(holder)

    for s in c['sections']:
        for x in s.get('l', []): add('lesson', x, f"section:{s['id']}")
        for x in s.get('a', []): add('article', x, f"section:{s['id']}")
    for cid, v in c['cats'].items():
        series[cid] = {'t': v['t'], 'n': v.get('n', 0), 'listed': v.get('listed'), 'up': v.get('up'), 'p': v.get('p')}
        for x in v.get('l', []): add('lesson', x, f'series:{cid}')
        for x in v.get('a', []): add('article', x, f'series:{cid}')
        for x in v.get('v', []): add('video', x, f'series:{cid}')
    for it in items.values():
        it['at'] = sorted(set(it['at']))
    totals = {s['key']: s['n'] for s in c['sections']}
    flatten.ids = {s['key']: s['id'] for s in c['sections']}
    return items, series, totals


def diff(a, b):
    """changes going from catalog a to catalog b"""
    ia, sa, ta = a
    ib, sb, tb = b
    ch = []
    for k in sorted(set(ib) - set(ia), key=str):
        ch.append({'type': 'added', **{f: ib[k][f] for f in ('kind', 'id', 't', 'u', 'd', 'at')}})
    for k in sorted(set(ia) - set(ib), key=str):
        ch.append({'type': 'missing', **{f: ia[k][f] for f in ('kind', 'id', 't', 'u', 'd', 'at')}})
    for k in sorted(set(ia) & set(ib), key=str):
        x, y = ia[k], ib[k]
        base = {'kind': x['kind'], 'id': x['id'], 't': y['t'], 'at': y['at']}
        if x['at'] != y['at']: ch.append({'type': 'moved', **base, 'from': x['at'], 'to': y['at']})
        if x['t'] != y['t']: ch.append({'type': 'retitled', **base, 'old': x['t'], 'new': y['t']})
        if x['u'] != y['u']: ch.append({'type': 'audio_changed', **base, 'old': x['u'], 'new': y['u']})
    for k in sorted(set(sb) - set(sa), key=int):
        ch.append({'type': 'series_added', 'id': int(k), 't': sb[k]['t'], 'n': sb[k]['n'], 'up': sb[k]['up']})
    for k in sorted(set(sa) - set(sb), key=int):
        ch.append({'type': 'series_missing', 'id': int(k), 't': sa[k]['t'], 'n': sa[k]['n'], 'up': sa[k]['up']})
    for k in sorted(set(sa) & set(sb), key=int):
        x, y = sa[k], sb[k]
        if x['t'] != y['t']: ch.append({'type': 'series_renamed', 'id': int(k), 'old': x['t'], 'new': y['t']})
        if x['up'] != y['up']: ch.append({'type': 'series_moved', 'id': int(k), 't': y['t'], 'from': x['up'], 'to': y['up']})
    sections = {k: [ta.get(k, 0), tb.get(k, 0)] for k in sorted(set(ta) | set(tb))}
    return ch, sections


cur, scan = json.load(open(cur_p)), json.load(open(scan_p))
nv = json.load(open(nv_p)) if os.path.exists(nv_p) else {}
A, B = flatten(cur), flatten(scan)
changes, sections = diff(A, B)

# cross-check with the new layout: lessons the site's sitemap lists that the old-view crawl didn't find, and back
site_ids = set(nv.get('sitemap', {}).get('lessons', []))
scan_ids = {it['id'] for it in B[0].values() if it['kind'] in ('lesson', 'article')}
if crawl_p:
    import gzip
    raw = json.load(gzip.open(crawl_p) if crawl_p.endswith('.gz') else open(crawl_p))
    for holder in list(raw['cats'].values()) + list(raw['sections'].values()):
        scan_ids |= {f['id'] for f in holder.get('files', []) + holder.get('articles', [])}
cross = {}
if site_ids:
    only_site = sorted(site_ids - scan_ids)
    only_scan = sorted(scan_ids - site_ids)
    videos = sum(1 for it in B[0].values() if it['kind'] == 'video')
    cross = {'sitemap_lessons': len(site_ids), 'scan_lessons': len(scan_ids), 'scan_videos': videos,
             'in_sitemap_not_scan': only_site, 'in_scan_not_sitemap': only_scan}
    top = {k: v for k, v in nv.get('series', {}).items() if v.get('count') is not None}
    counts = []
    for k, v in top.items():
        mine = B[1].get(k)
        # their new layout totals a series with its sub-series (the old one showed 0 for those), and our catalog
        # also moves and groups lessons, so only a count that matches neither the old listing nor our total is odd
        if mine and v['count'] not in (mine['n'], mine.get('listed')):
            counts.append({'id': int(k), 't': v['title'] or mine['t'], 'new_layout': v['count'],
                           'listed': mine.get('listed'), 'scan': mine['n']})
    cross['count_mismatch'] = sorted(counts, key=lambda x: -abs(x['new_layout'] - x['scan']))
    if any('lessons' in v for v in nv.get('series', {}).values()):
        nv_at = {}
        for k, v in nv['series'].items():
            for lid, *_ in v.get("lessons", []):
                nv_at.setdefault(lid, set()).add(f'series:{k}')
        for v in nv.get('sections', {}).values():
            for lid, *_ in v.get('lessons', []):
                nv_at.setdefault(lid, set())
        cross['new_layout_lessons'] = len(nv_at)
        # pages their new layout lists that the old layout doesn't: new there, e.g. the fatwa section (2027)
        info = {}
        for k, v in nv['series'].items():
            for x in v.get('lessons', []):
                info.setdefault(x[0], {'id': x[0], 't': x[1], 'd': x[2], 'badge': x[3] if len(x) > 3 else '',
                                       'series': int(k), 'series_t': v.get('title', ''), 'page': v.get('page')})
        for k, v in nv.get('sections', {}).items():
            for x in v.get('lessons', []):
                info.setdefault(x[0], {'id': x[0], 't': x[1], 'd': x[2], 'badge': x[3] if len(x) > 3 else '',
                                       'series': None, 'series_t': x[4] if len(x) > 4 else '', 'page': int(k)})
        only = [info[i] for i in sorted(set(info) - scan_ids)]
        # videos are kept by YouTube id, so a video page here may well be one we already have
        vids = [x for x in only if x['badge'] == 'مرئي']
        only = [x for x in only if x['badge'] != 'مرئي']
        cross['new_layout_only'] = len(only)
        cross['new_layout_only_videos'] = len(vids)
        for x in only:
            changes.append({'type': 'new_layout_only', 'kind': 'lesson', **x})

# one stable key per change, the same in every scan, so a decision on the review page carries over to later scans
for c in changes:
    c['key'] = f"{c['type']}:{c['kind']}:{c['id']}" if 'kind' in c else f"{c['type']}:{c['id']}"
kinds = Counter(c['type'] for c in changes)
stable = None
if prev_p:
    prev_changes, _ = diff(flatten(json.load(open(prev_p))), B)
    stable = {'changes_since_previous_scan': len(prev_changes),
              'by_type': dict(Counter(c['type'] for c in prev_changes))}

# names of the series and sections the changes mention, for the review page
names = {f'series:{k}': v['t'] for k, v in {**A[1], **B[1]}.items()}
names.update({f"section:{x['id']}": x['t'] for x in cur['sections'] + scan['sections']})
used = set()
for c in changes:
    used |= set(c.get('at', []) + c.get('from', []) + c.get('to', []) if isinstance(c.get('from', []), list) else c.get('at', []))
    if c['type'].startswith('series_'):
        used |= {f"series:{c['id']}", f"series:{c.get('up')}", f"series:{c.get('from')}", f"series:{c.get('to')}"}
    if c['type'] == 'new_layout_only' and c.get('series'):
        used.add(f"series:{c['series']}")
names = {k: v for k, v in names.items() if k in used}
summary = {'built': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'current_built': cur.get('built'),
           'scan_built': scan.get('built'), 'by_type': dict(kinds), 'sections': sections,
           'cross_check': cross, 'since_previous_scan': stable}
json.dump({'summary': summary, 'names': names, 'changes': changes}, open(os.path.join(out_dir, 'changes.json'), 'w'),
          ensure_ascii=False, indent=0)

# ---------- report.md ----------
TYPES = [('added', 'New lessons'), ('missing', 'Lessons we have that the scan did not find'),
         ('moved', 'Lessons in a different series'), ('retitled', 'Lessons with a new title'),
         ('audio_changed', 'Lessons with a new audio link'), ('series_added', 'New series'),
         ('series_missing', 'Series we have that the scan did not find'), ('series_renamed', 'Renamed series'),
         ('series_moved', 'Series under a different parent'),
         ('new_layout_only', 'Only in their new layout (the old layout does not list them)')]
tnames = {k: v['t'] for k, v in {**A[1], **B[1]}.items()}


def where(h):
    return ', '.join((tnames.get(x.split(':')[1], x) if x.startswith('series:') else x) for x in h)


L = [f"# Lesson scan report", '',
     f"Scan of maheralqahtani.org built {summary['scan_built']}, compared with our catalog built {summary['current_built']}.",
     'Nothing here has been applied to the site.', '',
     '| Change | Count |', '|---|---:|']
L += [f'| {label} | {kinds.get(k, 0):,} |' for k, label in TYPES]
nvs = nv.get('sections', {})
sec_id = flatten.ids
cnt = lambda k: (nvs.get(str(sec_id.get(k)), {}).get('count'))
L += ['', '## Items per section', '', 'Ours, this scan (their old layout), and the count their new layout shows.', '',
      '| Section | Ours | Scan | Difference | New layout |', '|---|---:|---:|---:|---:|']
L += [f"| {k} | {a:,} | {b:,} | {b - a:+,} | {f'{cnt(k):,}' if cnt(k) is not None else '—'} |" for k, (a, b) in sections.items()]
known = {str(i) for i in sec_id.values()}
L += [f"| {v['title'] or 'page ' + k} (page {k}, not in ours) | — | — | — | {v['count']:,} |"
      for k, v in nvs.items() if k not in known and v.get('count')]
tot_a, tot_b = sum(a for a, _ in sections.values()), sum(b for _, b in sections.values())
L += [f'| **All** | **{tot_a:,}** | **{tot_b:,}** | **{tot_b - tot_a:+,}** | |', '']
if stable is not None:
    L += ['## Since the previous scan', '',
          f"{stable['changes_since_previous_scan']:,} changes" +
          (': ' + ', '.join(f'{v:,} {k}' for k, v in stable['by_type'].items()) if stable['by_type'] else
           '. Their site looks settled between these two scans.'), '']
if cross:
    L += ['## Cross-check with the new layout', '',
          f"Their sitemap lists {cross['sitemap_lessons']:,} pages; the scan found {cross['scan_lessons']:,} lessons and articles "
          f"and {cross['scan_videos']:,} videos. Videos are kept by their YouTube id, not their page number, so they "
          "can't be matched one by one here.",
          f"- In the sitemap but not in the scan: {len(cross['in_sitemap_not_scan']):,}"
          f" (about {len(cross['in_sitemap_not_scan']) - cross['scan_videos']:+,} once the videos are taken out)",
          f"- In the scan but not in the sitemap: {len(cross['in_scan_not_sitemap']):,}",
          f"- Series whose new-layout count matches neither their old layout nor our total (mostly off by one or two): {len(cross['count_mismatch'])}"]
    if 'new_layout_lessons' in cross:
        L.append(f"- Pages read from the new layout's listings: {cross['new_layout_lessons']:,}. The old layout doesn't list "
                 f"{cross['new_layout_only']:,} of them (see the last list below). Video pages are left out of that: "
                 f"we keep videos by YouTube id, so they can't be matched by page ({cross['new_layout_only_videos']:,} "
                 f"video pages there; {cross['scan_videos']:,} videos in the scan)")
    L.append('')
    if cross['in_sitemap_not_scan']:
        L += ['First ones in the sitemap but not in the scan: ' + ', '.join(
            f'[{i}](https://maheralqahtani.org/details/{i})' for i in cross['in_sitemap_not_scan'][:30]), '']
    if cross['count_mismatch']:
        L += ['| Series | New layout | Old layout | Our total |', '|---|---:|---:|---:|']
        L += [f"| {x['t']} ({x['id']}) | {x['new_layout']:,} | {x['listed']} | {x['scan']:,} |" for x in cross['count_mismatch'][:30]]
        L.append('')
LIMIT = 60
for k, label in TYPES:
    rows = [c for c in changes if c['type'] == k]
    if not rows: continue
    L += [f'## {label} ({len(rows):,})', '']
    for c in rows[:LIMIT]:
        link = f"https://maheralqahtani.org/details/{c['id']}" if c.get('kind') in ('lesson', 'article') else ''
        if k in ('added', 'missing'):
            L.append(f"- [{c['t']}]({link}) — {where(c['at'])}" if link else f"- {c['t']} ({c['kind']} {c['id']}) — {where(c['at'])}")
        elif k == 'moved':
            L.append(f"- {c['t']} ({c['id']}): {where(c['from'])} → {where(c['to'])}")
        elif k in ('retitled', 'audio_changed', 'series_renamed'):
            L.append(f"- {c['id']}: {c['old']} → {c['new']}")
        elif k == 'new_layout_only':
            L.append(f"- [{c['t']}]({link}) — {c['badge']}, {c['d']}, {c['series_t']} ({c['series']})")
        elif k == 'series_moved':
            L.append(f"- {c['t']} ({c['id']}): under {tnames.get(str(c['from']), c['from'])} → {tnames.get(str(c['to']), c['to'])}")
        else:
            L.append(f"- {c['t']} ({c['id']}), {c['n']:,} items")
    if len(rows) > LIMIT:
        L.append(f'- … and {len(rows) - LIMIT:,} more in changes.json')
    L.append('')
open(os.path.join(out_dir, 'report.md'), 'w').write('\n'.join(L))
print(json.dumps({'by_type': dict(kinds), 'items': [tot_a, tot_b]}, ensure_ascii=False))
