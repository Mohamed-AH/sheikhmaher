// Review desk for the Sheikh's tweets, behind one shared password.
// Tweets are read from this repo (tweets/collected/*.json on main); decisions are kept in D1.
// Routes: GET /login, POST /login, POST /logout, GET /api/years, GET /api/tweets?year=,
//         GET /api/reviews?year=, PUT /api/reviews/:id, GET /api/approved, POST /api/publish
const DAY = 86400;
const SESSION_DAYS = 30;
const MAX_TRIES = 8;            // wrong passwords per IP per 15 minutes
const enc = new TextEncoder();

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/login') return req.method === 'POST' ? login(req, env) : loginPage();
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
    const idx = await repoJson(env, 'tweets/collected/index.json');
    const { results } = await env.DB.prepare("SELECT year, status, COUNT(*) AS n FROM reviews WHERE status != 'pending' GROUP BY year, status").all();
    return json({ years: idx.years.map(y => ({ ...y, approved: count(results, y.year, 'approved'), skipped: count(results, y.year, 'skipped') })) });
  }
  if (p === '/api/tweets' && req.method === 'GET') {
    const year = yearOf(url);
    return year ? json(await repoJson(env, `tweets/collected/${year}.json`)) : json({ error: 'year' }, 400);
  }
  if (p === '/api/reviews' && req.method === 'GET') {
    const year = yearOf(url);
    if (!year) return json({ error: 'year' }, 400);
    const { results } = await env.DB.prepare('SELECT id, status, text, at FROM reviews WHERE year = ?').bind(year).all();
    return json(Object.fromEntries(results.map(r => [r.id, r])));
  }
  const m = p.match(/^\/api\/reviews\/(\d{1,25})$/);
  if (m && req.method === 'PUT') {
    const b = await req.json();
    if (!['pending', 'approved', 'skipped'].includes(b.status) || !Number.isInteger(b.year)) return json({ error: 'bad body' }, 400);
    const text = typeof b.text === 'string' && b.text.trim() ? b.text.trim().slice(0, 5000) : null;
    const at = new Date().toISOString();
    await env.DB.prepare('INSERT INTO reviews (id, year, status, text, at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(id) DO UPDATE SET status = ?3, text = ?4, at = ?5')
      .bind(m[1], b.year, b.status, text, at).run();
    return json({ id: m[1], status: b.status, text, at });
  }
  if (p === '/api/approved' && req.method === 'GET') return json(await approved(env));
  if (p === '/api/publish' && req.method === 'POST') return publish(env);
  return json({ error: 'not found' }, 404);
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

// every approved tweet, oldest first, with the final wording
async function approved(env) {
  const { results } = await env.DB.prepare("SELECT id, year, text FROM reviews WHERE status = 'approved'").all();
  const byYear = {};
  for (const r of results) (byYear[r.year] ||= []).push(r);
  const out = [];
  for (const [y, rows] of Object.entries(byYear)) {
    const tweets = new Map((await repoJson(env, `tweets/collected/${y}.json`)).map(t => [t.id, t]));
    for (const r of rows) {
      const t = tweets.get(r.id);
      if (t) out.push({ id: t.id, date: t.date, text: r.text ?? t.text, edited: r.text != null && r.text !== t.text, url: t.url, ...(t.hashtags ? { hashtags: t.hashtags } : {}) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

// "Send to site": writes data/tweets.json on main, which redeploys the site. Needs GH_TOKEN.
async function publish(env) {
  if (!env.GH_TOKEN) return json({ error: 'GH_TOKEN is not set' }, 501);
  const items = await approved(env);
  const path = 'data/tweets.json';
  const api = `https://api.github.com/repos/${env.REPO}/contents/${path}`;
  const h = { Authorization: `Bearer ${env.GH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'sheikhmaher-tweet-review', 'X-GitHub-Api-Version': '2022-11-28' };
  const cur = await fetch(api + '?ref=main', { headers: h });
  const sha = cur.ok ? (await cur.json()).sha : undefined;
  const body = JSON.stringify({ updated: new Date().toISOString(), count: items.length, tweets: items }, null, 1) + '\n';
  const bytes = enc.encode(body);
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const r = await fetch(api, { method: 'PUT', headers: h, body: JSON.stringify({ message: `Publish ${items.length} approved tweets`, content: btoa(bin), branch: 'main', ...(sha ? { sha } : {}) }) });
  if (!r.ok) return json({ error: `GitHub answered ${r.status}` }, 502);
  return json({ ok: true, count: items.length });
}

// ---- responses -----------------------------------------------------------------------------
function secure(res) {
  res.headers.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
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
