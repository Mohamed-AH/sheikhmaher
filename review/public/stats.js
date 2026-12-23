// The report on how the tweets pages do: anonymous counts the site sends to /e (see collect in worker.js).
const T = {
  ar: { h1: 'إحصاءات التغريدات', sub: 'كيف يستعمل الزوار صفحات التغريدات في الموقع. أرقام مجهّلة، بلا ملفات تعريف ولا هويات.', back: 'المراجعة', lang: 'English',
    per: [[7, 'أسبوع'], [30, 'شهر'], [90, 'ثلاثة أشهر'], [365, 'سنة']], load: 'جارٍ التحميل…', err: 'تعذّر تحميل الإحصاءات.', none: 'لا توجد أرقام بعد لهذه المدة. تظهر هنا بعد أن يزور الناس صفحات التغريدات.',
    visits: 'زيارة', back2: 'زوار عائدون', views: 'صفحة تغريدات', shares: 'مشاركة', searches: 'بحث',
    daily: 'الزيارات يومياً', dailyH: 'كل زيارة لصفحات التغريدات في يوم بتوقيت مكة.',
    from: 'من أين جاء الزوار', fromH: 'الروابط المشتركة من الموقع تحمل اسم التطبيق، فتُحسب هنا.',
    ch: 'طرق المشاركة', chH: 'ما اختاره الزوار من نافذة المشاركة.',
    shared: 'أكثر التغريدات مشاركة', sharedH: 'تستحق أن تكون من المختارة إن لم تكن.', opened: 'أكثر التغريدات قراءة', openedH: 'صفحات التغريدة المفردة الأكثر فتحاً.',
    search: 'أكثر ما بُحث عنه', searchH: 'ما يبحث عنه الناس في التغريدات.', zero: 'بحث بلا نتائج', zeroH: 'كلمات لم تجد شيئاً: قد تحتاج موضوعاً أو كلمة مرادفة.',
    view: 'الأقسام الأكثر زيارة', viewH: 'أي صفحات التغريدات فُتحت.',
    labels: { wa: 'واتساب', x: 'إكس', tg: 'تيليجرام', link: 'نسخ الرابط', img: 'صورة للحالة', more: 'مشاركة الجهاز', google: 'جوجل', bing: 'محركات بحث أخرى', social: 'شبكات اجتماعية', other: 'مواقع أخرى', direct: 'مباشرة أو من تطبيق',
      home: 'فائدة اليوم', time: 'على مرّ السنين', tweet: 'تغريدة مفردة', search: 'البحث', new: 'زوار جدد', back: 'زوار عائدون' } },
  en: { h1: 'Tweet statistics', sub: 'How visitors use the tweets pages on the site. Anonymous counts, with no cookies or identifiers.', back: 'Review', lang: 'العربية',
    per: [[7, 'Week'], [30, 'Month'], [90, '3 months'], [365, 'Year']], load: 'Loading…', err: "Couldn't load the statistics.", none: 'No numbers yet for this period. They appear once people visit the tweets pages.',
    visits: 'visits', back2: 'returning visitors', views: 'tweets pages viewed', shares: 'shares', searches: 'searches',
    daily: 'Visits per day', dailyH: 'Each visit to the tweets pages, by Makkah date.',
    from: 'Where visitors came from', fromH: "Links shared from the site carry the app's name, so they're counted here.",
    ch: 'How people share', chH: 'What visitors picked in the share sheet.',
    shared: 'Most shared tweets', sharedH: "Worth featuring if they aren't already.", opened: 'Most read tweets', openedH: 'Single tweet pages opened most.',
    search: 'Top searches', searchH: 'What people look for in the tweets.', zero: 'Searches with no results', zeroH: 'Words that found nothing: they may need a topic or a synonym.',
    view: 'Most visited sections', viewH: 'Which tweets pages were opened.',
    labels: { wa: 'WhatsApp', x: 'X', tg: 'Telegram', link: 'Copied link', img: 'Picture for a status', more: "Phone's share", google: 'Google', bing: 'Other search engines', social: 'Social networks', other: 'Other sites', direct: 'Direct or from an app',
      home: 'Daily benefit', time: 'Over the years', tweet: 'Single tweet', search: 'Search', new: 'New visitors', back: 'Returning visitors' } },
};
const SITE = 'https://sheikhmaheralqahtani.com/';
const TOPICS = { aqeedah: ['العقيدة والتوحيد', 'Creed'], hadith: ['السنة والحديث', 'Sunnah and hadith'], fiqh: ['الفقه والأحكام', 'Fiqh'], quran: ['القرآن والتفسير', "Qur'an"], manhaj: ['المنهج والردود', 'Methodology'],
  rulers: ['ولاة الأمر والوطن', 'Rulers and country'], raqaiq: ['الرقائق والتزكية', 'Heart softeners'], akhlaq: ['الأخلاق والآداب', 'Manners'], seasons: ['رمضان والمناسبات', 'Ramadan and seasons'], lessons: ['دروس ومحاضرات', 'Lessons'] };
let lang = 'ar'; try { lang = localStorage.getItem('smt-lang') || 'ar'; } catch (e) { }
let days = 30, data = null;
const $ = id => document.getElementById(id), t = k => T[lang][k];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = () => new Intl.NumberFormat(lang === 'ar' ? 'ar-SA' : 'en');
const N = n => nf().format(n || 0);
const label = k => k.startsWith('topic:') ? (TOPICS[k.slice(6)] || [k.slice(6), k.slice(6)])[lang === 'ar' ? 0 : 1] : t('labels')[k] || k;
function rows(list, fmt) {
  if (!list || !list.length) return `<p class="h">—</p>`;
  const max = Math.max(...list.map(x => x[1]));
  return `<ul class="rows">${list.map(([k, n]) => `<li><div>${fmt(k)}<div class="bar"><i style="width:${Math.round(100 * n / max)}%"></i></div></div><b>${N(n)}</b></li>`).join('')}</ul>`;
}
const box = (h, sub, body, cls = '') => `<section class="${cls}"><h2>${esc(h)}</h2><p class="h">${esc(sub)}</p>${body}</section>`;
const tweetRow = id => `<a class="tw" href="${SITE}tweet/${esc(id)}/" target="_blank" rel="noopener" dir="auto">${esc(data.text[id] || id)}</a>`;
function render() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const k of ['h1', 'sub', 'back', 'lang']) $(k).textContent = t(k);
  $('per').innerHTML = t('per').map(([d, n]) => `<button type="button" data-d="${d}" aria-pressed="${d === days}">${esc(n)}</button>`).join('');
  if (!data) return;
  const tot = data.total || {};
  if (!Object.keys(tot).length) { $('out').innerHTML = `<div class="empty">${esc(t('none'))}</div>`; return; }
  const back = (data.visit.find(([k]) => k === 'back') || [0, 0])[1];
  // visits per day, with empty days shown as gaps
  const per = {}; for (const r of data.daily) if (r.kind === 'visit') per[r.day] = r.n;
  const dayList = []; for (let i = data.days - 1; i >= 0; i--) dayList.push(new Date(Date.now() + 3 * 3600e3 - i * 864e5).toISOString().slice(0, 10));
  const max = Math.max(1, ...dayList.map(d => per[d] || 0));
  $('out').innerHTML = `<div class="kpis">
      <div class="kpi"><b>${N(tot.visit)}</b><span>${esc(t('visits'))}</span></div>
      <div class="kpi"><b>${tot.visit ? N(Math.round(100 * back / tot.visit)) + (lang === 'ar' ? '٪' : '%') : '—'}</b><span>${esc(t('back2'))}</span></div>
      <div class="kpi"><b>${N(tot.view)}</b><span>${esc(t('views'))}</span></div>
      <div class="kpi"><b>${N(tot.share)}</b><span>${esc(t('shares'))}</span></div>
      <div class="kpi"><b>${N(tot.search)}</b><span>${esc(t('searches'))}</span></div></div>
    ${box(t('daily'), t('dailyH'), `<div class="chart" role="img" aria-label="${esc(t('daily'))}">${dayList.map(d => `<i style="height:${Math.round(100 * (per[d] || 0) / max)}%" title="${d}: ${per[d] || 0}"></i>`).join('')}</div><div class="axis"><span>${dayList[0]}</span><span>${dayList[dayList.length - 1]}</span></div>`)}
    <div class="grid">
      ${box(t('shared'), t('sharedH'), rows(data.shared, tweetRow))}
      ${box(t('opened'), t('openedH'), rows(data.open, tweetRow))}
      ${box(t('from'), t('fromH'), rows(data.from, k => esc(label(k))))}
      ${box(t('ch'), t('chH'), rows(data.share, k => esc(label(k))))}
      ${box(t('search'), t('searchH'), rows(data.search, k => `<span dir="auto">${esc(k)}</span>`))}
      ${box(t('zero'), t('zeroH'), rows(data.search0, k => `<span dir="auto">${esc(k)}</span>`), 'zero')}
      ${box(t('view'), t('viewH'), rows(data.view, k => esc(label(k))))}
    </div>`;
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
  if (b.dataset.d) { days = Number(b.dataset.d); load(); }
});
load();
