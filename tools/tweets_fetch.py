"""Pull the Sheikh's new tweets from X's own API and add them to the site, with no export to upload.

Usage:  X_BEARER=<token> python3 -I tools/tweets_fetch.py
Run nightly by .github/workflows/tweets.yml (and by the «جلب الجديد» button in the review desk).

- Reads only what is newer than the newest tweet already in tweets/collected/, up to a day old, so a new
  tweet's likes have had a day to come in before it is scored. Retweets are left out: the site never shows them.
- X charges per tweet read (pay-per-use, about $0.005 each). He posts about 30 tweets a month that aren't
  retweets, so this costs cents. MAX_PAGES caps a single run at 500 tweets whatever happens.
- Converts X's answer to the export format tools/tweets_merge.py reads, merges, suggests topics
  (tools/tweets_topics.py) and scores only the new tweets (tools/tweets_score.py --keep), so the
  9,212 already on the site keep their groups.
Exits 0 with a note when X_BEARER isn't set, so the nightly site build still runs.
"""
import glob, json, os, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I leaves out the script's own folder
import tweets_merge, tweets_score, tweets_topics

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HANDLE = 'MAAHERALQAHTANY'
API = os.environ.get('X_API', 'https://api.x.com/2')   # X_API: only for local testing
MAX_PAGES = 5
STATE = os.path.join(ROOT, 'tweets', 'x_user.json')    # his numeric X id, looked up once and kept

def get(path, params, token):
    url = f"{API}/{path}" + ('?' + urllib.parse.urlencode(params) if params else '')
    req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}', 'User-Agent': 'sheikhmaher-tweets'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            body = e.read().decode('utf-8', 'replace')[:300]
            if e.code == 429 and attempt < 2: time.sleep(60); continue
            hint = {401: 'the key in X_BEARER is wrong or was revoked', 402: 'the X account has no credit left',
                    403: "the X app isn't allowed to read posts"}.get(e.code, '')
            sys.exit(f'X answered {e.code}{": " + hint if hint else ""}. {body}')

def user_id(token):
    if os.path.exists(STATE): return json.load(open(STATE))['id']
    u = get(f'users/by/username/{HANDLE}', None, token)['data']
    json.dump({'id': u['id'], 'username': u['username']}, open(STATE, 'w'), indent=1)
    return u['id']

def newest_id():
    ids = [int(t['id']) for f in glob.glob(os.path.join(ROOT, 'tweets', 'collected', '[0-9]*.json')) for t in json.load(open(f, encoding='utf-8'))]
    return str(max(ids)) if ids else None

def to_export(t, inc):
    """One X API v2 post as the Apify export record tools/tweets_merge.py expects."""
    users = {u['id']: u['username'] for u in inc.get('users', [])}
    media = {m['media_key']: m for m in inc.get('media', [])}
    note = t.get('note_tweet') or {}                   # posts longer than 280 characters keep their full text here
    text, ents = note.get('text') or t['text'], note.get('entities') or t.get('entities') or {}
    refs = {r['type']: r['id'] for r in t.get('referenced_tweets') or []}
    urls, pics = [], []
    for u in ents.get('urls') or []:
        if u.get('media_key'): pics.append({'url': u['url']})   # a picture's own t.co link: the merge drops it from the text
        else: urls.append({'url': u['url'], 'expanded_url': u.get('unwound_url') or u.get('expanded_url') or u['url']})
    m = t.get('public_metrics') or {}
    return {'type': 'tweet', 'id': t['id'], 'createdAt': t['created_at'], 'fullText': text, 'author': {'userName': HANDLE},
            'url': f"https://x.com/{HANDLE}/status/{t['id']}",
            'entities': {'urls': urls, 'media': pics, 'hashtags': [{'text': h['tag']} for h in ents.get('hashtags') or []]},
            'extendedEntities': {'media': [{'type': media[k].get('type', 'photo'), 'media_url_https': media[k].get('url') or media[k].get('preview_image_url', '')}
                                           for k in (t.get('attachments') or {}).get('media_keys', []) if k in media]},
            'isRetweet': 'retweeted' in refs, 'isQuote': 'quoted' in refs, 'isReply': 'replied_to' in refs,
            'inReplyToUsername': users.get(t.get('in_reply_to_user_id'), ''),
            'likeCount': m.get('like_count', 0), 'retweetCount': m.get('retweet_count', 0), 'replyCount': m.get('reply_count', 0)}

def main():
    token = os.environ.get('X_BEARER', '').strip()
    if not token: print('X_BEARER is not set: no new tweets fetched (see review/README.md).'); return
    since = newest_id()
    end = (datetime.now(timezone.utc) - timedelta(days=1)).strftime('%Y-%m-%dT%H:%M:%SZ')
    params = {'max_results': 100, 'exclude': 'retweets', 'end_time': end,
              'tweet.fields': 'created_at,public_metrics,entities,referenced_tweets,in_reply_to_user_id,attachments,note_tweet',
              'expansions': 'attachments.media_keys,in_reply_to_user_id', 'media.fields': 'type,url,preview_image_url', 'user.fields': 'username'}
    if since: params['since_id'] = since
    uid, out = user_id(token), []
    for _ in range(MAX_PAGES):
        r = get(f'users/{uid}/tweets', params, token)
        out += [to_export(t, r.get('includes') or {}) for t in r.get('data') or []]
        nxt = (r.get('meta') or {}).get('next_token')
        if not nxt: break
        params['pagination_token'] = nxt
    print(f'X: {len(out)} new tweets since {since or "the start"}, up to {end}')
    if not out: return
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False); path = f.name
    try: tweets_merge.main([path])
    finally: os.unlink(path)
    tweets_topics.main()
    tweets_score.main(keep=True)

if __name__ == '__main__':
    main()
