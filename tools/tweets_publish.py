"""Build the list of tweets the site shows (option A: everything worth keeping goes live; the Sheikh hides what he doesn't want).

Usage:  python3 -I tools/tweets_publish.py [out.json]      (default data/tweets.json; tools/build_site.py calls it too)
Takes tweets/collected/*.json, tweets/scores.json (featured and archive only), tweets/topics.json, and the
Sheikh's choices from the review desk: tweets/hidden.json (ids to leave out), tweets/edits.json ({id: new text})
and tweets/topic_edits.json ({id: [topic keys]}).
Output: {"updated", "topics": [{key, t, n}], "tweets": [[id, date, text, [topics], featured, daily], ...]} newest first.
"daily" marks tweets that may be «فائدة اليوم»: featured, a teaching topic first, quoting the Quran, hadith or a scholar,
and with no refutation, politics or names.
"""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves out the script's own folder
from tweets_score import CITES, norm
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEACHING = {'raqaiq', 'akhlaq', 'quran', 'hadith', 'fiqh', 'seasons'}
NOT_DAILY = {'manhaj', 'rulers', 'lessons'}
def load(name, default):
    p = os.path.join(ROOT, 'tweets', name)
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else default

# Stars in his tweets: *bold words* as in WhatsApp stay paired (the site shows them bold, copied text keeps them so
# WhatsApp bolds them too); a star before a word, at the start of a line or after a space, marks a list item and
# becomes «•» on its own line; any other star («***», «(السلفيون*)», «العسل*والحبة») is left out. WhatsApp's ``` marks
# for a typewriter font go too.
BOLD = re.compile(r'\*(?=[^\s*])([^*\n]{1,160}?)(?<=[^\s*])\*')
def tidy_stars(text):
    text = text.replace('```', '')
    if '*' not in text: return text
    keep = []
    text = BOLD.sub(lambda m: keep.append(m[1]) or f'\x00{len(keep) - 1}\x00', text)   # set the bold pairs aside
    lines = []
    for line in text.split('\n'):
        line = re.sub(r'^(\s*)\*+(?=[^\s*])', r'\1• ', line)          # a list item at the start of a line
        line = re.sub(r'\s+\*+(?=[^\s*\d)\]»”])', '\n• ', line)       # a list item after a space: its own line
        line = re.sub(r'\*+(?=[)\]»”"،,.:!؟?])|(?<=[(\[«“"])\*+', '', line)   # against a bracket or a stop: dropped
        line = re.sub(r'(?<=\S)\*+(?=\S)', ' ', line)                  # between two words: a space
        line = line.replace('*', '')
        lines.append(line)
    text = '\n'.join(l.rstrip() for l in '\n'.join(lines).split('\n'))
    text = re.sub(r'[ \t]{2,}', ' ', text)
    return re.sub('\x00(\\d+)\x00', lambda m: '*' + keep[int(m[1])] + '*', text)

def build():
    scores, tp = load('scores.json', {}), load('topics.json', {'topics': [], 'tags': {}})
    hidden, edits, tedits = set(load('hidden.json', [])), load('edits.json', {}), load('topic_edits.json', {})
    rows = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'tweets', 'collected', '[0-9]*.json'))):
        for t in json.load(open(f, encoding='utf-8')):
            s = scores.get(t['id'])
            if not s or s[0] not in ('featured', 'archive') or t['id'] in hidden: continue
            text, tps, feat = tidy_stars(edits.get(t['id'], t['text'])), tedits.get(t['id'], tp['tags'].get(t['id'], [])), s[0] == 'featured'
            daily = feat and not s[2] and len(text) > 80 and bool(CITES.search(norm(text))) and bool(tps) and tps[0] in TEACHING and not NOT_DAILY & set(tps)
            rows.append([t['id'], t['date'], text, tps, int(feat), int(daily)])
    rows.sort(key=lambda r: r[1], reverse=True)
    topics = [{**x, 'n': sum(x['key'] in r[3] for r in rows)} for x in tp['topics']]
    return {'updated': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'topics': [x for x in topics if x['n']], 'tweets': rows}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'data', 'tweets.json')
    d = build()
    json.dump(d, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"{len(d['tweets'])} tweets ({sum(r[4] for r in d['tweets'])} featured) -> {out}")
