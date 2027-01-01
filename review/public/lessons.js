// «مراجعة الدروس»: what the newest scan of maheralqahtani.org found different from the site, to accept or skip.
// Nothing changes on the site until «تطبيق على الموقع»: then only the accepted changes are applied (tools/scan_apply.py).
// New lessons and series come accepted unless skipped; everything else (removals, moves, new titles or links) waits for a tap.
const T = {
  ar: { h1: 'مراجعة الدروس', sub: 'ما وجده آخر فحص لموقع الشيخ مختلفاً عن موقعنا. لا يتغير شيء حتى تضغط «تطبيق على الموقع».', back: 'المراجعة', lang: 'English',
    scanNow: 'فحص جديد', scanStarted: 'بدأ فحص جديد. يستغرق نحو نصف ساعة، ثم حدّث الصفحة.', scanRunning: 'يجري فحص الآن…',
    tabs: [['new', 'جديد'], ['gone', 'لم يعد موجوداً'], ['moved', 'نُقل'], ['edit', 'عناوين وروابط'], ['only', 'في تصميمهم الجديد فقط']],
    notes: { new: 'دروس وسلاسل جديدة على موقع الشيخ. مقبولة ما لم تتخطها.',
      gone: 'عندنا ولم يجدها الفحص. قد تكون حُذفت، أو أن موقعهم ما زال يُحدَّث. لا تُحذف من موقعنا إلا إذا قبلت.',
      moved: 'دروس وسلاسل صارت في مكان آخر على موقع الشيخ. لا تُنقل إلا إذا قبلت.',
      edit: 'عنوان جديد أو رابط صوت جديد. لا يتغير إلا إذا قبلت.',
      only: 'يعرضها تصميم موقعهم الجديد ولا يعرضها القديم، مثل قسم الفتاوى. للاطلاع فقط: موقعنا لا يعرض هذا القسم بعد.' },
    load: 'جارٍ التحميل…', err: 'تعذّر التحميل. حدّث الصفحة.', saveErr: 'لم يُحفظ القرار. حاول مرة أخرى.', none: 'لا شيء هنا.',
    noScan: 'لا يوجد فحص بعد. اضغط «فحص جديد».',
    yes: 'قبول', no: 'تخطٍّ', allYes: 'قبول الكل', allNo: 'تخطي الكل', view: 'في موقع الشيخ', more: n => `عرض ${n} أخرى`,
    scanOf: d => `فحص ${d}`, vsPrev: n => n ? `${n} تغيير منذ الفحص السابق` : 'لا تغيير منذ الفحص السابق', firstScan: 'أول فحص',
    ours: 'عندنا', theirs: 'في الفحص',
    types: { added: 'درس جديد', series_added: 'سلسلة جديدة', missing: 'لم يُعثر عليه', series_missing: 'سلسلة لم يُعثر عليها', moved: 'نُقل',
      series_moved: 'سلسلة نُقلت', retitled: 'عنوان جديد', audio_changed: 'رابط صوت جديد', series_renamed: 'اسم سلسلة جديد', new_layout_only: 'في التصميم الجديد' },
    kinds: { lesson: 'درس', article: 'مقال', video: 'مقطع' }, items: n => `${n} مادة`, top: 'أعلى القائمة', loose: 'خارج السلاسل',
    from: 'من', to: 'إلى', was: 'كان',
    dock: (a, s, p) => `مقبول ${a} · متخطى ${s} · ينتظر ${p}`, apply: n => `تطبيق على الموقع (${n})`,
    applyQ: (n, gone) => `سيُطبَّق ${n} تغيير على موقعنا${gone ? `، منها ${gone} حذف` : ''}. يُبنى الموقع من جديد في دقائق.`,
    applyYes: 'تطبيق', cancel: 'إلغاء', applied: 'أُرسل. يُحدَّث الموقع خلال دقائق.', applyErr: 'تعذّر الإرسال: ', noToken: 'الزر غير مفعّل: يلزم GH_TOKEN.',
    runs: { queued: 'في الانتظار', in_progress: 'يعمل', success: 'تم', failure: 'فشل', cancelled: 'أُلغي' }, lastApply: 'آخر تطبيق', lastScan: 'آخر فحص' },
  en: { h1: 'Lesson review', sub: "What the latest scan of the Sheikh's site found different from ours. Nothing changes until you press “Apply to the site”.", back: 'Review', lang: 'العربية',
    scanNow: 'New scan', scanStarted: 'A new scan started. It takes about half an hour; then refresh the page.', scanRunning: 'A scan is running…',
    tabs: [['new', 'New'], ['gone', 'Not found'], ['moved', 'Moved'], ['edit', 'Titles and links'], ['only', 'Only in their new layout']],
    notes: { new: "New lessons and series on the Sheikh's site. Accepted unless you skip them.",
      gone: "We have these and the scan didn't find them. They may have been deleted, or their site is still being updated. Nothing is removed from ours unless you accept.",
      moved: "Lessons and series now somewhere else on the Sheikh's site. Nothing moves unless you accept.",
      edit: 'A new title or a new audio link. Nothing changes unless you accept.',
      only: "Shown by their new layout and not by the old one, like the fatwa section. For information: our site doesn't show this section yet." },
    load: 'Loading…', err: "Couldn't load. Refresh the page.", saveErr: "The decision wasn't saved. Try again.", none: 'Nothing here.',
    noScan: 'No scan yet. Press “New scan”.',
    yes: 'Accept', no: 'Skip', allYes: 'Accept all', allNo: 'Skip all', view: "On the Sheikh's site", more: n => `Show ${n} more`,
    scanOf: d => `Scan of ${d}`, vsPrev: n => n ? `${n} changes since the previous scan` : 'No changes since the previous scan', firstScan: 'First scan',
    ours: 'Ours', theirs: 'In the scan',
    types: { added: 'New lesson', series_added: 'New series', missing: 'Not found', series_missing: 'Series not found', moved: 'Moved',
      series_moved: 'Series moved', retitled: 'New title', audio_changed: 'New audio link', series_renamed: 'Series renamed', new_layout_only: 'New layout only' },
    kinds: { lesson: 'Lesson', article: 'Article', video: 'Video' }, items: n => `${n} items`, top: 'Top level', loose: 'Outside any series',
    from: 'From', to: 'To', was: 'Was',
    dock: (a, s, p) => `Accepted ${a} · Skipped ${s} · Waiting ${p}`, apply: n => `Apply to the site (${n})`,
    applyQ: (n, gone) => `${n} changes will be applied to our site${gone ? `, ${gone} of them removals` : ''}. The site rebuilds in a few minutes.`,
    applyYes: 'Apply', cancel: 'Cancel', applied: 'Sent. The site updates in a few minutes.', applyErr: "Couldn't send: ", noToken: 'The button is off: GH_TOKEN is needed.',
    runs: { queued: 'queued', in_progress: 'running', success: 'done', failure: 'failed', cancelled: 'cancelled' }, lastApply: 'Last apply', lastScan: 'Last scan' },
};
const TAB_OF = { added: 'new', series_added: 'new', missing: 'gone', series_missing: 'gone', moved: 'moved', series_moved: 'moved',
  retitled: 'edit', audio_changed: 'edit', series_renamed: 'edit', new_layout_only: 'only' };
const DEFAULT_YES = new Set(['added', 'series_added']);
const REMOVAL = new Set(['missing', 'series_missing']);
const PAGE = 100;
let lang = 'ar'; try { lang = localStorage.getItem('smt-lang') || 'ar'; } catch (e) { }
let tab = 'new', latest = null, data = null, dec = {}, status = null, shown = {}, busy = false;
const openG = new Map();   // which groups are open, kept across re-renders
const $ = id => document.getElementById(id), t = k => T[lang][k];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = n => lang === 'ar' ? Number(n).toLocaleString('ar-SA') : Number(n).toLocaleString('en');
const when = iso => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(iso));
const stampDate = s => { const m = s.match(/^(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})$/); return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00Z` : s; };
const api = (path, init) => fetch('/api/lessons/' + path, { credentials: 'same-origin', ...init });

// the state of a change: 'yes', 'no', or '' (waiting). Info-only changes are never applied.
const state = c => c.type === 'new_layout_only' ? 'info' : dec[c.key]?.d === 'accept' ? 'yes' : dec[c.key]?.d === 'skip' ? 'no' : DEFAULT_YES.has(c.type) ? 'yes' : '';
const name = h => h == null ? t('top') : data.names[h] || data.names['series:' + h] || h;
const where = hs => (hs || []).map(name).join('، ');

function groupKey(c) {   // cards are grouped by the series (or section) they are in
  if (c.type === 'new_layout_only') return c.series_t || t('loose');
  if (c.type.startsWith('series_')) return c.type === 'series_moved' ? name('series:' + c.to) : name('series:' + c.up);
  const h = (c.to || c.at || [])[0];
  return h ? name(h) : t('loose');
}
function lists() {
  const by = { new: [], gone: [], moved: [], edit: [], only: [] };
  for (const c of data?.changes || []) by[TAB_OF[c.type]]?.push(c);
  return by;
}
function render() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const k of ['h1', 'sub', 'back', 'lang', 'scanNow']) $(k).textContent = t(k);
  const L = lists();
  $('tabs').innerHTML = t('tabs').map(([k, label]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${k === tab}">${esc(label)}<b>${N(L[k].length)}</b></button>`).join('');
  // the header: which scan, how it compares with the one before, and the last runs
  const s = data?.summary, bits = [];
  if (latest?.scan) bits.push(`<span><b>${esc(t('scanOf')(when(stampDate(latest.scan))))}</b></span>`);
  if (s) {
    const tot = Object.values(s.sections || {}).reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
    bits.push(`<span>${esc(t('ours'))} <b>${N(tot[0])}</b></span><span>${esc(t('theirs'))} <b>${N(tot[1])}</b></span>`);
    bits.push(`<span>${esc(s.since_previous_scan ? t('vsPrev')(N(s.since_previous_scan.changes_since_previous_scan)) : t('firstScan'))}</span>`);
  }
  for (const [k, lbl] of [['scan', 'lastScan'], ['apply', 'lastApply']]) {
    const r = status?.[k]; if (!r) continue;
    bits.push(`<span>${esc(t(lbl))}: ${esc(t('runs')[r.status === 'completed' ? r.conclusion : r.status] || r.status)} · ${esc(when(r.at))}</span>`);
  }
  $('sumry').innerHTML = bits.join('');
  $('scanNow').disabled = busy || ['queued', 'in_progress'].includes(status?.scan?.status);
  if (!data) { $('list').innerHTML = latest && !latest.scan ? `<p class="empty">${esc(t('noScan'))}</p>` : ''; dock(); return; }
  const rows = L[tab];
  const groups = new Map();
  for (const c of rows) { const g = groupKey(c); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); }
  let html = `<p class="note">${esc(t('notes')[tab])}</p>`;
  if (!rows.length) html += `<p class="empty">${esc(t('none'))}</p>`;
  let gi = 0;
  for (const [g, cs] of groups) {
    const id = tab + ':' + gi++, lim = shown[id] || PAGE, yes = cs.filter(c => state(c) === 'yes').length;
    const open = openG.has(id) ? openG.get(id) : groups.size <= 8;
    html += `<details class="grp${REMOVAL.has(cs[0].type) ? ' danger' : ''}" data-id="${esc(id)}"${open ? ' open' : ''}><summary><h3>${esc(g)}</h3><span class="pill">${esc(t('items')(N(cs.length)))}</span>`
      + (tab === 'only' ? '' : `<span class="pill ok">${N(yes)} ✓</span><span class="acts"><button type="button" data-all="yes" data-g="${esc(id)}">${esc(t('allYes'))}</button><button type="button" data-all="no" data-g="${esc(id)}">${esc(t('allNo'))}</button></span>`)
      + `</summary><div class="items">${cs.slice(0, lim).map(item).join('')}`
      + (cs.length > lim ? `<button class="more" type="button" data-more="${esc(id)}">${esc(t('more')(N(Math.min(PAGE, cs.length - lim))))}</button>` : '') + '</div></details>';
  }
  $('list').innerHTML = html;
  $('list').dataset.groups = JSON.stringify([...groups.values()].map(cs => cs.map(c => c.key)));
  dock();
}
function item(c) {
  const st = state(c), link = c.kind === 'lesson' || c.kind === 'article' ? `https://maheralqahtani.org/details/${encodeURIComponent(c.id)}`
    : c.kind === 'video' ? `https://www.youtube.com/watch?v=${encodeURIComponent(c.id)}` : c.type.startsWith('series_') ? `https://maheralqahtani.org/page/7?category_id=${encodeURIComponent(c.id)}` : '';
  let title = c.t || c.new || '', sub = [t('types')[c.type] + (c.kind ? ' · ' + (t('kinds')[c.kind] || c.kind) : '')];
  if (c.type === 'moved') sub.push(`${t('from')}: ${where(c.from)} — ${t('to')}: ${where(c.to)}`);
  if (c.type === 'series_moved') sub.push(`${t('from')}: ${name('series:' + c.from)} — ${t('to')}: ${name('series:' + c.to)}`);
  if (c.type === 'retitled' || c.type === 'series_renamed') { title = c.new; sub.push(`${t('was')}: ${c.old}`); }
  if (c.type === 'audio_changed') sub.push(`${t('was')}: ${decodeURI(c.old)}`, `→ ${decodeURI(c.new)}`);
  if (c.type === 'series_added' || c.type === 'series_missing') sub.push(t('items')(N(c.n || 0)));
  if (c.type === 'missing' || c.type === 'added') sub.push(where(c.at));
  if (c.type === 'new_layout_only') sub.push([c.badge, c.d].filter(Boolean).join(' · '));
  if (c.d && c.type !== 'new_layout_only') sub.push(c.d);
  const acts = st === 'info' ? '' : `<span class="seg"><button type="button" class="y" data-k="${esc(c.key)}" data-d="yes" aria-pressed="${st === 'yes'}">${esc(t('yes'))}</button><button type="button" class="n" data-k="${esc(c.key)}" data-d="no" aria-pressed="${st === 'no'}">${esc(t('no'))}</button></span>`;
  return `<div class="it${st === 'yes' ? ' acc' : st === 'no' ? ' skp' : ''}"><div class="tt">${esc(title)}${sub.filter(Boolean).map(x => `<small>${esc(x)}</small>`).join('')}</div>`
    + `${acts}${link ? `<span class="acts"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(t('view'))} ↗</a></span>` : ''}</div>`;
}
// what «تطبيق» sends: every accepted change, plus the new series that accepted lessons need to have somewhere to go
function accepted() {
  const cs = (data?.changes || []).filter(c => state(c) === 'yes'), keys = new Set(cs.map(c => c.key));
  const newSeries = new Map((data?.changes || []).filter(c => c.type === 'series_added').map(c => ['series:' + c.id, c]));
  for (const c of cs) for (const h of c.at || c.to || []) { const s = newSeries.get(h); if (s && state(s) !== 'no') keys.add(s.key); }
  return [...keys];
}
function dock() {
  const cs = (data?.changes || []).filter(c => c.type !== 'new_layout_only');
  const a = cs.filter(c => state(c) === 'yes').length, s = cs.filter(c => state(c) === 'no').length;
  $('dockTx').textContent = data ? t('dock')(N(a), N(s), N(cs.length - a - s)) : '';
  $('apply').textContent = t('apply')(N(accepted().length));
  $('apply').disabled = busy || !data || !accepted().length;
}
async function decide(keys, d) {
  const before = keys.map(k => [k, dec[k]]);
  for (const k of keys) dec[k] = { d: d === 'yes' ? 'accept' : 'skip' };
  render();
  try {
    const r = await api('decisions', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keys, d: d === 'yes' ? 'accept' : 'skip', scan: latest?.scan }) });
    if (!r.ok) throw new Error(r.status);
  } catch (e) {
    for (const [k, v] of before) { if (v) dec[k] = v; else delete dec[k]; }
    render(); $('msg').textContent = t('saveErr');
  }
}
function ask(text, yes) {
  return new Promise(res => {
    $('dlgTx').innerHTML = `<p>${esc(text)}</p>`; $('dlgYes').textContent = yes; $('dlgNo').textContent = t('cancel');
    const dlg = $('dlg'), done = v => { dlg.close(); res(v); };
    $('dlgYes').onclick = () => done(true); $('dlgNo').onclick = () => done(false); dlg.oncancel = () => res(false);
    dlg.showModal();
  });
}
async function apply() {
  const keys = accepted(), gone = data.changes.filter(c => REMOVAL.has(c.type) && keys.includes(c.key)).length;
  if (!(await ask(t('applyQ')(N(keys.length), gone ? N(gone) : 0), t('applyYes')))) return;
  busy = true; render();
  try {
    const r = await api('apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scan: latest.scan, accept: keys }) });
    const b = await r.json().catch(() => ({}));
    if (r.status === 501) throw new Error(t('noToken'));
    if (!r.ok) throw new Error(b.error || r.status);
    $('msg').textContent = t('applied');
    setTimeout(loadStatus, 20000);
  } catch (e) { $('msg').textContent = t('applyErr') + e.message; }
  busy = false; render();
}
async function scanNow() {
  busy = true; render();
  try {
    const r = await api('scan', { method: 'POST' });
    if (r.status === 501) throw new Error(t('noToken'));
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    $('msg').textContent = t('scanStarted');
    setTimeout(loadStatus, 15000);
  } catch (e) { $('msg').textContent = t('applyErr') + e.message; }
  busy = false; render();
}
async function loadStatus() {
  try { const r = await api('status'); status = r.ok ? await r.json() : null; } catch (e) { status = null; }
  render();
}
async function load() {
  $('msg').textContent = t('load');
  try {
    const [l, d] = await Promise.all([api('latest').then(r => r.ok ? r.json() : Promise.reject(r.status)), api('decisions').then(r => r.ok ? r.json() : Promise.reject(r.status))]);
    latest = l; dec = d;
    if (latest.scan) data = await api('changes?scan=' + encodeURIComponent(latest.scan)).then(r => r.ok ? r.json() : Promise.reject(r.status));
    $('msg').textContent = '';
    const L = lists(); if (data && !L[tab].length) tab = ['new', 'gone', 'moved', 'edit', 'only'].find(k => L[k].length) || 'new';
  } catch (e) { $('msg').textContent = t('err'); }
  render(); loadStatus();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; openG.clear(); render(); return; }
  if (b.dataset.k) { decide([b.dataset.k], b.dataset.d); return; }
  if (b.dataset.all) {
    e.preventDefault();   // the buttons sit in a <summary>: don't open or close it
    const gi = Number(b.dataset.g.split(':')[1]), groups = JSON.parse($('list').dataset.groups || '[]');
    if (groups[gi]) decide(groups[gi], b.dataset.all); return;
  }
  if (b.dataset.more) { shown[b.dataset.more] = (shown[b.dataset.more] || PAGE) + PAGE; render(); return; }
  if (b.id === 'apply') apply();
  if (b.id === 'scanNow') scanNow();
  if (b.id === 'lang') { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('smt-lang', lang); } catch (e) { } render(); }
});
document.addEventListener('toggle', e => { if (e.target.matches?.('details.grp')) openG.set(e.target.dataset.id, e.target.open); }, true);
load();
