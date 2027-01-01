"""Apply the changes accepted on the review page to the catalog: only those, nothing else from the scan.

usage: python3 -I tools/scan_apply.py CURRENT_catalog.json SCAN_catalog.json SCAN_changes.json DECISIONS.json OUT_catalog.json

DECISIONS is data/lesson_decisions.json, written by the review desk: {"scan": "<stamp>", "accept": ["<change key>", ...]}.
Each accepted change is looked up in the scan's changes.json (tools/scan_compare.py) and done against CURRENT, with the
lesson itself (its exact entry: title, audio link, date) taken from the scan's catalog. Counts are then worked out again
from what each series holds. A change that no longer fits (its series is gone, it was done already) is skipped and
listed. Prints a JSON summary; the last line says how many were applied.
"""
import copy, json, sys

cur_p, scan_p, ch_p, dec_p, out_p = sys.argv[1:6]
cur, scan = json.load(open(cur_p)), json.load(open(scan_p))
changes = {c['key']: c for c in json.load(open(ch_p))['changes'] if 'key' in c}
dec = json.load(open(dec_p))
accept = [k for k in dict.fromkeys(dec.get('accept', []))]

out = copy.deepcopy(cur)
cats = out['cats']
secs = {f"section:{s['id']}": s for s in out['sections']}
scats = scan['cats']
ssecs = {f"section:{s['id']}": s for s in scan['sections']}
FIELD = {'lesson': 'l', 'article': 'a', 'video': 'v'}
done, skipped = [], []


def holder(h, in_scan=False):
    """the dict a holder key ('series:12' or 'section:7') names"""
    kind, i = h.split(':', 1)
    if kind == 'series':
        return (scats if in_scan else cats).get(i)
    return (ssecs if in_scan else secs).get(h)


def ident(x):
    return x[0] if isinstance(x, list) else x


def entry(kind, iid, h):
    """the item's exact entry in the scan, from holder h (or anywhere in the scan)"""
    f = FIELD[kind]
    for hh in ([h] if h else []) + [f'series:{k}' for k in scats] + list(ssecs):
        c = holder(hh, True)
        if c:
            for x in c.get(f, []):
                if ident(x) == iid:
                    return x
    return None


def put(kind, iid, h):
    c, f = holder(h), FIELD[kind]
    if c is None:
        return False
    x = entry(kind, iid, h)
    if x is None:
        return False
    if any(ident(y) == iid for y in c.setdefault(f, [])):
        return True
    c[f].append(copy.deepcopy(x))
    # keep the scan's order for this holder
    order = {ident(y): n for n, y in enumerate((holder(h, True) or {}).get(f, []))}
    c[f].sort(key=lambda y: order.get(ident(y), 10 ** 12))
    return True


def take(kind, iid, holders=None):
    f, n = FIELD[kind], 0
    for h in holders or ([f'series:{k}' for k in cats] + list(secs)):
        c = holder(h)
        if c and f in c:
            before = len(c[f])
            c[f] = [y for y in c[f] if ident(y) != iid]
            n += before - len(c[f])
    return n


def detach(sid):
    """take series sid out of its parent's kids, or its section's list"""
    for c in cats.values():
        if sid in c.get('kids', []):
            c['kids'] = [k for k in c['kids'] if k != sid]
    for s in out['sections']:
        if sid in s.get('series', []):
            s['series'] = [k for k in s['series'] if k != sid]
        for g in s.get('groups', []) or []:
            if sid in g[1]:
                g[1] = [k for k in g[1] if k != sid]


def attach(sid):
    """put series sid where the scan has it: under its parent, or in its section's list, in the scan's order"""
    sc = scats[str(sid)]
    up = sc.get('up')
    if up is not None and str(up) in cats:
        kids = cats[str(up)].setdefault('kids', [])
        if sid not in kids:
            order = {k: n for n, k in enumerate(scats.get(str(up), {}).get('kids', []))}
            kids.append(sid); kids.sort(key=lambda k: order.get(k, 10 ** 12))
        cats[str(sid)]['up'] = up
        return True
    for key, s in ssecs.items():
        if sid in s.get('series', []) and key in secs:
            lst = secs[key].setdefault('series', [])
            if sid not in lst:
                order = {k: n for n, k in enumerate(s['series'])}
                lst.append(sid); lst.sort(key=lambda k: order.get(k, 10 ** 12))
            cats[str(sid)]['up'] = None
            return True
    return False


# series first (so lessons have somewhere to go), then lessons, then removals of series
ORDER = ['series_added', 'series_renamed', 'series_moved', 'added', 'moved', 'retitled', 'audio_changed', 'missing',
         'series_missing']
for typ in ORDER:
    for k in accept:
        c = changes.get(k)
        if not c or c['type'] != typ:
            continue
        ok = False
        if typ == 'series_added':
            sid = c['id']
            if str(sid) not in cats and str(sid) in scats:
                cats[str(sid)] = {**copy.deepcopy(scats[str(sid)]), 'l': [], 'a': [], 'v': [], 'kids': []}
                ok = attach(sid)
        elif typ == 'series_renamed':
            if str(c['id']) in cats:
                cats[str(c['id'])]['t'] = c['new']; ok = True
        elif typ == 'series_moved':
            if str(c['id']) in cats and str(c['id']) in scats:
                detach(c['id']); ok = attach(c['id'])
        elif typ == 'added':
            ok = any([put(c['kind'], c['id'], h) for h in c['at']])
        elif typ == 'moved':
            took = take(c['kind'], c['id'], [h for h in c['from'] if h not in c['to']])
            ok = all([put(c['kind'], c['id'], h) for h in c['to']]) or took > 0
        elif typ in ('retitled', 'audio_changed'):
            f = FIELD[c['kind']]
            for cc in list(cats.values()) + out['sections']:
                for n, y in enumerate(cc.get(f, [])):
                    if ident(y) == c['id'] and isinstance(y, list):
                        if typ == 'retitled': y[1] = c['new']
                        else: y[2] = c['new']
                        ok = True
        elif typ == 'missing':
            ok = take(c['kind'], c['id']) > 0
        elif typ == 'series_missing':
            sid = c['id']
            if str(sid) in cats:
                if any(cats[str(sid)].get(f) for f in 'lav') or cats[str(sid)].get('kids'):
                    skipped.append({'key': k, 'why': 'the series still holds lessons or sub-series here; accept their removal or move first'})
                    continue
                detach(sid); del cats[str(sid)]; ok = True
        (done if ok else skipped).append({'key': k} if ok else {'key': k, 'why': 'no longer fits the catalog (done already, or its series is missing)'})

for k in accept:
    if k not in changes:
        skipped.append({'key': k, 'why': 'not in this scan'})


# counts again, from what each series and section holds (the same sums tools/build_catalog.py makes)
def total(cid, stack=()):
    if cid in stack or cid not in cats:
        return 0
    c = cats[cid]
    c['n'] = len(c.get('l', [])) + len(c.get('a', [])) + len(c.get('v', [])) + sum(total(str(k), stack + (cid,)) for k in c.get('kids', []))
    return c['n']


for cid in cats:
    total(cid)
for s in out['sections']:
    s['series'] = [k for k in s.get('series', []) if str(k) in cats]
    s['n'] = sum(cats[str(k)]['n'] for k in s['series']) + len(s.get('l', [])) + len(s.get('a', []))
# a text's count (tools/books.json) is kept as the build made it, moved only by what changed in its series
old_cats = cur['cats']
for t in out.get('texts', []):
    gone = [i for i in t['ids'] if str(i) not in cats]
    t['ids'] = [i for i in t['ids'] if str(i) in cats]
    t['n'] += sum(cats[str(i)]['n'] - old_cats.get(str(i), {}).get('n', 0) for i in t['ids']) \
        - sum(old_cats.get(str(i), {}).get('n', 0) for i in gone)
out['built'] = scan.get('built', out.get('built'))
json.dump(out, open(out_p, 'w'), ensure_ascii=False, separators=(',', ':'))
old_n, new_n = sum(s['n'] for s in cur['sections']), sum(s['n'] for s in out['sections'])
print(json.dumps({'applied': done, 'skipped': skipped, 'items': [old_n, new_n]}, ensure_ascii=False, indent=1))
print(f'applied {len(done)} of {len(accept)} accepted changes; items {old_n} -> {new_n}')
