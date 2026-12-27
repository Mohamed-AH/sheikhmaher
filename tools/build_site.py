"""Build the deployable site: one real HTML page per section and per book, so search engines
can index them, plus sitemap.xml, robots.txt, 404.html and Cloudflare _headers.

Usage:
  python3 -I tools/build_site.py --out _site --base /sheikhmaher/ --site-url https://sheikhmaheralqahtani.com/

  --base       path the site is served under ("/" on Cloudflare Pages or a custom domain)
  --site-url   the canonical address (the one you register in Google Search Console)
  SITE_URL (env)          same as --site-url
  CF_BEACON_TOKEN (env)   adds Cloudflare Web Analytics on hosts that don't inject it themselves
  GSC_VERIFICATION (env)  Google Search Console HTML-tag verification token (home page only)
"""
import argparse, html, json, os, re, shutil
from datetime import datetime, timedelta, timezone

ap = argparse.ArgumentParser()
ap.add_argument('--out', default='_site')
ap.add_argument('--base', default='/')
ap.add_argument('--site-url', default=os.environ.get('SITE_URL', ''))
args = ap.parse_args()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = '/' + args.base.strip('/') + '/' if args.base.strip('/') else '/'
SITE = (args.site_url.rstrip('/') + '/') if args.site_url else ''
# The one address search engines index and link previews point to. Every copy of the site (GitHub Pages,
# sheikhmaher.pages.dev, www.) names it as canonical.
DOMAIN = 'https://sheikhmaheralqahtani.com/'
# On Cloudflare Pages without SITE_URL: production builds use the domain; branch previews use their own
# address, so a preview's link card and sitemap stay on the preview
if not SITE and os.environ.get('CF_PAGES_URL'):
    SITE = DOMAIN if os.environ.get('CF_PAGES_BRANCH') == 'main' else os.environ['CF_PAGES_URL'].rstrip('/') + BASE
OUT = os.path.abspath(args.out)
ORIGIN = 'https://maheralqahtani.org'
SITE_NAME = 'مكتبة معرفة السنن والآثار للشيخ ماهر القحطاني حفظه الله'
SHEIKH = 'فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله'
BEACON = os.environ.get('CF_BEACON_TOKEN', '').strip()
# where the tweets pages send their anonymous counts: the review desk's /e (review/worker.js). STATS_URL= (empty) turns it off.
STATS_URL = os.environ.get('STATS_URL', 'https://review.sheikhmaheralqahtani.com/e').strip()
GSC = os.environ.get('GSC_VERIFICATION', '').strip()  # Google Search Console HTML-tag token
YANDEX = '9f5bf363b7b46de6'  # Yandex Webmaster site-verification token (public, home page only)

cat = json.load(open(os.path.join(ROOT, 'data', 'catalog.json')))
# the R2 copy of the audio (tools/backup.json): the player falls back to it when an original file fails
MIRROR = json.load(open(os.path.join(ROOT, 'tools', 'backup.json'), encoding='utf-8')).get('public_url', '').strip()
if MIRROR:
    MIRROR = MIRROR.rstrip('/') + '/'
    cat['mirror'] = MIRROR
# the browser gets a compact copy under a name that changes with its content, so it can keep it for good:
# audio links lose their common start (the app puts it back) and the JSON has no spaces
FILES = 'https://maheralqahtani.org/lfm/files/admin/'
def _compact(o):
    import copy
    o = copy.deepcopy(o)
    for c in list(o['cats'].values()) + o['sections']:
        for l in c.get('l', []):
            if isinstance(l[2], str) and l[2].startswith(FILES): l[2] = '~' + l[2][len(FILES):]
    return json.dumps(o, ensure_ascii=False, separators=(',', ':'))
CAT_JSON = _compact(cat)
import hashlib
CAT_PATH = 'data/c.' + hashlib.sha256(CAT_JSON.encode()).hexdigest()[:10] + '.json'
# the Sheikh's tweets (tools/tweets_publish.py), under a content-hashed name like the catalog
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves out this folder
from tweets_publish import build as build_tweets
TWD = build_tweets()
TW_JSON = json.dumps(TWD, ensure_ascii=False, separators=(',', ':'))
TW_PATH = 'data/tw.' + hashlib.sha256(TW_JSON.encode()).hexdigest()[:10] + '.json'
# the featured tweets alone, so «فائدة اليوم» shows without downloading all of them; the full file loads for topics, years and search
# his newest tweets, featured or not: «جديد الشيخ» on the tweets page and the home page, and the new-tweets marker
NEWEST = TWD['tweets'][:12]
TWF_JSON = json.dumps({**TWD, 'total': len(TWD['tweets']), 'tweets': [t for t in TWD['tweets'] if t[4]], 'newest': NEWEST}, ensure_ascii=False, separators=(',', ':'))
TWF_PATH = 'data/twf.' + hashlib.sha256(TWF_JSON.encode()).hexdigest()[:10] + '.json'
TWN_JSON = json.dumps({'topics': TWD['topics'], 'tweets': NEWEST}, ensure_ascii=False, separators=(',', ':'))   # a few KB for the home page
TWN_PATH = 'data/twn.' + hashlib.sha256(TWN_JSON.encode()).hexdigest()[:10] + '.json'
C = {int(k): v for k, v in cat['cats'].items()}
S = cat['sections']
SEC = {s['key']: s for s in S}
cat_section = {}
for s in S:
    stack = list(s['series'])
    while stack:
        i = stack.pop()
        if i in cat_section or i not in C: continue
        cat_section[i] = s['key']; stack += C[i]['kids']

e = lambda t: html.escape(str(t), quote=True)
AR = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')
def N(n): return f'{n:,}'.translate(AR).replace(',', '٬')
WORDS = {
    'sharh': ('شرح', 'شرحان', 'شروح', 'شرحاً', 'شرح', 'واحد'),
    'lesson': ('درس', 'درسان', 'دروس', 'درساً', 'درس', 'واحد'),
    'clip': ('مقطع', 'مقطعان', 'مقاطع', 'مقطعاً', 'مقطع', 'واحد'),
    'item': ('مادة', 'مادتان', 'مواد', 'مادةً', 'مادة', 'واحدة'),
    'series': ('سلسلة', 'سلسلتان', 'سلاسل', 'سلسلةً', 'سلسلة', 'واحدة'),
    'chapter': ('باب', 'بابان', 'أبواب', 'باباً', 'باب', 'واحد'),
    'article': ('مقالة', 'مقالتان', 'مقالات', 'مقالةً', 'مقالة', 'واحدة'),
}
def cnt(n, w):
    f = WORDS[w]; m = n % 100
    if n == 1: return f'{f[0]} {f[5]}'
    if n == 2: return f[1]
    if 3 <= m <= 10: return f'{N(n)} {f[2]}'
    if 11 <= m <= 99: return f'{N(n)} {f[3]}'
    return f'{N(n)} {f[4]}'
def lesson_title(t):
    m = re.match(r'^\s*[\[(]\s*([^\])]+?)\s*[\])]\s*[-–:]*\s*(.*)$', t)
    rest = (m.group(2) if m else t)
    rest = re.sub(r'^[-–\s]+|[-–\s.]+$', '', rest).strip()
    return rest or t.strip()
def chain(i):
    out, c, g = [], C.get(i), 0
    while c is not None and g < 12:
        out.insert(0, (i, c)); i = c['up']; c = C.get(i) if i is not None else None; g += 1
    return out

tpl = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
head_end = tpl.index('</head>')
if TWD['tweets']: tpl = tpl.replace(' data-nav="tweets" hidden', ' data-nav="tweets"')  # the menu links show once tweets are published
main_re = re.compile(r'<main id="app"[^>]*>.*?</main>', re.S)

CSP = ("default-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://www.youtube.com; "
       "frame-src https://www.youtube-nocookie.com https://www.youtube.com; "
       "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; "
       "img-src 'self' data: blob: https://i.ytimg.com; media-src https://maheralqahtani.org https://darsjeddah.com https://*.darsjeddah.com" + (" " + MIRROR.rstrip("/") if MIRROR else "") + "; "
       "connect-src 'self' https://cloudflareinsights.com https://sheikhs-listeners.emah84.workers.dev" + (" " + re.sub(r'^(https://[^/]+).*$', r'\1', STATS_URL) if STATS_URL else "") + "; object-src 'none'; base-uri 'self'; form-action 'self'")

def page(path, title, desc, body, crumbs=None, noindex=False, extra_ld=None, og_type='website', og_image=None, og_alt=None, og_size=(1200, 630)):
    url = SITE + path if SITE else ''
    full_title = f'{title} | {SITE_NAME}' if title else SITE_NAME
    ld = []
    if crumbs and SITE:
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + p} for i, (n, p) in enumerate(crumbs)]})
    if extra_ld: ld.append(extra_ld)
    head = [
        f'<base href="{BASE}" data-router="path">',
        f'<meta http-equiv="Content-Security-Policy" content="{CSP}">',
        '<meta name="referrer" content="strict-origin-when-cross-origin">',
        f'<meta name="catalog" content="{CAT_PATH}">',
        f'<meta name="tweets" content="{TW_PATH}">',
        f'<meta name="tweets-first" content="{TWF_PATH}">',
        f'<meta name="tweets-new" content="{TWN_PATH}">',
        f'<meta name="tw-latest" content="{",".join(t[0] for t in NEWEST[:9])}">',
        *([f'<meta name="tw-stats" content="{e(STATS_URL)}">'] if STATS_URL and SITE else []),
        f'<link rel="preload" href="{CAT_PATH}" as="fetch" crossorigin="anonymous">',
    ]
    if noindex: head.append('<meta name="robots" content="noindex">')
    if GSC and path == '': head.append(f'<meta name="google-site-verification" content="{e(GSC)}">')
    if path == '': head.append(f'<meta name="yandex-verification" content="{YANDEX}">')
    if url: head.append(f'<link rel="canonical" href="{e(url)}">')
    head += [
        f'<meta property="og:type" content="{og_type}">', '<meta property="og:locale" content="ar_AR">',
        f'<meta property="og:site_name" content="{e(SITE_NAME)}">', f'<meta property="og:title" content="{e(title or SITE_NAME)}">',
        f'<meta property="og:description" content="{e(desc)}">', '<meta name="twitter:card" content="summary_large_image">',
    ]
    if url: head += [f'<meta property="og:url" content="{e(url)}">', f'<meta property="og:image" content="{e(SITE)}{og_image or "og.png"}">',
                     f'<meta property="og:image:type" content="image/{"jpeg" if (og_image or "").endswith(".jpg") else "png"}">',
                     f'<meta property="og:image:width" content="{og_size[0]}">', f'<meta property="og:image:height" content="{og_size[1]}">', f'<meta property="og:image:alt" content="{e(og_alt or SITE_NAME)}">',
                     f'<meta name="twitter:image" content="{e(SITE)}{og_image or "og.png"}">', f'<meta name="twitter:title" content="{e(title or SITE_NAME)}">',
                     f'<meta name="twitter:description" content="{e(desc)}">']
    for x in ld: head.append('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>')
    if BEACON: head.append(f'<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\'{{"token": "{e(BEACON)}"}}\'></script>')
    base_tag, rest = head[0], head[1:]
    doc = tpl[:head_end] + '\n'.join(rest) + '\n' + tpl[head_end:]
    doc = doc.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + base_tag, 1)  # <base> must precede every relative URL
    doc = re.sub(r'<title>.*?</title>', f'<title>{e(full_title)}</title>', doc, count=1, flags=re.S)
    doc = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{e(desc)}">', doc, count=1)
    # the not-found page isn't marked as drawn: the app then routes the address itself, so a page the server can't find
    # (a tweet newer than the deployed pages, or a stale cached 404) still opens from the data
    pre = '' if path == '404.html' else ' data-prerendered="1"'
    doc = main_re.sub(lambda m: f'<main id="app" tabindex="-1"{pre}>{body}</main>', doc, count=1)
    dest = os.path.join(OUT, path, 'index.html') if not path.endswith('.html') else os.path.join(OUT, path)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    open(dest, 'w', encoding='utf-8').write(doc)

def crumbs_html(items):
    parts = []
    for n, p in items[:-1]: parts.append(f'<a href="{e(p)}">{e(n)}</a><span aria-hidden="true">/</span>')
    return '<div class="crumbs">' + ''.join(parts) + '</div>'

def book_card(i):
    c = C[i]
    return (f'<a class="book" href="book/{i}/"><div class="spine"><span class="num">{N(c["n"])}</span></div>'
            f'<div><h3>{e(c["t"])}</h3><div class="meta"><span>{cnt(c["n"], "clip" if c["v"] and not c["l"] else "lesson")}</span>'
            + (f'<span>{cnt(len(c["kids"]), "chapter")}</span>' if c['kids'] else '') + '</div></div></a>')

TEXTS = [t for t in cat.get('texts', []) if len([i for i in t['ids'] if i in C]) > 1]
TEXT_OF = {i: t for t in TEXTS for i in t['ids']}
def text_card(t):
    return (f'<a class="book text" href="text/{t["k"]}/"><div class="spine stack"><span class="num">{N(len(t["ids"]))}</span></div>'
            f'<div><h3>{e(t["t"])}</h3><div class="by">{e(t["by"])}</div><div class="meta"><span>{cnt(len(t["ids"]), "sharh")}</span><span>{cnt(t["n"], "lesson")}</span></div></div></a>')
def shelf(ids, key=None):
    out, seen = [], set()
    for i in ids:
        if not C[i]['n']: continue
        t = TEXT_OF.get(i)
        if not t: out.append(((1e9 if C[i].get('top') else 0) + C[i]['n'], book_card(i)))
        elif t['k'] not in seen: seen.add(t['k']); out.append((t['n'], text_card(t)))
    for t in TEXTS:  # books that belong to two subjects, e.g. بلوغ المرام in الحديث and الفقه
        if key in t.get('also', []) and t['k'] not in seen: seen.add(t['k']); out.append((t['n'], text_card(t)))
    return ''.join(h for _, h in sorted(out, key=lambda x: -x[0]))

def lessons_html(ls):
    rows, ts = [], [lesson_title(l[1]) for l in ls]
    for i, l in enumerate(ls):
        a = b = i
        while a > 0 and ts[a - 1] == ts[i]: a -= 1
        while b < len(ts) - 1 and ts[b + 1] == ts[i]: b += 1
        part = f' <span class="part">({N(i - a + 1)} من {N(b - a + 1)})</span>' if b > a and b - a + 1 < len(ls) else ''
        rows.append(f'<div class="lesson"><span class="play" aria-hidden="true"></span><div><div class="t">{e(ts[i])}{part}</div>'
                    f'<div class="sub"><span>الدرس {N(i + 1)}</span></div></div>'
                    f'<div class="acts"><a href="{ORIGIN}/details/{int(l[0])}" target="_blank" rel="noopener">صفحة الدرس</a></div></div>')
    return '<div class="lessons">' + ''.join(rows) + '</div>'

if os.path.exists(OUT): shutil.rmtree(OUT)
os.makedirs(OUT)
for f in ['styles.css', 'app.js', 'favicon.svg', 'favicon.ico', 'og.png', 'icon-512.png', 'manifest.webmanifest']:
    if os.path.exists(os.path.join(ROOT, f)): shutil.copy(os.path.join(ROOT, f), OUT)
# home screen icons (tools/make_icons.js renders them from icons/*.svg); the PNG an iPhone uses is also put at
# the root under its conventional name, for iOS versions and crawlers that ask for /apple-touch-icon.png directly
shutil.copytree(os.path.join(ROOT, 'icons'), os.path.join(OUT, 'icons'), ignore=shutil.ignore_patterns('*.svg', 'preview.png'))
shutil.copy(os.path.join(ROOT, 'icons', 'apple-touch-icon.png'), OUT)
if os.path.isdir(os.path.join(ROOT, 'og')): shutil.copytree(os.path.join(ROOT, 'og'), os.path.join(OUT, 'og'))  # tools/make_tweet_cards.py
shutil.copytree(os.path.join(ROOT, 'fonts'), os.path.join(OUT, 'fonts'))  # the tweet picture's letters (Noto Naskh Arabic, OFL)
shutil.copytree(os.path.join(ROOT, 'data'), os.path.join(OUT, 'data'), ignore=shutil.ignore_patterns('report.json', 'tweets.json'))
open(os.path.join(OUT, CAT_PATH), 'w', encoding='utf-8').write(CAT_JSON)
open(os.path.join(OUT, TW_PATH), 'w', encoding='utf-8').write(TW_JSON)
open(os.path.join(OUT, TWF_PATH), 'w', encoding='utf-8').write(TWF_JSON)
open(os.path.join(OUT, TWN_PATH), 'w', encoding='utf-8').write(TWN_JSON)

total = sum(s['n'] for s in S)
home_desc = f'{SHEIKH}: شروح المتون والمحاضرات والخطب المنشورة في موقع معرفة السنن والآثار، مرتبة حسب الكتب والأبواب. {cnt(total, "item")}.'
sitemap = [('', 1.0)]

# home
home = ('<section class="hero"><div class="wrap"><div><div class="eyebrow">دروس ومحاضرات</div>'
        '<h1>فضيلة الشيخ ماهر بن ظافر القحطاني <small>حفظه الله</small></h1><p class="tagline">مرتبة كتاباً كتاباً، بواجهة جديدة</p>'
        '<p class="lede">واجهة مساندة لموقع معرفة السنن والآثار، تعرض شروح المتون والمحاضرات والخطب المنشورة فيه مرتبةً حسب الكتب والأبواب، تيسيراً على طلاب العلم.</p></div></div></section>'
        '<section class="block"><div class="wrap"><div class="block-head"><h2>أقسام المكتبة</h2></div><div class="shelf">'
        + ''.join(f'<a class="subject" href="section/{s["key"]}/"><h3>{e(s["t"])}</h3><div class="meta num">{cnt(s["n"], "article" if s["kind"] == "articles" else "item")}</div></a>' for s in S if s['n'])
        + '</div></div></section>'
        + (('<section class="block tw-home"><div class="wrap"><div class="block-head"><h2>جديد الشيخ</h2><a class="btn" href="tweets/">كل التغريدات</a></div><div class="tw-home-l">'
            + ''.join(f'<a class="tw-mini" href="tweet/{e(t[0])}/"><span class="lab">من تغريدات الشيخ</span><p dir="auto">{e(re.sub(r"[*]([^*\n]+?)[*]", r"\1", t[2]))}</p></a>' for t in NEWEST[:2])
            + '</div></div></section>') if NEWEST else '')
        + '<section class="block"><div class="wrap"><div id="dj-live"></div></div></section>')  # the 24-hour channel card (/rebroadcast/mini.js)
site_ld = {'@context': 'https://schema.org', '@type': 'WebSite', 'name': SITE_NAME, 'inLanguage': 'ar'}
if SITE: site_ld.update(url=SITE, potentialAction={'@type': 'SearchAction', 'target': f'{SITE}search/?q={{q}}', 'query-input': 'required name=q'})
page('', '', home_desc, home, extra_ld=site_ld)

# simple app pages (rendered by the app; noindex for personal / dynamic ones)
page('library/', 'المكتبة', f'كل الكتب والسلاسل المشروحة ل{SHEIKH}، مرتبة حسب الأقسام.',
     '<div class="page-head"><div class="wrap"><h1 class="kufi">المكتبة كاملة</h1></div></div><div class="wrap">'
     + ''.join(f'<section class="block"><h2>{e(s["t"])}</h2><div class="series-list">' + shelf(s['series'], s['key']) + '</div></section>' for s in S if s['series'])
     + '</div>', crumbs=[('الرئيسية', ''), ('المكتبة', 'library/')])
sitemap.append(('library/', .8))
page('start/', 'ابدأ من هنا', f'طريق مقترح لطالب العلم الجديد في دروس {SHEIKH}: متون مختصرة مرتبة من الأيسر إلى الأوسع.',
     '<div class="page-head"><div class="wrap"><h1 class="kufi">طريق مقترح لطالب العلم الجديد</h1></div></div>', crumbs=[('الرئيسية', ''), ('ابدأ من هنا', 'start/')])
sitemap.append(('start/', .8))
page('mine/', 'متابعتي', 'الكتب المحفوظة وآخر ما استمعت إليه.', '<div class="page-head"><div class="wrap"><h1 class="kufi">متابعتي</h1></div></div>', noindex=True)
page('search/', 'البحث', 'ابحث في عناوين الكتب والدروس.', '<div class="page-head"><div class="wrap"><h1 class="kufi">البحث في المكتبة</h1></div></div>', noindex=True)

# sections
for s in S:
    if not s['n']: continue
    path = f'section/{s["key"]}/'
    cr = [('الرئيسية', ''), ('المكتبة', 'library/'), (s['t'], path)]
    body = (f'<div class="page-head"><div class="wrap">{crumbs_html(cr)}<h1 class="kufi">{e(s["t"])}</h1>'
            f'<div class="meta"><span class="pill num">{cnt(s["n"], "item")}</span></div></div></div><div class="wrap" style="padding-block:24px">'
            + (''.join(f'<details class="vgroup"><summary><span class="t">{e(g[0])}</span></summary><div class="series-list">' + shelf(g[1], s['key']) + '</div></details>'
                       for gi, g in enumerate(s['groups'])) if s.get('groups')
               else f'<div class="series-list">' + shelf(s['series'], s['key']) + '</div>' if s['series'] else '')
            + (lessons_html(s['l'][:300]) if s['l'] else '')
            + (''.join(f'<a class="article" href="{ORIGIN}/details/{int(a[0])}" target="_blank" rel="noopener"><h3>{e(a[1])}</h3><p>{e(a[2])}</p></a>' for a in s['a']) if s['a'] else '')
            + '</div>')
    desc = f'{s["t"]} — {cnt(s["n"], "article" if s["kind"] == "articles" else "item")} ل{SHEIKH}' + (f'، في {cnt(len(s["series"]), "series")}' if s['series'] else '') + '.'
    page(path, s['t'], desc, body, crumbs=cr)
    sitemap.append((path, .7))

# texts explained more than once
for t in TEXTS:
    path = f'text/{t["k"]}/'
    sk = cat_section.get(t['ids'][0])
    cr = [('الرئيسية', '')] + ([(SEC[sk]['t'], f'section/{sk}/')] if sk else []) + [(t['t'], path)]
    items = ''.join(f'<a class="exp" href="book/{i}/"><span class="no num" aria-hidden="true">{N(n + 1)}</span><div><h3>{e(t.get("h", {}).get(str(i)) or C[i]["t"])}</h3>'
                    + (f'<div class="full">{e(C[i]["t"])}</div>' if not t.get('h', {}).get(str(i), C[i]['t']).startswith(C[i]['t']) else '') + f'<div class="chips num"><span>{cnt(C[i]["n"], "lesson")}</span></div></div></a>'
                    for n, i in enumerate(t['ids']) if i in C)
    body = (f'<div class="page-head"><div class="wrap">{crumbs_html(cr)}<h1>{e(t["t"])}</h1><p class="byline">{e(t["by"])}</p><p class="byline sheikh">شروح فضيلة الشيخ <b>ماهر بن ظافر القحطاني</b> حفظه الله</p>'
            f'<div class="meta"><span class="pill num">{cnt(len(t["ids"]), "sharh")}</span><span class="pill num">{cnt(t["n"], "lesson")}</span></div></div></div>'
            f'<div class="wrap" style="padding-block:24px"><h2 class="sr-only">الشروح</h2><div class="exps">{items}</div></div>')
    desc = f'شروح «{t["t"]}» {t["by"]}، ل{SHEIKH}: {cnt(len(t["ids"]), "sharh")} في أماكن وأعوام مختلفة، {cnt(t["n"], "lesson")}.'
    page(path, t['t'], desc, body, crumbs=cr, extra_ld={'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': t['t'], 'inLanguage': 'ar', 'description': desc})
    sitemap.append((path, .7))

# books and chapters
for i, c in C.items():
    path = f'book/{i}/'
    ch = chain(i)
    sk = cat_section.get(ch[0][0])
    tx = TEXT_OF.get(ch[0][0])
    cr = [('الرئيسية', '')] + ([(SEC[sk]['t'], f'section/{sk}/')] if sk else []) + ([(tx['t'], f'text/{tx["k"]}/')] if tx else []) + [(x['t'], f'book/{j}/') for j, x in ch]
    kids = [k for k in c['kids'] if k in C and C[k]['n']]  # chapters with no lessons yet are folded below
    empty = [k for k in c['kids'] if k in C and not C[k]['n']]
    unit = 'clip' if c['v'] and not c['l'] else 'lesson'
    by = 'شرح' if re.match(r'\s*(\[[^\]]*\]\s*)?(شرح|التعليق|الدورة العلمية في شرح|تفسير)', c['t']) else 'ل'
    body = (f'<div class="page-head"><div class="wrap">{crumbs_html(cr)}<h1>{e(c["t"])}</h1>'
            f'<p class="byline sheikh">{by}{" " if by == "شرح" else ""}فضيلة الشيخ <b>ماهر بن ظافر القحطاني</b> حفظه الله</p>'
            f'<div class="meta"><span class="pill num">{cnt(c["n"], unit)}</span>' + (f'<span class="pill num">{cnt(len(kids), "chapter")}</span>' if kids else '') + '</div></div></div>'
            '<div class="wrap" style="padding-block:24px">'
            + ('<nav class="chapters" aria-label="الأبواب"><h2>أبواب الكتاب</h2>' + ''.join(f'<a href="book/{k}/"><span>{e(C[k]["t"])}</span><span class="c num">{N(C[k]["n"])}</span></a>' for k in kids)
               + (f'<details class="empties"><summary>أبواب لم تُرفع دروسها بعد <span class="num">({N(len(empty))})</span></summary><ul>' + ''.join(f'<li>{e(C[k]["t"])}</li>' for k in empty) + '</ul></details>' if empty else '')
               + '</nav>' if kids or empty else '')
            + ('<h2 class="sr-only">الدروس</h2>' + lessons_html(c['l']) if c['l'] else '')
            + (''.join(f'<a class="article" href="{ORIGIN}/details/{int(a[0])}" target="_blank" rel="noopener"><h3>{e(a[1])}</h3></a>' for a in c['a']) if c['a'] else '')
            + ('<h2 class="sr-only">المقاطع</h2><ul class="vlist">' + ''.join(f'<li><a href="https://www.youtube.com/watch?v={e(v[0])}" target="_blank" rel="noopener">{e(v[1])}</a></li>'
                                                                    for v in c['v'] if isinstance(v, list) and len(v) > 1 and v[1]) + '</ul>' if c['v'] else '')
            + '</div>')
    parent = f' من «{ch[0][1]["t"]}»' if len(ch) > 1 else ''
    desc = f'«{c["t"]}»{parent}: {cnt(c["n"], unit)} ل{SHEIKH}، للاستماع والتنزيل' + (f'، في {cnt(len(kids), "chapter")}' if kids else '') + '.'
    ld = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': c['t'], 'inLanguage': 'ar', 'description': desc,
          'author': {'@type': 'Person', 'name': 'ماهر بن ظافر القحطاني'}, 'isBasedOn': c.get('src') or (f'{ORIGIN}/page/{c["p"]}' + ('' if c.get('x') else f'?category_id={i}'))}
    page(path, c['t'], desc, body, crumbs=[(n, p) for n, p in cr], noindex=c['n'] == 0, extra_ld=ld)
    if c['n']: sitemap.append((path, .6 if c['up'] is None else .5))

# the Sheikh's tweets (tools/tweets_publish.py): a compact file under a content-hashed name, plus indexable pages
if TWD['tweets']:
    TOPICS = TWD['topics']
    TITLE = {x['key']: x['t'] for x in TOPICS}
    GMONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
    X_URL = 'https://x.com/MAAHERALQAHTANY'
    def og_for(k=None):  # the link-preview picture for the tweets pages, if tools/make_tweet_cards.py made it
        n = f'og/tweets-{k}.png' if k else 'og/tweets.png'
        return n if os.path.exists(os.path.join(ROOT, n)) else None
    def tw_og(tid, top):  # the tweet's own preview picture (tools/make_tweet_previews.py), else its topic's
        own = f'og/t/{tid}.jpg'
        if os.path.exists(os.path.join(ROOT, own)): return dict(og_image=own, og_alt='من تغريدات الشيخ ماهر القحطاني', og_size=(900, 473))
        return dict(og_image=og_for(top), og_alt=TITLE[top] if top else 'تغريدات الشيخ')
    def gdate(iso):  # the Gregorian date in Makkah time; the app adds the Hijri date beside it
        d = datetime.fromisoformat(iso.replace('Z', '+00:00')) + timedelta(hours=3)
        return f'{N(d.day).replace("٬", "")} {GMONTHS[d.month - 1]} {str(d.year).translate(AR)}'
    ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>'
    ICON_SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>'
    BOLD = re.compile(r'\*([^*\n]+?)\*')   # tools/tweets_publish.py leaves stars only around bold words
    plain = lambda text: BOLD.sub(r'\1', text)
    ICON_PIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>'
    def tweet_html(t, acts=True):
        tid, date, text, tps = t[0], t[1], t[2], t[3]
        return (f'<article class="tweet{" feat" if t[4] else ""}"><p class="tw-text" dir="auto">{BOLD.sub(r"<b>\1</b>", e(text))}</p><div class="tw-foot">'
                f'<a class="tw-date" href="tweet/{e(tid)}/" data-twd="{e(date)}"><span class="g">{gdate(date)}</span></a><div class="tw-topics">'
                + ''.join(f'<a class="tw-topic" href="tweets/{e(k)}/">{e(TITLE[k])}</a>' for k in tps if k in TITLE) + '</div>'
                + (f'<div class="tw-acts"><button class="icon-btn" type="button" data-twcopy="{e(tid)}" aria-label="نسخ التغريدة" title="نسخ">{ICON_COPY}</button>'
                f'<button class="icon-btn tw-picbtn" type="button" data-twpic="{e(tid)}" aria-label="التغريدة صورةً" title="صورة">{ICON_PIC}<span class="lbl" aria-hidden="true">صورة</span></button>'
                f'<button class="icon-btn tw-sharebtn" type="button" data-twshare="{e(tid)}" aria-label="مشاركة التغريدة" title="مشاركة">{ICON_SHARE}<span class="lbl" aria-hidden="true">مشاركة</span></button></div>' if acts else '') + '</div></article>')
    tabs = lambda on: ('<nav class="tw-tabs" aria-label="عرض التغريدات">' + ''.join(f'<a href="{p}"' + (' aria-current="page"' if k == on else '') + f'>{n}</a>'
                       for k, p, n in [('home', 'tweets/', 'فائدة اليوم'), ('topic', f'tweets/{TOPICS[0]["key"]}/', 'حسب الموضوع'), ('time', 'tweets/time/', 'على مرّ السنين')]) + '</nav>')
    byline = f'<p class="byline sheikh">من حساب فضيلة الشيخ <b>ماهر بن ظافر القحطاني</b> حفظه الله على منصة <bdi>X</bdi> · <span class="num">{N(len(TWD["tweets"]))}</span> تغريدة</p>'
    feat = [t for t in TWD['tweets'] if t[4]]
    cr = [('الرئيسية', ''), ('التغريدات', 'tweets/')]
    page('tweets/', 'تغريدات الشيخ', f'فائدة كل يوم من تغريدات {SHEIKH} على منصة X، مع {N(len(TWD["tweets"]))} تغريدة مرتبة حسب الموضوع والسنة، وبحث فيها.',
         f'<div class="page-head tw-head"><div class="wrap">{crumbs_html(cr)}<h1 class="kufi">تغريدات الشيخ</h1>{byline}{tabs("home")}</div></div>'
         '<div class="wrap tw-body"><section class="block tw-newest"><div class="block-head"><h2>جديد الشيخ</h2></div><div class="tweets">' + ''.join(tweet_html(t) for t in NEWEST[:3]) + '</div></section>'
         '<div class="tweets">' + ''.join(tweet_html(t) for t in feat[:40] if t not in NEWEST[:3]) + '</div></div>', crumbs=cr, og_image=og_for(), og_alt='تغريدات الشيخ')
    sitemap.append(('tweets/', .7))
    crt = cr + [('على مرّ السنين', 'tweets/time/')]
    page('tweets/time/', 'التغريدات على مرّ السنين', f'تغريدات {SHEIKH} مرتبة بالسنة والشهر الهجري.',
         f'<div class="page-head tw-head"><div class="wrap">{crumbs_html(crt)}<h1 class="kufi">على مرّ السنين</h1>{byline}{tabs("time")}</div></div>', crumbs=crt)
    for x in TOPICS:
        ts = [t for t in TWD['tweets'] if x['key'] in t[3]]
        ts.sort(key=lambda t: -t[4])
        path = f'tweets/{x["key"]}/'
        crx = cr + [(x['t'], path)]
        page(path, f'{x["t"]} | تغريدات الشيخ', f'تغريدات {SHEIKH} في {x["t"]}: {N(len(ts))} تغريدة.',
             f'<div class="page-head tw-head"><div class="wrap">{crumbs_html(crx)}<h1 class="kufi">{e(x["t"])}</h1>{byline}{tabs("topic")}</div></div>'
             '<div class="wrap tw-body"><div class="tweets">' + ''.join(tweet_html(t) for t in ts[:60]) + '</div></div>', crumbs=crx, og_image=og_for(x['key']), og_alt=x['t'])
        sitemap.append((path, .6))

    # one page per tweet: what a shared link opens and what search engines index. Short tweets that aren't
    # featured get a page too, so their links work, but stay out of the index and the sitemap.
    ALL = TWD['tweets']  # newest first
    FEAT_IN = {x['key']: [t for t in ALL if t[4] and x['key'] in t[3]] for x in TOPICS}
    def snippet(text, n):
        text = ' '.join(plain(text).split())
        if len(text) <= n: return text
        cut = text[:n].rsplit(' ', 1)[0]
        return (cut or text[:n]) + '…'
    def related(t):
        if not t[3] or t[3][0] not in FEAT_IN: return []
        c = [x for x in FEAT_IN[t[3][0]] if x[0] != t[0]]
        i = next((j for j, x in enumerate(c) if x[1] <= t[1]), len(c))
        st = max(0, min(i - 2, len(c) - 4))
        return c[st:st + 4]
    indexed = 0
    for i, t in enumerate(ALL):
        tid, date, text, tps, f = t[0], t[1], t[2], t[3], t[4]
        path = f'tweet/{tid}/'
        top = tps[0] if tps and tps[0] in TITLE else None
        crw = cr + ([(TITLE[top], f'tweets/{top}/')] if top else []) + [('تغريدة', path)]
        flat = ' '.join(plain(text).split())
        keep = bool(f) or len(flat) >= 80
        newer, older = (ALL[i - 1] if i > 0 else None), (ALL[i + 1] if i + 1 < len(ALL) else None)
        rel = related(t)
        pn = ('<nav class="tw-pn" aria-label="تغريدات أخرى">'
              + (f'<a rel="next" href="tweet/{e(newer[0])}/"><small>تغريدة أحدث</small><span dir="auto">{e(snippet(newer[2], 70))}</span></a>' if newer else '<span></span>')
              + (f'<a rel="prev" href="tweet/{e(older[0])}/"><small>تغريدة أقدم</small><span dir="auto">{e(snippet(older[2], 70))}</span></a>' if older else '<span></span>')
              + '</nav>')
        body = (f'<div class="page-head tw-head"><div class="wrap">{crumbs_html(crw)}<h1 class="kufi">{"تغريدة للشيخ في " + e(TITLE[top]) if top else "تغريدة للشيخ"}</h1></div></div>'
                f'<div class="wrap tw-body"><div class="tweets one">{tweet_html(t)}</div>'
                f'<p class="tw-src"><a href="{X_URL}/status/{e(tid)}" target="_blank" rel="noopener">عرض التغريدة على منصة <bdi>X</bdi> ↗</a></p>{pn}'
                + (f'<h2 class="tw-sub">من {e(TITLE[top])} أيضاً</h2><div class="tweets">' + ''.join(tweet_html(x, False) for x in rel) + '</div>' if rel else '')
                + '<p style="margin-top:18px"><a class="btn" href="tweets/">فائدة اليوم وكل التغريدات</a></p></div>')
        ld = {'@context': 'https://schema.org', '@type': 'SocialMediaPosting', 'headline': snippet(flat, 100), 'articleBody': plain(text),
              'datePublished': date, 'inLanguage': 'ar', 'url': SITE + path if SITE else None, 'sameAs': f'{X_URL}/status/{tid}',
              'author': {'@type': 'Person', 'name': 'ماهر بن ظافر القحطاني', 'url': X_URL},
              'about': [TITLE[k] for k in tps if k in TITLE] or None}
        ld = {k: v for k, v in ld.items() if v is not None}
        page(path, snippet(flat, 60), snippet(flat, 155), body, crumbs=crw, noindex=not keep, extra_ld=ld, og_type='article', **tw_og(tid, top))
        if keep:
            indexed += 1
            sitemap.append((path, .5 if f else .4, date[:10]))
    print(f'tweet pages: {len(ALL)}, indexed {indexed}')

# 404: same shell; the app routes it client-side, and unknown paths show its "not found" view
page('404.html', 'الصفحة غير موجودة', 'الصفحة غير موجودة.', '<div class="wrap"><div class="empty-note">الصفحة غير موجودة. <a href="">العودة للرئيسية</a></div></div>', noindex=True)

today = datetime.now(timezone.utc).strftime('%Y-%m-%d')
if SITE:
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for p, pr, *lm in sitemap: xml.append(f'<url><loc>{e(SITE + p)}</loc><lastmod>{lm[0] if lm else today}</lastmod><priority>{pr}</priority></url>')
    xml.append('</urlset>')
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write('\n'.join(xml))
open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nDisallow: ' + BASE + 'search/\nDisallow: ' + BASE + 'mine/\n' + (f'Sitemap: {SITE}sitemap.xml\n' if SITE else ''))
# Cloudflare Pages reads _headers; GitHub Pages ignores it (the CSP meta tag covers the essentials there)
open(os.path.join(OUT, '_headers'), 'w').write(f"""/*
  Content-Security-Policy: {CSP}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
{'  X-Robots-Tag: noindex' + chr(10) if os.environ.get('CF_PAGES_URL') and os.environ.get('CF_PAGES_BRANCH') != 'main' else ''}  X-Frame-Options: DENY
/data/catalog.json
  Cache-Control: public, max-age=0, must-revalidate
/data/tw.*
  Cache-Control: public, max-age=31536000, immutable
/data/twf.*
  Cache-Control: public, max-age=31536000, immutable
/data/twn.*
  Cache-Control: public, max-age=31536000, immutable
/data/c.*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=2592000
/manifest.webmanifest
  Content-Type: application/manifest+json; charset=utf-8
  Cache-Control: public, max-age=0, must-revalidate
""")
print(f'built {len(sitemap)} indexable pages into {OUT} (base {BASE}, canonical {SITE or "none"})')
