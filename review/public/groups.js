// «للمجموعات»: the Sheikh's new tweets sorted for his WhatsApp groups, and the weekly message made from the ones picked.
// The suggestion comes from tools/tweets_score.py; nothing is offered for the groups until someone taps «للمجموعات».
const T = {
  ar: { h1: 'للمجموعات', sub: 'تغريدات الشيخ الجديدة مرتبة لمجموعات واتساب. اختر ما يناسب المجموعات، ثم انسخ رسالة الأسبوع وشاركها.', back: 'المراجعة', lang: 'English',
    tabs: [['week', 'رسالة الأسبوع'], ['sug', 'مقترحة للمجموعات'], ['site', 'للموقع فقط'], ['done', 'ما اخترته']],
    load: 'جارٍ التحميل…', err: 'تعذّر التحميل. حدّث الصفحة.', saveErr: 'لم يُحفظ الاختيار. حاول مرة أخرى.',
    yes: 'للمجموعات', no: 'للموقع فقط', undo: 'إرجاع', view: 'في الموقع', feat: 'مختارة', sens: 'حساسة', reply: 'رد', quote: 'اقتباس', sugTag: 'مقترحة',
    picked: 'اخترتها للمجموعات', skipped: 'للموقع فقط', sentOn: d => `أُرسلت ${d}`,
    sugNote: 'تغريدات تعليمية تنقل آية أو حديثاً أو قول عالم، بلا أسماء ولا سياسة. اختر ما يناسب المجموعات.',
    siteNote: 'ردود ونقاشات وإعلانات وما فيه أسماء أو سياسة. تبقى في الموقع، ويمكنك نقل أي منها للمجموعات.',
    doneNote: 'ما قررته في آخر ٦٠ يوماً. «إرجاع» يعيد التغريدة إلى قائمتها.',
    none: 'لا شيء هنا الآن.',
    weekH: 'رسالة الأسبوع', weekNote: n => n ? `${n} تغريدة اخترتها ولم تُرسل بعد. راجع الرسالة، ثم انسخها أو شاركها في المجموعات.` : 'لم تختر تغريدات بعد. اختر من «مقترحة للمجموعات»، فتظهر رسالتها هنا.',
    intro: 'من تغريدات فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله', more: 'كل تغريدات الشيخ:',
    copy: 'نسخ الرسالة', share: 'مشاركة', pic: 'صورة لأولها', sent: 'أُرسلت', copied: 'نُسخت الرسالة.', copyErr: 'تعذّر النسخ. حدّد النص وانسخه.',
    sentQ: n => `هل أُرسلت هذه الرسالة؟ ستخرج تغريداتها الـ${n} من رسالة الأسبوع، وتبدأ الرسالة القادمة بعدها.`, sentYes: 'نعم، أُرسلت', cancel: 'إلغاء', sentOk: 'سُجّلت الرسالة مرسلة.',
    picMaking: 'جارٍ تحضير الصورة…', picShare: 'مشاركة الصورة', picSave: 'حفظ الصورة', picErr: 'تعذّر تحضير الصورة.' },
  en: { h1: 'For the groups', sub: "The Sheikh's new tweets sorted for WhatsApp groups. Pick what suits the groups, then copy the weekly message and share it.", back: 'Review', lang: 'العربية',
    tabs: [['week', 'Weekly message'], ['sug', 'Suggested for groups'], ['site', 'Site only'], ['done', 'Your picks']],
    load: 'Loading…', err: "Couldn't load. Refresh the page.", saveErr: "The choice wasn't saved. Try again.",
    yes: 'For the groups', no: 'Site only', undo: 'Undo', view: 'On the site', feat: 'Featured', sens: 'Sensitive', reply: 'Reply', quote: 'Quote', sugTag: 'Suggested',
    picked: 'Picked for the groups', skipped: 'Site only', sentOn: d => `Sent ${d}`,
    sugNote: 'Teaching tweets quoting a verse, a hadith or a scholar, with no names or politics. Pick what suits the groups.',
    siteNote: 'Replies, rebuttals, announcements and anything with names or politics. They stay on the site; you can move any of them to the groups.',
    doneNote: 'What you decided in the last 60 days. Undo puts a tweet back in its list.',
    none: 'Nothing here right now.',
    weekH: 'Weekly message', weekNote: n => n ? `${n} tweets picked and not sent yet. Check the message, then copy or share it to the groups.` : 'No tweets picked yet. Pick from "Suggested for groups" and their message shows here.',
    intro: 'من تغريدات فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله', more: 'كل تغريدات الشيخ:',
    copy: 'Copy message', share: 'Share', pic: 'Picture of the first', sent: 'Sent', copied: 'Message copied.', copyErr: "Couldn't copy. Select the text and copy it.",
    sentQ: n => `Was this message sent? Its ${n} tweets leave the weekly message, and the next one starts after them.`, sentYes: 'Yes, it was sent', cancel: 'Cancel', sentOk: 'Marked as sent.',
    picMaking: 'Making the picture…', picShare: 'Share picture', picSave: 'Save picture', picErr: "Couldn't make the picture." },
};
const SITE = 'https://sheikhmaheralqahtani.com/';
let lang = 'ar'; try { lang = localStorage.getItem('smt-lang') || 'ar'; } catch (e) { }
let tab = 'week', data = null, draft = null, picBlob = null, confirmSent = false;
const $ = id => document.getElementById(id), t = k => T[lang][k];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const N = n => lang === 'ar' ? AR(n) : String(n);
const day = iso => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(new Date(iso));
const link = (id, ch = 'wa') => `${SITE}tweet/${id}/?s=${ch}`;

// the same tidying as tools/tweets_publish.py: *bold* stays, a star before a word becomes «•» on its own line, other stars go
function tidy(text) {
  text = text.replace(/```/g, '');
  if (!text.includes('*')) return text;
  const keep = [];
  text = text.replace(/\*(?=[^\s*])([^*\n]{1,160}?)(?<=[^\s*])\*/g, (m, b) => { keep.push(b); return `\u0000${keep.length - 1}\u0000`; });
  text = text.split('\n').map(line => line
    .replace(/^(\s*)\*+(?=[^\s*])/, '$1• ')
    .replace(/\s+\*+(?=[^\s*\d)\]»”])/g, '\n• ')
    .replace(/\*+(?=[)\]»”"،,.:!؟?])|(?<=[(\[«“"])\*+/g, '')
    .replace(/(?<=\S)\*+(?=\S)/g, ' ')
    .replace(/\*/g, '')).join('\n');
  text = text.split('\n').map(l => l.trimEnd()).join('\n').replace(/[ \t]{2,}/g, ' ');
  return text.replace(/\u0000(\d+)\u0000/g, (m, i) => `*${keep[i]}*`);
}
const bold = html => html.replace(/\*([^*\n]+?)\*/g, '<b>$1</b>');

const lists = () => {
  const ts = data?.tweets || [];
  return {
    week: ts.filter(x => x.pick === 1 && !x.sent).sort((a, b) => a.date.localeCompare(b.date)),
    sug: ts.filter(x => x.pick === null && x.sug),
    site: ts.filter(x => x.pick === null && !x.sug),
    done: ts.filter(x => x.pick !== null),
  };
};
function message(ws) {
  // X's own short links (a picture or a quoted tweet) mean nothing in a group: the tweet's page on the site shows it all
  const words = x => tidy(x.text).replace(/https?:\/\/t\.co\/\S+/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const parts = ws.map((x, i) => `${AR(i + 1)}. ${words(x)}\n${link(x.id)}`);
  return `*${t('intro')}*\n\n${parts.join('\n\n')}\n\n${t('more')} ${SITE}tweets/?s=wa`;
}
function card(x) {
  const topic = id => (data.topics.find(k => k.key === id) || {}).t || id;
  const tags = [x.sug && x.pick === null ? `<span class="pill ok">${esc(t('sugTag'))}</span>` : '', x.feat ? `<span class="pill">${esc(t('feat'))}</span>` : '',
    x.sens ? `<span class="pill warn">${esc(t('sens'))}</span>` : '', x.kind === 'reply' ? `<span class="pill">${esc(t('reply'))}</span>` : x.kind === 'quote' ? `<span class="pill">${esc(t('quote'))}</span>` : '',
    ...x.topics.map(k => `<span class="pill">${esc(topic(k))}</span>`)].join('');
  const state = x.sent ? `<span class="pill ok">${esc(t('sentOn')(day(x.sent)))}</span>` : x.pick === 1 ? `<span class="pill ok">${esc(t('picked'))}</span>` : x.pick === 0 ? `<span class="pill">${esc(t('skipped'))}</span>` : '';
  const acts = x.sent ? '' : x.pick === null
    ? `<button class="yes" type="button" data-pick="1" data-id="${x.id}">${esc(t('yes'))}</button><button class="no" type="button" data-pick="0" data-id="${x.id}">${esc(t('no'))}</button>`
    : `<button type="button" data-pick="null" data-id="${x.id}">${esc(t('undo'))}</button>`;
  return `<article class="card${x.sug && x.pick === null ? ' sug' : ''}"><div class="meta"><span>${esc(day(x.date))}</span>${state}${tags}</div>
    <p class="tx" dir="auto">${bold(esc(tidy(x.text)))}</p>
    <div class="acts">${acts}<a href="${esc(link(x.id, 'link').replace('?s=link', ''))}" target="_blank" rel="noopener">${esc(t('view'))} ↗</a></div></article>`;
}
function render() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const k of ['h1', 'sub', 'back', 'lang']) $(k).textContent = t(k);
  document.title = t('h1');
  const L = lists();
  $('tabs').innerHTML = t('tabs').map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(n)}${data && k !== 'done' ? `<b>${N(L[k].length)}</b>` : ''}</button>`).join('');
  if (!data) return;
  if (tab === 'week') {
    const ws = L.week;
    if (draft === null || !ws.length) draft = ws.length ? message(ws) : '';
    $('out').innerHTML = `<section class="msg-box"><h2>${esc(t('weekH'))}</h2><p class="note">${esc(t('weekNote')(N(ws.length)))}</p>
      ${ws.length ? `<textarea id="draft" dir="rtl" aria-label="${esc(t('weekH'))}">${esc(draft)}</textarea>
      <div class="row"><button class="main" type="button" data-act="copy">${esc(t('copy'))}</button>${navigator.share ? `<button type="button" data-act="share">${esc(t('share'))}</button>` : ''}
        <button type="button" data-act="pic">${esc(t('pic'))}</button><button type="button" data-act="sent">${esc(t('sent'))}</button></div>
      ${confirmSent ? `<div class="msg-box"><p>${esc(t('sentQ')(N(ws.length)))}</p><div class="row"><button class="main" type="button" data-act="sentyes">${esc(t('sentYes'))}</button><button type="button" data-act="sentno">${esc(t('cancel'))}</button></div></div>` : ''}
      <div class="pic" id="pic"></div>` : ''}</section>
      ${ws.map(card).join('')}`;
    return;
  }
  const note = { sug: t('sugNote'), site: t('siteNote'), done: t('doneNote') }[tab];
  $('out').innerHTML = `<p class="note">${esc(note)}</p>` + (L[tab].length ? L[tab].map(card).join('') : `<div class="empty">${esc(t('none'))}</div>`);
}
async function load() {
  $('msg').textContent = t('load'); render();
  try {
    const r = await fetch('/api/groups?days=60', { credentials: 'same-origin' });
    if (r.status === 401) { location.href = '/login'; return; }
    if (!r.ok) throw new Error(r.status);
    data = await r.json(); $('msg').textContent = '';
    if (!lists().week.length && lists().sug.length) tab = 'sug';
  } catch (e) { $('msg').textContent = t('err'); }
  render();
}
async function pick(id, value) {
  const x = data.tweets.find(w => w.id === id); if (!x) return;
  const before = x.pick; x.pick = value; draft = null; render();
  try {
    const r = await fetch('/api/groups/' + id, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pick: value }) });
    if (!r.ok) throw 0; $('msg').textContent = '';
  } catch (e) { x.pick = before; draft = null; render(); $('msg').textContent = t('saveErr'); }
}

// a picture of the first tweet in the message, drawn the same way as on the site (square, light)
// (copied from the site's app.js: twPicText, twPicFont and twImageMake; keep the two in step)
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
async function twImageMake(tw, opt = twPicOpt) {
  const face = await twPicFont();
  const pal = TW_PAL[opt.theme] || TW_PAL.light, tall = opt.shape === 'tall';
  const W = 1080, P = 120, c = document.createElement('canvas'), x = c.getContext('2d');
  const { text, note } = twPicText(tw.body);
  // words, each marked bold or not («*...*» as WhatsApp writes it), wrapped into lines that fit the width
  const paras = text.split('\n').map(p => {
    const out = []; p.split(/(\*[^*\n]+?\*)/).forEach((part, i) => {
      const b = i % 2 === 1, t = b ? part.slice(1, -1) : part;
      t.split(/\s+/).filter(Boolean).forEach((w, j) => out.push({ w, b, g: !j && out.length && !/^\s/.test(t) && !/\s$/.test(p.split(/(\*[^*\n]+?\*)/)[i - 1] || ' ') }));   // g: glued to the word before, as in «ركعتان*"»
    }); return out;
  });
  const fontOf = (size, b) => `${b ? 700 : 400} ${size}px ${face}, Amiri, serif`;
  const wrap = (size, width) => {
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
  const LH = 1.8, top = 250, foot = 230 + (note ? 50 : 0), avail = () => H - foot - 60 - top;
  // short tweets get big letters; long ones smaller, and only past the smallest does the picture grow taller
  let size = tall ? 84 : 76, lines;
  const least = tall ? 40 : 36;
  for (; ; size -= 2) { lines = wrap(size, W - 2 * P); if (lines.length * size * LH <= avail() || size <= least) break; }
  if (lines.length * size * LH > avail()) H = Math.min(2600, Math.ceil(top + lines.length * size * LH + foot + 60));
  const lh = size * LH, y0 = top + Math.max(0, (avail() - lines.length * lh) / 2);   // the words sit in the middle of the space
  c.width = W; c.height = H;
  x.fillStyle = pal.bg; x.fillRect(0, 0, W, H);
  const rr = (x0, y, w, h, r) => { x.beginPath(); x.moveTo(x0 + r, y); x.arcTo(x0 + w, y, x0 + w, y + h, r); x.arcTo(x0 + w, y + h, x0, y + h, r); x.arcTo(x0, y + h, x0, y, r); x.arcTo(x0, y, x0 + w, y, r); x.closePath(); };
  rr(60, 60, W - 120, H - 120, 36); x.fillStyle = pal.card; x.fill(); x.strokeStyle = pal.line; x.lineWidth = 2; x.stroke();
  x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  x.save(); x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = pal.quote; x.font = '200px Amiri, serif'; x.fillText('”', P - 20, 250); x.restore();
  x.fillStyle = pal.kick; x.font = '500 30px "Readex Pro", sans-serif'; x.fillText('من تغريدات الشيخ', W - P, 175);
  x.fillStyle = pal.text;
  x.save(); x.beginPath(); x.rect(P - 30, top - 20, W - 2 * P + 60, H - foot - top); x.clip();   // nothing can run past the card
  lines.forEach((l, i) => {
    if (!l.length) return;
    const y = y0 + size + i * lh, R = W - P - (l.ind || 0);
    if (!l.some(t => t.b)) { x.font = fontOf(size, false); x.fillText(l.map((t, j) => (j && !t.g ? ' ' : '') + t.w).join(''), R, y); return; }   // the browser orders mixed scripts
    let at = R; x.font = fontOf(size, false); const sp = x.measureText(' ').width;
    l.forEach((t, j) => { if (j && !t.g) at -= sp; x.font = fontOf(size, t.b); x.fillText(t.w, at, y); at -= x.measureText(t.w).width; });
  });
  x.restore();
  const fy = H - 230;
  if (note) { x.fillStyle = pal.kick; x.font = '400 28px "Readex Pro", sans-serif'; x.fillText(note, W - P, fy - 34); }
  x.strokeStyle = pal.line; x.beginPath(); x.moveTo(P, fy); x.lineTo(W - P, fy); x.stroke();
  x.fillStyle = pal.by; x.font = '500 30px "Readex Pro", sans-serif'; x.fillText(tw.by, W - P, fy + 70);
  if (tw.when) { x.fillStyle = pal.when; x.font = '400 28px "Readex Pro", sans-serif'; x.fillText(tw.when, W - P, fy + 120); }
  // the site's mark and address on the left, level with the date
  const s = 48, lx = P, ly = fy + 84;
  rr(lx, ly, s, s, 11); x.fillStyle = pal.mark; x.fill();
  const cx = lx + s / 2, cy = ly + s / 2, r = s * .36, k = s * .108;
  x.beginPath(); [[0, -r], [k, -k], [r, 0], [k, k], [0, r], [-k, k], [-r, 0], [-k, -k]].forEach(([a, b], i) => i ? x.lineTo(cx + a, cy + b) : x.moveTo(cx + a, cy + b)); x.closePath();
  x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round'; x.stroke();
  x.beginPath(); x.arc(cx, cy, s * .07, 0, 7); x.fillStyle = pal.dot; x.fill();
  x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = pal.when; x.font = '400 26px "Readex Pro", sans-serif'; x.fillText(tw.site || location.host, lx + s + 16, ly + s / 2 + 9);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('no image')), 'image/png'));
}
const HIJRI = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' });
function picture(x) {
  return twImageMake({ body: tidy(x.text).trim(), by: 'فضيلة الشيخ ماهر بن ظافر القحطاني حفظه الله', when: HIJRI.format(new Date(x.date)), site: 'sheikhmaheralqahtani.com' }, { theme: 'light', shape: 'square' });
}
async function showPicture() {
  const ws = lists().week; if (!ws.length) return;
  const box = $('pic'); box.textContent = t('picMaking');
  try { picBlob = await picture(ws[0]); } catch (e) { box.textContent = t('picErr'); return; }
  const file = new File([picBlob], `tweet-${ws[0].id}.png`, { type: 'image/png' });
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  box.innerHTML = `<img alt="" src="${URL.createObjectURL(picBlob)}"><div class="row" style="justify-content:center"><button class="main" type="button" data-act="picgo">${esc(canShare ? t('picShare') : t('picSave'))}</button></div>`;
}
function savePicture() {
  const ws = lists().week; if (!picBlob || !ws.length) return;
  const file = new File([picBlob], `tweet-${ws[0].id}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    // the tweet's link goes with the picture, and is copied too for apps that keep only the picture
    const url = link(ws[0].id), withLink = { files: [file], text: url };
    navigator.clipboard?.writeText(url).catch(() => { });
    navigator.share(navigator.canShare(withLink) ? withLink : { files: [file] }).catch(() => { });
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(picBlob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
}
async function markSent() {
  const ids = lists().week.map(x => x.id);
  try {
    const r = await fetch('/api/groups/sent', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) });
    if (!r.ok) throw 0; const j = await r.json();
    for (const x of data.tweets) if (ids.includes(x.id)) { x.pick = 1; x.sent = j.at; }
    confirmSent = false; draft = null; picBlob = null; render(); $('msg').textContent = t('sentOk');
  } catch (e) { $('msg').textContent = t('saveErr'); }
}
document.addEventListener('input', e => { if (e.target.id === 'draft') draft = e.target.value; });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'lang') { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('smt-lang', lang); } catch (_) { } render(); return; }
  if (b.dataset.tab) { tab = b.dataset.tab; confirmSent = false; render(); return; }
  if (b.dataset.pick) { pick(b.dataset.id, b.dataset.pick === 'null' ? null : Number(b.dataset.pick)); return; }
  const a = b.dataset.act;
  if (a === 'copy') navigator.clipboard.writeText(draft).then(() => $('msg').textContent = t('copied')).catch(() => $('msg').textContent = t('copyErr'));
  if (a === 'share') navigator.share({ text: draft }).catch(() => { });
  if (a === 'pic') showPicture();
  if (a === 'picgo') savePicture();
  if (a === 'sent') { confirmSent = true; render(); }
  if (a === 'sentno') { confirmSent = false; render(); }
  if (a === 'sentyes') markSent();
});
load();
