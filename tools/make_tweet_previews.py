"""Link-preview pictures (900x473 JPEG) for single tweets: og/t/<id>.jpg.

When a tweet's link is sent in WhatsApp (or elsewhere), the app shows this picture of the tweet above the link,
so the words are seen and the link is still tappable. Made for the featured tweets, the tweets of the last year,
and every new tweet; any other tweet keeps its topic's picture (tools/make_tweet_cards.py). A picture that
already exists is left as it is, so the nightly run only draws the new ones. Run from the repo root:

    python3 -I tools/make_tweet_previews.py            # the missing ones
    python3 -I tools/make_tweet_previews.py --all      # redraw them all (after a change to the design)

Fonts: Noto Naskh Arabic and Readex Pro from tools/fonts/ (both OFL; fonts/OFL.txt, tools/fonts/OFL-readex-pro.txt). Needs Pillow with libraqm.
"""
import os, re, sys
from datetime import datetime, timedelta
from PIL import Image, ImageDraw, ImageFont, features

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'og', 't')
if not features.check('raqm'): sys.exit('Pillow needs libraqm for Arabic text')
RAQM = ImageFont.Layout.RAQM
F = lambda p, s: ImageFont.truetype(os.path.join(ROOT, p), s, layout_engine=RAQM)
NASKH = lambda s: F('tools/fonts/NotoNaskhArabic[wght].ttf', s)   # the whole font: Arabic, digits and punctuation
READEX = lambda s: F('tools/fonts/readex-pro-arabic-400-normal.woff', s)
READEX_M = lambda s: F('tools/fonts/readex-pro-arabic-500-normal.woff', s)
LATIN = lambda s: F('tools/fonts/readex-pro-latin-400-normal.woff', s)
W, H = 1200, 630
SAVE = (900, 473)
BG, CARD, LINE, QUOTE, KICK, INK, BY, MUTED, MARK, DOT = '#f2f5f4', '#ffffff', '#d6dfdd', '#e9dcc0', '#a87412', '#0f2a2e', '#0e5a55', '#566b6d', '#0e5a55', '#d39a2c'
RTL = dict(direction='rtl')
EMOJI = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]')

def pic_text(body):
    """The words for a picture, as on the site (app.js twPicText): links, @names and X's cut-off dots stay on the page."""
    link = bool(re.search(r'https?://\S+|\bpic\.twitter\.com/\S+', body, re.I))
    vid = bool(re.search(r'youtu\.?be|@YouTube', body, re.I))
    t = re.sub(r'https?://\S+|\bpic\.twitter\.com/\S+', ' ', body, flags=re.I)
    t = re.sub(r'(^|[\s(])@\w+', r'\1', t)
    t = '\n'.join(re.sub(r'[ \t\u00a0]+', ' ', l).strip() for l in t.split('\n'))
    t = re.sub(r'\n{3,}', '\n\n', t).strip()
    if link: t = re.sub(r'(\s*(\.{2,}|…))+$', '', t)
    t = re.sub(r'\*([^*\n]+?)\*', r'\1', t or body.strip())   # bold stars: the preview is plain
    t = EMOJI.sub('', t).strip()   # colour emoji can't be drawn here; the page shows them
    return t, ('مع مقطع مرئي في صفحة التغريدة' if vid else 'الرابط في صفحة التغريدة' if link else '')

def wrap(text, font, width, d):
    lines = []
    for para in text.split('\n'):
        if not para.strip():
            if lines and lines[-1]: lines.append('')
            continue
        line = ''
        for w in para.split():
            while d.textlength(w, font=font, **RTL) > width:   # a word longer than the line is cut to fit
                k = len(w)
                while k > 1 and d.textlength(w[:k], font=font, **RTL) > width: k -= 1
                if line: lines.append(line); line = ''
                lines.append(w[:k]); w = w[k:]
            t = (line + ' ' + w).strip()
            if d.textlength(t, font=font, **RTL) <= width: line = t
            else: lines.append(line); line = w
        if line: lines.append(line)
    while lines and not lines[-1]: lines.pop()
    return lines

def logo(d, x, y, s):
    d.rounded_rectangle([x, y, x + s, y + s], radius=s * .22, fill=MARK)
    cx, cy, r, k = x + s / 2, y + s / 2, s * .36, s * .108
    pts = [(cx, cy - r), (cx + k, cy - k), (cx + r, cy), (cx + k, cy + k), (cx, cy + r), (cx - k, cy + k), (cx - r, cy), (cx - k, cy - k)]
    d.line(pts + [pts[0], pts[1]], fill='white', width=max(2, int(s * .06)), joint='curve')
    d.ellipse([cx - s * .07, cy - s * .07, cx + s * .07, cy + s * .07], fill=DOT)

def draw(text, note, path):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
    d.rounded_rectangle([30, 30, W - 30, H - 30], radius=30, fill=CARD, outline=LINE, width=2)
    P, R = 90, W - 90
    d.text((P - 6, 30), '”', font=NASKH(150), fill=QUOTE)
    d.text((R, 78), 'من تغريدات الشيخ', font=READEX_M(28), fill=KICK, anchor='ra', **RTL)
    top, bottom = 130, H - 120 - (40 if note else 0)
    room, width = bottom - top, R - P
    # the most words at the biggest letters that fit; a very long tweet is cut with «…», the page has it all
    for size in range(60, 39, -2):
        lh = size * 1.75; lines = wrap(text, NASKH(size), width, d)
        if len(lines) * lh <= room: break
    font = NASKH(size); fit = int(room // lh)
    if len(lines) > fit:
        lines = lines[:fit]
        while lines and not lines[-1]: lines.pop()
        last = lines[-1] + ' …'
        while d.textlength(last, font=font, **RTL) > width and ' ' in last[:-2]: last = last[:-2].rsplit(' ', 1)[0] + ' …'
        lines[-1] = last
    y = top + max(0, (room - len(lines) * lh) / 2)
    for l in lines:
        if l: d.text((R, y + lh * .62), l, font=font, fill=INK, anchor='rs', **RTL)
        y += lh
    if note: d.text((R, H - 128), note, font=READEX(24), fill=KICK, anchor='rs', **RTL)
    d.line([(P, H - 108), (R, H - 108)], fill=LINE, width=2)
    d.text((R, H - 62), 'فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله', font=READEX_M(28), fill=BY, anchor='rs', **RTL)
    logo(d, P, H - 92, 40)
    d.text((P + 52, H - 63), 'sheikhmaheralqahtani.com', font=LATIN(24), fill=MUTED, anchor='ls')
    # drawn at 1200x630, kept at 900x473: big enough for WhatsApp's large preview, about 35 KB each
    im.resize(SAVE, Image.LANCZOS).save(path, 'JPEG', quality=80, optimize=True, progressive=True)

def wanted(tweets):
    """The featured tweets, the last year's, and any that already have a picture."""
    if not tweets: return []
    newest = datetime.fromisoformat(tweets[0][1].replace('Z', '+00:00'))
    since = (newest - timedelta(days=366)).isoformat()[:10]
    have = {f[:-4] for f in os.listdir(OUT)} if os.path.isdir(OUT) else set()
    return [t for t in tweets if t[4] or t[1][:10] >= since or t[0] in have]

if __name__ == '__main__':
    sys.path.insert(0, os.path.join(ROOT, 'tools'))
    from tweets_publish import build
    tweets = build()['tweets']
    os.makedirs(OUT, exist_ok=True)
    redo = '--all' in sys.argv
    made = 0
    for t in wanted(tweets):
        p = os.path.join(OUT, f'{t[0]}.jpg')
        if os.path.exists(p) and not redo: continue
        draw(*pic_text(t[2]), p); made += 1
    print(f'{made} preview pictures drawn into og/t/')
