"""Link-preview pictures (1200x630) for the tweets pages: one for /tweets/ and one per topic.

A shared tweet link shows the tweet's own words as its title and description (build_site.py writes them),
with its first topic's picture beside them. Run from the repo root after the topics change:

    python3 -I tools/make_tweet_cards.py FONTS_DIR

FONTS_DIR holds the site's fonts as .woff files, from the npm packages @fontsource/amiri, @fontsource/reem-kufi
and @fontsource/readex-pro (files/*-arabic-*-normal.woff and readex-pro-latin-400-normal.woff). Needs Pillow
built with libraqm, for Arabic shaping.
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont, features

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = sys.argv[1] if len(sys.argv) > 1 else 'fonts'
if not features.check('raqm'): sys.exit('Pillow needs libraqm for Arabic text')
W, H = 1200, 630
BG, INK, MUTED, BRAND, ACCENT, LINE = '#f2f5f4', '#0f2a2e', '#566b6d', '#0e5a55', '#a87412', '#d6dfdd'
RAQM = ImageFont.Layout.RAQM
font = lambda name, size: ImageFont.truetype(os.path.join(FONTS, name), size, layout_engine=RAQM)
KUFI = lambda s: font('reem-kufi-arabic-600-normal.woff', s)
BODY = lambda s: font('readex-pro-arabic-400-normal.woff', s)
LATIN = lambda s: font('readex-pro-latin-400-normal.woff', s)

def logo(d, x, y, s):
    """The site's mark: a rounded square with the four-point star and the gold dot (icons/icon.svg)."""
    d.rounded_rectangle([x, y, x + s, y + s], radius=s * .22, fill=BRAND)
    cx, cy, r, k = x + s / 2, y + s / 2, s * .36, s * .108
    pts = [(cx, cy - r), (cx + k, cy - k), (cx + r, cy), (cx + k, cy + k), (cx, cy + r), (cx - k, cy + k), (cx - r, cy), (cx - k, cy - k)]
    d.line(pts + [pts[0], pts[1]], fill='white', width=max(2, int(s * .04)), joint='curve')
    d.ellipse([cx - s * .07, cy - s * .07, cx + s * .07, cy + s * .07], fill='#d39a2c')

def card(path, title, sub):  # no counts: the pictures shouldn't go stale when tweets are hidden
    im = Image.new('RGB', (W, H), BG)
    glow = Image.new('L', (W, H), 0)
    ImageDraw.Draw(glow).ellipse([W - 520, -380, W + 380, 300], fill=60)
    im.paste(Image.new('RGB', (W, H), '#dcebe8'), (0, 0), glow.point(lambda v: v))
    d = ImageDraw.Draw(im)
    logo(d, 90, 80, 120)
    right = W - 90
    d.text((right, 228), 'فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله', font=BODY(34), fill=ACCENT, anchor='ra', direction='rtl', language='ar')
    size = 104
    while KUFI(size).getlength(title, direction='rtl', language='ar') > W - 180 and size > 60: size -= 4
    d.text((right, 290), title, font=KUFI(size), fill=INK, anchor='ra', direction='rtl', language='ar')
    d.text((right, 290 + size + 40), sub, font=BODY(36), fill=MUTED, anchor='ra', direction='rtl', language='ar')
    d.line([(90, H - 96), (W - 90, H - 96)], fill=LINE, width=2)
    d.text((90, H - 72), 'sheikhmaheralqahtani.com', font=LATIN(30), fill=BRAND, anchor='la')
    d.text((right, H - 72), 'التغريدات', font=BODY(30), fill=MUTED, anchor='ra', direction='rtl', language='ar')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True)
    print(path, os.path.getsize(path))

sys.path.insert(0, os.path.join(ROOT, 'tools'))
from tweets_publish import build
data = build()
card(os.path.join(ROOT, 'og', 'tweets.png'), 'تغريدات الشيخ', 'فائدة كل يوم، مرتبة حسب الموضوع والسنة')
for x in data['topics']:
    card(os.path.join(ROOT, 'og', f'tweets-{x["key"]}.png'), x['t'], 'من تغريدات الشيخ في هذا الباب')
