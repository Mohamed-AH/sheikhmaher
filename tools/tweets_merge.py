"""Merge Apify "Twitter profile scraper" exports into tweets/collected/<year>.json.

Usage:  python3 -I tools/tweets_merge.py export1.json [export2.json ...]

- Keeps only the Sheikh's own account (ACCOUNT below), dedupes by tweet id and keeps the highest counts.
- Expands t.co links, fixes &amp; and the like, and marks each tweet original / reply / retweet / quote.
- Writes one file per year (oldest first) plus tweets/collected/index.json, which the review Worker reads.
Re-running with the same or overlapping exports is safe. Review decisions live in the Worker's database,
never in these files, so a re-run never undoes a decision.
"""
import html, json, os, sys
from datetime import datetime, timezone

ACCOUNT = 'maaheralqahtany'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tweets', 'collected')

def parse_date(s):
    try: d = datetime.strptime(s, '%a %b %d %H:%M:%S %z %Y')
    except ValueError: d = datetime.fromisoformat(s.replace('Z', '+00:00'))
    return d.astimezone(timezone.utc)

def clean(t):
    ents = t.get('entities') or {}
    text = t.get('fullText') or t.get('text') or ''
    for u in ents.get('urls') or []:
        if u.get('url') and u.get('expanded_url'): text = text.replace(u['url'], u['expanded_url'])
    for m in ents.get('media') or []:
        if m.get('url'): text = text.replace(m['url'], '').strip()
    kind = ('retweet' if t.get('isRetweet') or t.get('retweet') or text.startswith('RT @') else 'quote' if t.get('isQuote')
            else 'reply' if t.get('isReply') else 'original')
    media = [{'type': m.get('type', 'photo'), 'url': m.get('media_url_https', '')}
             for m in (t.get('extendedEntities') or {}).get('media') or [] if isinstance(m, dict)]
    out = {'id': str(t['id']), 'date': parse_date(t['createdAt']).strftime('%Y-%m-%dT%H:%M:%SZ'),
           'text': html.unescape(text), 'kind': kind, 'url': t.get('url') or f"https://x.com/i/status/{t['id']}",
           'likes': t.get('likeCount') or 0, 'retweets': t.get('retweetCount') or 0, 'replies': t.get('replyCount') or 0}
    if kind == 'reply' and t.get('inReplyToUsername'): out['replyTo'] = t['inReplyToUsername']
    if kind == 'retweet': out['retweetOf'] = ((t.get('retweet') or {}).get('author') or {}).get('userName')
    tags = [h['text'] for h in ents.get('hashtags') or [] if h.get('text')]
    if tags: out['hashtags'] = tags
    if media: out['media'] = media
    return out

def main(paths):
    if not paths: sys.exit(__doc__)
    store = {}
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f[:4].isdigit() and f.endswith('.json'):
            for t in json.load(open(os.path.join(OUT, f), encoding='utf-8')): store[t['id']] = t
    before, read, other = len(store), 0, 0
    for p in paths:
        for t in json.load(open(p, encoding='utf-8')):
            if t.get('type') != 'tweet' or not t.get('id'): continue
            if ((t.get('author') or {}).get('userName') or '').lower() != ACCOUNT: other += 1; continue
            read += 1
            n, old = clean(t), store.get(str(t['id']))
            if old:
                for k in ('likes', 'retweets', 'replies'): n[k] = max(n[k], old.get(k, 0))
            store[n['id']] = n
    years = {}
    for t in store.values(): years.setdefault(t['date'][:4], []).append(t)
    index = []
    for y, ts in sorted(years.items()):
        ts.sort(key=lambda t: t['date'])
        with open(os.path.join(OUT, f'{y}.json'), 'w', encoding='utf-8') as f:
            f.write('[\n' + ',\n'.join(json.dumps(t, ensure_ascii=False, separators=(',', ':')) for t in ts) + '\n]\n')
        index.append({'year': int(y), 'count': len(ts)})
    json.dump({'account': ACCOUNT, 'years': index}, open(os.path.join(OUT, 'index.json'), 'w'), indent=1)
    print(f'read {read} tweets ({other} from other accounts skipped); {len(store) - before} new, {len(store)} in total')
    for i in index: print(f"  {i['year']}: {i['count']}")

if __name__ == '__main__':
    main(sys.argv[1:])
