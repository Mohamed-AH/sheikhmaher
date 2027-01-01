"""Cross-check for a lesson scan, read from maheralqahtani.org's new layout (2027) rather than its old pages.

About 15 requests by default: the sitemap (every lesson id and series id the site lists), one audio page, whose
sidebar lists the top-level series with their counts, and each section's first page, for its count. With --lessons it also reads every series the sitemap or the
sidebar names, page by page in the new layout and every section (20 lessons a page, so about 1,700 requests): title, count, parent
series, and each lesson's id, title and date.

usage: python3 -I tools/scan_newview.py CACHE_DIR OUT.json [--lessons]
"""
import html, json, os, re, sys, hashlib, time, urllib.request
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor

BASE = 'https://maheralqahtani.org'
CACHE, OUT = sys.argv[1], sys.argv[2]
LESSONS = '--lessons' in sys.argv
os.makedirs(CACHE, exist_ok=True)


def fetch(url):
    fn = os.path.join(CACHE, hashlib.md5(url.encode()).hexdigest() + '.html')
    if os.path.exists(fn):
        return open(fn, encoding='utf-8', errors='replace').read()
    err = None
    for i in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (skin-site indexer)'})
            s = urllib.request.urlopen(req, timeout=60).read().decode('utf-8', 'replace')
            open(fn, 'w', encoding='utf-8').write(s)
            return s
        except Exception as e:
            err = e
            time.sleep(2 ** i)
    print('FAIL', url, err, file=sys.stderr)
    return ''


def num(t):
    t = re.sub(r'[^\d٠-٩]', '', t or '')
    return int(t.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))) if t else None


class Tree(HTMLParser):
    """the sidebar's series tree: <li><div class="category-row"><a href="/page/P?category_id=ID">
    <span class="category-title">T</span><span class="count">N</span></a>..</div><ul>children</ul></li>"""

    def __init__(self):
        super().__init__()
        self.stack = []          # category id of each open <li> (None when the li isn't a series)
        self.series = {}
        self.cur = None          # series whose link we are inside
        self.span = None

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag == 'li':
            self.stack.append(None)
        elif tag == 'a' and self.stack:
            m = re.match(r'/page/(\d+)\?category_id=(\d+)', a.get('href', ''))
            if m:
                cid = int(m.group(2))
                up = next((x for x in reversed(self.stack[:-1]) if x is not None), None)
                self.series.setdefault(cid, {'page': int(m.group(1)), 'title': '', 'count': None, 'up': up})
                self.stack[-1] = cid
                self.cur = cid
        elif tag == 'span' and self.cur is not None:
            self.span = a.get('class', '')

    def handle_endtag(self, tag):
        if tag == 'li' and self.stack:
            self.stack.pop()
        elif tag == 'a':
            self.cur = None
        elif tag == 'span':
            self.span = None

    def handle_data(self, d):
        if self.cur is None or not self.span:
            return
        s = self.series[self.cur]
        if 'category-title' in self.span:
            s['title'] = (s['title'] + d).strip()
        elif 'count' in self.span:
            s['count'] = num(d)


out = {'built': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'view': 'new'}
sm = fetch(f'{BASE}/sitemap.xml')
locs = re.findall(r'<loc>([^<]+)</loc>', sm)
out['sitemap'] = {
    'lessons': sorted({int(m.group(1)) for u in locs for m in [re.search(r'/details/(\d+)', u)] if m}),
    'series': sorted({int(m.group(1)) for u in locs for m in [re.search(r'category_id=(\d+)', u)] if m}),
}
# the page (section) each sitemap series sits under, e.g. /page/5?category_id=974 for a fatwa topic
sm_page = {int(m.group(2)): int(m.group(1)) for u in locs for m in [re.search(r'/page/(\d+)\?category_id=(\d+)', u)] if m}
page = fetch(f'{BASE}/page/1/x')
t = Tree()
t.feed(re.sub(r'<script.*?</script>', '', page, flags=re.S))
out['series'] = {str(k): v for k, v in sorted(t.series.items())}
print(f"sitemap: {len(out['sitemap']['lessons'])} lessons, {len(out['sitemap']['series'])} series;"
      f" tree: {len(t.series)} series", file=sys.stderr)

CARD = re.compile(r'<article class="card">.*?<time>([^<]*)</time>.*?<a title="[^"]*" href="/details/(\d+)">(.*?)</a>'
                  r'.*?</article>', re.S)


def listing(url, s):
    """every card of a listing in the new layout, page by page; fills s with the page's title, count and parent"""
    res, seen = [], set()
    while url and url not in seen and len(seen) < 400:
        seen.add(url)
        p = fetch(url)
        if len(seen) == 1:
            h = re.search(r'<h1>(.*?)</h1>', p, re.S)
            n = re.search(r'class="result-count"[^>]*>([^<]*)', p)
            crumbs = re.search(r'class="breadcrumbs">(.*?)</div>', p, re.S)
            ups = re.findall(r'category_id=(\d+)', crumbs.group(1)) if crumbs else []
            s.update(title=html.unescape(re.sub(r'<[^>]+>', '', h.group(1))).strip() if h else s.get('title', ''),
                     count=num(n.group(1)) if n else s.get('count'), up=int(ups[-1]) if ups else None,
                     missing='خطأ 404' in p or not h)
        for m in CARD.finditer(p):
            c = m.group(0)
            res.append([int(m.group(2)), html.unescape(re.sub(r'<[^>]+>', '', m.group(3))).strip(), m.group(1).strip(),
                        html.unescape(c.split('class="badge">', 1)[1].split('<', 1)[0]) if 'class="badge">' in c else '',
                        html.unescape(c.split('class="category-caption">', 1)[1].split('<', 1)[0]) if 'class="category-caption">' in c else ''])
        if not LESSONS:
            break
        n = re.search(r'<a href="([^"]*[?&]page=\d+[^"]*)">التالي</a>', p)
        url = BASE + html.unescape(n.group(1)).split('#')[0] if n else None
    return res


def lessons(cid):
    s = t.series.setdefault(cid, {'page': sm_page.get(cid, 7), 'title': '', 'count': None, 'up': None})
    return cid, listing(f"{BASE}/page/{s['page']}?category_id={cid}", s)


# each section's own page: its title and count (and, with --lessons, every card it lists, which includes loose
# lessons outside any series and sections the old layout doesn't have, such as the fatwas, page 5).
# Page 1 («جميع الصوتيات», every audio) and 6 (contact) are left out.
def section(p):
    s = {'title': '', 'count': None}
    res = listing(f'{BASE}/page/{p}/x', s)
    s.pop('up', None); s.pop('missing', None)
    if LESSONS:
        s['lessons'] = res
    return p, s


with ThreadPoolExecutor(4) as pool:
    out['sections'] = {str(p): s for p, s in pool.map(section, [p for p in range(2, 16) if p != 6])}
    if LESSONS:
        for cid, res in pool.map(lessons, sorted(set(t.series) | set(out['sitemap']['series']))):
            t.series[cid]['lessons'] = res
out['series'] = {str(k): v for k, v in sorted(t.series.items())}
print('sections:', {k: v['count'] for k, v in out['sections'].items()}, file=sys.stderr)
if LESSONS:
    print('lessons read:', len({x[0] for v in list(t.series.values()) + list(out['sections'].values())
                                for x in v.get('lessons', [])}), file=sys.stderr)
json.dump(out, open(OUT, 'w'), ensure_ascii=False)
