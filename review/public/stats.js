// The report on how the whole site does: anonymous counts the site sends to /e (see collect in worker.js).
// Names of books, sections and lessons come from the site's catalog (through /api/catalog), read only when a tab needs them.
const T = {
  ar: { h1: 'إحصاءات الموقع', sub: 'كيف يستعمل الزوار موقع الشيخ: الصفحات والدروس والتغريدات والبحث. أرقام مجهّلة، بلا ملفات تعريف ولا هويات.', back: 'المراجعة', lang: 'English',
    tabs: [['all', 'نظرة عامة'], ['lessons', 'الدروس'], ['tweets', 'التغريدات'], ['search', 'البحث']],
    per: [[7, 'أسبوع'], [30, 'شهر'], [90, 'ثلاثة أشهر'], [365, 'سنة']], load: 'جارٍ التحميل…', err: 'تعذّر تحميل الإحصاءات.', none: 'لا توجد أرقام بعد لهذه المدة. تظهر هنا بعد أن يزور الناس الموقع.',
    names: 'تعذّر تحميل أسماء الكتب والدروس، فتظهر أرقامها.',
    visits: 'زيارة', back2: 'زوار عائدون', pages: 'صفحة فُتحت', plays: 'درس بدأ سماعه', done: 'درس سُمع إلى آخره', dls: 'تنزيل', live: 'فتح للبث المتواصل', views: 'صفحة تغريدات', shares: 'مشاركة', searches: 'بحث في المكتبة', twsearches: 'بحث في التغريدات',
    daily: 'الزيارات يومياً', dailyH: 'كل زيارة للموقع في يوم بتوقيت مكة.',
    from: 'من أين جاء الزوار', fromH: 'الروابط المشتركة من الموقع تحمل اسم التطبيق، فتُحسب هنا.',
    top: 'الصفحات الأكثر زيارة', topH: 'الكتب والأقسام والمتون وصفحات الموقع الرئيسة.',
    books: 'أكثر الكتب سماعاً', booksH: 'مجموع الدروس التي بدأ سماعها من كل كتاب أو قسم.',
    lessons: 'أكثر الدروس سماعاً', lessonsH: 'الدروس التي بدأ تشغيلها أكثر من غيرها.',
    finished: 'أكثر الدروس إكمالاً', finishedH: 'دروس سُمعت حتى آخرها: علامة على أنها نفعت.',
    dl: 'أكثر الدروس تنزيلاً', dlH: 'ملفات الصوت والـPDF التي نُزّلت أو فُتحت.',
    videos: 'المقاطع المرئية', videosH: 'تشغيل المقاطع في كل كتاب أو قسم.',
    ch: 'طرق المشاركة', chH: 'ما اختاره الزوار من نافذة المشاركة.',
    shared: 'أكثر التغريدات مشاركة', sharedH: 'تستحق أن تكون من المختارة إن لم تكن.', opened: 'أكثر التغريدات قراءة', openedH: 'صفحات التغريدة المفردة الأكثر فتحاً.',
    view: 'صفحات التغريدات', viewH: 'أي صفحات التغريدات فُتحت.',
    ss: 'أكثر ما بُحث عنه في المكتبة', ssH: 'ما يبحث عنه الناس في الكتب والدروس.', ss0: 'بحث في المكتبة بلا نتائج', ss0H: 'كلمات لم تجد درساً ولا كتاباً: قد تحتاج عنواناً أو كلمة مرادفة.',
    search: 'أكثر ما بُحث عنه في التغريدات', searchH: 'ما يبحث عنه الناس في التغريدات.', zero: 'بحث في التغريدات بلا نتائج', zeroH: 'كلمات لم تجد شيئاً: قد تحتاج موضوعاً أو كلمة مرادفة.',
    labels: { wa: 'واتساب', x: 'إكس', tg: 'تيليجرام', link: 'نسخ الرابط', img: 'صورة للحالة', more: 'مشاركة الجهاز', google: 'جوجل', bing: 'محركات بحث أخرى', social: 'شبكات اجتماعية', other: 'مواقع أخرى', direct: 'مباشرة أو من تطبيق',
      home: 'فائدة اليوم', time: 'على مرّ السنين', tweet: 'تغريدة مفردة', search: 'البحث', new: 'زوار جدد', back: 'زوار عائدون',
      p_home: 'الصفحة الرئيسة', p_start: 'ابدأ من هنا', p_library: 'المكتبة', p_search: 'البحث', p_mine: 'متابعتي', tw: 'التغريدات', lesson: 'درس', book: 'كتاب' } },
  en: { h1: 'Site statistics', sub: "How visitors use the Sheikh's site: pages, lessons, tweets and search. Anonymous counts, with no cookies or identifiers.", back: 'Review', lang: 'العربية',
    tabs: [['all', 'Overview'], ['lessons', 'Lessons'], ['tweets', 'Tweets'], ['search', 'Search']],
    per: [[7, 'Week'], [30, 'Month'], [90, '3 months'], [365, 'Year']], load: 'Loading…', err: "Couldn't load the statistics.", none: 'No numbers yet for this period. They appear once people visit the site.',
    names: "The names of books and lessons couldn't load, so their numbers show instead.",
    visits: 'visits', back2: 'returning visitors', pages: 'pages opened', plays: 'lessons started', done: 'lessons heard to the end', dls: 'downloads', live: 'opens of the 24-hour channel', views: 'tweets pages viewed', shares: 'shares', searches: 'library searches', twsearches: 'tweet searches',
    daily: 'Visits per day', dailyH: 'Each visit to the site, by Makkah date.',
    from: 'Where visitors came from', fromH: "Links shared from the site carry the app's name, so they're counted here.",
    top: 'Most visited pages', topH: "Books, sections, texts and the site's main pages.",
    books: 'Most listened books', booksH: 'Lessons started from each book or section, added up.',
    lessons: 'Most played lessons', lessonsH: 'The lessons started most often.',
    finished: 'Most finished lessons', finishedH: 'Lessons heard to the end: a sign they helped.',
    dl: 'Most downloaded lessons', dlH: 'Audio files and PDFs downloaded or opened.',
    videos: 'Videos', videosH: 'Video plays in each book or section.',
    ch: 'How people share', chH: 'What visitors picked in the share sheet.',
    shared: 'Most shared tweets', sharedH: "Worth featuring if they aren't already.", opened: 'Most read tweets', openedH: 'Single tweet pages opened most.',
    view: 'Tweets pages', viewH: 'Which tweets pages were opened.',
    ss: 'Top library searches', ssH: 'What people look for in the books and lessons.', ss0: 'Library searches with no results', ss0H: 'Words that found no lesson or book: they may need a title or a synonym.',
    search: 'Top tweet searches', searchH: 'What people look for in the tweets.', zero: 'Tweet searches with no results', zeroH: 'Words that found nothing: they may need a topic or a synonym.',
    labels: { wa: 'WhatsApp', x: 'X', tg: 'Telegram', link: 'Copied link', img: 'Picture for a status', more: "Phone's share", google: 'Google', bing: 'Other search engines', social: 'Social networks', other: 'Other sites', direct: 'Direct or from an app',
      home: 'Daily benefit', time: 'Over the years', tweet: 'Single tweet', search: 'Search', new: 'New visitors', back: 'Returning visitors',
      p_home: 'Home page', p_start: 'Start here', p_library: 'Library', p_search: 'Search', p_mine: 'My follow-ups', tw: 'Tweets', lesson: 'Lesson', book: 'Book' } },
};
const SITE = 'https://sheikhmaheralqahtani.com/';
const CATALOG = '/api/catalog';   // the Worker passes on data/catalog.json from GitHub
const TOPICS = { aqeedah: ['العقيدة والتوحيد', 'Creed'], hadith: ['السنة والحديث', 'Sunnah and hadith'], fiqh: ['الفقه والأحكام', 'Fiqh'], quran: ['القرآن والتفسير', "Qur'an"], manhaj: ['المنهج والردود', 'Methodology'],
  rulers: ['ولاة الأمر والوطن', 'Rulers and country'], raqaiq: ['الرقائق والتزكية', 'Heart softeners'], akhlaq: ['الأخلاق والآداب', 'Manners'], seasons: ['رمضان والمناسبات', 'Ramadan and seasons'], lessons: ['دروس ومحاضرات', 'Lessons'] };
let lang = 'ar'; try { lang = localStorage.getItem('smt-lang') || 'ar'; } catch (e) { }
let tab = 'all'; try { tab = sessionStorage.getItem('smt-tab') || 'all'; } catch (e) { }
let days = 30, data = null, cat = null, catState = '';   // catState: '' not asked, 'loading', 'ok', 'err'
const $ = id => document.getElementById(id), t = k => T[lang][k];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = () => new Intl.NumberFormat(lang === 'ar' ? 'ar-SA' : 'en');
const N = n => nf().format(n || 0);
const L = k => t('labels')[k] || k;
const label = k => k.startsWith('topic:') ? (TOPICS[k.slice(6)] || [k.slice(6), k.slice(6)])[lang === 'ar' ? 0 : 1] : L(k);
function rows(list, fmt) {
  if (!list || !list.length) return `<p class="h">—</p>`;
  const max = Math.max(...list.map(x => x[1]));
  return `<ul class="rows">${list.map(([k, n]) => `<li><div>${fmt(k)}<div class="bar"><i style="width:${Math.round(100 * n / max)}%"></i></div></div><b>${N(n)}</b></li>`).join('')}</ul>`;
}
const box = (h, sub, body, cls = '') => `<section class="${cls}"><h2>${esc(h)}</h2><p class="h">${esc(sub)}</p>${body}</section>`;
const kpis = list => `<div class="kpis">${list.map(([n, k]) => `<div class="kpi"><b>${n}</b><span>${esc(t(k))}</span></div>`).join('')}</div>`;
const link = (href, text, cls = 'nm') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener" dir="auto">${esc(text)}</a>`;
const tweetRow = id => link(`${SITE}tweet/${id}/`, data.text[id] || id, 'tw');

// ---- names from the catalog ----
function loadCatalog() {
  if (catState) return; catState = 'loading';
  fetch(CATALOG, { credentials: 'same-origin' }).then(r => { if (r.status === 401) { location.href = '/login'; throw 0; } if (!r.ok) throw 0; return r.json(); }).then(d => {
    const books = {}, secs = {}, texts = {}, lessons = {};
    for (const [id, c] of Object.entries(d.cats || {})) { books[id] = c.t; for (const l of c.l || []) lessons[l[0]] = [l[1], 'c-' + id]; }
    for (const s of d.sections || []) { secs[s.key] = s.t; for (const l of s.l || []) lessons[l[0]] = [l[1], 's-' + s.key]; }
    for (const x of d.texts || []) texts[x.k] = x.t;
    cat = { books, secs, texts, lessons }; catState = 'ok'; render();
  }).catch(() => { catState = 'err'; render(); });
}
// a page key the site sends (home, s-fiqh, t-tawhid, c-16) → its name and address on the site
function page(k) {
  const id = k.slice(2);
  if (k.startsWith('c-')) return [cat?.books[id] || `${L('book')} ${id}`, `${SITE}book/${id}/`];
  if (k.startsWith('s-')) return [cat?.secs[id] || id, `${SITE}section/${id}/`];
  if (k.startsWith('t-')) return [cat?.texts[id] || id, `${SITE}text/${id}/`];
  return [L('p_' + k), SITE + (k === 'home' ? '' : k + '/')];
}
const pageRow = k => { const [n, h] = page(k); return link(h, n); };
const lessonRow = id => {
  const l = cat?.lessons[id]; if (!l) return `<span class="nm">${esc(L('lesson'))} ${esc(id)}</span>`;
  const [bn, bh] = page(l[1]);
  return `<span class="nm" dir="auto">${esc(l[0])}</span><span class="in">${link(bh, bn, 'sm')}</span>`;
};
const twView = k => link(SITE + 'tweets/', `${L('tw')}: ${label(k)}`);

function overview(tot) {
  const back = (data.visit.find(([k]) => k === 'back') || [0, 0])[1];
  const per = {}; for (const r of data.daily) if (r.kind === 'visit') per[r.day] = r.n;
  const dayList = []; for (let i = data.days - 1; i >= 0; i--) dayList.push(new Date(Date.now() + 3 * 3600e3 - i * 864e5).toISOString().slice(0, 10));
  const max = Math.max(1, ...dayList.map(d => per[d] || 0));
  const pages = [...data.page, ...data.view.map(([k, n]) => ['tw:' + k, n])].sort((a, b) => b[1] - a[1]).slice(0, 15);
  return kpis([[N(tot.visit), 'visits'], [tot.visit ? N(Math.round(100 * back / tot.visit)) + (lang === 'ar' ? '٪' : '%') : '—', 'back2'],
      [N((tot.page || 0) + (tot.view || 0)), 'pages'], [N(tot.play), 'plays'], [N(tot.share), 'shares']])
    + box(t('daily'), t('dailyH'), `<div class="chart" role="img" aria-label="${esc(t('daily'))}">${dayList.map(d => `<i style="height:${Math.round(100 * (per[d] || 0) / max)}%" title="${d}: ${per[d] || 0}"></i>`).join('')}</div><div class="axis"><span>${dayList[0]}</span><span>${dayList[dayList.length - 1]}</span></div>`)
    + `<div class="grid">
      ${box(t('top'), t('topH'), rows(pages, k => k.startsWith('tw:') ? twView(k.slice(3)) : pageRow(k)))}
      ${box(t('from'), t('fromH'), rows(data.from, k => esc(label(k))))}
    </div>`;
}
function lessonsTab(tot) {
  const byBook = {};
  for (const [id, n] of data.play) { const b = cat?.lessons[id]?.[1]; if (b) byBook[b] = (byBook[b] || 0) + n; }
  const books = Object.entries(byBook).sort((a, b) => b[1] - a[1]).slice(0, 15);
  return kpis([[N(tot.play), 'plays'], [N(tot.done), 'done'], [N(tot.dl), 'dls'], [N(tot.live), 'live']])
    + `<div class="grid">
      ${box(t('books'), t('booksH'), cat ? rows(books, pageRow) : `<p class="h">${esc(catState === 'err' ? t('names') : t('load'))}</p>`)}
      ${box(t('lessons'), t('lessonsH'), rows(data.play.slice(0, 15), lessonRow))}
      ${box(t('finished'), t('finishedH'), rows(data.done.slice(0, 15), lessonRow))}
      ${box(t('dl'), t('dlH'), rows(data.dl, lessonRow))}
      ${box(t('videos'), t('videosH'), rows(data.vplay.slice(0, 15), pageRow))}
    </div>`;
}
function tweetsTab(tot) {
  return kpis([[N(tot.view), 'views'], [N(tot.share), 'shares'], [N(tot.search), 'twsearches']])
    + `<div class="grid">
      ${box(t('shared'), t('sharedH'), rows(data.shared, tweetRow))}
      ${box(t('opened'), t('openedH'), rows(data.open, tweetRow))}
      ${box(t('ch'), t('chH'), rows(data.share, k => esc(label(k))))}
      ${box(t('view'), t('viewH'), rows(data.view, k => esc(label(k))))}
    </div>`;
}
function searchTab(tot) {
  const w = k => `<span dir="auto">${esc(k)}</span>`;
  return kpis([[N(tot.ssearch), 'searches'], [N(tot.search), 'twsearches']])
    + `<div class="grid">
      ${box(t('ss'), t('ssH'), rows(data.ssearch, w))}
      ${box(t('ss0'), t('ss0H'), rows(data.ssearch0, w), 'zero')}
      ${box(t('search'), t('searchH'), rows(data.search, w))}
      ${box(t('zero'), t('zeroH'), rows(data.search0, w), 'zero')}
    </div>`;
}
function render() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const k of ['h1', 'sub', 'back', 'lang']) $(k).textContent = t(k);
  document.title = t('h1');
  $('per').innerHTML = t('per').map(([d, n]) => `<button type="button" data-d="${d}" aria-pressed="${d === days}">${esc(n)}</button>`).join('');
  $('tabs').innerHTML = t('tabs').map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(n)}</button>`).join('');
  if (!data) return;
  for (const k of ['page', 'play', 'done', 'dl', 'vplay', 'ssearch', 'ssearch0', 'view', 'visit', 'from', 'share', 'open', 'shared', 'search', 'search0', 'daily']) data[k] ||= [];
  data.text ||= {};
  const tot = data.total || {};
  if (!Object.keys(tot).length) { $('out').innerHTML = `<div class="empty">${esc(t('none'))}</div>`; return; }
  if (tab === 'all' || tab === 'lessons') loadCatalog();
  $('out').innerHTML = (tab === 'lessons' ? lessonsTab : tab === 'tweets' ? tweetsTab : tab === 'search' ? searchTab : overview)(tot)
    + (catState === 'err' && tab === 'all' ? `<p class="h">${esc(t('names'))}</p>` : '');
}
async function load() {
  $('msg').textContent = t('load'); render();
  try {
    const r = await fetch('/api/stats?days=' + days, { headers: { Accept: 'application/json' } });
    if (r.status === 401) { location.href = '/login'; return; }
    if (!r.ok) throw new Error(r.status);
    data = await r.json(); $('msg').textContent = '';
  } catch (e) { data = null; $('msg').textContent = t('err'); $('out').innerHTML = ''; }
  render();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'lang') { lang = lang === 'ar' ? 'en' : 'ar'; try { localStorage.setItem('smt-lang', lang); } catch (_) { } render(); $('msg').textContent = data ? '' : t('err'); return; }
  if (b.dataset.tab) { tab = b.dataset.tab; try { sessionStorage.setItem('smt-tab', tab); } catch (_) { } render(); return; }
  if (b.dataset.d) { days = Number(b.dataset.d); load(); }
});
load();
