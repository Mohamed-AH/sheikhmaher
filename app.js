/* Skin site for maheralqahtani.org — reads data/catalog.json built by tools/ */
(() => {
'use strict';
const ORIGIN = 'https://maheralqahtani.org';
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const nf = new Intl.NumberFormat('ar-SA');
const N = n => nf.format(n);
const yf = new Intl.NumberFormat('ar-SA', { useGrouping: false });
const Y = n => yf.format(n);
// Arabic number agreement: [one, two, few (3–10), many (11–99), other (0, 100+)], plus gender of «واحد»
const PR = new Intl.PluralRules('ar');
const WORDS = {
  lesson: ['درس', 'درسان', 'دروس', 'درساً', 'درس', 'واحد'],
  sharh: ['شرح', 'شرحان', 'شروح', 'شرحاً', 'شرح', 'واحد'],
  clip: ['مقطع', 'مقطعان', 'مقاطع', 'مقطعاً', 'مقطع', 'واحد'],
  item: ['مادة', 'مادتان', 'مواد', 'مادةً', 'مادة', 'واحدة'],
  series: ['سلسلة', 'سلسلتان', 'سلاسل', 'سلسلةً', 'سلسلة', 'واحدة'],
  chapter: ['باب', 'بابان', 'أبواب', 'باباً', 'باب', 'واحد'],
  article: ['مقالة', 'مقالتان', 'مقالات', 'مقالةً', 'مقالة', 'واحدة'],
  result: ['نتيجة', 'نتيجتان', 'نتائج', 'نتيجةً', 'نتيجة', 'واحدة'],
};
function cnt(n, w) {
  const f = WORDS[w], c = PR.select(n);
  if (c === 'one') return `${f[0]} ${f[5]}`;
  if (c === 'two') return f[1];
  return `${N(n)} ${c === 'few' ? f[2] : c === 'many' ? f[3] : f[4]}`;
}
// only ever link or stream http(s) URLs taken from the source site
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const hasFile = u => !!safeUrl(u) && !/^https?:\/\/[^/]+\/?$/i.test(u);

// ---------- routing: clean paths on the real site (/book/16/), #c-16 in the single-file preview ----------
const PATH_MODE = !!document.querySelector('base[data-router="path"]');
const BASE = PATH_MODE ? new URL(document.baseURI).pathname : '';
const toPath = r => !r ? '' : r.startsWith('c-') ? `book/${r.slice(2)}/` : r.startsWith('s-') ? `section/${r.slice(2)}/` : r.startsWith('t-') ? `text/${r.slice(2)}/` : r.startsWith('tw-') ? `tweets/${r.slice(3)}/` : r.startsWith('tweet-') ? `tweet/${r.slice(6)}/` : r + '/';
function fromPath() {
  let p = decodeURIComponent(location.pathname);
  if (p.startsWith(BASE)) p = p.slice(BASE.length);
  p = p.replace(/^\/+|\/+$/g, '').replace(/(^|\/)index\.html$/, '');
  let m;
  if ((m = p.match(/^book\/(\d+)$/))) return 'c-' + m[1];
  if ((m = p.match(/^section\/([\w-]+)$/))) return 's-' + m[1];
  if ((m = p.match(/^text\/([\w-]+)$/))) return 't-' + m[1];
  if ((m = p.match(/^tweets\/([\w-]+)$/))) return 'tw-' + m[1];
  if ((m = p.match(/^tweet\/(\d+)$/))) return 'tweet-' + m[1];
  return p;
}
const L = r => PATH_MODE ? BASE + toPath(r) : '#' + r;
const current = () => PATH_MODE ? fromPath() : decodeURIComponent(location.hash.slice(1));
function go(r) {
  if (PATH_MODE) { history.pushState(null, '', L(r) + (r === 'search' && lastQuery ? '?q=' + encodeURIComponent(lastQuery) : '')); route(); }
  else if (location.hash === '#' + r) route(); else location.hash = r;
}
function fixLinks(root) { if (PATH_MODE) root.querySelectorAll('a[href^="#"]:not(.skip)').forEach(a => a.setAttribute('href', L(a.getAttribute('href').slice(1)))); }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HMONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const hdate = d => { if (!d) return ''; const [y, m, day] = d.split('-').map(Number); return `${N(day)} ${HMONTHS[m - 1] || ''} ${Y(y)}هـ`; };
const hyear = d => d ? Number(d.split('-')[0]) : null;

// ---------- storage (per-browser conveniences only) ----------
const store = {
  get(k, def) { try { const v = localStorage.getItem('smq:' + k); return v == null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem('smq:' + k, JSON.stringify(v)); } catch { } }
};
let heard = new Set(store.get('heard', []));
let saved = new Set(store.get('saved', []));
let resume = store.get('resume', {}); // lessonId -> seconds
let recent = store.get('recent', []); // [catId]
let spos = store.get('spos', []);     // [{k: 'c-<series>' | 's-<section>', id: lessonId}], the latest first: where each series was left
let mylist = store.get('mylist', []); // lesson ids, in the order they were added

// ---------- icons ----------
const I = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  addq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h11M4 11h11M4 16h7"/><path d="M17.5 13v8M13.5 17h8"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  yt: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="rgba(0,0,0,.55)"/><path d="M10 8v8l6-4z" fill="#fff"/></svg>',
};
const GLYPH = {
  aqeedah: '<path d="M12 3l2.6 6.2L21 12l-6.4 2.8L12 21l-2.6-6.2L3 12l6.4-2.8z"/>',
  tafsir: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
  hadith: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  fiqh: '<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>',
  seerah: '<path d="M3 20h18M5 20V10l7-6 7 6v10"/><path d="M10 20v-5h4v5"/>',
  manhaj: '<path d="M12 3v6M8 7l4 2 4-2"/><rect x="4" y="11" width="16" height="9" rx="2"/>',
  raqaiq: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  khutab: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  videos: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9v6l5-3z"/>',
  fawaid: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  articles: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>',
  books: '<path d="M4 4h5v16H4zM10 4h4v16h-4zM15 5l4 1-3 15-4-1z"/>',
  fatawa: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
};
const glyph = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k] || GLYPH.books}</svg>`;

// ---------- Arabic normalisation for search ----------
const norm = s => String(s || '').replace(/[ً-ٰٟـ]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

// ---------- data ----------
let C, S, T = [], textByKey = {}, textOf = {}, secByKey = {}, catSection = {}, lessonIndex = new Map(), searchIndex = null;
const FILES = 'https://maheralqahtani.org/lfm/files/admin/';  // the catalog shortens this common start of audio links to "~"
const fileUrl = u => u && u[0] === '~' ? FILES + u.slice(1) : u;
let MIRROR = '';
function prep(data) {
  C = data.cats; S = data.sections; MIRROR = data.mirror || '';
  S.forEach(s => {
    secByKey[s.key] = s;
    const walk = (id, depth) => { if (catSection[id] || !C[id] || depth > 12) return; catSection[id] = s.key; C[id].kids.forEach(k => walk(k, depth + 1)); };
    s.series.forEach(id => walk(id, 0));
  });
  for (const id in C) {
    const c = C[id];
    c.id = Number(id);
    const ds = c.l.map(l => l[3]).filter(Boolean).sort();
    c.d0 = ds[0]; c.d1 = ds[ds.length - 1];
    c.l.forEach(l => { l[2] = fileUrl(l[2]); l[2] = hasFile(l[2]) ? l[2] : ''; lessonIndex.set(l[0], { l, cat: c.id }); });
    c.a.forEach(a => lessonIndex.set(a[0], { a, cat: c.id }));
  }
  // year range aggregated over descendants
  const agg = (id, seen = new Set()) => {
    const c = C[id]; if (!c || seen.has(id)) return [null, null]; seen.add(id);
    let a = c.d0, b = c.d1;
    c.kids.forEach(k => { const [x, y] = agg(k, seen); if (x && (!a || x < a)) a = x; if (y && (!b || y > b)) b = y; });
    c.r0 = a; c.r1 = b; return [a, b];
  };
  for (const id in C) agg(Number(id));
  S.forEach(s => {
    s.l.forEach(l => { l[2] = fileUrl(l[2]); l[2] = hasFile(l[2]) ? l[2] : ''; lessonIndex.set(l[0], { l, sec: s.key }); });
    s.a.forEach(a => lessonIndex.set(a[0], { a, sec: s.key }));
  });
  // texts explained more than once: all their explanations under one heading
  T = (data.texts || []).map(t => ({ ...t, ids: t.ids.filter(i => C[i]) })).filter(t => t.ids.length > 1);
  T.forEach(t => {
    textByKey[t.k] = t; t.ids.forEach(i => { textOf[i] = t; });
    const ds = t.ids.flatMap(i => [C[i].r0, C[i].r1]).filter(Boolean).sort(); t.r0 = ds[0]; t.r1 = ds[ds.length - 1];
  });
}
// built on the first search, so pages that never search don't pay for it
function getSearchIndex() {
  if (searchIndex) return searchIndex;
  searchIndex = [];
  for (const id in C) searchIndex.push({ type: 'cat', id: C[id].id, n: norm(C[id].t) });
  lessonIndex.forEach((v, id) => searchIndex.push({ type: 'item', id, n: norm((v.l || v.a)[1]) }));
  T.forEach(t => searchIndex.push({ type: 'text', k: t.k, n: norm(t.t + ' ' + t.by) }));
  return searchIndex;
}
const total = () => S.reduce((n, s) => n + s.n, 0);
const allSeries = () => Object.values(C).filter(c => c.up == null && catSection[c.id] && secByKey[catSection[c.id]].kind !== 'videos');

// strip a repeated "[ series ]" prefix so lesson rows read cleanly
function lessonTitle(t) {
  const m = t.match(/^\s*[\[(]\s*([^\])]+?)\s*[\])]\s*[-–:]*\s*(.*)$/);
  let rest = m ? m[2] : t;
  rest = rest.replace(/^[-–\s]+|[-–\s.]+$/g, '').trim();
  return rest || t.trim();
}
const lessonNo = t => { const m = t.match(/(?:^|[\s\-–(])([0-9٠-٩]{1,4})(?:[\s\-–).]|$)/); return m ? m[1] : ''; };
const yearsLabel = c => { const a = hyear(c.r0), b = hyear(c.r1); if (!a) return ''; return 'نُشرت ' + (a === b ? `${Y(a)}هـ` : `${Y(a)}–${Y(b)}هـ`); };
const isPdf = u => /\.pdf$/i.test(u || '');

const crumbsFor = id => { const out = []; let c = C[id], guard = 0; while (c && guard++ < 12) { out.unshift(c); c = C[c.up]; } return out; };
const origCat = c => c.src ? c.src : c.x ? `${ORIGIN}/page/${c.p}` : `${ORIGIN}/page/${c.p}?category_id=${c.id}`;
const origItem = id => `${ORIGIN}/details/${id}`;

// ---------- rendering helpers ----------
function bookCard(c, alt) {
  const sec = secByKey[catSection[c.id]];
  const yrs = yearsLabel(c);
  return `<a class="book" href="#c-${c.id}">
    <div class="spine ${alt ? 'alt' : ''}"><span class="num">${N(c.n)}</span></div>
    <div><h3>${esc(c.t)}</h3><div class="meta">
      <span>${cnt(c.n, c.v.length && !c.l.length ? 'clip' : 'lesson')}</span>
      ${liveKids(c).length ? `<span>${cnt(liveKids(c).length, 'chapter')}</span>` : ''}
      ${yrs ? `<span>${yrs}</span>` : ''}
      ${c.up != null && C[c.up] ? `<span class="pill">ضمن: ${esc(C[crumbsFor(c.id)[0].id].t)}</span>` : sec ? `<span class="pill">${esc(sec.t)}</span>` : ''}

      ${c.src ? `<span class="pill">بث مباشر من جامع الراجحي بمكة</span>` : c.x ? `<span class="pill" title="مجموعة حسب اسم الكتاب والدورة التي سُجّلت فيها">مجموعة حسب الدورة</span>` : ''}
    </div></div></a>`;
}
// position in the series, and "(2 of 4)" when consecutive lessons share the same title
function numberLessons(groups) {
  let pos = 0;
  return groups.map(([g, ls]) => {
    const titles = ls.map(l => norm(lessonTitle(l[1])));
    return [g, ls.map((l, i) => {
      let a = i, b = i;
      while (a > 0 && titles[a - 1] === titles[i]) a--;
      while (b < ls.length - 1 && titles[b + 1] === titles[i]) b++;
      return { l, pos: ++pos, k: i - a + 1, of: b - a + 1, all: b - a + 1 === ls.length };
    })];
  });
}
const expLabel = c => { const t = textOf[c.id]; const lab = t && t.lab[c.id]; const y = yearsLabel(c).replace('نُشرت ', ''); return lab || (y ? `شرح ${y}` : c.t); };
function textCard(t) {
  return `<a class="book text" href="#t-${t.k}">
    <div class="spine stack"><span class="num">${N(t.ids.length)}</span></div>
    <div><h3>${esc(t.t)}</h3><div class="by">${esc(t.by)}</div><div class="meta">
      <span>${cnt(t.ids.length, 'sharh')}</span><span>${cnt(t.n, 'lesson')}</span>
    </div></div></a>`;
}
// a section's series with every multi-explained text folded into one card
function shelfItems(list, key) {
  const out = [], seen = new Set();
  list.forEach(c => {
    const t = textOf[c.id];
    if (!t) out.push([c.top ? 1e9 + c.n : c.n, bookCard(c)]);
    else if (!seen.has(t.k)) { seen.add(t.k); out.push([t.n, textCard(t)]); }
  });
  T.forEach(t => { if (key && (t.also || []).includes(key) && !seen.has(t.k)) { seen.add(t.k); out.push([t.n, textCard(t)]); } });  // books of two subjects
  return out.sort((a, b) => b[0] - a[0]).map(x => x[1]).join('');
}
function lessonRow(l, catId, queueKey, m) {
  const [id, t, raw, d] = l;
  const part = m && m.of > 1 && !m.all ? ` <span class="part num">(${N(m.k)} من ${N(m.of)})</span>` : '';
  const pos = (m ? `<span class="num">الدرس ${N(m.pos)}</span>` : '') + (m && m.flat && m.g ? `<span>${esc(chapterName(m.g))}</span>` : '');
  const url = hasFile(raw) ? safeUrl(raw) : '';
  const pdf = isPdf(url);
  const h = heard.has(id);
  if (!url) return `<div class="lesson nofile" data-id="${id}"><span class="play" aria-hidden="true">${I.play}</span>
    <div><div class="t">${esc(lessonTitle(t))}${part}</div><div class="sub">${pos}<span>التسجيل الصوتي لهذا الدرس غير متوفر</span></div></div>
    <div class="acts"><a href="${origItem(id)}" target="_blank" rel="noopener" aria-label="صفحة الدرس في الموقع الأصلي">${I.ext}</a></div></div>`;
  return `<div class="lesson ${h ? 'heard' : ''}" data-id="${id}">
    ${pdf ? `<a class="play" href="${esc(url)}" target="_blank" rel="noopener" aria-label="فتح الكتاب">${I.pdf}</a>`
      : `<button class="play" type="button" data-play="${id}" data-q="${esc(queueKey)}" aria-label="تشغيل">${I.play}</button>`}
    <div><div class="t">${esc(lessonTitle(t))}${part}</div><div class="sub">${pos}${d ? `<span>${hdate(d)}</span>` : ''}${resume[id] ? `<span>توقفت عند ${fmt(resume[id])}</span>` : ''}</div></div>
    <div class="acts">
      ${!pdf ? `<button type="button" data-mylist="${id}" aria-pressed="${mylist.includes(id)}" aria-label="أضف إلى قائمتي">${I.addq}</button><button type="button" data-heard="${id}" aria-pressed="${h}" aria-label="تمّ الاستماع">${I.check}</button>` : ''}
      <a href="${esc(url)}" target="_blank" rel="noopener" aria-label="تنزيل">${I.dl}</a>
      <a href="${origItem(id)}" target="_blank" rel="noopener" aria-label="في الموقع الأصلي">${I.ext}</a>
    </div></div>`;
}
function articleRow(a) {
  const [id, t, ex, d] = a;
  return `<a class="article" href="${origItem(id)}" target="_blank" rel="noopener"><h3>${esc(t)}</h3>${ex ? `<p>${esc(ex)}</p>` : ''}${d ? `<p>${hdate(d)}</p>` : ''}</a>`;
}
function paged(items, render, step = 80) {
  const id = 'pg' + Math.random().toString(36).slice(2, 8);
  const first = items.slice(0, step).map(render).join('');
  pagers[id] = { items, render, shown: step, step };
  return first + (items.length > step ? `<div class="more" id="${id}"><button class="btn" type="button" data-more="${id}">عرض المزيد (بقي ${N(items.length - step)})</button></div>` : '');
}
let pagers = {};
const fmt = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

// ---------- views ----------
const START = [
  ['الأصول الثلاثة', 'معرفة العبد ربه ودينه ونبيه محمداً صلى الله عليه وسلم'],
  ['القواعد الأربع', 'معرفة القواعد التي يتميز بها توحيد أهل الإسلام عن توحيد أهل الشرك والجاهلية'],
  ['الاصول الستة', 'أصول عظيمة جليلة ضل فيها أكثر علماء الدنيا والعوام'],
  ['كشف الشبهات', 'إبطال حجج أهل الشرك والرد على شبهاتهم في توحيد الألوهية'],
  ['كتاب التوحيد', 'إفراد الله بالعبادة وبيان ما ينافي ذلك أو ينقصه من الشرك الأكبر والأصغر'],
  ['لمعة الإعتقاد', 'بيان عقيدة السلف الصالح باختصار ووضوح'],
  ['أصول السنة للإمام أحمد', 'تقرير معتقد أهل السنة والجماعة والتمسك بالسنة والرد على أهل البدع'],
  ['عمدة الفقه', 'مختصر فقهي اقتصر فيه مؤلفه ابن قدامة على القول الراجح وأودعه أحاديث صحيحة تبركاً بها واعتماداً عليها'],
  ['بلوغ المرام', 'جمع أدلة الأحكام الشرعية لاستنباط المسائل الفقهية من أحاديث النبي صلى الله عليه وسلم'],
];
function findSeries(q) {
  const nq = norm(q);
  return allSeries().filter(c => norm(c.t).includes(nq)).sort((a, b) => b.n - a.n)[0]
    || Object.values(C).filter(c => norm(c.t).includes(nq)).sort((a, b) => b.n - a.n)[0];
}
function viewHome() {
  const series = allSeries();
  const chapters = Object.values(C).filter(c => c.up != null).length;
  const biggest = series.slice().sort((a, b) => b.n - a.n).slice(0, 6);
  const latest = [...lessonIndex.entries()].filter(([, v]) => v.l && v.cat).sort((a, b) => b[0] - a[0]).slice(0, 8);
  const cont = recent.map(id => C[id]).filter(Boolean).slice(0, 3);
  return `
  <section class="hero"><div class="wrap">
    <div>
      <div class="eyebrow">دروس ومحاضرات</div>
      <h1>فضيلة الشيخ ماهر بن ظافر القحطاني <small>حفظه الله</small></h1>
      <p class="tagline">مرتبة كتاباً كتاباً، بواجهة جديدة</p>
      <p class="lede">واجهة مساندة لموقع معرفة السنن والآثار، تعرض شروح المتون والمحاضرات والخطب المنشورة فيه مرتبةً حسب الكتب والأبواب، تيسيراً على طلاب العلم.</p>
      <form class="searchbox" id="heroSearch" role="search">${I.search}<input id="q" type="search" placeholder="ابحث عن كتاب أو درس، مثل: كتاب التوحيد" autocomplete="off"><kbd>/</kbd></form>
      <div class="chips">${['التوحيد', 'الصيام', 'الحج', 'الطهارة', 'السيرة', 'الخوارج'].map(w => `<button class="chip" type="button" data-q="${w}">${w}</button>`).join('')}</div>
    </div>
    <div class="stats">
      <div class="stat"><b class="num">${N(total())}</b><span>مادة علمية</span></div>
      <div class="stat"><b class="num">${N(series.length)}</b><span>سلسلة وكتاب مشروح</span></div>
      <div class="stat"><b class="num">${N(chapters)}</b><span>باباً وفصلاً داخل الكتب</span></div>
      <div class="stat"><b class="num">${N(S.filter(s => s.n).length)}</b><span>قسماً علمياً</span></div>
    </div>
  </div></section>
  ${contHome() || (cont.length ? `<section class="block"><div class="wrap"><div class="block-head"><h2>تابع من حيث توقفت</h2></div><div class="series-list">${cont.map(c => bookCard(c, true)).join('')}</div></div></section>` : '')}
  <section class="block"><div class="wrap">
    <div class="block-head"><h2>أقسام المكتبة</h2><p>اختر فنّاً لترى كل الكتب المشروحة فيه</p></div>
    <div class="shelf">${S.filter(s => s.n).map(s => `<a class="subject" href="#s-${s.key}"><div class="glyph">${glyph(s.key)}</div><h3>${esc(s.t)}</h3>
      <div class="meta chips num"><span>${cnt(s.n, s.kind === 'articles' ? 'article' : 'item')}</span>${s.series.length ? `<span>${cnt(s.series.length, 'series')}</span>` : ''}</div></a>`).join('')}</div>
  </div></section>
  <section class="block"><div class="wrap">
    <div class="block-head"><h2>جديد على الدروس؟ ابدأ من هنا</h2><p>ترتيب مقترح للمتون من الأيسر إلى الأوسع</p></div>
    ${startPath()}
  </div></section>
  <section class="block"><div class="wrap">
    <div class="block-head"><h2>أوسع السلاسل</h2><a class="btn" href="#library">كل الكتب</a></div>
    <div class="series-list">${biggest.map(c => bookCard(c)).join('')}</div>
  </div></section>
  <section class="block tw-home" id="twHome" hidden></section>
  <section class="block"><div class="wrap"><div id="dj-live"></div></div></section>
  <section class="block"><div class="wrap">
    <div class="block-head"><h2>أحدث ما أضيف</h2></div>
    <div class="lessons">${latest.map(([id, v]) => {
      const c = C[v.cat]; return `<div class="lesson" data-id="${id}"><button class="play" type="button" data-play="${id}" data-q="c-${c.id}" aria-label="تشغيل">${I.play}</button>
      <div><div class="t">${esc(lessonTitle(v.l[1]))}</div><div class="sub"><a href="#c-${c.id}">${esc(c.t)}</a>${v.l[3] ? `<span>${hdate(v.l[3])}</span>` : ''}</div></div><div class="acts"><a href="${origItem(id)}" target="_blank" rel="noopener" aria-label="في الموقع الأصلي">${I.ext}</a></div></div>`;
    }).join('')}</div>
  </div></section>`;
}
function startPath() {
  const items = START.map(([q, why]) => [findSeries(q), why]).filter(([c]) => c);
  return `<div class="path">${items.map(([c, why]) => `<a class="step" href="#c-${c.id}"><div><h3>${esc(c.t)}</h3><p>${why}</p><div class="chips num"><span>${cnt(c.n, 'lesson')}</span>${yearsLabel(c) ? `<span>${yearsLabel(c)}</span>` : ''}</div></div></a>`).join('')}</div>`;
}
function viewStart() {
  return `<div class="page-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span><span>ابدأ من هنا</span></div>
    <h1 class="kufi">طريق مقترح لطالب العلم الجديد</h1>
    <p style="color:var(--muted);max-width:62ch">هذه متون مختصرة شرحها الشيخ، مرتبة من الأيسر إلى الأوسع. ابدأ بالأول، واستمع للدروس بالترتيب، وعلّم ما أنهيته ليظهر تقدمك.</p></div></div>
    <div class="wrap" style="padding-block:24px"><h2 class="sr-only">الكتب المقترحة بالترتيب</h2>${startPath()}</div>`;
}
function viewLibrary() {
  return `<div class="page-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span><span>المكتبة</span></div>
    <h1 class="kufi">المكتبة كاملة</h1>
    <div class="toolbar"><input class="filter" id="libFilter" type="search" placeholder="صفِّ الكتب بالاسم" aria-label="تصفية"></div></div></div>
    <div class="wrap" id="libBody">${libraryBody('')}</div>`;
}
function libraryBody(q) {
  const nq = norm(q);
  return S.filter(s => s.series.length || s.n).map(s => {
    const list = s.series.map(id => C[id]).filter(c => c && (!nq || norm(c.t).includes(nq) || (textOf[c.id] && norm(textOf[c.id].t).includes(nq))));
    if (!list.length && (nq || !s.n)) return '';
    return `<section class="block"><div class="block-head"><h2>${esc(s.t)}</h2><a class="btn" href="#s-${s.key}">${cnt(s.n, 'item')}</a></div>
      ${list.length ? `<div class="series-list">${shelfItems(list, nq ? null : s.key)}</div>` : `<p style="color:var(--muted)">مواد هذا القسم غير مقسّمة إلى سلاسل. <a href="#s-${s.key}" style="color:var(--brand)">تصفحها</a></p>`}</section>`;
  }).join('');
}
function viewSection(key) {
  const s = secByKey[key]; if (!s) return notFound();
  const ser = s.series.map(id => C[id]).filter(Boolean).sort((a, b) => (b.top | 0) - (a.top | 0) || b.n - a.n);
  const withLessons = ser.filter(c => c.n), empty = ser.filter(c => !c.n);
  let body = '';
  if (s.groups) body += s.groups.map(([t, ids], gi) => {  // the videos section: series under topics, folded
    const cs = ids.map(i => C[i]).filter(c => c && c.n); if (!cs.length) return '';
    return `<details class="vgroup"><summary><span class="t">${esc(t)}</span><span class="c num">${cnt(cs.length, 'series')}، ${cnt(cs.reduce((a, c) => a + c.n, 0), 'clip')}</span></summary>
      <div class="series-list">${shelfItems(cs, key)}</div></details>`;
  }).join('');
  else if (ser.length) body += `<div class="series-list">${shelfItems(withLessons, key)}</div>`;
  list = null;
  if (s.l.length) {
    list = { id: null, q: 's-' + key, plain: true, rows: s.l.map((l, i) => ({ l, pos: i + 1 })) };
    const audio = s.l.filter(playable).length, k = 's-' + key;
    const btns = audio > 1 ? `<div class="toolbar" style="margin:0 0 14px"><button class="btn primary" type="button" data-playall="${k}">${I.play} استمع للقائمة متتابعة</button>
      <button class="btn" type="button" data-continue="${k}">${spos.some(e => e.k === k) ? 'تابع من حيث توقفت' : 'تابع أول مادة لم تسمعها'}</button></div>` : '';
    body += `<div style="margin-top:20px">${btns}${s.l.length >= 15 ? lessonTools(list.rows, true) : ''}<div class="lessons" id="lessonList">${lessonList(true)}</div></div>`;
  }
  if (s.a.length) body += `<div class="lessons" style="margin-top:20px">${paged(s.a, articleRow, 40)}</div>`;
  if (empty.length) body += `<p style="color:var(--muted);margin-top:22px">سلاسل أخرى في هذا القسم: ${empty.map(c => esc(c.t)).join('، ')}</p>`;
  return `<div class="page-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span><a href="#library">المكتبة</a><span aria-hidden="true">/</span><span>${esc(s.t)}</span></div>
    <h1 class="kufi">${esc(s.t)}</h1><div class="meta"><span class="pill num">${cnt(s.n, 'item')}</span>${ser.length ? `<span class="pill num">${cnt(ser.length, 'series')}</span>` : ''}
    <a class="pill" href="${ORIGIN}/page/${s.id}" target="_blank" rel="noopener">القسم في الموقع الأصلي ↗</a></div></div></div>
    <div class="wrap" style="padding-block:24px"><h2 class="sr-only">محتوى القسم</h2>${body || '<div class="empty-note">لا توجد مواد في هذا القسم.</div>'}</div>`;
}
function viewText(k) {
  const t = textByKey[k]; if (!t) return notFound();
  const sec = secByKey[catSection[t.ids[0]]];
  const a = hyear(t.r0), b = hyear(t.r1);
  const items = t.ids.map((id, i) => {
    const c = C[id], y = yearsLabel(c);
    return `<a class="exp" href="#c-${id}"><span class="no num" aria-hidden="true">${N(i + 1)}</span>
      <div><h3>${esc((t.h && t.h[id]) || c.t)}</h3>${t.h && t.h[id] && !t.h[id].startsWith(c.t) ? `<div class="full">${esc(c.t)}</div>` : ''}${t.note && t.note[id] ? `<div class="full">ضمن ${esc(t.note[id])}</div>` : ''}
      <div class="chips num"><span>${cnt(c.n, 'lesson')}</span>${y ? `<span>${y}</span>` : ''}${secByKey[catSection[id]] !== sec ? `<span>${esc(secByKey[catSection[id]].t)}</span>` : ''}</div></div></a>`;
  }).join('');
  return `<div class="page-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span>${sec ? `<a href="#s-${sec.key}">${esc(sec.t)}</a><span aria-hidden="true">/</span>` : ''}<span>${esc(t.t)}</span></div>
    <h1>${esc(t.t)}</h1><p class="byline">${esc(t.by)}</p><p class="byline sheikh">شروح فضيلة الشيخ <b>ماهر بن ظافر القحطاني</b> حفظه الله</p>
    <div class="meta"><span class="pill num">${cnt(t.ids.length, 'sharh')}</span><span class="pill num">${cnt(t.n, 'lesson')}</span>${a ? `<span class="pill">${a === b ? Y(a) : Y(a) + '–' + Y(b)}هـ</span>` : ''}</div>
    <p style="color:var(--muted);max-width:68ch;margin:12px 0 0;font-size:.92rem">شرح الشيخ هذا الكتاب أكثر من مرة، في أماكن وأعوام مختلفة. اختر الشرح الذي تريد متابعته؛ الترتيب من الأقدم إلى الأحدث.</p></div></div>
    <div class="wrap" style="padding-block:24px"><h2 class="sr-only">الشروح</h2><div class="exps">${items}</div></div>`;
}
const chapterName = c => c.t.replace(/^\s*\[[^\]]+\]\s*/, '').replace(/^[-–]\s*/, '');
const liveKids = c => c.kids.map(k => C[k]).filter(k => k && k.n);
function emptyKids(c, depth = 0, out = []) {  // chapters the original site lists with no lessons yet, in book order
  c.kids.map(k => C[k]).filter(Boolean).forEach(k => { if (!k.n) out.push(k); else if (depth < 4) emptyKids(k, depth + 1, out); });
  return out;
}
// whose lessons these are, under every series title: «شرح» for explanations of a book, «لفضيلة» otherwise
const byline = c => `<p class="byline sheikh">${/^\s*(\[[^\]]*\]\s*)?(شرح|التعليق|الدورة العلمية في شرح|تفسير)/.test(c.t) ? 'شرح ' : 'ل'}فضيلة الشيخ <b>ماهر بن ظافر القحطاني</b> حفظه الله</p>`;
function chaptersNav(root, current, asked = current) {
  const item = (c, depth) => `<a href="#c-${c.id}" ${c.id === current ? 'aria-current="true"' : ''}><span>${esc(chapterName(c))}</span><span class="c num">${N(c.n)}</span></a>
    ${depth < 4 && liveKids(c).length ? `<div class="sub">${liveKids(c).map(k => item(k, depth + 1)).join('')}</div>` : ''}`;
  const empty = emptyKids(root);
  const folded = empty.length ? `<details class="empties"${empty.some(k => k.id === asked) ? ' open' : ''}><summary>أبواب لم تُرفع دروسها بعد <span class="num">(${N(empty.length)})</span></summary>
    <ul>${empty.map(k => `<li${k.id === asked ? ' aria-current="true"' : ''}>${esc(chapterName(k))}</li>`).join('')}</ul></details>` : '';
  return `<nav class="chapters" aria-label="الأبواب"><h2>أبواب الكتاب</h2><a href="#c-${root.id}" ${root.id === current ? 'aria-current="true"' : ''}><span>الكل</span><span class="c num">${N(root.n)}</span></a>${liveKids(root).map(k => item(k, 0)).join('')}${folded}</nav>`;
}
// ---------- video tools on a series page: search the titles, sort ----------
let vlist = null;
const videoCard = ([v, i]) => { const [vid, vt, vd] = Array.isArray(v) ? v : [v], w = vheard.has(vid), at = !w && vresume[vid];
  return `<a class="video${w ? ' watched' : ''}" href="https://www.youtube.com/watch?v=${esc(vid)}" target="_blank" rel="noopener" data-vid="${esc(vid)}"><div class="th" style="background-image:url(https://i.ytimg.com/vi/${esc(vid)}/mqdefault.jpg)">${I.yt}${w ? '<i class="seen">شوهد</i>' : at ? `<i class="seen num">${fmt(at)}</i>` : ''}</div><span>${vt ? esc(vt) : `مقطع ${N(i + 1)}`}</span>${vd ? `<small class="num">${hdate(vd)}</small>` : ''}</a>`; };
function videoTools() {
  return `<div class="list-tools" role="search" aria-label="أدوات قائمة المقاطع">
    <label class="field">${I.search}<input type="search" id="videoQ" placeholder="ابحث في عناوين ${N(vlist.rows.length)} مقطعاً" autocomplete="off" aria-label="ابحث في مقاطع هذه السلسلة"></label>
    <select id="videoSort" aria-label="ترتيب المقاطع">
      <option value="site">ترتيب السلسلة</option>
      ${vlist.dated ? '<option value="new">الأحدث نشراً أولاً</option><option value="old">الأقدم نشراً أولاً</option>' : '<option value="rev">عكس الترتيب</option>'}
    </select>
    <span class="count num" id="videoCount" aria-live="polite"></span>
  </div>`;
}
function videoRows(fresh) {
  const q = fresh ? '' : norm($('#videoQ')?.value || ''), terms = q ? q.split(' ') : [];
  let rows = vlist.rows.filter(m => !terms.length || terms.every(t => (m.n ??= norm(Array.isArray(m[0]) ? m[0][1] || '' : '')).includes(t)));
  const sort = fresh ? 'site' : $('#videoSort')?.value || 'site';
  if (sort === 'rev') rows = rows.slice().reverse();
  if (sort === 'new' || sort === 'old') {  // undated videos go last either way
    const d = m => (Array.isArray(m[0]) && m[0][2]) || '';
    rows = rows.slice().sort((a, b) => !d(a) - !d(b) || (sort === 'new' ? d(b).localeCompare(d(a)) : d(a).localeCompare(d(b))));
  }
  return { rows, terms };
}
function videoList(fresh) {
  if (!vlist) return '';
  const { rows, terms } = videoRows(fresh);
  const box = !fresh && $('#videoCount'); if (box) box.textContent = terms.length ? `${N(rows.length)} من ${N(vlist.rows.length)}` : '';
  return rows.length ? paged(rows, videoCard, 48) : `<div class="empty-note" style="grid-column:1/-1">لا توجد مقاطع تطابق البحث.</div>`;
}
function refreshVideos() { const box = $('#videoList'); if (box) { box.innerHTML = videoList(); markVideo(); } }
// ---------- lesson tools on a series page: search within it, sort, only what I haven't heard ----------
let list = null;
const sortPref = () => { const v = store.get('sort', 'book'); return ['book', 'new', 'old'].includes(v) ? v : 'book'; };
function lessonTools(rows, plain) {
  const s = sortPref();
  return `<div class="list-tools" role="search" aria-label="أدوات قائمة الدروس">
    <label class="field">${I.search}<input type="search" id="lessonQ" placeholder="${plain ? `ابحث في ${N(rows.length)} مادة` : `ابحث في ${N(rows.length)} درساً، أو اكتب رقم الدرس`}" autocomplete="off" aria-label="${plain ? 'ابحث في مواد هذا القسم' : 'ابحث في دروس هذه السلسلة'}"></label>
    <select id="lessonSort" aria-label="ترتيب الدروس">
      <option value="book"${s === 'book' ? ' selected' : ''}>${plain ? 'ترتيب الموقع الأصلي' : 'ترتيب الكتاب'}</option>
      <option value="new"${s === 'new' ? ' selected' : ''}>الأحدث نشراً أولاً</option>
      <option value="old"${s === 'old' ? ' selected' : ''}>الأقدم نشراً أولاً</option>
    </select>
    <label class="toggle"><input type="checkbox" id="lessonUnheard"> لم أستمع إليها</label>
    <span class="count num" id="lessonCount" aria-live="polite"></span>
  </div>`;
}
function listRows(fresh) {
  const q = fresh ? '' : norm($('#lessonQ')?.value || ''), only = !fresh && $('#lessonUnheard')?.checked, sort = fresh || !$('#lessonSort') ? sortPref() : $('#lessonSort').value;
  const terms = q ? q.split(' ') : [], num = !list.plain && /^\d+$/.test(q) ? Number(q) : 0;
  let rows = list.rows.filter(m => (!only || !heard.has(m.l[0])) && (!terms.length || m.pos === num || terms.every(t => (m.n ??= norm(m.l[1] + ' ' + (m.g ? m.g.t : ''))).includes(t))));
  if (sort !== 'book') {
    const key = m => (m.l[3] || '') + String(m.l[0]).padStart(8, '0');
    rows = rows.slice().sort((a, b) => sort === 'new' ? (key(a) < key(b) ? 1 : -1) : (key(a) < key(b) ? -1 : 1));
  }
  return { rows, terms, only, flat: sort !== 'book' || terms.length > 0 || only };
}
function lessonList(fresh) {
  if (!list) return '';
  const { rows, terms, only, flat } = listRows(fresh);
  const box = $('#lessonCount');
  if (box && !fresh) box.textContent = terms.length || only ? `${N(rows.length)} من ${N(list.rows.length)}` : '';
  if (!rows.length) return `<div class="empty-note">لا توجد دروس تطابق البحث.</div>`;
  let lastG;
  if (list.plain) return paged(rows, m => lessonRow(m.l, null, list.q), 60);
  return paged(rows, m => {
    m.flat = flat;
    const head = !flat && m.g !== lastG ? (m.g ? `<div class="group-title"><a href="#c-${m.g.id}">${esc(m.g.t)}</a></div>` : '') : '';
    lastG = m.g;
    return head + lessonRow(m.l, m.g ? m.g.id : list.id, list.q, m);
  }, 60);
}
function refreshList() {
  const box = $('#lessonList'); if (!box || !list) return;
  box.innerHTML = lessonList(); fixLinks(box); markPlaying();
}
function collectLessons(c, seen = new Set()) {
  if (!c || seen.has(c.id)) return []; seen.add(c.id);
  return [...c.l, ...c.kids.flatMap(k => collectLessons(C[k], seen))];
}
function viewCat(id, asking) {
  if (!C[id]) return notFound();
  const asked = C[id], top = crumbsFor(id)[0];
  if (!asked.n && asked.up != null && top.n) return viewCat(top.id, id).replace('<!--note-->', `<p class="notice">لم تُرفع دروس «${esc(chapterName(asked))}» بعد، فهذه أبواب الكتاب التي فيها دروس. <a href="${origCat(asked)}" target="_blank" rel="noopener">تحقق في الموقع الأصلي ↗</a></p>`);
  const c = asked; list = null;
  recent = [id, ...recent.filter(x => x !== id)].slice(0, 6); store.set('recent', recent);
  const chain = crumbsFor(id), root = chain[0];
  const sec = secByKey[catSection[root.id]];
  const all = collectLessons(c);
  const audioCount = all.filter(l => l[2] && !isPdf(l[2])).length;
  const done = all.filter(l => heard.has(l[0])).length;
  const isVideo = c.v.length || (sec && sec.key === 'videos');
  let body = '';
  vlist = c.v.length ? { id: c.id, rows: c.v.map((v, i) => [v, i]), dated: c.v.some(v => Array.isArray(v) && v[2]) } : null;
  if (c.v.length) body += videoStage(c) + (c.v.length >= 15 ? videoTools() : '') + `<div class="videos" id="videoList">${videoList(true)}</div>`;
  const groups = [];
  if (c.l.length) groups.push([null, c.l]);
  const addKids = (cc, seen = new Set([cc.id])) => cc.kids.forEach(k => { const kc = C[k]; if (!kc || seen.has(k)) return; seen.add(k); if (kc.l.length) groups.push([kc, kc.l]); addKids(kc, seen); });
  addKids(c);
  if (groups.length) {
    const rows = [];
    numberLessons(groups).forEach(([g, ls]) => ls.forEach(m => { m.g = g; rows.push(m); }));
    list = { id: c.id, q: 'c-' + c.id, rows };
    body += (rows.length >= 15 ? lessonTools(rows) : '') + `<div class="lessons" id="lessonList">${lessonList(true)}</div>`;
  }
  if (c.a.length) body += `<div class="lessons">${paged(c.a, articleRow, 40)}</div>`;
  if (!body) body = `<div class="lessons"><div class="empty-note">لا توجد دروس في هذا الباب حالياً.<br><a href="${origCat(c)}" target="_blank" rel="noopener" style="color:var(--brand)">تحقق في الموقع الأصلي ↗</a></div></div>`;
  const yrs = yearsLabel(c);
  const showNav = root.kids.length > 0;
  return `<div class="page-head"><div class="wrap">
    <div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span>${sec ? `<a href="#s-${sec.key}">${esc(sec.t)}</a><span aria-hidden="true">/</span>` : ''}${textOf[root.id] ? `<a href="#t-${textOf[root.id].k}">${esc(textOf[root.id].t)}</a><span aria-hidden="true">/</span>` : ''}${chain.slice(0, -1).map(x => `<a href="#c-${x.id}">${esc(x.t)}</a><span aria-hidden="true">/</span>`).join('')}</div>
    <h1>${esc(c.t)}</h1>${byline(c)}<!--note-->
    ${textOf[root.id] && root.id === c.id ? `<nav class="others" aria-label="شروح أخرى لهذا الكتاب"><span>شروح أخرى لـ«${esc(textOf[root.id].t)}»:</span>${textOf[root.id].ids.filter(i => i !== c.id).map(i => `<a href="#c-${i}">${esc(expLabel(C[i]))}</a>`).join('')}</nav>` : ''}
    <div class="meta"><span class="pill num">${cnt(c.n, isVideo ? 'clip' : 'lesson')}</span>${liveKids(c).length ? `<span class="pill num">${cnt(liveKids(c).length, 'chapter')}</span>` : ''}${yrs ? `<span class="pill">${yrs}</span>` : ''}
      </div>
    ${c.src ? `<p style="color:var(--muted);max-width:68ch;margin:12px 0 0;font-size:.92rem">مجالس الشيخ المسجّلة من البث المباشر على قناة جامع الراجحي بمكة في يوتيوب، مرتبة حسب تاريخ البث.</p>` : ''}
    ${c.x && !c.src ? `<p style="color:var(--muted);max-width:68ch;margin:12px 0 0;font-size:.92rem">دروس منشورة في القائمة العامة لقسم «${esc(secByKey[catSection[c.id]]?.t || '')}»، جُمعت هنا حسب اسم الكتاب والدورة التي سُجّلت فيها لتسهيل متابعتها.</p>` : ''}
    <div class="toolbar">
      ${audioCount ? `<button class="btn primary" type="button" data-playall="c-${c.id}">${I.play} استمع من البداية</button>` : ''}
      ${c.v.length > 1 ? `<button class="btn primary" type="button" data-vplay="all">${I.play} شاهد المقاطع متتابعة</button>
        ${vpos[c.id] && c.v.some(v => vidOf(v) === vpos[c.id]) ? `<button class="btn" type="button" data-vplay="cont">تابع من حيث توقفت</button>` : ''}
        <a class="btn" href="https://www.youtube.com/watch_videos?video_ids=${c.v.slice(0, 50).map(vidOf).map(encodeURIComponent).join(',')}" target="_blank" rel="noopener">${I.ext} ${c.v.length > 50 ? 'أول ٥٠ مقطعاً على يوتيوب' : 'شغّلها على يوتيوب'}</a>` : ''}
      ${audioCount ? `<button class="btn" type="button" data-continue="c-${c.id}">${spos.some(e => e.k === 'c-' + root.id) ? 'تابع من حيث توقفت' : 'تابع أول درس لم تسمعه'}</button>` : ''}
      <button class="btn" type="button" data-save="${c.id}" aria-pressed="${saved.has(c.id)}">${I.bookmark} ${saved.has(c.id) ? 'محفوظ' : 'احفظ'}</button>
      <a class="btn" href="${origCat(c)}" target="_blank" rel="noopener">${I.ext} ${c.src ? 'قناة الجامع على يوتيوب' : 'في الموقع الأصلي'}</a>
    </div>
    ${audioCount ? `<div class="progress" title="${N(done)} من ${N(audioCount)}"><i style="width:${(done / audioCount * 100).toFixed(1)}%"></i></div><div style="font-size:.8rem;color:var(--muted);margin-top:4px">${N(done)} من ${N(audioCount)} درساً استمعت إليه</div>` : ''}
  </div></div>
  <div class="wrap">${showNav ? `<div class="layout">${chaptersNav(root, c.id, asking)}<div>${body}</div></div>` : `<div style="padding-block:24px">${body}</div>`}</div>`;
}
function viewSearch(q) {
  return `<div class="page-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span><span>البحث</span></div>
    <h1 class="sr-only">البحث في المكتبة</h1>
    <form class="searchbox" id="pageSearch" role="search">${I.search}<input id="q2" type="search" value="${esc(q)}" placeholder="ابحث في عناوين الكتب والدروس" autocomplete="off"></form></div></div>
    <div class="wrap" id="results">${results(q)}</div>`;
}
// a word that finds nothing is eased before giving up: «ابن», «بن», «الشيخ» and the like are dropped, and a word typed
// joined to the one before it («ابنجبرين», «بدابجبرين») is tried from its end, down to four letters («جبرين»)
const SEARCH_FILLER = new Set(['ابن', 'بن', 'بنت', 'ابو', 'ابي', 'الشيخ', 'شيخ', 'العلامه', 'علامه', 'الامام', 'امام', 'الحافظ', 'حافظ', 'رحمه', 'الله', 'له']);
function searchEase(terms, has) {
  const out = [];
  for (let t of terms) {
    if (t === 'ابن' && terms.length > 1) t = 'بن';   // «ابن جبرين» finds «بن جبرين» too
    if (has(t)) { out.push(t); continue; }
    if (SEARCH_FILLER.has(t) && terms.length > 1) continue;
    let e = '';
    for (let i = 1; t.length - i >= 4 && !e; i++) if (has(t.slice(i))) e = t.slice(i);
    out.push(e || t);
  }
  return out.length ? out : terms;
}
function results(q) {
  const nq = norm(q);
  if (nq.length < 2) return '<div class="empty-note">اكتب كلمتين على الأقل، مثل: الأصول الثلاثة، الصيام، الربا.</div>';
  const idx = getSearchIndex();
  const terms = searchEase(nq.split(' '), t => idx.some(x => x.n.includes(t)));
  const hits = idx.filter(x => terms.every(t => x.n.includes(t)));
  const texts = hits.filter(h => h.type === 'text').map(h => textByKey[h.k]).filter(Boolean);
  const cats = hits.filter(h => h.type === 'cat').map(h => C[h.id]).filter(c => c && (c.n || c.up == null)).sort((a, b) => (a.n ? 0 : 1) - (b.n ? 0 : 1) || (a.up == null ? 0 : 1) - (b.up == null ? 0 : 1) || b.n - a.n);
  const items = hits.filter(h => h.type === 'item').map(h => [h.id, lessonIndex.get(h.id)]);
  const tw = searchTweets(q);
  twTrackSearch(q, cats.length + texts.length + items.length + (tw.n || 0), 'ssearch');
  const mark = t => { let s = esc(t); return s; };
  let html = '';
  const eased = terms.join(' ') !== nq.split(' ').map(t => t === 'ابن' ? 'بن' : t).join(' ') ? `<p class="search-eased">نتائج «${esc(terms.join(' '))}»</p>` : '';
  if (cats.length || texts.length) html += `<div class="results-group"><h2>الكتب والأبواب: ${cnt(cats.length + texts.length, 'result')}</h2><div class="series-list">${texts.map(textCard).join('')}${cats.slice(0, 30).map(c => bookCard(c)).join('')}</div></div>`;
  if (items.length) html += `<div class="results-group"><h2>الدروس والمقالات: ${cnt(items.length, 'result')}</h2><div class="lessons">${paged(items, ([id, v]) => {
    if (v.a) return articleRow(v.a);
    const where = v.cat ? `<a href="#c-${v.cat}">${esc(C[v.cat].t)}</a>` : `<a href="#s-${v.sec}">${esc(secByKey[v.sec].t)}</a>`;
    if (!v.l[2]) return lessonRow(v.l);
    const pdf = isPdf(v.l[2]);
    return `<div class="lesson" data-id="${id}">${pdf ? `<a class="play" href="${esc(v.l[2])}" target="_blank" rel="noopener" aria-label="فتح">${I.pdf}</a>` : `<button class="play" type="button" data-play="${id}" data-q="${v.cat ? 'c-' + v.cat : 's-' + v.sec}" aria-label="تشغيل">${I.play}</button>`}
      <div><div class="t">${mark(v.l[1])}</div><div class="sub">${where}${v.l[3] ? `<span>${hdate(v.l[3])}</span>` : ''}</div></div>
      <div class="acts">${pdf ? '' : `<button type="button" data-mylist="${id}" aria-pressed="${mylist.includes(id)}" aria-label="أضف إلى قائمتي">${I.addq}</button>`}<a href="${esc(v.l[2])}" target="_blank" rel="noopener" aria-label="تنزيل">${I.dl}</a><a href="${origItem(id)}" target="_blank" rel="noopener" aria-label="في الموقع الأصلي">${I.ext}</a></div></div>`;
  }, 60)}</div></div>`;
  // the Sheikh's tweets come first when the books and lessons find nothing, otherwise after them
  html = html ? eased + html + tw.html : tw.html;
  return html || `<div class="empty-note">لا نتائج لـ «${esc(q)}». جرّب كلمة أقصر أو بدون ال التعريف.</div>`;
}
// the tweets part of the library search: the best few, and a button to all of them on the tweets page
function searchTweets(q) {
  if (!TW || !TW.full) {
    loadTweets(true).then(() => { const r = $('#results'); if (r && current() === 'search' && lastQuery === q) { r.innerHTML = results(q); fixLinks(r); } });
    return { html: '<div class="results-group" aria-busy="true"><h2>من تغريدات الشيخ</h2><div class="skeleton">جارٍ البحث في التغريدات…</div></div>', n: null };
  }
  const v = twFind(q);
  if (!v.length) return { html: '', n: 0 };
  return { n: v.length, html: `<div class="results-group tw-results"><h2>من تغريدات الشيخ: ${cnt(v.length, 'result')}</h2>
    <div class="tweets">${v.slice(0, 3).map(t => tweetCard(t, twFind.terms)).join('')}</div>
    ${v.length > 3 ? `<p class="more"><button class="btn" type="button" data-twall="${esc(q)}">كل التغريدات (${N(v.length)})</button></p>` : ''}</div>` };
}
// tweets matching some words, featured first then newest; the eased words are kept in twFind.terms for highlighting
function twFind(q, pick = () => true) {
  const raw = q.trim().split(/\s+/).map(twStem).filter(w => w.length > 1);
  const terms = twFind.terms = searchEase(raw, w => TW.tweets.some(t => t.nt.includes(w)));
  if (!terms.length) return [];
  return TW.tweets.filter(t => pick(t) && terms.every(w => t.nt.includes(w))).sort((a, b) => (b.f - a.f) || b.date.localeCompare(a.date));
}
function viewMine() {
  const sv = [...saved].map(id => C[id]).filter(Boolean);
  return `<div class="page-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span><span>متابعتي</span></div><h1 class="kufi">متابعتي</h1>
    <p style="color:var(--muted)">تُحفظ في هذا المتصفح فقط: أين توقفت في كل سلسلة، وقائمتك، والكتب المحفوظة، وآخر ما فتحته، والدروس التي علّمتها مسموعة (${N(heard.size)}).</p></div></div>
    <div class="wrap">
    ${contMine()}
    <section class="block"><div class="block-head"><h2>قائمتي</h2><div class="toolbar" id="myTools">${myTools()}</div></div>
      <div id="myList">${myListBody()}</div></section>
    <section class="block"><div class="block-head"><h2>الكتب المحفوظة</h2></div>${sv.length ? `<div class="series-list">${sv.map(c => bookCard(c, true)).join('')}</div>` : '<p style="color:var(--muted)">لم تحفظ شيئاً بعد. اضغط «احفظ» في صفحة أي كتاب.</p>'}</section>
    ${recentMine()}</div>`;
}
// ---------- continue listening: one card per series, where it was left ----------
const seriesKey = id => { const v = lessonIndex.get(id); return v && v.cat ? 'c-' + crumbsFor(v.cat)[0].id : v && v.sec ? 's-' + v.sec : ''; };
function contItems() {
  return spos.map(e => {
    const v = lessonIndex.get(e.id); if (!playable(v && v.l)) return null;
    const c = e.k.startsWith('c-') ? C[Number(e.k.slice(2))] : null, s = c ? null : secByKey[e.k.slice(2)];
    if (!c && !s) return null;
    const all = (c ? collectLessons(c) : s.l).filter(playable), done = all.filter(l => heard.has(l[0])).length;
    return { e, v, t: c ? c.t : s.t, all: all.length, done, fin: all.length > 0 && done >= all.length };
  }).filter(Boolean);
}
function contCard({ e, v, t, all, done, fin }) {
  const at = resume[e.id];
  return `<div class="resume-card${fin ? ' fin' : ''}"><button class="play" type="button" data-resume="${esc(e.k)}" aria-label="تابع الاستماع: ${esc(lessonTitle(v.l[1]))}">${I.play}</button>
    <div><a class="t" href="#${esc(e.k)}">${esc(t)}</a>
    <div class="sub"><span>${esc(lessonTitle(v.l[1]))}</span>${at && !fin ? `<span class="num">توقفت عند ${fmt(at)}</span>` : ''}</div>
    <div class="progress" title="${N(done)} من ${N(all)}"><i style="width:${all ? (done / all * 100).toFixed(1) : 0}%"></i></div>
    <div class="sub num">${fin ? '<b class="fin-tag">أتممتها ✓</b>' : `${N(done)} من ${N(all)} درساً`}</div></div>
    <button class="x" type="button" data-unresume="${esc(e.k)}" aria-label="أزِل «${esc(t)}» من تابع الاستماع" title="إزالة">${I.x || '✕'}</button></div>`;
}
const CONT_SHOW = 4;
// the home page: the latest few, and a way to all of them
function contHome() {
  const it = contItems(); if (!it.length) return '';
  return `<section class="block" id="contHome"><div class="wrap"><div class="block-head"><h2>تابع الاستماع</h2>
    <a class="btn" href="#mine">${it.length > CONT_SHOW ? `عرض الكل (${N(it.length)})` : 'متابعتي'}</a></div>
    <div class="series-list cont-row">${it.slice(0, CONT_SHOW).map(contCard).join('')}${it.length > CONT_SHOW ? `<a class="cont-more" href="#mine">عرض الكل<br><b class="num">${N(it.length)}</b></a>` : ''}</div></div></section>`;
}
// «متابعتي»: the latest few, the rest folded; remove one, clear the finished, clear all
let contOpen = false;
function contMine() {
  const it = contItems(); if (!it.length) return '<section class="block" id="contSec" hidden></section>';
  const fin = it.filter(x => x.fin).length, rest = it.slice(CONT_SHOW);
  const clear = `<button class="btn" type="button" data-contclear>مسح الكل</button>`;
  return `<section class="block" id="contSec"><div class="block-head"><h2>تابع الاستماع</h2><div class="toolbar only-wide">${clear}</div></div>
    ${fin ? `<div class="cont-fin" role="status"><span>${fin === 1 ? 'أتممت سلسلة واحدة' : `أتممت ${N(fin)} سلاسل`}. هل تزيلها من «تابع الاستماع»؟</span><button class="btn" type="button" data-contfin>أزِل ما أتممته</button></div>` : ''}
    <div class="series-list">${it.slice(0, CONT_SHOW).map(contCard).join('')}</div>
    ${rest.length ? `<details class="cont-fold"${contOpen ? ' open' : ''}><summary>عرض ${N(rest.length)} أخرى</summary><div class="series-list">${rest.map(contCard).join('')}</div></details>` : ''}
    <div class="only-narrow cont-foot">${clear}</div></section>`;
}
function recentMine() {
  const rc = recent.map(id => C[id]).filter(Boolean);
  return `<section class="block" id="recentSec"><div class="block-head"><h2>آخر ما فتحته</h2>${rc.length ? `<div class="toolbar"><button class="btn" type="button" data-recentclear>مسح</button></div>` : ''}</div>
    ${rc.length ? `<div class="series-list">${rc.map(c => bookCard(c)).join('')}</div>` : '<p style="color:var(--muted)">لا شيء بعد.</p>'}</section>`;
}
function refreshCont() {
  const m = $('#contSec'); if (m) { const d = m.querySelector('.cont-fold'); if (d) contOpen = d.open; m.outerHTML = contMine(); }
  const r = $('#recentSec'); if (r) r.outerHTML = recentMine();
  const h = $('#contHome'); if (h) { if (spos.length && contItems().length) h.outerHTML = contHome(); else h.remove(); }
}
// a short note at the bottom with a way back
let toastT = null;
function toast(msg, undo) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-undo>تراجع</button>' : ''}`;
  el.hidden = false; el._undo = undo || null;
  clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; el._undo = null; }, 5000);
}
function setSpos(next, msg) {
  const before = spos.slice(), rb = recent.slice();
  spos = next; store.set('spos', spos); refreshCont();
  toast(msg, () => { spos = before; store.set('spos', spos); recent = rb; store.set('recent', recent); refreshCont(); });
}
// a button that asks once more before it clears
function armed(t) {
  if (t.dataset.armed) return true;
  const was = t.textContent; t.dataset.armed = '1'; t.textContent = 'تأكيد المسح؟'; t.classList.add('danger');
  setTimeout(() => { if (t.isConnected) { delete t.dataset.armed; t.textContent = was; t.classList.remove('danger'); } }, 4000);
  return false;
}
function noteSeries(id) {
  const k = seriesKey(id); if (!k) return;
  spos = [{ k, id }, ...spos.filter(x => x.k !== k)].slice(0, 20); store.set('spos', spos);
}
// ---------- my list: lessons from any series, played in the order they were added ----------
const myLessons = () => mylist.map(id => lessonIndex.get(id)?.l).filter(playable);
function myTools() {
  return myLessons().length ? `<button class="btn primary" type="button" data-playall="m">${I.play} استمع للقائمة</button><button class="btn" type="button" data-myclear="1">${I.x} أفرغ القائمة</button>` : '';
}
function myListBody() {
  const ls = myLessons();
  if (!ls.length) return `<p style="color:var(--muted)">أضف أي درس بزر ${I.addq.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:middle"')} بجانبه، ثم استمع للقائمة متتابعة.</p>`;
  return `<div class="lessons">${ls.map((l, i) => {
    const v = lessonIndex.get(l[0]), id = l[0];
    const where = v.cat ? `<a href="#c-${v.cat}">${esc(C[v.cat].t)}</a>` : `<a href="#s-${v.sec}">${esc(secByKey[v.sec].t)}</a>`;
    return `<div class="lesson ${heard.has(id) ? 'heard' : ''}" data-id="${id}"><button class="play" type="button" data-play="${id}" data-q="m" aria-label="تشغيل">${I.play}</button>
      <div><div class="t">${esc(lessonTitle(l[1]))}</div><div class="sub"><span class="num">${N(i + 1)}</span>${where}${resume[id] ? `<span>توقفت عند ${fmt(resume[id])}</span>` : ''}</div></div>
      <div class="acts">${i ? `<button type="button" data-mymove="${id}" data-dir="-1" aria-label="قدّمه في القائمة">${I.up}</button>` : ''}${i < ls.length - 1 ? `<button type="button" data-mymove="${id}" data-dir="1" aria-label="أخّره في القائمة">${I.down}</button>` : ''}
      <button type="button" data-mylist="${id}" aria-label="احذفه من قائمتي">${I.x}</button></div></div>`;
  }).join('')}</div>`;
}
function setMine(next) {
  mylist = next; store.set('mylist', mylist);
  document.querySelectorAll('[data-mylist]').forEach(b => { if (!b.closest('#myList')) b.setAttribute('aria-pressed', mylist.includes(Number(b.dataset.mylist))); });
  if (cur) $('#qMine').setAttribute('aria-pressed', mylist.includes(cur[0]));
  const box = $('#myList'); if (box) { box.innerHTML = myListBody(); $('#myTools').innerHTML = myTools(); fixLinks(box); markPlaying(); }
}
const notFound = () => `<div class="wrap"><div class="empty-note">الصفحة غير موجودة. <a href="#" style="color:var(--brand)">العودة للرئيسية</a></div></div>`;

// ---------- the Sheikh's tweets: built by tools/tweets_publish.py (option A: all worth keeping, minus what he hides) ----------
// views: «فائدة اليوم» (#tweets), a topic (#tw-<key>), the years (#tw-time), one tweet (#tweet-<id>); search works on all of them
let TW = null;
const twLoads = {};
let twPending = false, twSilent = false;          // a view is waiting for data / redraw it without moving the page
const twF = { y: '', m: '', q: '', sort: 'new', topic: null };  // filters on a topic page
const twS = { q: '', t: '', y: '', f: false };                    // the search box
let twYear = null;
const HP = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Riyadh' });
const GD = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' });
const hparts = d => { const p = {}; HP.formatToParts(d).forEach(x => p[x.type] = x.value); return [Number(p.year), Number(p.month), Number(p.day)]; };
const twStem = w => { w = norm(w); for (const p of ['وال', 'فال', 'بال', 'كال', 'لل', 'ال']) if (w.startsWith(p) && w.length - p.length >= 2) return w.slice(p.length); return /^[وفبل]/.test(w) && w.length > 3 ? w.slice(1) : w; };
// the site ships two files: the featured tweets (enough for «فائدة اليوم» and a shared tweet) and all of them
// (topics, years and search). The small one loads first; the big one only when a view needs it.
const twRow = ([id, date, text, tp, f, dl]) => {
  const dt = new Date(date), [hy, hm, hd] = hparts(dt);
  return { id: String(id), date, text: String(text), topics: Array.isArray(tp) ? tp : [], f: !!f, daily: !!dl, hy, hm, hd, h: `${hy}-${hm}-${hd}`, g: GD.format(dt), nt: norm(text) };
};
function twParse(d, full) {
  const topics = Array.isArray(d.topics) ? d.topics : [];
  const tweets = (Array.isArray(d.tweets) ? d.tweets : []).map(twRow);
  const byTopic = {}; for (const t of tweets) for (const k of t.topics) (byTopic[k] ||= []).push(t);
  const ids = new Map(tweets.map(t => [t.id, t]));
  const newest = Array.isArray(d.newest) ? d.newest.map(r => ids.get(String(r[0])) || twRow(r)) : tweets.slice(0, 12);   // the full file is newest first
  return { full, total: Number(d.total) || tweets.length, topics: topics.filter(x => byTopic[x.key]), tweets, byTopic, newest,
    ids, pos: new Map(tweets.map((t, i) => [t.id, i])), benefit: tweets.filter(t => t.daily).sort((a, b) => a.id.localeCompare(b.id)) };
}
function loadTweets(full = false) {
  if (TW && (TW.full || !full)) return Promise.resolve();
  const first = document.querySelector('meta[name="tweets-first"]')?.content;
  const all = document.querySelector('meta[name="tweets"]')?.content || 'data/tweets.json';
  const src = full || !first ? all : first, isFull = src === all;
  return twLoads[src] ||= fetch(src).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => {
    if (!TW || (isFull && !TW.full)) TW = twParse(d, isFull);
    twAfter();
  });
}
// once data arrives, draw the view that was waiting for it, in place
function twAfter() {
  if (!twPending || !/^(tweets|tw-|tweet-)/.test(current())) return;
  twPending = false;
  if ($('#twBody') && twSearching() && TW.full) { twRefresh(); return; }
  const y = window.scrollY; twSilent = true; route(); window.scrollTo(0, y);
}
// a view that needs data it doesn't have: keep a page the server already drew, otherwise show a placeholder
function twWait(full) { twPending = true; loadTweets(full); return !routed && app.dataset.prerendered ? null : twLoadingView(); }
// pages drawn by the server carry Gregorian dates; add the Hijri date the app shows everywhere else
function twEnhance(root) {
  root.querySelectorAll('a.tw-date[data-twd]').forEach(a => {
    const dt = new Date(a.dataset.twd); if (isNaN(dt)) return;
    const [y, m, d] = hparts(dt); a.innerHTML = `<span>${hdate(`${y}-${m}-${d}`)}</span><span class="g">${esc(GD.format(dt))}</span>`; a.removeAttribute('data-twd');
  });
}
// ---- new tweets: «جديد الشيخ», and a marker on the tweets link counting what came since this browser's last look ----
const twNewer = (a, b) => a.length > b.length || (a.length === b.length && a > b);   // tweet ids grow with time
const twLatest = (document.querySelector('meta[name="tw-latest"]')?.content || '').split(',').filter(Boolean);
let twLastSeen = ''; try { twLastSeen = localStorage.getItem('tw-last') || ''; } catch (e) { }
const twSeenBefore = twLastSeen;   // what counts as new on this page load: newer than the last look before it
const twIsNew = id => !!twSeenBefore && twNewer(id, twSeenBefore);
function twBadge(seen) {
  if (seen && twLatest[0]) { twLastSeen = twLatest[0]; try { localStorage.setItem('tw-last', twLastSeen); } catch (e) { } }
  if (!twLastSeen && twLatest[0]) { twLastSeen = twLatest[0]; try { localStorage.setItem('tw-last', twLastSeen); } catch (e) { } }   // a first visit has nothing new yet
  const n = twLatest.filter(id => twNewer(id, twLastSeen)).length;
  document.querySelectorAll('a[data-nav="tweets"]').forEach(a => {
    let b = a.querySelector('.nav-badge');
    if (!n) { b?.remove(); a.removeAttribute('aria-description'); return; }
    if (!b) { b = document.createElement('i'); b.className = 'nav-badge'; b.setAttribute('aria-hidden', 'true'); a.appendChild(b); }
    b.textContent = n > 8 ? '+' + N(8) : N(n); a.setAttribute('aria-description', `${N(n)} تغريدات جديدة`);
  });
}
// the home page: his two newest tweets, from a small file
let twHomeData = null;
function twHomeNew() {
  const box = $('#twHome'), src = document.querySelector('meta[name="tweets-new"]')?.content; if (!box || !src) return;
  const fill = rows => {
    const b = $('#twHome'); if (!b || !rows.length) return;
    b.innerHTML = `<div class="wrap"><div class="block-head"><h2>جديد الشيخ</h2><a class="btn" href="#tweets">كل التغريدات</a></div>
      <div class="tw-home-l">${rows.slice(0, 2).map(t => twMini(t, twIsNew(t.id) ? 'جديد' : 'من تغريدات الشيخ')).join('')}</div></div>`;
    b.hidden = false; fixLinks(b);
  };
  if (twHomeData) return fill(twHomeData);
  fetch(src).then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.tweets)) { twHomeData = d.tweets.map(twRow); fill(twHomeData); } }).catch(() => { });
}
// tools/tweets_publish.py leaves stars only around words he marked bold, as WhatsApp does
const twPlain = text => text.replace(/\*([^*\n]+?)\*/g, '$1');
const twBold = html => html.replace(/\*([^*\n]+?)\*/g, '<b>$1</b>');
const twSnip = (text, n) => { text = twPlain(text).split(/\s+/).join(' ').trim(); if (text.length <= n) return text; const c = text.slice(0, n), i = c.lastIndexOf(' '); return (i > 0 ? c.slice(0, i) : c) + '…'; };
const twTopic = k => TW && TW.topics.find(x => x.key === k);
const twLink = t => (PATH_MODE ? location.origin : location.href.split('#')[0]) + L('tweet-' + t.id);
const todayH = () => hparts(new Date());
const dayNo = () => Math.floor((Date.now() + 3 * 3600e3) / 864e5);   // changes at midnight in Makkah
function twHL(text, terms) {
  if (!terms.length) return esc(text);
  const ch = [...text]; let n = ''; const map = [];
  ch.forEach((c, i) => { const k = norm(c); for (let j = 0; j < k.length; j++) { n += k[j]; map.push(i); } });
  const on = new Array(ch.length).fill(false);
  for (const w of terms) { let i = n.indexOf(w); while (i >= 0) { for (let j = i; j < i + w.length; j++) on[map[j]] = true; i = n.indexOf(w, i + w.length); } }
  let out = '', open = false;
  ch.forEach((c, i) => { if (on[i] !== open) { out += on[i] ? '<mark>' : '</mark>'; open = on[i]; } out += esc(c); });
  return out + (open ? '</mark>' : '');
}
const ICO = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8z"/><path d="M9 9.5c.3 2 2.2 4.2 4.6 4.9l1.2-1.2 1.6.8c-.3 1.2-1.3 1.8-2.5 1.6-3-.6-5.6-3.3-6-6.3-.1-1.1.5-2 1.6-2.3l.8 1.6z" fill="currentColor" stroke="none"/></svg>',
};
// under every tweet: «واتساب» sends it straight to WhatsApp, «مشاركة» holds everything else
const twActs = t => `<div class="tw-acts"><button class="tw-btn tw-wabtn" type="button" data-twwa="${esc(t.id)}">${ICO.wa}<span>واتساب</span></button><button class="tw-btn tw-sharebtn" type="button" data-twshare="${esc(t.id)}">${ICO.share}<span>مشاركة</span></button></div>`;
const twTopics = t => `<div class="tw-topics">${t.topics.map(k => twTopic(k) ? `<a class="tw-topic" href="#tw-${esc(k)}">${esc(twTopic(k).t)}</a>` : '').join('')}</div>`;
function tweetCard(t, terms = []) {
  return `<article class="tweet${t.f ? ' feat' : ''}">${twIsNew(t.id) ? '<span class="tw-newtag">جديد</span>' : ''}<p class="tw-text" dir="auto">${twBold(twHL(t.text, terms))}</p>
    <div class="tw-foot"><a class="tw-date" href="#tweet-${esc(t.id)}"><span>${hdate(t.h)}</span><span class="g">${esc(t.g)}</span></a>${twTopics(t)}${twActs(t)}</div></article>`;
}
const twMini = (t, label) => `<a class="tw-mini" href="#tweet-${esc(t.id)}"><span class="lab">${label}</span><p dir="auto">${esc(twPlain(t.text))}</p><small>${hdate(t.h)}</small></a>`;
function twHead(active, title, sub) {
  const tab = (r, n, on) => `<a href="#${r}"${on ? ' aria-current="page"' : ''}>${n}</a>`;
  return `<div class="page-head tw-head"><div class="wrap">
    <div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span>${active === 'home' ? '<span>التغريدات</span>' : `<a href="#tweets">التغريدات</a><span aria-hidden="true">/</span><span>${esc(title)}</span>`}</div>
    <h1 class="kufi">${esc(title)}</h1>
    <p class="byline sheikh">${sub || `من حساب فضيلة الشيخ <b>ماهر بن ظافر القحطاني</b> حفظه الله على منصة <bdi>X</bdi> · <span class="num">${N(TW.total)}</span> تغريدة`}</p>
    <nav class="tw-tabs" aria-label="عرض التغريدات">${tab('tweets', 'فائدة اليوم', active === 'home')}${tab('tw-' + (TW.topics[0]?.key || ''), 'حسب الموضوع', active === 'topic')}${tab('tw-time', 'على مرّ السنين', active === 'time')}</nav>
    <div class="tw-search"><input class="filter" id="twSQ" type="search" placeholder="ابحث في كل التغريدات، مثل: صيام عاشوراء" aria-label="ابحث في كل التغريدات" value="${esc(twS.q)}" autocomplete="off">
      <select class="filter tw-sel" id="twST" aria-label="الموضوع"><option value="">كل الموضوعات</option>${TW.topics.map(x => `<option value="${esc(x.key)}"${x.key === twS.t ? ' selected' : ''}>${esc(x.t)}</option>`).join('')}</select>
      <label class="tw-only"><input type="checkbox" id="twSF"${twS.f ? ' checked' : ''}> المختارة فقط</label></div>
  </div></div>`;
}
const twLoadingView = () => `<div class="page-head"><div class="wrap"><h1 class="kufi">تغريدات الشيخ</h1></div></div><div class="wrap"><div class="skeleton">جارٍ تحميل التغريدات…</div></div>`;
const twEmpty = () => `<div class="page-head"><div class="wrap"><h1 class="kufi">تغريدات الشيخ</h1></div></div><div class="wrap"><div class="empty-note">لم تُنشر تغريدات بعد.</div></div>`;
// search results replace the page body while there's a query, and the view comes back when it's cleared
function twSearchBody() {
  if (!TW.full) { twPending = true; loadTweets(true); return '<div class="skeleton">جارٍ تحميل كل التغريدات للبحث…</div>'; }
  const v = twFind(twS.q, t => (!twS.t || t.topics.includes(twS.t)) && (!twS.f || t.f)), terms = twFind.terms;
  if (twS.q.trim()) twTrackSearch(twS.q, v.length);
  return `<p class="tw-count num" role="status">${v.length ? `${N(v.length)} تغريدة` : ''}</p>` + (v.length ? `<div class="tweets">${paged(v, t => tweetCard(t, terms), 30)}</div>` : '<div class="empty-note">لا توجد تغريدات تطابق البحث. جرّب كلمة أقصر.</div>');
}
const twSearching = () => !!(twS.q.trim() || twS.t || twS.f);
function twBody(inner, kind) { return `<div class="wrap tw-body" id="twBody" data-kind="${kind}">${twSearching() ? twSearchBody() : inner}</div>`; }

function viewTweetsHome() {
  if (!TW) return twWait(false);
  if (!TW.tweets.length) return twEmpty();
  const pool = TW.benefit.length ? TW.benefit : TW.tweets, day = dayNo(), daily = pool[day % pool.length];
  const [, hm, hd] = todayH(), next = hm % 12 + 1;
  const otd = TW.benefit.filter(t => t.hm === hm && Math.abs(t.hd - hd) <= 2 && t !== daily).slice(0, 3);
  const season = TW.tweets.filter(t => t.f && t.topics.includes('seasons') && (t.hm === hm || t.hm === next)).sort((a, b) => b.date.localeCompare(a.date));
  const ss = season.length ? [season[day % season.length]] : [];
  const shelves = TW.topics.filter(x => x.key !== 'lessons').map(x => {
    const f = (TW.byTopic[x.key] || []).filter(t => t.f), k = f.length ? day % f.length : 0;
    const l = f.length > 2 ? [f[k], f[(k + 1) % f.length], f[(k + 2) % f.length]] : f;
    return [x, l.filter(t => t !== daily).slice(0, 2)];   // today's benefit isn't repeated on its shelf
  }).filter(([, l]) => l.length);
  const fresh = TW.newest.slice(0, 3);
  const inner = `<section class="block tw-newest"><div class="block-head"><h2>جديد الشيخ</h2></div><div class="tweets">${fresh.map(t => tweetCard(t)).join('')}</div></section>
    <section class="tw-hero">
      <article class="tw-daily"><div class="eyebrow">فائدة اليوم</div><blockquote dir="auto">${esc(daily.text)}</blockquote>
        <div class="tw-foot"><a class="tw-date" href="#tweet-${esc(daily.id)}"><span>${hdate(daily.h)}</span><span class="g">${esc(daily.g)}</span></a>${twTopics(daily)}${twActs(daily)}</div></article>
      <div class="tw-side">${otd.map(t => twMini(t, `في مثل هذا اليوم ${Y(t.hy)}هـ`)).join('')}${ss.map(t => twMini(t, 'من مواسم هذه الأيام')).join('')}
        ${!otd.length && !ss.length ? twMini(pool[(day + 7) % pool.length], 'فائدة أخرى') : ''}</div>
    </section>
    <section class="block"><div class="block-head"><h2>من كل موضوع</h2><p>تتجدد كل يوم</p></div>
      <div class="tw-shelves">${shelves.map(([x, l]) => `<div class="tw-shelf"><div class="tw-shelf-h"><h3>${esc(x.t)}</h3><a href="#tw-${esc(x.key)}">الكل <span class="num">${N(x.n)}</span></a></div>${l.map(t => tweetCard(t)).join('')}</div>`).join('')}</div></section>`;
  return twHead('home', 'تغريدات الشيخ') + twBody(inner, 'home');
}
function twListFor(key) {
  const base = TW.byTopic[key] || [], nq = norm(twF.q);
  let v = base.filter(t => (!twF.y || t.hy === Number(twF.y)) && (!twF.m || t.hm === Number(twF.m)) && (!nq || t.nt.includes(nq)));
  if (twF.sort === 'old') v = v.slice().reverse(); else if (twF.sort === 'feat') v = v.slice().sort((a, b) => (b.f - a.f) || b.date.localeCompare(a.date));
  return v;
}
function twTopicList(key) { const v = twListFor(key); return `<p class="tw-count num" role="status">${N(v.length)} تغريدة</p>` + (v.length ? `<div class="tweets">${paged(v, t => tweetCard(t), 30)}</div>` : '<div class="empty-note">لا توجد تغريدات تطابق هذا الاختيار.</div>'); }
function viewTweetsTopic(key) {
  if (!TW || !TW.full) return twWait(true);
  const tp = twTopic(key); if (!tp) return notFound();
  if (twF.topic !== key) Object.assign(twF, { y: '', m: '', q: '', topic: key });
  const base = TW.byTopic[key], years = [...new Set(base.map(t => t.hy))].sort((a, b) => b - a), feat = base.filter(t => t.f).slice(0, 10);
  const inner = `<nav class="tw-topicbar" aria-label="الموضوعات">${TW.topics.map(x => `<a href="#tw-${esc(x.key)}"${x.key === key ? ' aria-current="page"' : ''}>${esc(x.t)} <span class="num">${N(x.n)}</span></a>`).join('')}</nav>
    ${feat.length ? `<h2 class="tw-sub">المختارة في ${esc(tp.t)}</h2><div class="tw-strip">${feat.map(t => tweetCard(t)).join('')}</div>` : ''}
    <h2 class="tw-sub">كل التغريدات</h2>
    <div class="toolbar tw-tools">
      <input class="filter" id="twQ" type="search" placeholder="ابحث في ${esc(tp.t)}" aria-label="ابحث في هذا الموضوع" value="${esc(twF.q)}" autocomplete="off">
      <select class="filter tw-sel" id="twY" aria-label="السنة الهجرية"><option value="">كل السنوات</option>${years.map(y => `<option value="${y}"${String(y) === twF.y ? ' selected' : ''}>${Y(y)}هـ</option>`).join('')}</select>
      <select class="filter tw-sel" id="twM" aria-label="الشهر الهجري"><option value="">كل الشهور</option>${HMONTHS.map((m, i) => `<option value="${i + 1}"${String(i + 1) === twF.m ? ' selected' : ''}>${m}</option>`).join('')}</select>
      <select class="filter tw-sel" id="twO" aria-label="الترتيب"><option value="new"${twF.sort === 'new' ? ' selected' : ''}>الأحدث أولاً</option><option value="feat"${twF.sort === 'feat' ? ' selected' : ''}>المختارة أولاً</option><option value="old"${twF.sort === 'old' ? ' selected' : ''}>الأقدم أولاً</option></select>
    </div><div id="twList" data-topic="${esc(key)}">${twTopicList(key)}</div>`;
  return twHead('topic', tp.t) + twBody(inner, 'topic');
}
function viewTweetsTime() {
  if (!TW || !TW.full) return twWait(true);
  if (!TW.tweets.length) return twEmpty();
  const years = [...new Set(TW.tweets.map(t => t.hy))].sort((a, b) => b - a);
  if (!years.includes(twYear)) twYear = years[0];
  const ofY = TW.tweets.filter(t => t.hy === twYear), byM = {};
  for (const t of ofY) (byM[t.hm] ||= []).push(t);
  const months = Object.keys(byM).map(Number).sort((a, b) => b - a);
  const inner = `<nav class="tw-years" aria-label="السنوات الهجرية">${years.map(y => `<button type="button" data-twyear="${y}" aria-pressed="${y === twYear}">${Y(y)}هـ</button>`).join('')}</nav>
    <div class="tw-time"><div class="tw-yr"><b>${Y(twYear)}هـ</b><span class="num">${N(ofY.length)} تغريدة</span></div><div class="tw-months">
    ${months.map(m => { const l = byM[m].slice().sort((a, b) => (b.f - a.f) || b.date.localeCompare(a.date)); return `<section class="tw-month"><h3>${HMONTHS[m - 1]} <span class="num">${N(l.length)}</span></h3><div class="tweets">${paged(l, t => tweetCard(t), 4)}</div></section>`; }).join('')}
    </div></div>`;
  return twHead('time', 'على مرّ السنين', `تغريدات الشيخ مرتبة بالسنة والشهر الهجري، المختارة أولاً في كل شهر`) + twBody(inner, 'time');
}
function twRelated(t) {
  const k = t.topics[0]; if (!k || !TW.byTopic[k]) return [];
  const c = TW.byTopic[k].filter(x => x.f && x !== t);
  let i = c.findIndex(x => x.date <= t.date); if (i < 0) i = c.length;
  const st = Math.max(0, Math.min(i - 2, c.length - 4));
  return c.slice(st, st + 4);
}
function viewTweet(id) {
  // a shared link opens a page the server drew in full, so it needs no download at all
  if (!TW && !routed && app.dataset.prerendered) return null;
  if (!TW) return twWait(false);
  const t = TW.ids.get(id);
  if (!t) return TW.full ? notFound() : twWait(true);
  const k = t.topics[0] && twTopic(t.topics[0]) ? t.topics[0] : null, more = twRelated(t), p = TW.full ? TW.pos.get(t.id) : -1;
  const newer = p > 0 ? TW.tweets[p - 1] : null, older = p >= 0 && p + 1 < TW.tweets.length ? TW.tweets[p + 1] : null;
  const pn = TW.full ? `<nav class="tw-pn" aria-label="تغريدات أخرى">${newer ? `<a rel="next" href="#tweet-${esc(newer.id)}"><small>تغريدة أحدث</small><span dir="auto">${esc(twSnip(newer.text, 70))}</span></a>` : '<span></span>'}${older ? `<a rel="prev" href="#tweet-${esc(older.id)}"><small>تغريدة أقدم</small><span dir="auto">${esc(twSnip(older.text, 70))}</span></a>` : '<span></span>'}</nav>` : '';
  return `<div class="page-head tw-head"><div class="wrap"><div class="crumbs"><a href="#">الرئيسية</a><span aria-hidden="true">/</span><a href="#tweets">التغريدات</a><span aria-hidden="true">/</span>${k ? `<a href="#tw-${esc(k)}">${esc(twTopic(k).t)}</a><span aria-hidden="true">/</span>` : ''}</div>
    <h1 class="kufi">${k ? `تغريدة للشيخ في ${esc(twTopic(k).t)}` : 'تغريدة للشيخ'}</h1></div></div><div class="wrap tw-body"><div class="tweets one">${tweetCard(t)}</div>
    <p class="tw-src"><a href="https://x.com/MAAHERALQAHTANY/status/${esc(t.id)}" target="_blank" rel="noopener">عرض التغريدة على منصة <bdi>X</bdi> ↗</a></p>${pn}
    ${more.length ? `<h2 class="tw-sub">من ${esc(twTopic(k).t)} أيضاً</h2><div class="tweets">${more.map(x => tweetCard(x)).join('')}</div>` : ''}
    <p style="margin-top:18px"><a class="btn" href="#tweets">فائدة اليوم وكل التغريدات</a></p></div>`;
}
function twRefresh() {
  const b = $('#twBody'); if (!b) return;
  pagers = {};
  if (twSearching()) b.innerHTML = twSearchBody();
  else { route(); return; }
  fixLinks(b);
}
document.addEventListener('focusin', e => { if (e.target.id === 'twSQ' || e.target.id === 'twST') loadTweets(true); });
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'twSQ') { twS.q = e.target.value; clearTimeout(window.__tws); window.__tws = setTimeout(() => { const had = $('#twBody')?.dataset.searching; twRefresh(); const i = $('#twSQ'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 200); return; }
  if (id === 'twST') { twS.t = e.target.value; twRefresh(); return; }
  if (id === 'twSF') { twS.f = e.target.checked; twRefresh(); return; }
  if (/^tw[QYMO]$/.test(id)) {
    if (id === 'twQ') { twF.q = e.target.value; clearTimeout(window.__twt); window.__twt = setTimeout(() => { const l = $('#twList'); if (l) { pagers = {}; l.innerHTML = twTopicList(l.dataset.topic); fixLinks(l); } }, 200); return; }
    twF[{ twY: 'y', twM: 'm', twO: 'sort' }[id]] = e.target.value;
    const l = $('#twList'); if (l) { pagers = {}; l.innerHTML = twTopicList(l.dataset.topic); fixLinks(l); }
  }
});
document.addEventListener('click', e => {
  const y = e.target.closest('button[data-twyear]'); if (y) { twYear = Number(y.dataset.twyear); route(); return; }
  const all = e.target.closest('button[data-twall]'); if (all) { twS.q = all.dataset.twall; twS.t = ''; twS.f = false; go('tweets'); return; }
  const b = e.target.closest('button[data-twwa],button[data-twshare]'); if (!b) return;
  const tw = twFromCard(b.dataset.twwa || b.dataset.twshare, b.closest('article')); if (!tw) return;
  if (b.dataset.twshare) { twShareOpen(tw, b); return; }
  // straight to WhatsApp, opened in the tap itself so no browser blocks it; where a new tab is refused, this tab goes
  twShared(tw, 'wa');
  const href = twWaHref(tw);
  if (!window.open(href, '_blank', 'noopener')) location.href = href;
});

// ---------- anonymous counts for the whole site ----------
// Kept in memory and sent once, as one small request, when the page is hidden or closed. No cookies and no identifiers:
// the server keeps only a count per day for each view, tweet, share channel or search. Shared links carry ?s=<channel>,
// so a visit that came from a share is counted as such, and the parameter is then taken off the address.
const twStatsUrl = document.querySelector('meta[name="tw-stats"]')?.content || '';
const twQ = [];
function twTrack(kind, key) { if (twStatsUrl && key && twQ.length < 40) twQ.push([kind, String(key).slice(0, 60)]); }
function twFlush() {
  for (const k in twSq) twSearchDone(k);
  if (!twQ.length || !twStatsUrl) return;
  const body = JSON.stringify({ e: twQ.splice(0) });
  try { if (!navigator.sendBeacon || !navigator.sendBeacon(twStatsUrl, body)) fetch(twStatsUrl, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).catch(() => { }); } catch (e) { }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') twFlush(); });
window.addEventListener('pagehide', twFlush);
let twVisitCounted = false;
function twVisit() {   // once per page load: new or returning browser, and where the visit came from
  if (twVisitCounted || !twStatsUrl) return; twVisitCounted = true;
  let seen = false; try { seen = !!localStorage.getItem('tw-seen'); localStorage.setItem('tw-seen', '1'); } catch (e) { }
  twTrack('visit', seen ? 'back' : 'new');
  const p = new URLSearchParams(location.search), s = p.get('s');
  let from = s && /^(wa|x|tg|link|img|more)$/.test(s) ? s : '';
  if (!from) {
    let h = ''; try { h = new URL(document.referrer).hostname; } catch (e) { }
    from = !h ? 'direct' : h === location.hostname ? '' : /google\./.test(h) ? 'google' : /bing\.|duckduckgo/.test(h) ? 'bing'
      : /whatsapp/.test(h) ? 'wa' : /(^|\.)(t\.co|x\.com|twitter\.com)$/.test(h) ? 'x' : /telegram|t\.me/.test(h) ? 'tg' : /facebook|instagram|snapchat|tiktok|youtube/.test(h) ? 'social' : 'other';
  }
  if (from) twTrack('from', from);
  if (s) { p.delete('s'); history.replaceState(history.state, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash); }
}
// searches: only the words someone settled on. Typing «عفو» passes through «عف» and pausing doesn't count it: while the
// next words start with (or are the start of) the last ones, they replace them. A search is counted when a different one
// starts or the visitor leaves the page ('ssearch': the library search, 'search': the tweets).
const twSq = {};
function twTrackSearch(q, n, kind = 'search') {
  q = q.trim().replace(/\s+/g, ' ');
  const p = twSq[kind];
  if (q.length < 3) return;   // too short to mean anything; a search being erased keeps its last full words
  if (p && (q.startsWith(p.q) || p.q.startsWith(q))) { twSq[kind] = { q, n }; return; }
  twSearchDone(kind);
  twSq[kind] = { q, n };
}
function twSearchDone(kind) {
  const p = twSq[kind]; if (!p) return; delete twSq[kind];
  if (p.q.length < 3 || /^ال.?$/.test(p.q)) return;
  twTrack(kind, p.q); if (!p.n) twTrack(kind + '0', p.q);
}
// listening and watching: each lesson counts once per page load when it starts and when it is heard to the end
const twOnce = new Set();
const twOne = (kind, key) => { if (key == null || twOnce.has(kind + key)) return; twOnce.add(kind + key); twTrack(kind, key); };

// downloads (a lesson's file or PDF) and the 24-hour channel, counted from the click; the link itself does the rest
document.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a) return;
  if (/\/rebroadcast(\/|\?|#|$)/.test(a.getAttribute('href') || '')) { twOne('live', 'open'); return; }
  if (a.id === 'pDl' || a.id === 'qDl') { if (cur) twTrack('dl', cur[0]); return; }
  const row = a.closest('.lesson[data-id]');
  if (row && (a.hasAttribute('download') || /^(تنزيل|فتح)$/.test(a.getAttribute('aria-label') || '') || a.classList.contains('play'))) twTrack('dl', row.dataset.id);
});

// ---------- sharing a tweet: a sheet with WhatsApp, X, Telegram, copy, a picture for a status, and the phone's own share ----------
// works on pages the server drew too: the words come from the card when the tweets aren't loaded
function twFromCard(id, card) {
  const t = TW && TW.ids.get(id);
  const fromCard = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('b').forEach(b => b.replaceWith(`*${b.textContent}*`)); return c.textContent; };   // bold words keep their stars
  const body = t ? t.text : fromCard(card?.querySelector('.tw-text,blockquote'));
  if (!body) return null;
  const when = t ? hdate(t.h) : card?.querySelector('.tw-date span')?.textContent || '';
  const by = 'فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله';
  return { id, body, when, by, url: twLink({ id }), full: `${body}\n\n— ${by}${when ? '، ' + when : ''}` };
}
const twUrlFor = (tw, ch) => tw.url + (tw.url.includes('?') ? '&' : '?') + 's=' + ch;
// WhatsApp makes the link tappable and shows the preview of the first link in a message, so the tweet's own link is
// the only one: its page has the tweet's preview picture (og/t/<id>.jpg) and any video or link the tweet carried
const twWaHref = tw => 'https://wa.me/?text=' + encodeURIComponent(`${twPicText(tw.body).text}\n\n— ${tw.by}${tw.when ? '، ' + tw.when : ''}\n${twUrlFor(tw, 'wa')}`);
function twShared(tw, ch) { twTrack('share', ch); twTrack('shared', tw.id); }
function twCopy(text, done) { navigator.clipboard.writeText(text).then(() => toast(done)).catch(() => toast('تعذّر النسخ')); }
const SH_ICO = {
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 3h3L14.2 10.5 22 21h-6.1l-4.8-6.3L5.6 21h-3l7-8L2.4 3h6.2l4.3 5.8zm-1 16.2h1.7L7.3 4.7H5.5z"/></svg>',
  tg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M21 4L3 11l6 2 2 6 3-4 5 4z"/><path d="M9 13l8-6"/></svg>',
  img: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
};
let twSh = null, twShFrom = null, twShImg = {};
// the picture's shape and colours, remembered for next time: square for chats and X, tall for a WhatsApp status or a story
let twPicOpt = (() => { try { return { shape: 'tall', theme: 'light', ...JSON.parse(localStorage.getItem('tw-pic2') || '{}') }; } catch (e) { return { shape: 'tall', theme: 'light' }; } })();
const twPicKey = () => twPicOpt.shape + '-' + twPicOpt.theme;
function twShareOpen(tw, from, pic) {
  let el = $('#twSheet');
  if (!el) {
    document.body.insertAdjacentHTML('beforeend', `<div class="tw-sheet" id="twSheet" hidden><div class="tw-sheet-box" role="dialog" aria-modal="true" aria-labelledby="twShT">
      <div class="tw-sheet-h"><h2 id="twShT">مشاركة التغريدة</h2><button class="icon-btn" type="button" data-sh="close" aria-label="إغلاق">×</button></div>
      <p class="tw-sheet-q" dir="auto"></p>
      <div class="tw-sheet-grid">
        <button type="button" data-sh="img">${SH_ICO.img}<span>صورة للحالة</span></button>
        <button type="button" data-sh="copy">${SH_ICO.copy}<span>نسخ</span></button>
        <a data-sh="x" target="_blank" rel="noopener">${SH_ICO.x}<span>إكس</span></a>
        <a data-sh="tg" target="_blank" rel="noopener">${SH_ICO.tg}<span>تيليجرام</span></a>
        <button type="button" data-sh="more" hidden>${SH_ICO.more}<span>المزيد</span></button>
      </div>
      <div class="tw-sheet-pic" hidden>
        <div class="tw-pic-opts">
          <div class="seg" role="group" aria-label="شكل الصورة"><button type="button" data-pico="shape:square">مربعة</button><button type="button" data-pico="shape:tall">طولية للحالة</button></div>
          <div class="seg" role="group" aria-label="لون الصورة"><button type="button" data-pico="theme:light">فاتحة</button><button type="button" data-pico="theme:dark">داكنة</button></div>
        </div>
        <div class="tw-pic-frame"><img alt="صورة التغريدة"><span class="tw-pic-wait" hidden>جارٍ التحضير…</span></div>
        <p class="tw-pic-tip"></p>
        <div class="tw-sheet-picacts"><button class="btn primary" type="button" data-sh="picgo">${SH_ICO.share}<span>شارك الصورة</span></button><button class="btn ghost" type="button" data-sh="back">رجوع</button></div></div></div></div>`);
    el = $('#twSheet');
    el.addEventListener('click', e => {
      if (e.target === el) return twShareClose();
      const o = e.target.closest('[data-pico]');
      if (o && twSh) { const [k, v] = o.dataset.pico.split(':'); twPicOpt[k] = v; try { localStorage.setItem('tw-pic2', JSON.stringify(twPicOpt)); } catch (_) { } twImageShow(twSh); return; }
      const a = e.target.closest('[data-sh]'); if (!a || !twSh) return;
      const k = a.dataset.sh;
      if (k === 'close') return twShareClose();
      if (k === 'x' || k === 'tg') { twShared(twSh, k); setTimeout(twShareClose, 0); return; }   // the link opens the app; the sheet just closes
      if (k === 'copy') { twShared(twSh, 'link'); twTrack('copy', twSh.id); twCopy(twSh.full + '\n' + twUrlFor(twSh, 'link'), 'نُسخت التغريدة مع رابطها'); twShareClose(); return; }
      if (k === 'more') { twShared(twSh, 'more'); navigator.share({ title: 'تغريدة للشيخ ماهر القحطاني', text: twSh.full, url: twUrlFor(twSh, 'more') }).catch(() => { }); twShareClose(); return; }
      if (k === 'img') twImageShow(twSh);
      if (k === 'back') twSheetPic(false);
      if (k === 'picgo') twImageSave(twSh);
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); twShareClose(); }
      if (e.key === 'Tab') {  // keep the keyboard inside the sheet
        const f = [...el.querySelectorAll('a,button')].filter(x => x.offsetParent !== null || x === document.activeElement), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
  }
  twSh = tw; twShFrom = from; twShImg = {};
  const enc = encodeURIComponent;
  el.querySelector('.tw-sheet-q').textContent = twSnip(tw.body, 140);
  el.querySelector('[data-sh="x"]').href = 'https://x.com/intent/post?text=' + enc(twSnip(tw.body, 200) + '\n— الشيخ ماهر القحطاني') + '&url=' + enc(twUrlFor(tw, 'x'));
  el.querySelector('[data-sh="tg"]').href = 'https://t.me/share/url?url=' + enc(twUrlFor(tw, 'tg')) + '&text=' + enc(tw.full);
  el.querySelector('[data-sh="more"]').hidden = !navigator.share;
  twSheetPic(false);
  el.hidden = false; twPageHold(true);
  if (pic) twImageShow(tw);
  else {
    el.querySelector('.tw-sheet-grid button').focus();
    twImageGet(tw).catch(() => { });   // ready before the tap, so the phone's share sheet may open
  }
}
// while the sheet is open the page behind it stays still: older iPhones (iOS 15) scroll it with the finger even under
// overflow:hidden, so the page is pinned where it was and put back on close
let twHeldAt = null;
function twPageHold(on) {
  const b = document.body, h = document.documentElement;
  if (on && twHeldAt === null) {
    twHeldAt = window.scrollY; h.classList.add('tw-sheet-open');
    Object.assign(b.style, { position: 'fixed', top: -twHeldAt + 'px', left: '0', right: '0', width: '100%' });
  } else if (!on && twHeldAt !== null) {
    const y = twHeldAt; twHeldAt = null; h.classList.remove('tw-sheet-open');
    Object.assign(b.style, { position: '', top: '', left: '', right: '', width: '' });
    const sb = h.style.scrollBehavior; h.style.scrollBehavior = 'auto'; window.scrollTo(0, y); h.style.scrollBehavior = sb;
  }
}
// the picture is shown first, so it's clear what will be shared; then one tap shares or saves it
function twSheetPic(on) {
  const el = $('#twSheet'); if (!el) return;
  el.querySelector('.tw-sheet-grid').hidden = on; el.querySelector('.tw-sheet-q').hidden = on; el.querySelector('.tw-sheet-pic').hidden = !on;
  $('#twShT').textContent = on ? 'صورة للحالة' : 'مشاركة التغريدة';
  const img = el.querySelector('.tw-sheet-pic img');
  if (!on && img.src) { URL.revokeObjectURL(img.src); img.removeAttribute('src'); }
}
function twImageFile(tw, blob) { return new File([blob], `tweet-${tw.id}.png`, { type: 'image/png' }); }
// one picture per shape and colour, made once while the sheet is open
function twImageGet(tw) {
  const k = twPicKey();
  return twShImg[k] ||= twImageMake(tw, { ...twPicOpt }).catch(e => { delete twShImg[k]; throw e; });
}
async function twImageShow(tw) {
  const el = $('#twSheet');
  twSheetPic(true);
  el.querySelectorAll('[data-pico]').forEach(b => { const [k, v] = b.dataset.pico.split(':'); b.setAttribute('aria-pressed', twPicOpt[k] === v); });
  const img = el.querySelector('.tw-sheet-pic img'), wait = el.querySelector('.tw-pic-wait'), go = el.querySelector('[data-sh="picgo"]');
  el.querySelector('.tw-pic-frame').dataset.shape = twPicOpt.shape;
  wait.hidden = false; wait.textContent = 'جارٍ التحضير…'; go.disabled = true;
  el.querySelector('.tw-pic-tip').textContent = '';
  let blob; try { blob = await twImageGet(tw); } catch (e) { wait.textContent = 'تعذّر تحضير الصورة'; return; }
  if (twSh !== tw) return;
  const how = twPicHow(tw, blob);
  if (img.src) URL.revokeObjectURL(img.src);
  img.src = URL.createObjectURL(blob); wait.hidden = true;
  go.disabled = false;
  el.querySelector('.tw-pic-tip').textContent = twPicTip(tw, how);
  go.focus();
}
function twShareClose() {
  const el = $('#twSheet'); if (!el || el.hidden) return;
  twSheetPic(false);
  el.hidden = true; twPageHold(false);
  twSh = null; twShImg = {}; twShFrom?.focus(); twShFrom = null;
}
// a picture of the tweet in the site's style: square (1080×1080) or tall for a status or story (1080×1920), light or dark.
// Long tweets get smaller letters, and a square picture grows taller only when even the smallest letters don't fit.
const TW_PAL = {
  light: { bg: '#f2f5f4', card: '#ffffff', line: '#d6dfdd', quote: '#e9dcc0', kick: '#a87412', text: '#0f2a2e', by: '#0e5a55', when: '#566b6d', mark: '#0e5a55', dot: '#d39a2c' },
  dark: { bg: '#0a1c1f', card: '#10292d', line: '#264549', quote: '#4a4128', kick: '#e2b660', text: '#f2ece0', by: '#8fd3c6', when: '#9db1ae', mark: '#14706a', dot: '#e2b660' },
};
// the picture's words: links, @names and a cut-off «…» stay on the tweet's page, which travels with the picture
function twPicText(body) {
  const link = /https?:\/\/\S+|\bpic\.twitter\.com\/\S+/i.test(body), vid = /youtu\.?be|@YouTube/i.test(body);
  let t = body.replace(/https?:\/\/\S+|\bpic\.twitter\.com\/\S+/gi, ' ').replace(/(^|[\s(])@\w+/g, '$1')
    .split('\n').map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim();
  if (link) t = t.replace(/(\s*(\.{2,}|…))+$/, '');   // the «…» X adds where it cut the words before a link
  if (!t) t = body.trim();
  return { text: t, note: vid ? 'مع مقطع مرئي في صفحة التغريدة' : link ? 'الرابط في صفحة التغريدة' : '' };
}
const TW_PIC_FONT = '"Tweet Naskh"';
let twPicFontP = null;
// the picture's letters are Noto Naskh Arabic, kept with the site so they always come; they are loaded before anything is drawn
function twPicFont() {
  return twPicFontP ||= (async () => {
    const other = ['48px Amiri', '600 40px "Reem Kufi"', '400 28px "Readex Pro"', '500 30px "Readex Pro"'].map(f => document.fonts.load(f, 'من تغريدات الشيخ ١٢٣ abc').catch(() => { }));
    try {
      // the Arabic letters, and the Latin part for digits and marks such as ( ) « » …
      const src = (p, w) => `url(${new URL(`fonts/naskh-${p}-${w}.woff2`, document.baseURI)}) format("woff2")`;
      const faces = [400, 700].flatMap(w => [new FontFace('Tweet Naskh', src('arabic', w), { weight: String(w) }),
        new FontFace('Tweet Naskh', src('latin', w), { weight: String(w), unicodeRange: 'U+0000-00FF, U+2000-206F, U+20AC, U+2122, U+2212' })]);
      await Promise.all(faces.map(f => f.load()));
      faces.forEach(f => document.fonts.add(f));
      await Promise.all(other);
      return TW_PIC_FONT;
    } catch (e) { twPicFontP = null; await Promise.all(other); return 'Amiri'; }   // if the letters can't come, the site's own book letters do, and the next picture tries again
  })();
}
// the picture's words, tidied for print without touching a letter: quote marks that open and close become « »,
// a lone one is left out, no space before . ، : ؛ ! ؟, and volume/page numbers sit together, «( 9 / 196 / 2 )» as «(9/196/2)»
function twPicTidy(text) {
  const marks = /[“”"″„]/g, isL = ch => !!ch && /[\p{L}\p{N}]/u.test(ch);
  const pos = [...text.matchAll(marks)].map(m => m.index), open = [], pairs = new Map();
  const next = i => text.slice(i + 1).match(/^[ \t]*(.)/)?.[1], prev = i => text.slice(0, i).match(/(.)[ \t]*$/)?.[1];
  // marks that take turns opening and closing, as most do, pair in order; otherwise each is judged by what's around it
  if (pos.length % 2 === 0 && pos.every((i, k) => k % 2 ? isL(prev(i)) || /[.!?؟]/.test(prev(i) || '') : isL(next(i)))) {
    for (let k = 0; k < pos.length; k += 2) pairs.set(pos[k], pos[k + 1]);
  } else for (const i of pos) {
    const opening = !isL(text[i - 1]) && isL(text[i + 1]);
    if (opening) open.push(i); else if (open.length) pairs.set(open.pop(), i);
  }
  const keep = new Map(); for (const [a, b] of pairs) { keep.set(a, '«'); keep.set(b, '»'); }
  let t = '';
  for (let i = 0; i < text.length; i++) t += pos.includes(i) ? (keep.get(i) || '') : text[i];
  return t.split('\n').map(l => l
    .replace(/(\d)\s*\/\s*(?=\d)/g, '$1/')
    .replace(/\(\s*([\d/]+)\s*\)/g, '($1)')
    .replace(/[ \t]+([.،:؛!?؟»])/g, '$1').replace(/«[ \t]+/g, '«')
    .replace(/[ \t]{2,}/g, ' ').trim()).join('\n');
}
// a tweet that ends with where a hadith comes from («صححه الألباني …»، «رواه …» and volume/page numbers) gets those lines
// as a small caption under the words. Only a trailing run of short lines counts, it must hold a volume/page number,
// and the words above it must remain; anything less certain stays as it is.
function twPicRefs(text) {
  const ls = text.split('\n'), start = /^(و\s?)?(قال\s+)?(صحح|حسن|ضعف|رواه|روى|أخرج|اخرج|خرج|أورد|اورد|ذكره|انظر|في\s+(السلسلة|صحيح|سنن|مسند))/;
  const cite = l => /\d+\/\d+/.test(l), bare = l => /^[\s\d/().:،,؛-]+$/.test(l) && /\d/.test(l);
  for (let i = 1; i < ls.length; i++) {
    const l = ls[i].trim(); if (!l || !(start.test(l) || bare(l))) continue;
    const tail = ls.slice(i).map(x => x.trim()).filter(Boolean);
    const main = ls.slice(0, i).join('\n').trim();
    if (main && tail.some(cite) && tail.every(x => x.split(/\s+/).length <= 8)) return { main, ref: tail.join(' ') };
    return { main: text, ref: '' };
  }
  return { main: text, ref: '' };
}
async function twImageMake(tw, opt = twPicOpt) {
  const face = await twPicFont();
  const pal = TW_PAL[opt.theme] || TW_PAL.light, tall = opt.shape === 'tall';
  const W = 1080, M = 72, P = 136, c = document.createElement('canvas'), x = c.getContext('2d');   // M: canvas around the card, P: the words' margin
  const { text, note } = twPicText(tw.body);
  // volume/page numbers keep the order he typed them, read right to left as on X: «5/547» shows the 5 first, on the right.
  // An Arabic letter mark (U+061C, unseen) on each side of the slash stops the numbers joining into one left-to-right run.
  const rtlNums = t => t.replace(/(\d)\/(?=\d)/g, '$1\u061C/\u061C');
  const tidy = twPicRefs(twPicTidy(text)), main = rtlNums(tidy.main), ref = tidy.ref && rtlNums(tidy.ref);
  // words, each marked bold or not («*...*» as WhatsApp writes it), wrapped into lines that fit the width
  const toParas = text => text.split('\n').map(p => {
    const out = []; p.split(/(\*[^*\n]+?\*)/).forEach((part, i) => {
      const b = i % 2 === 1, t = b ? part.slice(1, -1) : part;
      t.split(/\s+/).filter(Boolean).forEach((w, j) => out.push({ w, b, g: !j && out.length && !/^\s/.test(t) && !/\s$/.test(p.split(/(\*[^*\n]+?\*)/)[i - 1] || ' ') }));   // g: glued to the word before, as in «ركعتان*"»
    }); return out;
  });
  const paras = toParas(main), refParas = ref ? toParas(ref) : [];
  const fontOf = (size, b) => `${b ? 700 : 400} ${size}px ${face}, Amiri, serif`;
  const wrap = (size, width, paras) => {
    const sp = (x.font = fontOf(size, false), x.measureText(' ').width), out = [];
    const wd = t => (x.font = fontOf(size, t.b), x.measureText(t.w).width);
    // a word longer than the whole line (a long name or number) is cut into pieces that fit
    const cut = (t, room) => {
      const parts = []; let cur = '';
      for (const ch of Array.from(t.w)) { const n = cur + ch; if (cur && wd({ w: n, b: t.b }) > room) { parts.push(cur); cur = ch; } else cur = n; }
      if (cur) parts.push(cur);
      return parts.map((w, i) => ({ w, b: t.b, g: i ? true : t.g }));
    };
    for (const ws0 of paras) {
      if (!ws0.length) { if (out.length && out[out.length - 1].length) out.push([]); continue; }   // keep the tweet's own blank lines, one at most
      // a list item («• …») that runs on keeps its next lines in line with the words, not the bullet
      const hang = ws0[0].w === '•' ? wd(ws0[0]) + sp : 0;
      const ws = ws0.flatMap(t => wd(t) > width - hang ? cut(t, width - hang) : [t]);
      const start = out.length;
      let line = [], lw = 0, ind = 0;
      for (const t of ws) {
        const w = wd(t), gap = t.g ? 0 : sp;
        if (line.length && lw + gap + w > width - ind) { line.ind = ind; line.lw = lw; out.push(line); line = [t]; lw = w; ind = hang; }
        else { lw += (line.length ? gap : 0) + w; line.push(t); }
      }
      if (line.length) { line.ind = ind; line.lw = lw; out.push(line); }
      // no word left alone on a paragraph's last line: it takes one more word from the line above when that fits
      const n = out.length;
      if (n - start >= 2 && out[n - 1].length === 1 && out[n - 2].length >= 3) {
        const prev = out[n - 2], last = out[n - 1], mv = prev[prev.length - 1];
        const add = wd(mv) + (last[0].g ? 0 : sp);
        if (last.lw + add <= width - (last.ind || 0)) { prev.pop(); last.unshift(mv); last.lw += add; }
      }
    }
    while (out.length && !out[out.length - 1].length) out.pop();
    return out;
  };
  let H = tall ? 1920 : 1080;
  const LH = 1.8, RLH = 1.65, top = M + 186, foot = M + 186 + 48 + (note ? 50 : 0), avail = () => H - foot - top;
  // the caption of sources is smaller and quieter than the words, with a short rule between them
  const rs = size => Math.max(26, Math.round(size * 0.6)), RG = 56;
  // a blank line between paragraphs takes half a line, so big letters don't leave a hole
  const span = ls => ls.reduce((n, l) => n + (l.length ? 1 : 0.5), 0);
  const tall_ = (ls, size, rl) => span(ls) * size * LH + (rl.length ? RG + span(rl) * rs(size) * RLH : 0);
  // short tweets get big letters; long ones smaller, and only past the smallest does the picture grow taller
  let size = tall ? 84 : 76, lines, rlines = [];
  const least = tall ? 40 : 36, width = W - 2 * P;
  for (; ; size -= 2) {
    lines = wrap(size, width, paras); rlines = refParas.length ? wrap(rs(size), width, refParas) : [];
    if (tall_(lines, size, rlines) <= avail() || size <= least) break;
  }
  const need = tall_(lines, size, rlines);
  if (need > avail()) H = Math.min(2600, Math.ceil(top + need + foot));
  const lh = size * LH, y0 = top + Math.max(0, (avail() - need) / 2);   // the words sit in the middle of the space
  c.width = W; c.height = H;
  x.fillStyle = pal.bg; x.fillRect(0, 0, W, H);
  const rr = (x0, y, w, h, r) => { x.beginPath(); x.moveTo(x0 + r, y); x.arcTo(x0 + w, y, x0 + w, y + h, r); x.arcTo(x0 + w, y + h, x0, y + h, r); x.arcTo(x0, y + h, x0, y, r); x.arcTo(x0, y, x0 + w, y, r); x.closePath(); };
  rr(M, M, W - 2 * M, H - 2 * M, 36); x.fillStyle = pal.card; x.fill(); x.strokeStyle = pal.line; x.lineWidth = 2; x.stroke();
  x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  // at the top right, where Arabic starts: who it's from, over a short rule in the same colour
  x.fillStyle = pal.kick; x.font = '500 30px "Readex Pro", sans-serif'; x.fillText('من تغريدات الشيخ', W - P, M + 108);
  x.fillRect(W - P - 56, M + 128, 56, 4);
  x.save(); x.beginPath(); x.rect(P - 30, top - 20, W - 2 * P + 60, H - foot - top); x.clip();   // nothing can run past the card
  const draw = (ls, size, lh, yTop, colour) => ls.reduce((at, l) => {
    if (!l.length) return at + lh / 2;
    x.fillStyle = colour;
    const y = yTop + size + at, R = W - P - (l.ind || 0);
    if (!l.some(t => t.b)) { x.font = fontOf(size, false); x.fillText(l.map((t, j) => (j && !t.g ? ' ' : '') + t.w).join(''), R, y); return at + lh; }   // the browser orders mixed scripts
    let px = R; x.font = fontOf(size, false); const sp = x.measureText(' ').width;
    l.forEach((t, j) => { if (j && !t.g) px -= sp; x.font = fontOf(size, t.b); x.fillText(t.w, px, y); px -= x.measureText(t.w).width; });
    return at + lh;
  }, 0);
  draw(lines, size, lh, y0, pal.text);
  if (rlines.length) {
    const ry = y0 + span(lines) * lh + RG;
    x.fillStyle = pal.line; x.fillRect(W - P - 120, ry - RG / 2 + 8, 120, 2);
    draw(rlines, rs(size), rs(size) * RLH, ry - rs(size) * 0.25, pal.when);
  }
  x.restore();
  // the footer: the rule, the Sheikh's name on a line of its own, then one row under it with the date on the right
  // and the site's mark and address on the left, so the address never sits against the name
  const fy = H - M - 186, row = fy + 126;
  if (note) { x.fillStyle = pal.kick; x.font = '400 28px "Readex Pro", sans-serif'; x.fillText(note, W - P, fy - 40); }
  x.strokeStyle = pal.line; x.lineWidth = 2; x.beginPath(); x.moveTo(P, fy); x.lineTo(W - P, fy); x.stroke();
  x.fillStyle = pal.by; x.font = '500 30px "Readex Pro", sans-serif'; x.fillText(tw.by, W - P, fy + 62);
  const when = (tw.when || '').replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660);   // same digits as the tweet and the address
  x.font = '400 28px "Readex Pro", sans-serif'; const dw = when ? x.measureText(when).width : 0;
  if (when) { x.fillStyle = pal.when; x.fillText(when, W - P, row); }
  const s = 48, lx = P, ly = row - 34;
  rr(lx, ly, s, s, 11); x.fillStyle = pal.mark; x.fill();
  const cx = lx + s / 2, cy = ly + s / 2, r = s * .36, k = s * .108;
  x.beginPath(); [[0, -r], [k, -k], [r, 0], [k, k], [0, r], [-k, k], [-r, 0], [-k, -k]].forEach(([a, b], i) => i ? x.lineTo(cx + a, cy + b) : x.moveTo(cx + a, cy + b)); x.closePath();
  x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
  x.beginPath(); x.arc(cx, cy, s * .07, 0, 7); x.fillStyle = pal.dot; x.fill();
  x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = pal.when; const site = tw.site || location.host, room = W - P - dw - 40 - (lx + s + 16);
  let fs = 26; do x.font = `400 ${fs}px "Readex Pro", sans-serif`; while (x.measureText(site).width > room && --fs > 16);   // a long address shrinks, never touching the date
  x.fillText(site, lx + s + 16, ly + s / 2 + 9);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no image')), 'image/png'));
}
// the phone's share menu gets the picture with the tweet's link, so WhatsApp can show both; a computer saves the file
// a phone shares the picture through its own menu (WhatsApp status, groups); a computer, whose share menu rarely
// reaches WhatsApp, copies the picture and opens WhatsApp with the link to paste it beside; otherwise it's saved
const twTouch = () => matchMedia('(pointer: coarse)').matches;
function twPicHow(tw, blob) {
  if (twTouch() && navigator.canShare && navigator.canShare({ files: [twImageFile(tw, blob || new Blob([], { type: 'image/png' }))] })) return 'share';
  if (navigator.clipboard?.write && window.ClipboardItem) return 'copy';
  return 'save';
}
// WhatsApp on iPhone keeps only the picture from the share menu and drops the link beside it
const twIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// one line under the picture saying what happens to the links, which travel beside it, not in it
function twPicTip(tw, how) {
  const many = twPicCaption(tw).includes('\n'), links = many ? 'روابط التغريدة' : 'رابط التغريدة';
  if (how === 'copy') return `تُنسخ الصورة ويفتح واتساب ومعه ${links}، فالصق الصورة فيه (Ctrl+V)`;
  if (how === 'save') return `تُحفظ الصورة على جهازك، وتُنسخ ${links} لتلصقها معها`;
  return twIOS() ? `واتساب على الآيفون يرسل الصورة وحدها، فننسخ لك ${links} لتلصقها تحتها قبل الإرسال` : `تُرسل الصورة ومعها ${links}`;
}
// the words that go under the picture: the links the tweet carried (a video, an article), then the tweet's page
function twPicCaption(tw) {
  const own = (tw.body.match(/https?:\/\/[^\s"'<>]+/gi) || []).map(u => u.replace(/[.,،؛:!?)\]»…]+$/, ''))
    .filter((u, i, a) => u && a.indexOf(u) === i && !/^https?:\/\/(www\.)?(x|twitter)\.com\/[^/]+\/status\//i.test(u));
  return [...own, twUrlFor(tw, 'img')].join('\n');
}
async function twImageSave(tw) {
  // copy the link now, while the tap still counts, so it's ready to paste under the picture
  if (twPicHow(tw, null) !== 'copy') navigator.clipboard?.writeText(twPicCaption(tw)).catch(() => { });
  let blob; try { blob = await twImageGet(tw); } catch (e) { return; }
  const file = twImageFile(tw, blob), how = twPicHow(tw, blob);
  twShared(tw, 'img');
  if (how === 'copy') {
    const wa = window.open('https://wa.me/?text=' + encodeURIComponent(twPicCaption(tw)), '_blank', 'noopener');
    navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      .then(() => { toast(wa === null ? 'نُسخت الصورة، الصقها في واتساب مع الرابط' : 'نُسخت الصورة. في واتساب الصقها (Ctrl+V) مع الرابط'); twShareClose(); })
      .catch(() => twImageDownload(blob, file.name));
    return;
  }
  if (how === 'share') {
    // the link goes with the picture; some apps (WhatsApp on iPhone) keep only the picture, so the link is also copied to paste under it
    const withLink = { files: [file], text: twPicCaption(tw) };
    navigator.share(navigator.canShare(withLink) ? withLink : { files: [file] }).then(() => { twShareClose(); toast('نُسخ ما تحت الصورة أيضاً، الصقه إن لم يظهر'); }).catch(() => { });
    return;
  }
  twImageDownload(blob, file.name);
}
function twImageDownload(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  toast('حُفظت صورة التغريدة'); twShareClose();
}

// ---------- router ----------
let lastQuery = '';
function route() {
  pagers = {}; closeVideo();
  const h = current();
  let html, nav = '', title = '';
  if (!h) { html = viewHome(); nav = 'home'; }
  else if (h === 'start') { html = viewStart(); nav = 'start'; }
  else if (h === 'library') { html = viewLibrary(); nav = 'library'; }
  else if (h === 'mine') { html = viewMine(); nav = 'mine'; }
  else if (h === 'tweets') { html = viewTweetsHome(); nav = 'tweets'; title = 'التغريدات'; }
  else if (h === 'tw-time') { html = viewTweetsTime(); nav = 'tweets'; title = 'التغريدات على مرّ السنين'; }
  else if (h.startsWith('tw-')) { html = viewTweetsTopic(h.slice(3)); nav = 'tweets'; title = twTopic(h.slice(3))?.t || 'التغريدات'; }
  else if (h.startsWith('tweet-')) { html = viewTweet(h.slice(6)); nav = 'tweets'; const t = TW && TW.ids.get(h.slice(6)); title = t ? twSnip(t.text, 60) : (html === null ? document.title.split(' | ')[0] : 'تغريدة'); }

  else if (h === 'search') {
    if (PATH_MODE && !lastQuery) lastQuery = new URLSearchParams(location.search).get('q') || '';
    html = viewSearch(lastQuery); nav = 'search'; title = 'البحث';
  }
  else if (h.startsWith('s-')) { html = viewSection(h.slice(2)); nav = 'library'; title = secByKey[h.slice(2)]?.t; }
  else if (h.startsWith('t-')) { html = viewText(h.slice(2)); nav = 'library'; title = textByKey[h.slice(2)]?.t; }
  else if (h.startsWith('c-')) { html = viewCat(Number(h.slice(2))); nav = 'library'; title = C[Number(h.slice(2))]?.t; }
  else html = notFound();
  if (!title) title = { start: 'ابدأ من هنا', library: 'المكتبة', mine: 'متابعتي' }[h] || '';
  document.title = (title ? title + ' | ' : '') + SITE_NAME;
  const dj = $('#dj-live');  // the 24-hour channel card: keep the one /rebroadcast/mini.js filled when the home page is drawn again
  const silent = twSilent; twSilent = false;
  if (html !== null) app.innerHTML = html;   // null: keep the page the server drew until the data it needs arrives
  if (!h) twHomeNew();
  twBadge(nav === 'tweets');
  if (!silent) {   // a redraw once data arrives isn't a new view
    twVisit();
    if (nav === 'tweets') {
      const v = h === 'tweets' ? 'home' : h === 'tw-time' ? 'time' : h.startsWith('tweet-') ? 'tweet' : 'topic:' + h.slice(3);
      twTrack('view', v); if (v === 'tweet') twTrack('open', h.slice(6));
    } else if (html !== null) twTrack('page', h || 'home');   // the server drops keys it doesn't know (a page not found)
  }
  const djSlot = $('#dj-live'); if (dj && djSlot) djSlot.replaceWith(dj);
  fixLinks(app); twEnhance(app);
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  markPlaying();
  if (h === 'search') { const i = $('#q2'); i && (i.focus(), i.setSelectionRange(i.value.length, i.value.length)); }
  else if (!silent) {
    window.scrollTo(0, 0);
    // move screen-reader and keyboard focus to the new page's heading, except on first load
    if (routed) { const h1 = app.querySelector('h1'); if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); } }
  }
  routed = true;
}
let routed = false;
const SITE_NAME = 'مكتبة معرفة السنن والآثار للشيخ ماهر القحطاني حفظه الله';

// ---------- player ----------
const audio = $('#audio'), player = $('#player');
let queue = [], qi = -1, cur = null, qkey = '';
const speeds = [1, 1.25, 1.5, 1.75, 2]; let sp = store.get('speed', 0);
const playable = l => !!(l && l[2] && !isPdf(l[2]));
// the list a play button belongs to, in the order (and with the search) the visitor has on screen
function queueFor(key) {
  if (list && list.q === key && $('#lessonList')) return listRows().rows.map(m => m.l).filter(playable);
  if (key.startsWith('c-')) return collectLessons(C[Number(key.slice(2))]).filter(playable);
  if (key.startsWith('s-')) return (secByKey[key.slice(2)]?.l || []).filter(playable);
  if (key === 'm') return myLessons();
  return [];
}
function setQueue(key, ls, i) {
  queue = ls; qi = i; qkey = key;
  store.set('queue', { k: key, ids: ls.map(l => l[0]) });
  if (!qPanel.hidden) renderQueue();
}
function playLesson(id, key) {
  const ls = queueFor(key), i = ls.findIndex(l => l[0] === id);
  if (i >= 0) setQueue(key, ls, i);
  else { const v = lessonIndex.get(id); if (!playable(v?.l)) return; setQueue('', [v.l], 0); }
  load(true);
}
// a lesson counts as heard once it reaches its last 5% or last 30 seconds
const nearEnd = () => audio.duration > 60 && (audio.currentTime >= audio.duration * .95 || audio.duration - audio.currentTime <= 30);
function savePos() {
  if (!cur || audio.currentTime <= 5) return;
  if (nearEnd()) { if (resume[cur[0]]) { delete resume[cur[0]]; store.set('resume', resume); } return; }
  resume[cur[0]] = audio.currentTime; store.set('resume', resume);
}
function setHeard(id, on) {
  if (on === heard.has(id)) return;
  on ? heard.add(id) : heard.delete(id); store.set('heard', [...heard]);
  document.querySelectorAll(`.lesson[data-id="${id}"]`).forEach(e => { e.classList.toggle('heard', on); const b = e.querySelector('[data-heard]'); if (b) b.setAttribute('aria-pressed', on); });
  document.querySelectorAll(`#qList [data-qi]`).forEach(b => { if (queue[b.dataset.qi]?.[0] === id) b.classList.toggle('heard', on); });
}
let wantPlay = false;
function load(autoplay) {
  const l = queue[qi]; if (!l) return;
  wantPlay = !!autoplay;
  savePos();
  cur = l; const v = lessonIndex.get(l[0]);
  player.hidden = false; document.body.classList.add('has-player'); $('#pErr').hidden = true;
  $('#pTitle').textContent = lessonTitle(l[1]);
  const where = v && v.cat ? C[v.cat] : null;
  $('#pSeries').textContent = where ? where.t : (v && v.sec ? secByKey[v.sec].t : '');
  $('#pSeries').href = L(where ? 'c-' + where.id : (v && v.sec ? 's-' + v.sec : ''));
  $('#pDl').href = l[2]; $('#qDl').href = l[2];
  audio.src = l[2]; audio.playbackRate = speeds[sp]; audio.volume = 1;
  const startAt = resume[l[0]] || 0;
  audio.addEventListener('loadedmetadata', () => { if (startAt && startAt < audio.duration - 30) audio.currentTime = startAt; }, { once: true });
  if (autoplay) audio.play().catch(() => { });
  store.set('last', { id: l[0] }); noteSeries(l[0]);
  $('#qMine').setAttribute('aria-pressed', mylist.includes(l[0]));
  setMeta($('#pSeries').textContent);
  markPlaying();
}
// lock screen, headphones and car: the lesson's name, its series and the site's mark
function setMeta(series) {
  if (!('mediaSession' in navigator) || !cur || typeof MediaMetadata === 'undefined') return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: lessonTitle(cur[1]), artist: 'الشيخ ماهر بن ظافر القحطاني', album: series || '',
      artwork: [{ src: new URL('icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] });
  } catch { }
}
const skip = s => { if (audio.duration) audio.currentTime = Math.max(0, Math.min(audio.duration - 1, audio.currentTime + s)); };
function markPlaying() {
  document.querySelectorAll('.lesson.playing').forEach(e => e.classList.remove('playing'));
  document.querySelectorAll('[data-play]').forEach(b => b.innerHTML = I.play);
  if (!cur) return;
  document.querySelectorAll(`.lesson[data-id="${cur[0]}"]`).forEach(e => { e.classList.add('playing'); const b = e.querySelector('[data-play]'); if (b && !audio.paused) b.innerHTML = I.pause; });
  $('#pPlay').innerHTML = audio.paused ? I.play : I.pause;
  $('#pPlay').setAttribute('aria-label', audio.paused ? 'تشغيل' : 'إيقاف مؤقت');
  document.querySelectorAll('#qList [data-qi]').forEach(b => Number(b.dataset.qi) === qi ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  $('#qPos').textContent = queue.length > 1 ? `الدرس ${N(qi + 1)} من ${N(queue.length)}` : '';
}
audio.addEventListener('play', markPlaying); audio.addEventListener('pause', markPlaying);
audio.addEventListener('play', () => { if (cur) twOne('play', cur[0]); });
audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  $('#pSeek').value = Math.round(audio.currentTime / audio.duration * 1000);
  $('#pCur').textContent = fmt(audio.currentTime); $('#pDur').textContent = fmt(audio.duration);
  if (cur && nearEnd()) { setHeard(cur[0], true); twOne('done', cur[0]); }
  if (cur && (Math.floor(audio.currentTime) % 10 === 0 || nearEnd())) savePos();
  sleepTick();
  if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && Math.floor(audio.currentTime) % 5 === 0) {
    try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate }); } catch { }
  }
});
audio.addEventListener('ended', () => {
  if (cur) { setHeard(cur[0], true); twOne('done', cur[0]); if (resume[cur[0]]) { delete resume[cur[0]]; store.set('resume', resume); } }
  if (sleep && sleep.lesson) { setSleep(''); return; }
  if (qi < queue.length - 1) { qi++; load(true); }
});
// when the original server can't give the file, play our backup copy of it (same path), from the same point
audio.addEventListener('error', () => {
  if (!cur) return;
  if (MIRROR && cur[2].startsWith(ORIGIN) && !audio.src.startsWith(MIRROR)) {
    const at = audio.currentTime || resume[cur[0]] || 0, go = wantPlay || !audio.paused;
    audio.src = MIRROR + new URL(cur[2]).pathname.slice(1);
    audio.addEventListener('loadedmetadata', () => { if (at && at < audio.duration - 30) audio.currentTime = at; }, { once: true });
    if (go) audio.play().catch(() => { });
    return;
  }
  const e = $('#pErr'); e.hidden = false; e.innerHTML = `تعذّر تشغيل الملف هنا. <a href="${esc(cur[2])}" target="_blank" rel="noopener">افتحه مباشرة ↗</a>`; });
$('#pPlay').onclick = () => { wantPlay = audio.paused; audio.paused ? audio.play().catch(() => { }) : audio.pause(); };
$('#pNext').onclick = () => { if (qi < queue.length - 1) { qi++; load(true); } };
document.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => skip(Number(b.dataset.skip)));
$('#pPrev').onclick = () => { if (audio.currentTime > 8) audio.currentTime = 0; else if (qi > 0) { qi--; load(true); } };
$('#pSeek').oninput = e => { if (audio.duration) audio.currentTime = e.target.value / 1000 * audio.duration; };
const spLabel = () => { $('#pSpeed').textContent = $('#qSpeed').textContent = N(speeds[sp]) + '×'; };
$('#pSpeed').onclick = $('#qSpeed').onclick = () => { sp = (sp + 1) % speeds.length; audio.playbackRate = speeds[sp]; store.set('speed', sp); spLabel(); };
spLabel();
if ('mediaSession' in navigator) {
  const on = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { } };
  on('nexttrack', () => $('#pNext').click());
  on('previoustrack', () => $('#pPrev').click());
  on('seekbackward', d => skip(-(d && d.seekOffset || 15)));
  on('seekforward', d => skip(d && d.seekOffset || 15));
  on('seekto', d => { if (d && d.seekTime != null) audio.currentTime = d.seekTime; });
  on('play', () => audio.play().catch(() => { }));
  on('pause', () => audio.pause());
}

// ---------- the playlist panel ----------
const qPanel = $('#qPanel'), qBtn = $('#pQueue');
function renderQueue() {
  $('#qList').innerHTML = queue.map((l, i) => `<li><button type="button" data-qi="${i}" class="${heard.has(l[0]) ? 'heard' : ''}"${i === qi ? ' aria-current="true"' : ''}>
    <span class="n num">${N(i + 1)}</span><span class="t">${esc(lessonTitle(l[1]))}</span>${I.check}</button></li>`).join('');
  markPlaying();
}
function openQueue(open) {
  qPanel.hidden = !open; qBtn.setAttribute('aria-expanded', open);
  if (open) { renderQueue(); const c = $('#qList [aria-current]'); if (c) c.scrollIntoView({ block: 'center' }); $('#qClose').focus(); }
  else $('#qList').innerHTML = '';
}
qBtn.onclick = () => openQueue(qPanel.hidden);
$('#qClose').onclick = () => { openQueue(false); qBtn.focus(); };
$('#qList').onclick = e => { const b = e.target.closest('[data-qi]'); if (!b) return; const i = Number(b.dataset.qi); if (i === qi) { audio.paused ? audio.play().catch(() => { }) : audio.pause(); } else { qi = i; load(true); } };
qPanel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); openQueue(false); qBtn.focus(); } });

// ---------- sleep timer: after this lesson, or after some minutes (the last 8 seconds fade out) ----------
let sleep = null, sleepIv = 0;
function setSleep(v) {
  sleep = !v ? null : v === 'lesson' ? { lesson: true } : { at: Date.now() + Number(v) * 60000 };
  $('#qSleep').value = v; audio.volume = 1;
  qBtn.querySelector('.dot').hidden = !sleep;
  clearInterval(sleepIv); if (sleep && sleep.at) sleepIv = setInterval(sleepTick, 1000);
  sleepTick();
}
function sleepTick() {
  const left = $('#qSleepLeft');
  if (!sleep) { left.textContent = ''; return; }
  if (sleep.lesson) { left.textContent = 'يتوقف بعد انتهاء هذا الدرس'; return; }
  const ms = sleep.at - Date.now();
  if (ms <= 0) { audio.pause(); setSleep(''); left.textContent = 'توقف المؤقت'; return; }
  if (ms < 8000 && !audio.paused) audio.volume = Math.max(0, ms / 8000);
  left.textContent = 'يتوقف بعد ' + fmt(ms / 1000);
}
$('#qSleep').onchange = e => setSleep(e.target.value);
$('#qMine').onclick = () => { if (cur) setMine(mylist.includes(cur[0]) ? mylist.filter(x => x !== cur[0]) : [...mylist, cur[0]]); };

// ---------- video playlist: YouTube's player in privacy mode, on the series page ----------
let vheard = new Set(store.get('vheard', [])), vresume = store.get('vresume', {}), vpos = store.get('vpos', {});  // watched ids, id -> seconds, series -> last id
let yt = null, ytOk = false, ytNext = null, ytApi = null, vq = [], vi = -1, vIv = 0, vErrT = 0;
function vidOf(v) { return Array.isArray(v) ? v[0] : v; }
const vtitleOf = (v, i) => (Array.isArray(v) && v[1]) || `مقطع ${N(i + 1)}`;
function videoStage(c) {
  return `<div class="vstage" id="vStage" hidden><div class="vframe"><div id="ytp"></div></div>
    <div class="vbar"><div class="vinfo"><b id="vTitle"></b><span id="vPos" class="num"></span></div>
    <div class="vbtns"><button class="icon-btn" type="button" id="vPrev" aria-label="المقطع السابق">${I.up.replace('<svg', '<svg style="transform:rotate(90deg)"')}</button>
    <button class="icon-btn" type="button" id="vNext" aria-label="المقطع التالي">${I.up.replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>
    <a class="icon-btn" id="vYt" href="#" target="_blank" rel="noopener" aria-label="افتح المقطع في يوتيوب">${I.ext}</a>
    <button class="icon-btn" type="button" id="vClose" aria-label="أغلق المشغّل">${I.x}</button></div></div>
    <div class="verr" id="vErr" role="status" hidden></div></div>`;
}
function loadYT() {
  if (ytApi) return ytApi;
  ytApi = new Promise((res, rej) => {
    if (window.YT && YT.Player) return res();
    window.onYouTubeIframeAPIReady = res;
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytApi = null; rej(); };
    document.head.appendChild(s);
  });
  return ytApi;
}
function saveVideo() {
  if (!yt || !ytOk || !yt.getCurrentTime || vi < 0) return;
  const id = vidOf(vq[vi]), t = yt.getCurrentTime() || 0, d = yt.getDuration() || 0;
  if (d > 60 && (t >= d * .95 || d - t <= 30)) { vheard.add(id); delete vresume[id]; store.set('vheard', [...vheard]); }
  else if (t > 5) vresume[id] = t;
  store.set('vresume', vresume);
}
function markVideo() {
  document.querySelectorAll('.video[data-vid]').forEach(a => {
    const id = a.dataset.vid; a.classList.toggle('playing', vi >= 0 && vidOf(vq[vi]) === id); a.classList.toggle('watched', vheard.has(id));
  });
}
async function playVideo(i) {
  const st = $('#vStage'); if (!st || !vq[i]) return;
  clearTimeout(vErrT); saveVideo();
  vi = i; const id = vidOf(vq[i]);
  const pg = current(); if (/^[cs]-/.test(pg)) twOne('vplay', pg);   // videos count per book or section
  st.hidden = false; $('#vErr').hidden = true;
  $('#vTitle').textContent = vtitleOf(vq[i], vlist ? vlist.rows.findIndex(m => vidOf(m[0]) === id) : i);
  $('#vPos').textContent = vq.length > 1 ? `المقطع ${N(i + 1)} من ${N(vq.length)}` : '';
  $('#vYt').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
  $('#vPrev').disabled = i === 0; $('#vNext').disabled = i >= vq.length - 1;
  if (vlist) { vpos[vlist.id] = id; store.set('vpos', vpos); }
  if (!audio.paused) audio.pause();
  markVideo(); st.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const start = Math.floor(vresume[id] || 0);
  try { await loadYT(); } catch { return videoError(); }
  if (!$('#ytp') && !yt) return;  // left the page while the player loaded
  if (yt && ytOk) yt.loadVideoById({ videoId: id, startSeconds: start });
  else if (yt) ytNext = { videoId: id, startSeconds: start };  // still starting up: play this one once it is ready
  else yt = new YT.Player('ytp', { host: 'https://www.youtube-nocookie.com', videoId: id,
    playerVars: { autoplay: 1, start, rel: 0, playsinline: 1, modestbranding: 1, hl: 'ar' },
    events: { onReady: () => { ytOk = true; if (ytNext) { yt.loadVideoById(ytNext); ytNext = null; } }, onStateChange: videoState, onError: videoError } });
}
function videoState(e) {
  clearInterval(vIv);
  if (e.data === 1) { if (!audio.paused) audio.pause(); vIv = setInterval(saveVideo, 5000); }
  if (e.data === 2) saveVideo();
  if (e.data === 0) {
    const id = vidOf(vq[vi]); vheard.add(id); delete vresume[id]; store.set('vheard', [...vheard]); store.set('vresume', vresume); markVideo();
    if (vi < vq.length - 1) playVideo(vi + 1);
  }
}
function videoError() {  // embedding turned off, removed, or YouTube unreachable: offer it on YouTube and move on
  const box = $('#vErr'); if (!box) return;
  const at = vi, more = vi < vq.length - 1;
  box.hidden = false; box.innerHTML = `تعذّر تشغيل هذا المقطع هنا. <a href="https://www.youtube.com/watch?v=${esc(vidOf(vq[vi]))}" target="_blank" rel="noopener">شاهده على يوتيوب ↗</a>${more ? ' ، وسيبدأ المقطع التالي بعد لحظات.' : ''}`;
  if (more) vErrT = setTimeout(() => { if (vi === at) playVideo(vi + 1); }, 6000);
}
function closeVideo() {
  clearInterval(vIv); clearTimeout(vErrT); saveVideo();
  if (yt) { try { yt.destroy(); } catch { } yt = null; } ytOk = false; ytNext = null;
  vi = -1; const st = $('#vStage'); if (st) { st.hidden = true; st.querySelector('.vframe').innerHTML = '<div id="ytp"></div>'; } markVideo();
}
function startVideos(fromId) {
  const rows = videoRows().rows; vq = rows.map(m => m[0]); if (!vq.length) return;
  let i = fromId ? vq.findIndex(v => vidOf(v) === fromId) : 0; if (i < 0) i = 0;
  playVideo(i);
}
document.addEventListener('click', e => {
  const a = e.target.closest('.video[data-vid]');
  if (a && $('#vStage') && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); startVideos(a.dataset.vid); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.vplay === 'all') startVideos();
  else if (b.dataset.vplay === 'cont') { const id = vlist && vpos[vlist.id]; startVideos(id && vheard.has(id) ? (() => { const r = videoRows().rows, k = r.findIndex(m => vidOf(m[0]) === id); return r[k + 1] ? vidOf(r[k + 1][0]) : id; })() : id); }
  else if (b.id === 'vNext') playVideo(vi + 1);
  else if (b.id === 'vPrev') playVideo(vi - 1);
  else if (b.id === 'vClose') closeVideo();
});
audio.addEventListener('play', () => { if (yt && yt.pauseVideo) try { yt.pauseVideo(); } catch { } });
addEventListener('pagehide', saveVideo);

// ---------- events ----------
document.addEventListener('click', e => {
  if (e.target.closest('a.skip')) { e.preventDefault(); app.focus(); return; }
  const t = e.target.closest('button,[data-q]'); if (!t) return;
  if (t.dataset.play) { const id = Number(t.dataset.play); if (cur && cur[0] === id) { audio.paused ? audio.play().catch(() => { }) : audio.pause(); } else playLesson(id, t.dataset.q || ''); return; }
  if (t.dataset.playall) { const k = t.dataset.playall, ls = queueFor(k); if (!ls.length) return; setQueue(k, ls, 0); load(true); return; }
  if (t.dataset.continue) {  // where this series was left, else its first lesson not yet heard
    const k = t.dataset.continue, ls = queueFor(k); if (!ls.length) return;
    const e = spos.find(x => x.k === seriesKey(ls[0][0]));
    let i = e && !heard.has(e.id) ? ls.findIndex(l => l[0] === e.id) : -1;
    if (i < 0) i = Math.max(0, ls.findIndex(l => !heard.has(l[0])));
    setQueue(k, ls, i); load(true); return;
  }
  if (t.dataset.unresume) { const k = t.dataset.unresume, it = contItems().find(x => x.e.k === k); setSpos(spos.filter(x => x.k !== k), it && it.t.length <= 34 ? `أُزيلت «${it.t}»` : 'أُزيلت من «تابع الاستماع»'); return; }
  if ('contfin' in t.dataset) { const fin = new Set(contItems().filter(x => x.fin).map(x => x.e.k)); setSpos(spos.filter(x => !fin.has(x.k)), fin.size === 1 ? 'أُزيلت السلسلة التي أتممتها' : `أُزيلت ${N(fin.size)} سلاسل أتممتها`); return; }
  if ('contclear' in t.dataset) { if (armed(t)) setSpos([], 'مُسحت «تابع الاستماع»'); return; }
  if ('recentclear' in t.dataset) { if (!armed(t)) return; const rb = recent.slice(); recent = []; store.set('recent', recent); refreshCont(); toast('مُسح «آخر ما فتحته»', () => { recent = rb; store.set('recent', recent); refreshCont(); }); return; }
  if ('undo' in t.dataset) { const el = $('#toast'), f = el && el._undo; if (el) { el.hidden = true; el._undo = null; } if (f) f(); return; }
  if (t.dataset.resume) {  // a card on the home page: the same lesson and second, in the order it was being played
    const k = t.dataset.resume, e = spos.find(x => x.k === k); if (!e) return;
    const sq = store.get('queue', null);
    let ls = sq && Array.isArray(sq.ids) && sq.ids.includes(e.id) ? sq.ids.map(id => lessonIndex.get(id)?.l).filter(playable) : queueFor(k), i = ls.findIndex(l => l[0] === e.id);
    if (i < 0) { ls = queueFor(k); i = ls.findIndex(l => l[0] === e.id); }
    if (i < 0) return;
    if (heard.has(e.id) && i < ls.length - 1) i++;  // that lesson was finished: go on to the next
    setQueue(sq && sq.ids && sq.ids.includes(e.id) ? sq.k : k, ls, i); load(true); return;
  }
  if (t.dataset.mylist) { const id = Number(t.dataset.mylist); setMine(mylist.includes(id) ? mylist.filter(x => x !== id) : [...mylist, id]); return; }
  if (t.dataset.mymove) {
    const id = Number(t.dataset.mymove), i = mylist.indexOf(id), j = i + Number(t.dataset.dir); if (i < 0 || j < 0 || j >= mylist.length) return;
    const next = mylist.slice(); [next[i], next[j]] = [next[j], next[i]]; setMine(next); return;
  }
  if (t.dataset.myclear) { if (confirm('إفراغ قائمتك؟')) setMine([]); return; }
  if (t.dataset.heard) { const id = Number(t.dataset.heard); setHeard(id, !heard.has(id)); return; }
  if (t.dataset.save) { const id = Number(t.dataset.save); saved.has(id) ? saved.delete(id) : saved.add(id); store.set('saved', [...saved]); route(); return; }
  if (t.dataset.more) {
    const p = pagers[t.dataset.more], box = document.getElementById(t.dataset.more); if (!p) return;
    const next = p.items.slice(p.shown, p.shown + p.step); p.shown += p.step;
    box.insertAdjacentHTML('beforebegin', next.map(p.render).join(''));
    fixLinks(box.parentNode);
    if (p.shown >= p.items.length) box.remove(); else t.textContent = `عرض المزيد (بقي ${N(p.items.length - p.shown)})`;
    markPlaying(); return;
  }
  if (t.classList.contains('chip') && t.dataset.q) { lastQuery = t.dataset.q; go('search'); }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  const i = e.target.querySelector('input'); lastQuery = i.value;
  if (current() !== 'search') go('search'); else { $('#results').innerHTML = results(lastQuery); fixLinks($('#results')); if (PATH_MODE) history.replaceState(null, '', L('search') + '?q=' + encodeURIComponent(lastQuery)); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q2') { lastQuery = e.target.value; clearTimeout(window.__st); window.__st = setTimeout(() => { pagers = {}; $('#results').innerHTML = results(lastQuery); fixLinks($('#results')); markPlaying(); if (PATH_MODE) history.replaceState(null, '', L('search') + (lastQuery ? '?q=' + encodeURIComponent(lastQuery) : '')); }, 200); }
  if (e.target.id === 'lessonQ') { clearTimeout(window.__lt); window.__lt = setTimeout(refreshList, 150); }
  if (e.target.id === 'lessonSort') { store.set('sort', e.target.value); refreshList(); }
  if (e.target.id === 'lessonUnheard') refreshList();
  if (e.target.id === 'videoQ') { clearTimeout(window.__vt); window.__vt = setTimeout(refreshVideos, 150); }
  if (e.target.id === 'videoSort') refreshVideos();
  if (e.target.id === 'libFilter') { $('#libBody').innerHTML = libraryBody(e.target.value); fixLinks($('#libBody')); }
});
document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); const i = $('#q') || $('#q2'); if (i) i.focus(); else go('search'); }
});
const toggleTheme = () => {
  const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = dark ? 'light' : 'dark'; store.set('theme', r.dataset.theme); syncThemeColor();
};
// the browser bar (and an installed app's status bar) takes the header's colour, also when the theme is chosen by hand
function syncThemeColor() {
  const t = document.documentElement.dataset.theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    if (!m.dataset.media) m.dataset.media = m.media || '';
    m.media = t ? (m.dataset.media.includes(t) ? '' : 'not all') : m.dataset.media;
  });
}
$('#theme').onclick = toggleTheme;
$('#theme2').onclick = toggleTheme;

// ---------- player close ----------
$('#pClose').onclick = () => {
  savePos(); setSleep(''); openQueue(false);
  audio.pause(); audio.removeAttribute('src'); audio.load();
  cur = null; queue = []; qi = -1; qkey = '';
  player.hidden = true; document.body.classList.remove('has-player');
  store.set('last', null); store.set('queue', null); markPlaying();
};

// ---------- mobile menu ----------
const drawer = $('#drawer'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
function setMenu(open) {
  drawer.hidden = !open; scrim.hidden = !open; menuBtn.setAttribute('aria-expanded', open);
  document.querySelectorAll('body > header, body > main, body > footer, .bottom-nav, #player').forEach(el => { el.inert = open; });
  document.body.classList.toggle('no-scroll', open);
  if (open) $('#menuClose').focus(); else if (document.activeElement && drawer.contains(document.activeElement)) menuBtn.focus();
}
menuBtn.onclick = () => setMenu(true);
$('#menuClose').onclick = () => setMenu(false);
scrim.onclick = () => setMenu(false);
drawer.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (drawer.hidden) return;
  if (e.key === 'Escape') setMenu(false);
  if (e.key === 'Tab') { // keep focus inside the open menu
    const f = [...drawer.querySelectorAll('a[href],button')]; const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
{ const t = store.get('theme', null); if (t) { document.documentElement.dataset.theme = t; syncThemeColor(); } }
if (PATH_MODE) {
  window.addEventListener('popstate', route);
  // internal links navigate without a full page load
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.classList.contains('skip') || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || !u.pathname.startsWith(BASE) || /\.(json|xml|txt|png)$/.test(u.pathname)) return;
    e.preventDefault();
    if (u.pathname + u.search !== location.pathname + location.search) history.pushState(null, '', u.pathname + u.search);
    route();
  });
  // old #c-16 style links still work
  const legacy = location.hash.slice(1);
  if (/^(c-\d+|[st]-[\w-]+|tw-[\w-]+|tweet-\d+|start|library|mine|search|tweets)$/.test(legacy)) history.replaceState(null, '', L(legacy));
} else window.addEventListener('hashchange', route);

// ---------- boot ----------
function boot(data) {
  prep(data);
  $('#drawerSections').innerHTML = S.filter(s => s.n).map(s => `<a href="#s-${s.key}"><span>${esc(s.t)}</span><span class="num">${N(s.n)}</span></a>`).join('');
  fixLinks(document);
  if (data.built) $('#built').textContent = 'آخر تحديث للفهرس: ' + new Date(data.built).toLocaleDateString('ar-SA-u-ca-islamic-umalqura', { year: 'numeric', month: 'long', day: 'numeric' });
  route();
  // the tweets links show once some tweets are published: the built site says so itself; the bare preview has to look
  if (!document.querySelector('meta[name="tweets"]')) loadTweets().then(() => document.querySelectorAll('[data-nav="tweets"]').forEach(a => a.hidden = !TW.tweets.length));
  const last = store.get('last', null);
  if (last && playable(lessonIndex.get(last.id)?.l)) {
    const v = lessonIndex.get(last.id), sq = store.get('queue', null);
    let ls = sq && Array.isArray(sq.ids) ? sq.ids.map(id => lessonIndex.get(id)?.l).filter(playable) : [];
    if (!ls.some(l => l[0] === last.id)) ls = queueFor(v.cat ? 'c-' + v.cat : 's-' + v.sec);  // older visits saved no queue
    const i = ls.findIndex(l => l[0] === last.id);
    if (i >= 0) setQueue(sq && sq.k || '', ls, i); else setQueue('', [v.l], 0);
    load(false);
  }
}
if (window.CATALOG) boot(window.CATALOG);
else fetch(document.querySelector('meta[name="catalog"]')?.content || 'data/catalog.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(boot).catch(() => {
  // keep any pre-rendered page content; only say so when there is nothing to show
  const note = '<div class="empty-note" role="alert">تعذّر تحميل الفهرس. تحقق من الاتصال ثم حدّث الصفحة.</div>';
  if (app.dataset.prerendered) app.insertAdjacentHTML('afterbegin', note); else app.innerHTML = note;
});
})();
