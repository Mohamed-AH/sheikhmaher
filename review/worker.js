// Review desk for the Sheikh's tweets, behind one shared password.
// Tweets are read from this repo (tweets/collected/*.json on main); decisions are kept in D1.
// Routes: GET /login, POST /login, POST /logout, GET /api/years, GET /api/topics, GET /api/tweets?year=,
//         GET /api/reviews?year=, PUT /api/reviews/:id, GET /api/approved, POST /api/publish, GET /api/stats?days=,
//         GET /api/groups?days=, PUT /api/groups/:id, POST /api/groups/sent, GET|POST /api/fetch, GET /api/catalog
//         GET /api/lessons/latest, GET /api/lessons/changes?scan=, GET|PUT /api/lessons/decisions, POST /api/lessons/apply,
//         GET /api/lessons/status, POST /api/lessons/scan: the lesson scans of maheralqahtani.org (see «الدروس» below)
//         POST /e: open to the site, the anonymous counts its tweets pages send (see collect below)
// Topics: tweets/topics.json holds the topic list and a suggestion per tweet; the Sheikh's own choice is kept in D1.
const DAY = 86400;
const SESSION_DAYS = 30;
const MAX_TRIES = 8;            // wrong passwords per IP per 15 minutes
const enc = new TextEncoder();

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/login') return req.method === 'POST' ? login(req, env) : loginPage();
      if (url.pathname === '/e') return collect(req, env);   // before the password: the public site sends these
      if (req.method !== 'GET' && !sameOrigin(req, url)) return json({ error: 'bad origin' }, 403);
      if (!(await signedIn(req, env))) {
        return url.pathname.startsWith('/api/') ? json({ error: 'signed out' }, 401) : Response.redirect(url.origin + '/login', 303);
      }
      if (url.pathname === '/logout' && req.method === 'POST') return new Response(null, { status: 303, headers: { Location: '/login', 'Set-Cookie': cookie('', 0) } });
      if (url.pathname.startsWith('/api/')) return await api(req, env, url);
      const res = await env.ASSETS.fetch(req);
      return secure(new Response(res.body, res));
    } catch (e) {
      console.error(e);
      return json({ error: 'server error' }, 500);
    }
  },
};

// ---- sign-in -------------------------------------------------------------------------------
async function login(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || '?';
  const now = Math.floor(Date.now() / 1000);
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM logins WHERE ip = ? AND at > ?').bind(ip, now - 900).first();
  if (n >= MAX_TRIES) return loginPage('محاولات كثيرة. حاول بعد ربع ساعة.', 429);
  const form = await req.formData();
  const ok = env.REVIEW_PASSWORD && await same(String(form.get('password') || ''), env.REVIEW_PASSWORD);
  if (!ok) {
    await env.DB.prepare('INSERT INTO logins (ip, at) VALUES (?, ?)').bind(ip, now).run();
    await env.DB.prepare('DELETE FROM logins WHERE at < ?').bind(now - DAY).run();
    return loginPage('كلمة المرور غير صحيحة.', 401);
  }
  const exp = now + SESSION_DAYS * DAY;
  return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': cookie(`${exp}.${await sign(String(exp), env)}`, SESSION_DAYS * DAY) } });
}
async function signedIn(req, env) {
  const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)rs=(\d+)\.([\w-]+)/);
  if (!m || Number(m[1]) < Date.now() / 1000) return false;
  return same(m[2], await sign(m[1], env));
}
const cookie = (v, age) => `rs=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
async function sign(s, env) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET || env.REVIEW_PASSWORD || ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(s)));
}
async function same(a, b) {   // compare without leaking length or position through timing
  const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// A write must come from this page. Browsers send Origin: null on some same-site POSTs (for example under a
// no-referrer policy), so when Origin is missing or null, go by Sec-Fetch-Site, which every current browser sends.
function sameOrigin(req, url) {
  const o = req.headers.get('Origin'), site = req.headers.get('Sec-Fetch-Site');
  if (o && o !== 'null') return o === url.origin;
  if (site) return site === 'same-origin';
  return !o;   // a very old browser that sends neither; the SameSite=Strict cookie still keeps other sites out
}

// ---- data ----------------------------------------------------------------------------------
async function api(req, env, url) {
  const p = url.pathname;
  if (p === '/api/years' && req.method === 'GET') {
    const [idx, sc] = await Promise.all([repoJson(env, 'tweets/collected/index.json'), repoJson(env, 'tweets/scores.json')]);
    const shown = {}; for (const v of Object.values(sc)) if (v[0] === 'featured' || v[0] === 'archive') shown[v[3]] = (shown[v[3]] || 0) + 1;
    const { results } = await env.DB.prepare("SELECT year, status, COUNT(*) AS n FROM reviews WHERE status != 'pending' GROUP BY year, status").all();
    return json({ years: idx.years.filter(y => shown[y.year]).map(y => ({ year: y.year, count: shown[y.year], approved: count(results, y.year, 'approved'), skipped: count(results, y.year, 'skipped') })) });
  }
  if (p === '/api/topics' && req.method === 'GET') return json((await repoJson(env, 'tweets/topics.json')).topics);
  if (p === '/api/tweets' && req.method === 'GET') {
    const year = yearOf(url);
    if (!year) return json({ error: 'year' }, 400);
    const [tweets, tp, sc] = await Promise.all([repoJson(env, `tweets/collected/${year}.json`), repoJson(env, 'tweets/topics.json'), repoJson(env, 'tweets/scores.json')]);
    // only what the site would show: his own tweets scored "featured" or "archive" (short replies and announcements are left out)
    return json(tweets.filter(t => sc[t.id] && (sc[t.id][0] === 'featured' || sc[t.id][0] === 'archive'))
      .map(t => ({ ...t, ...(tp.tags[t.id] ? { sug: tp.tags[t.id] } : {}), feat: sc[t.id][0] === 'featured', sens: !!sc[t.id][2] })));
  }
  if (p === '/api/reviews' && req.method === 'GET') {
    const year = yearOf(url);
    if (!year) return json({ error: 'year' }, 400);
    const { results } = await env.DB.prepare('SELECT id, status, text, topics, at FROM reviews WHERE year = ?').bind(year).all();
    return json(Object.fromEntries(results.map(r => [r.id, { ...r, topics: r.topics ? JSON.parse(r.topics) : null }])));
  }
  const m = p.match(/^\/api\/reviews\/(\d{1,25})$/);
  if (m && req.method === 'PUT') {
    const b = await req.json();
    if (!['pending', 'approved', 'skipped'].includes(b.status) || !Number.isInteger(b.year)) return json({ error: 'bad body' }, 400);
    const text = typeof b.text === 'string' && b.text.trim() ? b.text.trim().slice(0, 5000) : null;
    let topics = null;
    if (Array.isArray(b.topics)) {
      const keys = new Set((await repoJson(env, 'tweets/topics.json')).topics.map(t => t.key));
      topics = [...new Set(b.topics)].filter(k => keys.has(k)).slice(0, 3);
    }
    const at = new Date().toISOString();
    await env.DB.prepare('INSERT INTO reviews (id, year, status, text, topics, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(id) DO UPDATE SET status = ?3, text = ?4, topics = ?5, at = ?6')
      .bind(m[1], b.year, b.status, text, topics ? JSON.stringify(topics) : null, at).run();
    return json({ id: m[1], status: b.status, text, topics, at });
  }
  if (p === '/api/approved' && req.method === 'GET') return json(await approved(env));
  if (p === '/api/stats' && req.method === 'GET') return stats(env, url);
  if (p === '/api/catalog' && req.method === 'GET') return catalog(env);
  if (p === '/api/groups' && req.method === 'GET') return groups(env, url);
  if (p === '/api/groups/sent' && req.method === 'POST') return groupsSent(req, env);
  const g = p.match(/^\/api\/groups\/(\d{1,25})$/);
  if (g && req.method === 'PUT') return groupPick(req, env, g[1]);
  if (p === '/api/publish' && req.method === 'POST') return publish(env);
  if (p.startsWith('/api/lessons/')) return lessons(req, env, url, p.slice(13));
  if (p === '/api/fetch' && (req.method === 'POST' || req.method === 'GET')) return fetchTweets(env, req.method === 'POST');
  return json({ error: 'not found' }, 404);
}
// «جلب الجديد»: start the "Fetch new tweets" workflow (tools/tweets_fetch.py), or say how its latest run went.
// Needs GH_TOKEN with Actions: Read and write (as well as Contents for «تحديث الموقع»).
async function fetchTweets(env, start) {
  if (!env.GH_TOKEN) return json({ error: 'GH_TOKEN is not set' }, 501);
  const url = `https://api.github.com/repos/${env.REPO}/actions/workflows/tweets.yml/` + (start ? 'dispatches' : 'runs?per_page=1');
  const r = await fetch(url, { method: start ? 'POST' : 'GET', headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json',
    'User-Agent': 'sheikhmaher-tweet-review', 'X-GitHub-Api-Version': '2022-11-28', ...(start ? { 'Content-Type': 'application/json' } : {}) },
    ...(start ? { body: JSON.stringify({ ref: 'main' }) } : {}) });
  if (r.status === 403 || r.status === 404) return json({ error: 'token cannot run workflows' }, 403);
  if (!r.ok) return json({ error: `GitHub answered ${r.status}` }, 502);
  if (start) return json({ ok: true });
  const run = ((await r.json()).workflow_runs || [])[0];
  return json(run ? { status: run.status, conclusion: run.conclusion, at: run.updated_at } : {});
}
const count = (rows, y, s) => rows.find(r => r.year === y && r.status === s)?.n || 0;
const yearOf = url => { const y = Number(url.searchParams.get('year')); return y >= 2006 && y <= 2100 ? y : 0; };

// tweets come from the repo; a short cache keeps the page quick without hiding a new export for long
async function repoJson(env, path) {
  const base = env.TWEETS_BASE || `https://raw.githubusercontent.com/${env.REPO}/main/`;   // TWEETS_BASE: only for local testing
  const r = await fetch(base + path, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

// ---- «للمجموعات»: which new tweets go to the Sheikh's WhatsApp groups, and the weekly message ----
// One row per tweet someone decided on: pick 1 = for the groups, 0 = site only; sent = when it went out in a weekly message.
// The table makes itself, so no database step is needed after a deploy.
let groupsReady = false;
async function groupsTable(env) {
  if (groupsReady) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS group_picks (id TEXT PRIMARY KEY, pick INTEGER, sent TEXT, at TEXT NOT NULL)').run();
  groupsReady = true;
}
// the published tweets of the last N days (60 by default), newest first, with the suggestion from tools/tweets_score.py
// (the fifth value in scores.json), the Sheikh's own edits and hides from the review desk, and the pick and sent date
async function groups(env, url) {
  await groupsTable(env);
  const days = Math.min(400, Math.max(7, Number(url.searchParams.get('days')) || 60));
  const since = new Date(Date.now() - days * DAY * 1000).toISOString();
  const y = new Date().getUTCFullYear(), years = new Date(since).getUTCFullYear() < y ? [y - 1, y] : [y];
  const [sc, tp, ...files] = await Promise.all([repoJson(env, 'tweets/scores.json'), repoJson(env, 'tweets/topics.json'),
    ...years.map(yr => repoJson(env, `tweets/collected/${yr}.json`).catch(() => []))]);
  const tweets = files.flat().filter(t => t.date >= since && sc[t.id] && (sc[t.id][0] === 'featured' || sc[t.id][0] === 'archive'));
  const ids = tweets.map(t => t.id), rv = {}, gp = {};
  for (let i = 0; i < ids.length; i += 90) {   // D1 takes up to 100 bound values a query
    const part = ids.slice(i, i + 90), q = part.map(() => '?').join(',');
    const [a, b] = await Promise.all([env.DB.prepare(`SELECT id, status, text, topics FROM reviews WHERE id IN (${q})`).bind(...part).all(),
      env.DB.prepare(`SELECT id, pick, sent FROM group_picks WHERE id IN (${q})`).bind(...part).all()]);
    for (const r of a.results) rv[r.id] = r;
    for (const r of b.results) gp[r.id] = r;
  }
  const out = tweets.filter(t => rv[t.id]?.status !== 'skipped').map(t => ({ id: t.id, date: t.date, kind: t.kind,
    text: rv[t.id]?.text ?? t.text, topics: rv[t.id]?.topics ? JSON.parse(rv[t.id].topics) : tp.tags[t.id] || [],
    feat: sc[t.id][0] === 'featured', sens: !!sc[t.id][2], sug: !!sc[t.id][4],
    pick: gp[t.id] ? gp[t.id].pick : null, sent: gp[t.id]?.sent || null }));
  out.sort((a, b) => b.date.localeCompare(a.date));
  return json({ days, topics: tp.topics, tweets: out });
}
async function groupPick(req, env, id) {
  await groupsTable(env);
  const b = await req.json().catch(() => ({}));
  if (![0, 1, null].includes(b.pick)) return json({ error: 'bad body' }, 400);
  const at = new Date().toISOString();
  if (b.pick === null) await env.DB.prepare('DELETE FROM group_picks WHERE id = ? AND sent IS NULL').bind(id).run();
  else await env.DB.prepare('INSERT INTO group_picks (id, pick, at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET pick = ?2, at = ?3').bind(id, b.pick, at).run();
  return json({ id, pick: b.pick, at });
}
// «أُرسلت»: the tweets in this week's message went out, so the next message starts after them
async function groupsSent(req, env) {
  await groupsTable(env);
  const b = await req.json().catch(() => ({}));
  const ids = Array.isArray(b.ids) ? b.ids.filter(i => /^\d{1,25}$/.test(i)).slice(0, 60) : [];
  if (!ids.length) return json({ error: 'no ids' }, 400);
  const at = new Date().toISOString();
  await env.DB.batch(ids.map(i => env.DB.prepare('INSERT INTO group_picks (id, pick, sent, at) VALUES (?1, 1, ?2, ?2) ON CONFLICT(id) DO UPDATE SET pick = 1, sent = ?2, at = ?2').bind(i, at)));
  return json({ ok: true, sent: ids.length, at });
}

// the site's catalog (names of books, sections and lessons) for الإحصاءات, passed through untouched: parsing 4 MB here
// would cost more CPU than a free Worker gets, and the browser reading it from GitHub itself can be blocked
async function catalog(env) {
  const base = env.TWEETS_BASE || `https://raw.githubusercontent.com/${env.REPO}/main/`;
  const r = await fetch(base + 'data/catalog.json', { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!r.ok) return json({ error: `catalog: ${r.status}` }, 502);
  return secure(new Response(r.body, { headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
}

// every approved tweet, oldest first, with the final wording
async function approved(env) {
  const { results } = await env.DB.prepare("SELECT id, year, text, topics FROM reviews WHERE status = 'approved'").all();
  const tp = await repoJson(env, 'tweets/topics.json');
  const byYear = {};
  for (const r of results) (byYear[r.year] ||= []).push(r);
  const out = [];
  for (const [y, rows] of Object.entries(byYear)) {
    const tweets = new Map((await repoJson(env, `tweets/collected/${y}.json`)).map(t => [t.id, t]));
    for (const r of rows) {
      const t = tweets.get(r.id);
      if (t) out.push({ id: t.id, date: t.date, text: r.text ?? t.text, edited: r.text != null && r.text !== t.text, url: t.url,
        topics: r.topics ? JSON.parse(r.topics) : tp.tags[t.id] || [], ...(t.hashtags ? { hashtags: t.hashtags } : {}) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// "Send to site": one commit to main with what the Sheikh hid, reworded or re-topiced. The site's build (tools/build_site.py
// via tools/tweets_publish.py) then shows every featured and archive tweet except the hidden ones. Needs GH_TOKEN.
async function publish(env) {
  if (!env.GH_TOKEN) return json({ error: 'GH_TOKEN is not set' }, 501);
  const { results } = await env.DB.prepare('SELECT id, status, text, topics FROM reviews').all();
  const hidden = results.filter(r => r.status === 'skipped').map(r => r.id).sort();
  const edits = {}, tedits = {};
  for (const r of results) if (r.status !== 'skipped') { if (r.text) edits[r.id] = r.text; if (r.topics) tedits[r.id] = JSON.parse(r.topics); }
  const files = { 'tweets/hidden.json': JSON.stringify(hidden, null, 1) + '\n', 'tweets/edits.json': JSON.stringify(edits, null, 1) + '\n', 'tweets/topic_edits.json': JSON.stringify(tedits, null, 1) + '\n' };
  try {
    const changed = await commitMain(env, files, `Tweets: ${hidden.length} hidden, ${Object.keys(edits).length} reworded (from the review desk)`);
    return json(changed ? { ok: true, hidden: hidden.length, edited: Object.keys(edits).length } : { ok: true, hidden: hidden.length, unchanged: true });
  } catch (e) { console.error(e); return json({ error: String(e.message || e) }, 502); }
}
const gh = (env, path, init = {}) => fetch(`https://api.github.com/repos/${env.REPO}/${path}`, { ...init, headers: { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'sheikhmaher-tweet-review', 'X-GitHub-Api-Version': '2022-11-28', ...(init.body ? { 'Content-Type': 'application/json' } : {}) } })
  .then(async r => { if (!r.ok) throw Object.assign(new Error(`GitHub answered ${r.status} on ${path}`), { status: r.status }); return r.status === 204 ? {} : r.json(); });
// one commit on main with these files (path -> text); false when they were already like that
async function commitMain(env, files, message) {
  const ref = await gh(env, 'git/ref/heads/main'), head = await gh(env, `git/commits/${ref.object.sha}`);
  const tree = await gh(env, 'git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree: Object.entries(files).map(([path, content]) => ({ path, mode: '100644', type: 'blob', content })) }) });
  if (tree.sha === head.tree.sha) return false;
  const commit = await gh(env, 'git/commits', { method: 'POST', body: JSON.stringify({ message, tree: tree.sha, parents: [head.sha] }) });
  await gh(env, 'git/refs/heads/main', { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) });
  return true;
}

// ---- «الدروس»: scans of maheralqahtani.org, reviewed here before anything changes on the site ----
// .github/workflows/scan.yml saves each scan on the lesson-scans branch (scans/<stamp>/changes.json, and scans/latest.json
// naming the newest). Every change has a key that stays the same from scan to scan; the decision on it (accept or skip)
// is kept in D1, so it carries over. «تطبيق على الموقع» commits data/lesson_decisions.json (the scan and the keys
// accepted) to main, and .github/workflows/apply-scan.yml applies only those to data/catalog.json.
let lessonsReady = false;
async function lessonsTable(env) {
  if (lessonsReady) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS lesson_reviews (key TEXT PRIMARY KEY, decision TEXT NOT NULL, scan TEXT, at TEXT NOT NULL)').run();
  lessonsReady = true;
}
const KEY = /^[a-z_]{3,20}:(?:[a-z]{3,10}:)?[\w-]{1,25}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}-\d{4}$/;
async function scanFile(env, path, ttl = 120) {
  const base = env.SCANS_BASE || `https://raw.githubusercontent.com/${env.REPO}/lesson-scans/`;   // SCANS_BASE: only for local testing
  return fetch(base + path, { cf: { cacheTtl: ttl, cacheEverything: true } });
}
async function lessons(req, env, url, route) {
  await lessonsTable(env);
  if (route === 'latest' && req.method === 'GET') {
    const r = await scanFile(env, 'scans/latest.json');
    if (r.status === 404) return json({ scan: null });
    if (!r.ok) return json({ error: `scans: ${r.status}` }, 502);
    return json(await r.json());
  }
  if (route === 'changes' && req.method === 'GET') {   // passed through untouched: it can be large
    const scan = url.searchParams.get('scan') || '';
    if (!STAMP.test(scan)) return json({ error: 'scan' }, 400);
    const r = await scanFile(env, `scans/${scan}/changes.json`, 3600);
    if (!r.ok) return json({ error: `changes: ${r.status}` }, 502);
    return secure(new Response(r.body, { headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
  }
  if (route === 'decisions' && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT key, decision, at FROM lesson_reviews').all();
    return json(Object.fromEntries(results.map(r => [r.key, { d: r.decision, at: r.at }])));
  }
  if (route === 'decisions' && req.method === 'PUT') {   // {keys: [...], d: 'accept' | 'skip' | null, scan}
    const b = await req.json().catch(() => ({}));
    const keys = Array.isArray(b.keys) ? [...new Set(b.keys)].filter(k => typeof k === 'string' && KEY.test(k)).slice(0, 5000) : [];
    if (!keys.length || !['accept', 'skip', null].includes(b.d)) return json({ error: 'bad body' }, 400);
    const at = new Date().toISOString(), scan = STAMP.test(b.scan || '') ? b.scan : null;
    const q = b.d === null ? env.DB.prepare('DELETE FROM lesson_reviews WHERE key = ?1')
      : env.DB.prepare('INSERT INTO lesson_reviews (key, decision, scan, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(key) DO UPDATE SET decision = ?2, scan = ?3, at = ?4');
    for (let i = 0; i < keys.length; i += 100) await env.DB.batch(keys.slice(i, i + 100).map(k => b.d === null ? q.bind(k) : q.bind(k, b.d, scan, at)));
    return json({ ok: true, n: keys.length, d: b.d, at });
  }
  if (route === 'apply' && req.method === 'POST') {   // {scan, accept: [...]}: what the page shows as accepted
    if (!env.GH_TOKEN) return json({ error: 'GH_TOKEN is not set' }, 501);
    const raw = await req.text();
    if (raw.length > 2e6) return json({ error: 'too large' }, 413);
    let b; try { b = JSON.parse(raw); } catch (e) { return json({ error: 'bad body' }, 400); }
    const accept = Array.isArray(b.accept) ? [...new Set(b.accept)].filter(k => typeof k === 'string' && KEY.test(k)) : [];
    if (!STAMP.test(b.scan || '') || !accept.length) return json({ error: 'bad body' }, 400);
    const at = new Date().toISOString();
    const file = JSON.stringify({ scan: b.scan, at, accept: accept.sort() }, null, 1) + '\n';
    try {
      const changed = await commitMain(env, { 'data/lesson_decisions.json': file }, `Lessons: apply ${accept.length} reviewed changes from scan ${b.scan} (from the review desk)`);
      return json({ ok: true, n: accept.length, unchanged: !changed });
    } catch (e) { console.error(e); return json({ error: String(e.message || e) }, 502); }
  }
  if (route === 'status' && req.method === 'GET') {   // how the latest scan and the latest apply went
    if (!env.GH_TOKEN) return json({ error: 'GH_TOKEN is not set' }, 501);
    const last = async f => ((await gh(env, `actions/workflows/${f}/runs?per_page=1`)).workflow_runs || [])[0];
    try {
      const [scan, apply] = await Promise.all([last('scan.yml'), last('apply-scan.yml')]);
      const s = r => r ? { status: r.status, conclusion: r.conclusion, at: r.updated_at, started: r.run_started_at, url: r.html_url } : null;
      return json({ scan: s(scan), apply: s(apply) });
    } catch (e) { return json({ error: e.status === 403 || e.status === 404 ? 'token cannot read workflows' : String(e.message || e) }, 502); }
  }
  if (route === 'scan' && req.method === 'POST') {   // «فحص جديد»: start a scan now
    if (!env.GH_TOKEN) return json({ error: 'GH_TOKEN is not set' }, 501);
    try { await gh(env, 'actions/workflows/scan.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) }); return json({ ok: true }); }
    catch (e) { return json({ error: e.status === 403 || e.status === 404 ? 'token cannot run workflows' : String(e.message || e) }, 502); }
  }
  return json({ error: 'not found' }, 404);
}

// ---- counts from the site ------------------------------------------------------------------
// Every page of the site sends one small batch per visit (navigator.sendBeacon when the page is hidden): which views were seen, which
// tweets opened, copied or shared and how, what was searched, where the visit came from, and whether the browser had visited
// before. No cookies, no IP addresses and no identifiers are kept: only a count per day and key. One D1 row write per key.
const KINDS = {
  view: /^(home|time|tweet|search|topic:[a-z]{2,20})$/,
  open: /^\d{5,25}$/, copy: /^\d{5,25}$/, shared: /^\d{5,25}$/,
  share: /^(wa|x|tg|link|img|more)$/,
  from: /^(wa|x|tg|link|img|more|google|bing|social|other|direct)$/,
  visit: /^(new|back)$/,
  search: /^.{2,60}$/su, search0: /^.{2,60}$/su,
  // the rest of the site: pages, lessons started, finished and downloaded, videos per book, the 24-hour channel, the library search
  page: /^(home|start|library|search|mine|s-[a-z][a-z0-9-]{1,30}|t-[a-z][a-z0-9-]{1,30}|c-\d{1,6})$/,
  play: /^\d{1,8}$/, done: /^\d{1,8}$/, dl: /^\d{1,8}$/,
  vplay: /^(c-\d{1,6}|s-[a-z][a-z0-9-]{1,30})$/, live: /^open$/,
  ssearch: /^.{2,60}$/su, ssearch0: /^.{2,60}$/su,
};
async function collect(req, env) {
  const ok = new Response(null, { status: 204 });
  if (req.method !== 'POST') return ok;
  const origins = String(env.SITE_ORIGINS || 'https://sheikhmaheralqahtani.com').split(/[\s,]+/);
  const o = req.headers.get('Origin');
  if (!o || !origins.includes(o)) return ok;       // say nothing to anyone else
  const raw = await req.text();
  if (raw.length > 6000) return ok;
  let ev; try { ev = JSON.parse(raw).e; } catch (e) { return ok; }
  if (!Array.isArray(ev)) return ok;
  const day = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);   // Makkah's date
  const n = new Map();
  for (const x of ev.slice(0, 40)) {
    if (!Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string') continue;
    const k = x[0], v = x[1].normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!KINDS[k] || !KINDS[k].test(v)) continue;
    const key = k + '\u0001' + v; n.set(key, Math.min(5, (n.get(key) || 0) + 1));   // one visit counts a key at most five times
  }
  if (!n.size) return ok;
  const up = env.DB.prepare('INSERT INTO stats (day, kind, key, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(day, kind, key) DO UPDATE SET n = n + ?4');
  await env.DB.batch([...n].map(([k, c]) => { const [kind, key] = k.split('\u0001'); return up.bind(day, kind, key, c); }));
  if (Math.random() < .01) await env.DB.prepare('DELETE FROM stats WHERE day < ?').bind(new Date(Date.now() - 400 * DAY * 1000).toISOString().slice(0, 10)).run();
  return ok;
}
// the report in the review desk: totals for the last N days, the top keys of each kind, and the words of the top tweets
async function stats(env, url) {
  const days = Math.min(365, Math.max(1, Number(url.searchParams.get('days')) || 30));
  const since = new Date(Date.now() + 3 * 3600e3 - (days - 1) * DAY * 1000).toISOString().slice(0, 10);
  const [{ results: rows }, { results: daily }] = await Promise.all([
    env.DB.prepare('SELECT kind, key, SUM(n) AS n FROM stats WHERE day >= ? GROUP BY kind, key ORDER BY n DESC').bind(since).all(),
    env.DB.prepare("SELECT day, kind, SUM(n) AS n FROM stats WHERE day >= ? AND kind IN ('visit', 'view', 'page', 'play', 'shared') GROUP BY day, kind ORDER BY day").bind(since).all(),
  ]);
  const by = {}; for (const r of rows) (by[r.kind] ||= []).push([r.key, r.n]);
  const top = k => (by[k] || []).slice(0, 15);
  // the words of the tweets in the top lists, from the year files they belong to (a tweet id carries its time)
  const ids = new Set([...top('open'), ...top('shared'), ...top('copy')].map(([id]) => id)), text = {};
  const years = new Set([...ids].map(id => new Date(Number(BigInt(id) >> 22n) + 1288834974657).getUTCFullYear()));
  for (const y of years) {
    try { for (const t of await repoJson(env, `tweets/collected/${y}.json`)) if (ids.has(t.id)) text[t.id] = t.text.slice(0, 220); } catch (e) { }
  }
  return json({ days, since, daily, total: Object.fromEntries(Object.entries(by).map(([k, l]) => [k, l.reduce((a, [, n]) => a + n, 0)])),
    open: top('open'), shared: top('shared'), copy: top('copy'), share: by.share || [], from: by.from || [], visit: by.visit || [],
    view: by.view || [], search: top('search'), search0: top('search0'), text,
    page: (by.page || []).slice(0, 500), play: (by.play || []).slice(0, 3000), done: (by.done || []).slice(0, 3000), dl: top('dl'),
    vplay: (by.vplay || []).slice(0, 200), ssearch: top('ssearch'), ssearch0: top('ssearch0') });
}

// ---- responses -----------------------------------------------------------------------------
function secure(res) {
  res.headers.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'same-origin');   // no-referrer made browsers send Origin: null on the page's own POSTs
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}
const json = (o, status = 200) => secure(new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
function loginPage(msg = '', status = 200) {
  return secure(new Response(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>دخول المراجعة</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:light-dark(#5a1a2b,#2a0e16);font:17px/1.6 system-ui,sans-serif}
form{background:light-dark(#fff,#1d1817);color:light-dark(#1d1716,#f2ecea);padding:28px;border-radius:16px;width:min(92vw,380px);display:grid;gap:12px}
h1{margin:0;font-size:24px}input,button{font:inherit;min-height:48px;border-radius:10px;padding:0 12px;border:1px solid #bbb}button{background:#0e7a6d;color:#fff;border:0;cursor:pointer}p{margin:0;color:#c4334f}</style></head>
<body><form method="post" action="/login"><h1>مراجعة التغريدات</h1><label for="pw">كلمة المرور</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>${msg ? `<p role="alert">${msg}</p>` : ''}<button>دخول</button></form></body></html>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}
