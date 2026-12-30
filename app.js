const LOOK = {
  chemistry: { c: '#1f9d6b', icon: '<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>' },
  physics: { c: '#2f6fdb', icon: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>' },
  zoology: { c: '#d9822b', icon: '<ellipse cx="7" cy="10" rx="2" ry="2.7"/><ellipse cx="17" cy="10" rx="2" ry="2.7"/><ellipse cx="11" cy="5.5" rx="1.8" ry="2.4"/><ellipse cx="14" cy="5.5" rx="1.8" ry="2.4"/><path d="M12 12c-3 0-5.5 3-5.5 5.5 0 2 1.7 2.5 3.2 2 1.3-.4 2.3-.4 3.6 0 1.5.5 3.2 0 3.2-2C16.5 15 15 12 12 12z"/>' },
  botany: { c: '#5b9a1f', icon: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 4 4 4c0 5 3 8 8 8z"/><path d="M12 15c0-4 3-7 8-7 0 5-3 7-8 7z"/>' },
  environment: { c: '#0e8f9e', icon: '<path d="M12 21c4-2 7-6 7-11a7 7 0 1 0-14 0c0 5 3 9 7 11z"/><path d="M12 21V8"/><path d="M12 13l4-3M12 16l-4-3"/>' },
  biochemistry: { c: '#8b5cf6', icon: '<path d="M9 3c0 4 6 6 6 10s-6 6-6 8"/><path d="M15 3c0 4-6 6-6 10s6 6 6 8"/><path d="M9.4 8h5.2M8.4 12h7.2M9.4 16h5.2"/>' },
  university: { c: '#b8446a', icon: '<path d="M2.6 9.2 12 4.6l9.4 4.6-9.4 4.6z"/><path d="M6.4 11.2v4.4c0 1.5 2.5 2.7 5.6 2.7s5.6-1.2 5.6-2.7v-4.4"/><path d="M21.4 9.6v4.6"/>' }
};
const ICO = {
  star: '<svg viewBox="0 0 24 24"><path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4.1 5.8-.8z"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
};
const TYPES = { lecture: 'محاضرة', section: 'سكشن', exam: 'امتحان', summary: 'ملخص', other: 'أخرى' };
const $ = s => document.querySelector(s), app = $('#app');
let files = [], meta = { sections: [], sections2: [], needsCode: false, storage: 'local' }, filter = 'all', query = '';
let site = { exams: [], announcements: [], links: [], subLinks: {}, subjects: { s1: {}, s2: {} }, hidden: { s1: {}, s2: {} }, renames: {}, daily: [], secs: { s1: [], s2: [] }, secmeta: {} }, tick = null, draft = null, adminCode = '';
const pickSite = s => ({
  exams: (s && s.exams) || [], announcements: (s && s.announcements) || [], links: (s && s.links) || [], subLinks: (s && s.subLinks) || {},
  subjects: (s && s.subjects) || { s1: {}, s2: {} }, hidden: (s && s.hidden) || { s1: {}, s2: {} }, renames: (s && s.renames) || {},
  daily: (s && Array.isArray(s.daily)) ? s.daily : [],
  cards: (s && Array.isArray(s.cards)) ? s.cards : [],
  secs: (s && s.secs) || { s1: [], s2: [] }, secmeta: (s && s.secmeta) || {}
});
const FKEY = 'fav84';
let favs = new Set();
try { favs = new Set(JSON.parse(localStorage.getItem(FKEY) || '[]')) } catch (e) {}
const saveFavs = () => { try { localStorage.setItem(FKEY, JSON.stringify([...favs])) } catch (e) {} };

/* ===== إحصائيات الزيارات: الجهاز بياخد رقم عشوائي بيتحفظ على المتصفح، والسيرفر بيحسب منه
   عدّاد مجهول بس. مفيش كوكيز، ومفيش أي حاجة عن الزائر بتتبعت أو بتظهر لحد. ===== */
const DKEY = 'dev84';
let dev = '';
try { dev = localStorage.getItem(DKEY) || ''; } catch (e) {}
if (!/^[a-z0-9]{16,64}$/i.test(dev)) {
  dev = '';
  try {
    const b = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256);
    dev = Array.prototype.map.call(b, x => ('0' + x.toString(16)).slice(-2)).join('');
    localStorage.setItem(DKEY, dev);
  } catch (e) {}
}
function hit(k, v) {
  if (!dev) return;
  try {
    fetch('/api/hit', {
      method: 'POST', cache: 'no-store', keepalive: true,
      headers: { 'Content-Type': 'application/json', 'x-dev': dev },
      body: JSON.stringify({ k: k, v: v || '' })
    }).catch(() => {});
  } catch (e) {}
}
/* كل صفحة بتتفتح = زيارة، والقسم اللي اتفتح بيتحسب لوحده */
let lastView = '';
function trackView() {
  if (query) return;
  const h = location.hash || '#/';
  if (h === lastView) return;
  lastView = h;
  hit('v');
  const m = /^#\/(?:s|t2)\/([^/?#]+)/.exec(h);
  if (m && (secById(m[1], 's1') || secById(m[1], 's2'))) hit('s', m[1]);
}
function syncFav() {
  const n = favs.size, a = $('#favLink'), c = $('#favN');
  if (c) c.textContent = n;
  if (a) a.classList.toggle('has', n > 0);
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const size = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const date = d => new Date(d).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
const icon = k => `<svg viewBox="0 0 24 24">${(LOOK[k] || LOOK.chemistry).icon}</svg>`;
const color = k => (LOOK[k] || LOOK.chemistry).c;
const ICO36 = {
  /* ===== أيقونات أقسام كلية العلوم (المجموعة الجديدة) ===== */
  flask:'<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
  molecule:'<path d="M12 3.1 19.8 7.6v8.8L12 20.9 4.2 16.4V7.6z"/><path d="M12 8.3l3.6 2.1v4.2L12 16.7l-3.6-2.1v-4.2z"/>',
  beaker:'<path d="M6 4h12M8 4v12a4 4 0 0 0 8 0V4"/><path d="M8 12h8"/>',
  testtube:'<path d="M10 3v14a2 2 0 0 0 4 0V3"/><path d="M8 3h8M11 10h2"/>',
  balance:'<path d="M12 4v15.6M6.6 19.6h10.8"/><path d="M4 8.2h16"/><path d="M7.4 8.2 4.4 14.4h6zM16.6 8.2l-3 6.2h6z"/>',
  microbe:'<circle cx="8.4" cy="8.6" r="2.9"/><circle cx="16" cy="15.4" r="2.3"/><path d="M6.3 10.7 3.6 13.4M10.6 6.6l1.9-2.1M14.2 13.6l-2.4-2.4"/>',
  dna:'<path d="M9 3c0 4 6 6 6 10s-6 6-6 8"/><path d="M15 3c0 4-6 6-6 10s6 6 6 8"/><path d="M9.4 8h5.2M8.4 12h7.2M9.4 16h5.2"/>',
  cell:'<circle cx="12" cy="12" r="8.4"/><circle cx="9.8" cy="10.2" r="2.2"/><circle cx="9.8" cy="10.2" r=".45"/><ellipse cx="15.1" cy="15.2" rx="2" ry="1" transform="rotate(-30 15.1 15.2)"/><ellipse cx="15.4" cy="8.7" rx="1.6" ry=".85" transform="rotate(40 15.4 8.7)"/>',
  plant:'<path d="M4.2 19.8C3.4 11.6 9.4 5.2 20 4.2c1 10.6-5.4 16.6-13.6 15.8z"/><path d="M4.2 19.8C7.4 14.6 11.4 10.6 16.4 7.6"/>',
  animal:'<circle cx="6.9" cy="8.6" r="1.5"/><circle cx="10.5" cy="6.3" r="1.5"/><circle cx="14.6" cy="6.5" r="1.5"/><circle cx="17.8" cy="9.2" r="1.5"/><path d="M12.3 10.4c2.8 0 5.1 2.2 5.1 4.7 0 2-1.6 3.4-3.5 3.4-1 0-1.4-.4-2.1-.4s-1.1.4-2.1.4c-1.9 0-3.5-1.4-3.5-3.4 0-2.5 2.3-4.7 5.1-4.7z"/>',
  insect:'<ellipse cx="12" cy="13.6" rx="4.4" ry="6.2"/><path d="M12 7.4v12.4M7.6 13.6h8.8"/><circle cx="12" cy="4.9" r="1.9"/><path d="M10.4 3.4 8.6 1.8M13.6 3.4l1.8-1.6M7.6 10.4 4.8 8.6M16.4 10.4l2.8-1.8"/>',
  fish:'<path d="M7.4 12c0-2.9 3-5.2 6.6-5.2 3.3 0 5.9 1.7 6.6 5.2-.7 3.5-3.3 5.2-6.6 5.2-3.6 0-6.6-2.3-6.6-5.2z"/><path d="M7.4 12 3.2 9v6z"/><circle cx="16.8" cy="10.8" r=".9"/>',
  atom:'<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>',
  magnet:'<path d="M6 4v8a6 6 0 0 0 12 0V4"/><path d="M6 4h4v8M14 4h4v8"/>',
  wave:'<path d="M2.6 12c1.6-4.6 4.4-4.6 6 0s4.4 4.6 6 0 4.4-4.6 6 0"/>',
  radiation:'<circle cx="12" cy="12" r="1.5"/><path d="M10.57 9.71 7.65 5.05A8.2 8.2 0 0 1 16.35 5.05L13.43 9.71A2.7 2.7 0 0 0 10.57 9.71Z"/><path d="M14.7 11.91 20.2 11.71A8.2 8.2 0 0 1 15.85 19.24L13.27 14.38A2.7 2.7 0 0 0 14.7 11.91Z"/><path d="M10.73 14.38 8.15 19.24A8.2 8.2 0 0 1 3.8 11.71L9.3 11.91A2.7 2.7 0 0 0 10.73 14.38Z"/>',
  strata:'<path d="M3 17.4c3-2.6 5.4-2.6 8.4 0s5.6 2.4 8.4 0"/><path d="M3 12.2c3-2.6 5.4-2.6 8.4 0s5.6 2.4 8.4 0"/><path d="M3 7c3-2.6 5.4-2.6 8.4 0s5.6 2.4 8.4 0"/>',
  crystal:'<path d="M12 2.6 18.4 8v8L12 21.4 5.6 16V8z"/><path d="M12 2.6v18.8M5.6 8l6.4 3.4L18.4 8"/>',
  fossil:'<path d="M12 12a2 2 0 0 1 4 0 4 4 0 0 1-4 4 6 6 0 0 1-6-6 8 8 0 0 1 8-8 9.6 9.6 0 0 1 9.6 9.6"/>',
  volcano:'<path d="M3 20.4 9.4 8.6h5.2L21 20.4z"/><path d="M9.4 8.6c0-1.4 1.2-2.2 2.6-2.2s2.6.8 2.6 2.2"/><path d="M11 5.2c-.6-1 .2-2 1.4-2M14 4.6c.8-.8.6-1.8-.2-2.4"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  drop:'<path d="M12 3.2s6 6.6 6 10.4a6 6 0 0 1-12 0C6 9.8 12 3.2 12 3.2z"/>',
  sigma:'<path d="M17.6 4.4H6.8l5.4 7.6-5.4 7.6h10.8"/>',
  curve:'<path d="M3.4 20.6h17M3.4 20.6V3.4"/><path d="M4.6 17.4c2.8 0 4-5.4 6.8-8s4.4-2.6 8-2.6"/>',
  chart:'<path d="M4 20h16"/><rect x="6.4" y="12" width="3.2" height="6" rx="1"/><rect x="11.2" y="8" width="3.2" height="10" rx="1"/><rect x="16" y="14" width="3.2" height="4" rx="1"/>',
  code:'<path d="M8.4 8.4 4.6 12l3.8 3.6M15.6 8.4 19.4 12l-3.8 3.6M13.4 5.4l-2.8 13.2"/>',
  chip:'<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3.4V7M14 3.4V7M10 17v3.6M14 17v3.6M3.4 10H7M3.4 14H7M17 10h3.6M17 14h3.6"/>',
  book:'<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z"/><path d="M8 3v18"/>',
  cap:'<path d="M2.6 9.2 12 4.6l9.4 4.6-9.4 4.6z"/><path d="M6.4 11.2v4.4c0 1.5 2.5 2.7 5.6 2.7s5.6-1.2 5.6-2.7v-4.4"/><path d="M21.4 9.6v4.6"/>',
  library:'<path d="M4 20V8l4-2v14M10 20V6l4 2v12M16 20V9l4 2v9M3 20h18"/>',
  gear:'<circle cx="12" cy="12" r="3.4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5.6 5.6 7.7 7.7M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  building:'<path d="M4 21V6l6-3v18M14 21V9l6 3v9M3 21h18"/><path d="M7 9h1M7 13h1M7 17h1M17 13h1M17 17h1"/>',
  /* ===== أيقونات قديمة لسه بتترسم لأي قسم محفوظ بيها من قبل ===== */
  microscope:'<path d="M9 21h11M4 21h2M11 5l4 4M8 9l5-5 3 3-5 5zM10 14a5 5 0 0 0 5 5"/>',
  telescope:'<path d="M3 17l14-8 3 5-14 8z"/><path d="M11 14l-2 6M7 21h8"/>',
  planet:'<circle cx="12" cy="12" r="7"/><path d="M4.5 14.5c4 2.5 10 3 15 1"/>',
  pipette:'<path d="M14 3l7 7-8 8-7-7z"/><path d="M6 11l-3 3 7 7 3-3"/>',
  scale:'<path d="M12 4v16M6 20h12M4 8h16"/><path d="M7 8l-3 6h6zM17 8l-3 6h6z"/>',
  openbook:'<path d="M12 6C10 4 7 4 4 4v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2z"/><path d="M12 6v16"/>',
  notebook:'<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M9 3v18M13 8h3M13 12h3"/>',
  bookmark:'<path d="M7 3h10v18l-5-4-5 4z"/>',
  heart:'<path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.6 12 20 12 20z"/>',
  pulse:'<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  pill:'<path d="M10 4l10 10-6 6L4 10z"/><path d="M9 15l6-6"/>',
  stetho:'<path d="M6 4v6a4 4 0 0 0 8 0V4M10 14v2a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="9" r="2"/>',
  palette:'<path d="M12 3a9 9 0 0 0 0 18c2 0 2-2 1-3s0-2 1-2h3a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><path d="M8 10h.01M12 7h.01M16 10h.01"/>',
  music:'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  film:'<path d="M3 5h18v14H3zM7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  brush:'<path d="M15 4l5 5-9 6-2-2z"/><path d="M9 13l-1 4-4 1 1-4z"/>',
  star:'<path d="M12 3l2.7 6 6.3.6-4.7 4.2 1.4 6.2L12 16.8 6.3 20l1.4-6.2L3 9.6 9.3 9z"/>',
  bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 4 10.5V16H8v-2.5A6 6 0 0 1 12 3z"/>',
  rocket:'<path d="M12 3c3 2 5 6 5 10l-3 3H10l-3-3c0-4 2-8 5-10z"/><path d="M9 16l-3 5M15 16l3 5"/><circle cx="12" cy="10" r="1.6"/>',
  layers:'<path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12.5 12 17l9-4.5"/><path d="M3 16.5 12 21l9-4.5"/>',
  pin:'<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="9.5" r="2.5"/>',
  calc:'<path d="M6 3h12v18H6z"/><path d="M9 7h6M9 11h1M12 11h1M15 11h1M9 15h1M12 15h1M15 15h1M9 18h6"/>'
};
/* أسماء الأيقونات بالعربي في منتقي أيقونة القسم */
const ICO_AR = {
  flask:'كيمياء عامة',
  molecule:'كيمياء عضوية',
  beaker:'كيمياء تحليلية',
  testtube:'معمل',
  balance:'ميزان دقيق',
  microbe:'ميكروبيولوجي',
  dna:'بيولوجيا جزئية',
  cell:'خلية',
  plant:'نبات',
  animal:'حيوان',
  insect:'حشرات',
  fish:'بحار ومصايد',
  atom:'فيزياء',
  magnet:'مغناطيسية',
  wave:'موجات',
  radiation:'إشعاعية',
  strata:'جيولوجيا',
  crystal:'معادن',
  fossil:'حفريات',
  volcano:'براكين',
  globe:'جيوفيزياء',
  drop:'بيئة',
  sigma:'رياضيات',
  curve:'تفاضل وتكامل',
  chart:'إحصاء',
  code:'حاسب آلي',
  chip:'إلكترونيات',
  book:'كتب ومراجع',
  cap:'تعليم',
  library:'مكتبة',
  gear:'إعدادات',
  building:'الكلية',
};
/* الأيقونة الافتراضية لأقسام الموقع الأساسية: بتتطبق لوحدها من غير ما الإدارة تظبطها */
const SEC_BASE_ICON = { chemistry: 'flask', biochemistry: 'molecule', physics: 'atom', zoology: 'animal', botany: 'plant', environment: 'drop', university: 'cap' };
/* قيم الأيقونة القديمة المحفوظة (بستانى/حيوان) قبل المجموعة الجديدة: بتتجاهل لحد أول حفظ من الإدارة */
const SEC_ICON_OLD = { botany: 'flask', zoology: 'atom' };
const secIconKey = s => {
  const k = (s && s.icon) || '', base = (s && SEC_BASE_ICON[s.id]) || '';
  if (base && (!k || k === SEC_ICON_OLD[s.id])) return base;
  return ICO36[k] ? k : (base || 'flask');
};
const secIcon = s => { const k = secIconKey(s); return ICO36[k] ? '<svg viewBox="0 0 24 24">' + ICO36[k] + '</svg>' : icon(s && s.id); };
/* ألوان الأقسام: كل ثيم بياخد عيلة ألوان من عيلته بدل الأخضر والأزرق الثابتين.
   ACC_SRC هي ألوان الأقسام الأصلية بالترتيب (LOOK + SEC_COLORS)، وكل ثيم بيدّيها ألوانه. */
const ACC_SRC = ['#1f9d6b', '#5b9a1f', '#2f6fdb', '#8b5cf6', '#d9822b', '#b06a2c', '#0e8f9e', '#b8446a', '#0b3b4f'];
/* برجاندي: ألوان محددة بالعين زي ما اتعملت في ثيم الورد */
const ROSE_ACC = ['#ff7fb0', '#ffa6c9', '#d79bff', '#e98fe6', '#ffa07a', '#ffb08a', '#ff8fb0', '#ff8fb8', '#c86a92'];
/* باقي الثيمات: درجة اللون وتشبّعه وسطوعه. الفاتح غامق عشان يتقرأ على الورق، والغامق فاتح عشان يتقرأ على الكارت */
const SKIN_ACC = {
  emerald:  { s: 58, l: 30, h: [150, 84, 202, 268, 32, 22, 178, 336, 196] },
  sky:      { s: 60, l: 32, h: [205, 178, 224, 268, 24, 18, 190, 332, 214] },
  mint:     { s: 42, l: 30, h: [26, 40, 200, 282, 14, 30, 186, 340, 210] },
  olive:    { s: 42, l: 70, h: [80, 68, 198, 270, 30, 22, 170, 332, 192] },
  midnight: { s: 68, l: 70, h: [218, 196, 232, 266, 30, 20, 186, 336, 206] },
  charcoal: { s: 30, l: 76, h: [210, 190, 220, 266, 28, 20, 184, 336, 200] },
  purple:   { s: 62, l: 72, h: [272, 240, 286, 300, 322, 20, 200, 340, 252] },
  amber:    { s: 68, l: 69, h: [40, 56, 200, 282, 26, 32, 180, 336, 212] },
  king:     { s: 52, l: 30, h: [350, 30, 210, 276, 20, 10, 190, 330, 222] }
};
const accCache = {};
function accMap(sk) {
  if (accCache[sk]) return accCache[sk];
  const m = {};
  if (sk === 'rose') ACC_SRC.forEach((c, i) => { m[c] = ROSE_ACC[i]; });
  else if (SKIN_ACC[sk]) {
    const f = SKIN_ACC[sk];
    ACC_SRC.forEach((c, i) => { m[c] = 'hsl(' + f.h[i] + ' ' + f.s + '% ' + f.l + '%)'; });
  }
  return (accCache[sk] = m);
}
const accent = c => {
  const sk = skinGet();
  if (!sk || sk === 'bahri') return c;
  const m = accMap(sk), k = String(c || '').toLowerCase();
  if (m[k]) return m[k];
  /* لون مش من الباليتة الأساسية (اتظبط من الإدارة): نقرّبه لأقرب لون في العيلة بالترتيب */
  const keys = Object.keys(m);
  return keys.length ? m[keys[Math.abs(k.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0)) % keys.length]] : c;
};
const secColor = s => accent((s && s.color) ? s.color : color(s && s.id));
const secList = sem => (sem === 's2' ? (meta.sections2 || []) : meta.sections);
const secById = (id, sem) => secList(sem).find(s => s.id === id);
const semOfSub = (sec, sub) => { const s = secById(sec, 's2'); return s && s.subs.some(v => v.id === sub) ? 's2' : 's1'; };
const subName = (sec, sub) => { for (const sem of ['s1', 's2']) { const s = secById(sec, sem); const x = s && s.subs.find(v => v.id === sub); if (x) return x.ar; } return sub; };
const subHref = (sec, sub) => (semOfSub(sec, sub) === 's2' ? '#/t2/' : '#/s/') + sec + '/' + sub;

/* ===== الترمين: نفس الأقسام السبعة في الترمين، والمواد دلوقتي في الترم الأول بس ===== */
const SEMS = [
  { id: 's1', ar: 'الترم الأول', root: '#/' },
  { id: 's2', ar: 'الترم الثاني', root: '#/t2' }
];
const semAr = id => (id === 's2' ? 'الترم الثاني' : 'الترم الأول');
const semRoot = id => (id === 's2' ? '#/t2' : '#/');
const secHref = (sem, id) => (sem === 's2' ? '#/t2/' : '#/s/') + id;
const semSwitch = on => '<div class="semsw" role="group" aria-label="اختار الترم">'
  + SEMS.map(x => `<a class="semsw-seg${x.id === on ? ' on' : ''}" href="${x.root}"${x.id === on ? ' aria-current="page"' : ''}>${x.ar}</a>`).join('')
  + '</div>';
const FOLDER_ICO = '<svg viewBox="0 0 24 24"><path d="M3.4 7.2a2.2 2.2 0 0 1 2.2-2.2h3.6l2.1 2.6h7.1a2.2 2.2 0 0 1 2.2 2.2v7.8a2.2 2.2 0 0 1-2.2 2.2H5.6a2.2 2.2 0 0 1-2.2-2.2z"/></svg>';
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2600); }

const CARDS=[{t:"حديث",h:"محبة الخير للناس",b:["«لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه»", "لو عندك ملخص نافع، متخبّيهوش."],s:"رواه البخاري ومسلم"},
{t:"حديث",h:"فضل طلب العلم",b:["«من سلك طريقًا يبتغي فيه علمًا سهّل الله له طريقًا إلى الجنة»", "كل محاضرة بتحضرها وكل صفحة بتذاكرها داخلة في الطريق ده."],s:"رواه مسلم"},
{t:"معلومة",h:"ليه الماء بدرجة غريبة؟",b:["الماء بيغلي عند ١٠٠°م رغم إن وزنه خفيف جدًا.", "السبب روابط هيدروجينية بين جزيئاته بتخلي فصلها عن بعض صعب."],s:"كيمياء عامة"},
{t:"نصيحة",h:"ابدأ بأصعب حاجة",b:["أول نص ساعة خليها للموضوع اللي بتخاف منه.", "ده وقت تركيزك الأعلى.", "سيب المراجعة السهلة لآخر اليوم."],s:""},
{t:"حديث",h:"الدين نصيحة",b:["«الدين النصيحة»", "النصيحة مش كلمة تتقال، دي طريقة تتعامل بيها مع ربنا والناس."],s:"رواه مسلم"},
{t:"معلومة",h:"المول رقم كبير",b:["المول الواحد فيه ٦.٠٢٢ × ١٠²³ جزيء، وده عدد أفوجادرو.", "عشان كده المول جسر بين وزن المادة وعدد جزيئاتها."],s:"كيمياء عامة"},
{t:"نصيحة",h:"اختبر نفسك بدل ما تقرا تاني",b:["اقفل الكتاب واكتب اللي فهمته.", "القراءة تاني بتحسسك إنك عارف، السؤال هو اللي بيوريك الحقيقة."],s:""},
{t:"حديث",h:"أحب الأعمال أدومها",b:["«أحب الأعمال إلى الله أدومها وإن قل»", "ربع ساعة كل يوم أحسن من ست ساعات مرة في الأسبوع."],s:"رواه مسلم"},
{t:"معلومة",h:"الرابطة التساهمية",b:["الرابطة التساهمية بتحصل لما ذرتين يتشاركوا إلكترونات.", "مش واحدة تدي للتانية، الاتنين بيشاركوا."],s:"كيمياء عامة"},
{t:"نصيحة",h:"الموبايل برة الأوضة",b:["خليه في أوضة تانية، مش على الصامت جانبك.", "كل مرة تبصله بتخسر تركيز ١٥ دقيقة على الأقل."],s:""},
{t:"حديث",h:"المؤمن القوي",b:["«المؤمن القوي خير وأحب إلى الله من المؤمن الضعيف»", "قوة الجسم والهمة بتساعدك تكمّل، مش العكس."],s:"رواه مسلم"},
{t:"معلومة",h:"الإنزيم بيقلل الطاقة",b:["الإنزيم مش بيدي طاقة للتفاعل، هو بيقلل الطاقة اللازمة لبدايته.", "عشان كده تفاعلات الجسم بتحصل في ثواني بدل سنين."],s:"كيمياء حيوية"},
{t:"نصيحة",h:"راجع على فترات",b:["راجع بعد يوم، وبعدها ٣ أيام، وبعدها أسبوع.", "كل مرة بتحتاج وقت أقل والكلام بيثبت."],s:""},
{t:"حديث",h:"الصحة والفراغ",b:["«نعمتان مغبون فيهما كثير من الناس: الصحة والفراغ»", "ناس كتير خسرانة نعمتين وهي مش حاسة."],s:"رواه البخاري"},
{t:"معلومة",h:"الأحماض الأمينية عشرين",b:["البروتينات كلها في جسمك متبنية من ٢٠ حمض أميني بس.", "ترتيبهم هو اللي بيفرق بين الهيموجلوبين والكولاجين."],s:"كيمياء حيوية"},
{t:"نصيحة",h:"ورقة واحدة للمعادلات",b:["اكتب كل القوانين والمعادلات في ورقة واحدة.", "راجعها كل يوم قبل النوم بدل ما تقلب في الكتاب."],s:""},
{t:"حديث",h:"من غش فليس منا",b:["«من غش فليس منا»", "الغش مش شطارة، ده كسر أمانة."],s:"رواه مسلم"},
{t:"معلومة",h:"الكربون أربع إيدين",b:["ذرة الكربون بتعمل ٤ روابط.", "عشان كده تقدر تبني سلاسل وحلقات لا نهائية، وده سر تنوع المركبات العضوية.", "كيمياء عضوية"],s:""},
{t:"نصيحة",h:"ذاكر بصوت عالي",b:["اقرا التعريف بصوت مسموع كأنك بتشرحه لحد.", "الأذن بتثبت المعلومة بطريقة مختلفة عن العين."],s:""},
{t:"حديث",h:"الصدق طريق الجنة",b:["«الصدق يهدي إلى البر، وإن البر يهدي إلى الجنة»", "ولو حسيت إن الصدق بيتعبك دلوقتي، هو اللي بيريّحك بعدين."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"DNA شريطين",b:["DNA مبني من شريطين متقابلين، A بيقابل T وG بيقابل C.", "الترتيب ده هو اللي بيحدد كل حاجة في جسمك."],s:"أحياء"},
{t:"نصيحة",h:"قسم المادة",b:["قسم الفصل لأجزاء صغيرة وحدد جزء لكل جلسة.", "جملة «ذاكر الباب» واسعة أوي وبتخليك تفتح وتسيب."],s:""},
{t:"حديث",h:"لا تغضب",b:["«لا تغضب»", "راجل طلب وصية واحدة، وكانت دي."],s:"رواه البخاري"},
{t:"معلومة",h:"pH مقياس لوغاريتمي",b:["كل وحدة في pH معناها فرق ١٠ أضعاف في الحمضية.", "pH 3 حمضي ١٠٠ مرة من pH 5، مش مرتين."],s:"كيمياء عامة"},
{t:"نصيحة",h:"اشرح لحد",b:["اشرح الدرس لزميلك أو لأخوك الصغير.", "أول نقطة هتتلخبط فيها هي بالظبط اللي مش فاهمها."],s:""},
{t:"حديث",h:"أقرب ما يكون العبد",b:["«أقرب ما يكون العبد من ربه وهو ساجد»", "خلي دعوتك في السجود للفهم والحفظ كمان."],s:"رواه مسلم"},
{t:"معلومة",h:"الميتوكوندريا من أمك",b:["الميتوكوندريا اللي جواك جاية من أمك بس.", "وفيها DNA خاص بيها، مش من نواة الخلية."],s:"أحياء"},
{t:"نصيحة",h:"حل مسائل قديمة",b:["قبل الامتحان بأسبوع، سيب الحفظ وحل امتحانات سنين فاتت.", "الأسئلة بتوريك شكل السؤال، مش بس المعلومة."],s:""},
{t:"حديث",h:"من كان في حاجة أخيه",b:["«من كان في حاجة أخيه كان الله في حاجته»", "لو زميلك محتاج ملخص أو شرح، ده استثمار مش ضياع وقت."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الجليد أخف من الماء",b:["الماء لما بيجمد بيتمدد، عشان كده الجليد بيطفو.", "ولو كان بيغرق، البحيرات كانت هتتجمد من تحت لفوق."],s:"كيمياء عامة"},
{t:"نصيحة",h:"٢٥ و٥",b:["ذاكر ٢٥ دقيقة وريّح ٥.", "بعد أربع دورات خد راحة كبيرة نص ساعة."],s:""},
{t:"حديث",h:"آية المنافق",b:["«آية المنافق ثلاث: إذا حدث كذب، وإذا وعد أخلف، وإذا اؤتمن خان»", "ولو وعدت زميلك بملخص، خلّي الوعد ده حقيقي."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الهيموجلوبين فيه حديد",b:["الحديد اللي في الهيموجلوبين هو اللي بيمسك الأكسجين.", "عشان كده نقص الحديد بيعمل تعب وضيق نفس بسيط."],s:"كيمياء حيوية"},
{t:"نصيحة",h:"هدف لكل جلسة",b:["اكتب على ورقة قبل ما تبدأ: «هخلص الفصل ده وأحل ٥ مسائل».", "جلسة من غير هدف بتخلص في نص ساعة على الفاضي."],s:""},
{t:"حديث",h:"من دل على خير",b:["«من دل على خير فله مثل أجر فاعله»", "ابعت المحاضرة أو الملخص للي غاب، وخد أجر زي أجره."],s:"رواه مسلم"},
{t:"معلومة",h:"الأيزومرات",b:["نفس الصيغة الجزيئية ممكن تديك مركبين مختلفين تمامًا.", "الفرق في ترتيب الذرات مش في عددها.", "كيمياء عضوية"],s:""},
{t:"نصيحة",h:"راجع الأخطاء الأول",b:["راجع أخطاءك في الامتحانات السابقة قبل أي حاجة.", "اللي بتغلط فيه مرة بتغلط فيه تاني لو ما شفتوش."],s:""},
{t:"حديث",h:"كل معروف صدقة",b:["«كل معروف صدقة»", "حتى مساعدة زميل في مسألة أو سيبان مكانك في الأتوبيس."],s:"رواه البخاري"},
{t:"معلومة",h:"الحمض والقاعدة",b:["الحمض بيدي بروتون (H⁺) والقاعدة بتاخده.", "ده تعريف برونستد، وأبسط من حفظ أسماء كتير."],s:"كيمياء عامة"},
{t:"نصيحة",h:"مذاكرة متقطعة",b:["ساعتين مقسمين على ٤ مرات أحسن من ساعتين ورا بعض.", "مخك بيثبت أكتر لما بيرجع للمعلومة تاني."],s:""},
{t:"حديث",h:"عجبًا لأمر المؤمن",b:["«عجبًا لأمر المؤمن إن أمره كله خير»", "لو جبت درجة وحشة، دي مش نهاية الطريق، دي معلومة تعدّل بيها."],s:"رواه مسلم"},
{t:"معلومة",h:"الإنزيم والحرارة",b:["كل إنزيم ليه درجة حرارة وpH بيرتاح فيهم.", "لو الحرارة زادت أوي، الإنزيم بيتغير شكله وبيسيب شغله."],s:"كيمياء حيوية"},
{t:"نصيحة",h:"خليك في نفس المكان",b:["ذاكر على نفس المكتب وفي نفس الوقت كل يوم.", "المخ بيربط المكان بالمذاكرة ويدخل في المود أسرع."],s:""},
{t:"حديث",h:"خيركم من تعلم القرآن",b:["«خيركم من تعلم القرآن وعلمه»", "مش شرط تبقى شيخ، علّم اللي بعدك اللي انت عارفه."],s:"رواه البخاري"},
{t:"معلومة",h:"الكافيين بيخبي التعب",b:["الكافيين بيقفل مستقبلات الأدينوزين، المادة اللي بتقول لمخك «ارتاح».", "فانت بتحس إنك صاحي، بس الجسم لسه محتاج نوم."],s:"أحياء"},
{t:"نصيحة",h:"اكتب أسئلة متوقعة",b:["بعد كل فصل، اكتب ٣ أسئلة متوقع تيجي منه.", "الأسئلة دي بتبقى أحسن مراجعة قبل الامتحان."],s:""},
{t:"حديث",h:"الحياء من الإيمان",b:["«الحياء شعبة من الإيمان»", "الحياء مش خجل يمنعك من السؤال، ده أدب في التعامل."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الخلية أصغر وحدة",b:["الخلية هي أصغر وحدة فيها حياة.", "وجسمك فيه تريليونات منها، كل نوع ليه شغل مختلف."],s:"أحياء"},
{t:"نصيحة",h:"نام بدري قبل الامتحان",b:["السهرة قبل الامتحان بتخسّرك أكتر من اللي هتكسبه.", "المخ بيرتب اللي ذاكرته وهو نايم."],s:""},
{t:"حديث",h:"ركعتا الفجر",b:["«ركعتا الفجر خير من الدنيا وما فيها»", "يعني سنة الفجر بس، اللي قبل الفرض."],s:"رواه مسلم"},
{t:"معلومة",h:"الألكانات صيغة واحدة",b:["الألكانات كلها على صيغة CnH2n+2.", "الميثان CH4، والإيثان C2H6، والفرق دايمًا ذرة كربون وإتنين هيدروجين.", "كيمياء عضوية"],s:""},
{t:"حديث",h:"من يرد الله به خيرًا",b:["«من يرد الله به خيرًا يفقهه في الدين»", "الفقه هنا الفهم العميق، مش الحفظ بس."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الهوا اللي بتتنفسه",b:["النيتروجين حوالي ٧٨٪ من الهوا، والأكسجين ٢١٪ بس.", "واللي جسمك بيستهلكه من الـ٢١٪ دي حاجة صغيرة جدًا."],s:"كيمياء عامة"},
{t:"نصيحة",h:"وقت ثابت كل يوم",b:["حدد ساعة معينة للمراجعة وخلّيها عادة.", "المخ بيبدأ يستعد لوحده قبل الميعاد."],s:""},
{t:"حديث",h:"إنما الأعمال بالنيات",b:["«إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى»", "نية إنك تتعلم وتنفع بيها بتغيّر قيمة المذاكرة نفسها."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الميوزي بيقسم بالنص",b:["الانقسام الميوزي بيطلع ٤ خلايا، كل واحدة بنص عدد الكروموسومات.", "عشان كده لما خليتين يتحدوا يرجع العدد كامل."],s:"أحياء"},
{t:"نصيحة",h:"اكتب الملخص بخط إيدك",b:["الملخص المطبوع بتقراه، واللي بخطك بتفتكره.", "الكتابة بتحرك جزء تاني من المخ."],s:""},
{t:"حديث",h:"المسلم من سلم المسلمون",b:["«المسلم من سلم المسلمون من لسانه ويده»", "قبل الامتحان، سيبك من الكلام اللي بيضايق الناس."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الصابون بيشتغل بذيله",b:["جزيء الصابون ليه راس بيحب الماء وذيل بيكرهه وبيحب الدهون.", "الذيل بيلزق في الزيت والراس بتشده للماء، فيتغسل.", "كيمياء عضوية"],s:""},
{t:"نصيحة",h:"آخر ١٠ دقايق تلخيص",b:["اقفل كل حاجة واكتب اللي فهمته من الذاكرة.", "اللي هتنساه في الـ١٠ دقايق دي هو اللي محتاج مراجعة."],s:""},
{t:"حديث",h:"احرص على ما ينفعك",b:["«احرص على ما ينفعك واستعن بالله ولا تعجز»", "حرص وشغل ودعاء مع بعض، مش واحد منهم لوحده."],s:"رواه مسلم"},
{t:"معلومة",h:"الكولاجين أكثر بروتين",b:["الكولاجين أكثر بروتين موجود في جسمك، وهو أساس الجلد والعظام.", "وفيتامين C مهم في تصنيعه."],s:"كيمياء حيوية"},
{t:"نصيحة",h:"متذاكرش مادتين متشابهين ورا بعض",b:["افصل بين المواد اللي شكلها قريب.", "المخ بيلخبطهم، والفصل بينهم بيخلي كل واحد يثبت."],s:""},
{t:"حديث",h:"إن الله كتب الإحسان",b:["«إن الله كتب الإحسان على كل شيء»", "حتى في تنظيم وقتك وكتابة كلامك، اعمله بإتقان."],s:"رواه مسلم"},
{t:"معلومة",h:"الماء في جسمك",b:["حوالي ٦٠٪ من جسمك ماء.", "وحتى نسبة قليلة من الجفاف بتقلل تركيزك وبتزود الصداع."],s:"أحياء"},
{t:"نصيحة",h:"حضر أدواتك الأول",b:["نظّم المكتب والورق والقلم قبل ما تبدأ.", "الـ١٠ دقايق اللي بتضيعها في التجهيز بتقطع الجلسة."],s:""},
{t:"حديث",h:"من دعا إلى هدى",b:["«من دعا إلى هدى كان له من الأجر مثل أجور من تبعه»", "مجموعة مذاكرة صغيرة بتخلي كل واحد فيكم سبب لنجاح التاني."],s:"رواه مسلم"},
{t:"معلومة",h:"الأكسدة والاختزال",b:["الأكسدة فقد إلكترونات، والاختزال كسبها.", "والاتنين بيحصلوا مع بعض دايمًا، مفيش واحد لوحده."],s:"كيمياء عامة"},
{t:"نصيحة",h:"لو مش قادر تبدأ",b:["اتفق مع نفسك على ٥ دقايق بس.", "أصعب حاجة هي البداية، وبعد ٥ دقايق بتكمّل لوحدك."],s:""},
{t:"حديث",h:"كلمتان خفيفتان",b:["«كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن: سبحان الله وبحمده، سبحان الله العظيم»", "تقولهم وانت ماشي أو مستني حاجة."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"درجة حرارة الجسم",b:["حرارة جسمك ثابتة حوالي ٣٧°م.", "والإنزيمات كلها مضبوطة على الدرجة دي، أي تغيير كبير بيأثر على شغلها."],s:"كيمياء حيوية"},
{t:"نصيحة",h:"اسأل بدري",b:["لو مش فاهم نقطة، اسأل في نفس الأسبوع.", "الأسئلة بتتراكم، وكل واحدة بتخلي اللي بعدها أصعب."],s:""},
{t:"حديث",h:"إذا مات الإنسان",b:["«إذا مات الإنسان انقطع عمله إلا من ثلاث: صدقة جارية، أو علم ينتفع به، أو ولد صالح يدعو له»", "العلم اللي بتعلّمه لحد بيفضل شغال بعدك."],s:"رواه مسلم"},
{t:"معلومة",h:"الفيروس مش خلية",b:["الفيروس مش خلية ومش بيعيش لوحده.", "محتاج يدخل خلية ويستخدم معداتها عشان يتكاثر."],s:"أحياء"},
{t:"نصيحة",h:"خرايط ذهنية",b:["ارسم المنهج الطويل في خريطة: الفصل في النص والفروع حواليه.", "بتشوف الصورة كاملة بدل ٤٠ صفحة."],s:""},
{t:"حديث",h:"من قال سبحان الله العظيم",b:["«من قال: سبحان الله العظيم وبحمده، غُرست له نخلة في الجنة»", "جملة قصيرة، وأجرها كبير."],s:"رواه الترمذي"},
{t:"حديث",h:"الكلمة قبل ما تخرج",b:["«من كان يؤمن بالله واليوم الآخر فليقل خيرًا أو ليصمت»", "في جروب الدفعة قبل الامتحان، كلامك بيأثر على اللي حواليك."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الجدول الدوري",b:["الجدول الدوري فيه ١١٨ عنصر معروف لحد دلوقتي.", "وكل عنصر ليه عدد ذري، وهو عدد البروتونات في نواته."],s:"كيمياء عامة"},
{t:"نصيحة",h:"ذاكر مع زميل بالتبادل",b:["كل واحد يشرح جزء للتاني.", "الشرح بيكشف اللي انت مش فاهمه أسرع من أي مراجعة لوحدك."],s:""},
{t:"حديث",h:"الدنيا سجن المؤمن",b:["«الدنيا سجن المؤمن وجنة الكافر»", "التعب اللي في المذاكرة مش عقاب، ده جزء من الطريق."],s:"رواه مسلم"},
{t:"معلومة",h:"المولارية",b:["المولارية = عدد المولات ÷ حجم المحلول باللتر.", "وهي أشهر طريقة للتعبير عن تركيز محلول."],s:"كيمياء عامة"},
{t:"نصيحة",h:"راجع وانت في المواصلات",b:["صوّر صفحة أو اتنين على موبايلك، أو اعمل كروت صغيرة.", "الوقت الضايع في الطريق بيتحول لمراجعة."],s:""},
{t:"حديث",h:"القلب هو الأساس",b:["«إن في الجسد مضغة إذا صلحت صلح الجسد كله، وإذا فسدت فسد الجسد كله، ألا وهي القلب»", "صلّح نيتك الأول، والباقي بيمشي وراها."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"الكلوروفيل لونه أخضر ليه",b:["الكلوروفيل بيمتص الضوء الأحمر والأزرق وبيعكس الأخضر.", "عشان كده شكل النباتات أخضر."],s:"أحياء"},
{t:"نصيحة",h:"حل من غير ما تبص",b:["جرّب تحل ٣ مسائل من غير الكتاب خالص.", "بعدين افتح وقارن، والفرق ده هو اللي محتاج تذاكره."],s:""},
{t:"حديث",h:"اترك اللي مالوش لازمة",b:["«من حسن إسلام المرء تركه ما لا يعنيه»", "سيبك من كلام الناس وتوقعاتهم، وركّز على شغلك."],s:"رواه الترمذي"},
{t:"معلومة",h:"البنزين حلقة",b:["البنزين حلقة سداسية من ذرات الكربون، والإلكترونات فيها موزعة على الحلقة كلها.", "الشكل ده اسمه أروماتي.", "كيمياء عضوية"],s:""},
{t:"نصيحة",h:"مراجعة ليلة الامتحان خفيفة",b:["ليلة الامتحان راجع العناوين والمعادلات بس.", "محاولة حفظ جديد في الليلة دي بتلخبط أكتر ما بتفيد."],s:""},
{t:"حديث",h:"المسلم أخو المسلم",b:["«المسلم أخو المسلم، لا يظلمه ولا يحقره»", "مفيش حد في الدفعة أحسن من حد، كلكم بتتعلموا."],s:"رواه مسلم"},
{t:"حديث",h:"الرفق في كل حاجة",b:["«إن الله رفيق يحب الرفق في الأمر كله»", "لو خطتك مش ماشية، عدّلها بالرفق مع نفسك مش بالعقاب."],s:"رواه البخاري ومسلم"},
{t:"معلومة",h:"القلب في اليوم",b:["قلبك بينبض حوالي ١٠٠ ألف نبضة في اليوم.", "يعني في السنة أكتر من ٣٥ مليون نبضة وانت مش واخد بالك."],s:"أحياء"},
{t:"حديث",h:"ما من مسلم يغرس",b:["«ما من مسلم يغرس غرسًا أو يزرع زرعًا فيأكل منه طير أو إنسان أو بهيمة إلا كان له به صدقة»", "أي حاجة نافعة بتعملها بتفضل بتجيب أجر."],s:"رواه البخاري"},
{t:"حديث",h:"لا تحقرن من المعروف",b:["«لا تحقرن من المعروف شيئًا ولو أن تلقى أخاك بوجه طلق»", "ابتسامة لزميل متوتر قبل الامتحان بتفرق."],s:"رواه مسلم"},
{t:"حديث",h:"اتقوا النار",b:["«اتقوا النار ولو بشق تمرة»", "القليل المستمر أحسن من الكثير اللي بيتأجل."],s:"رواه البخاري ومسلم"},
{t:"نصيحة",h:"قيّم جلستك",b:["بعد كل جلسة اسأل نفسك: عملت إيه؟ وإيه اللي ضيّع الوقت؟", "سطرين في آخر اليوم بيوروك نمطك."],s:""},
{t:"حديث",h:"من صلى الصبح",b:["«من صلى الصبح فهو في ذمة الله»", "بداية اليوم بالصلاة بتنظّم اليوم كله."],s:"رواه مسلم"},
{t:"حديث",h:"أفشوا السلام",b:["«أفشوا السلام بينكم»", "السلام على الناس في الكلية بيفتح علاقات ويسهّل الشغل الجماعي."],s:"رواه مسلم"},
{t:"حديث",h:"الصلاة على النبي",b:["«من صلى علي صلاة صلى الله عليه بها عشرًا»", "جملة واحدة، وأجرها عشرة أضعاف."],s:"رواه مسلم"},
{t:"نصيحة",h:"اشرب مية",b:["خلي كوباية مية جانبك واشرب كل ساعة.", "الجفاف البسيط بيقلل التركيز من غير ما تحس."],s:""},
{t:"حديث",h:"أحب الكلام",b:["«أحب الكلام إلى الله أربع: سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر»", "أربع جمل تقولهم في أي وقت."],s:"رواه مسلم"}];
/* ===== كارت النهاردة · المواظبة · الثيمات ===== */
const SKEY = 'streak84', TKEY = 'skin84', UKEY = 'unlock84';
/* serving order: 1 = فضل طلب العلم (من سلك طريقًا...), 2 = محبة الخير للناس, then the rest */
CARDS.splice(1, 0, CARDS.shift());

const DAY0 = '2026-12-07';
const SKINS = [
  { id: 'bahri',    ar: 'بحري',          sw: ['#0b3b4f', '#5fe3c0', '#e6f3f0'] },
  { id: 'rose',     ar: 'برجاندي',       sw: ['#33101e', '#ff7fb0', '#ffe4ef'] },
  { id: 'emerald',  ar: 'ليموني',        sw: ['#f5fce8', '#9ed11f', '#1e2a0a'] },
  { id: 'olive',    ar: 'زيتي',          sw: ['#171d0e', '#9fb43a', '#f2f0e2'] },
  { id: 'midnight', ar: 'كحلي ملكي',     sw: ['#0c1a30', '#4d7fff', '#dbe6ff'] },
  { id: 'charcoal', ar: 'فحمي',          sw: ['#17181b', '#9aa4ad', '#e9eef1'] },
  { id: 'sky',      ar: 'سماوي',         sw: ['#e9f2fb', '#3aa0e0', '#0f2233'] },
  { id: 'purple',   ar: 'ليل بنفسجي',    sw: ['#1b0f2e', '#a06bff', '#f0e8ff'] },
  { id: 'mint',     ar: 'موكا',          sw: ['#f3ead9', '#6f4322', '#2a1b0f'] },
  { id: 'amber',    ar: 'عنبري',         sw: ['#2a1a06', '#ffb02e', '#ffeccd'] },
  { id: 'king',     ar: 'كينج الدفعة',   sw: ['#241703', '#8f0f26', '#fff3d4'] }
];
const AR_D = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => AR_D[+d]);
const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
const unlockedN = n => Math.min(SKINS.length, 1 + Math.floor(Math.max(0, n) / 10));
const nextAt = n => { const u = unlockedN(n); return u >= SKINS.length ? 0 : u * 10; };
const cardsLeft = n => { const t = nextAt(n); return t ? t - n : 0; };
const GCROWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3 8.2l4 3.2 5-6.4 5 6.4 4-3.2-1.6 10.2H4.6L3 8.2z"/><path d="M4.6 20.4h14.8"/></svg>';
const GGIFT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.2h16V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9.8z"/><path d="M3 6.6h18v3.6H3z"/><path d="M12 6.6V21"/><path d="M12 6.6S10.5 3 8.6 3a2.05 2.05 0 0 0 0 3.6H12z"/><path d="M12 6.6S13.5 3 15.4 3a2.05 2.05 0 0 1 0 3.6H12z"/></svg>';
const GLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';
const GPAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.8 0-1.6-1.4-1.7-1.4-3 0-1 .8-1.7 1.9-1.7H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3z"/><circle cx="8.2" cy="9.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="7.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.7" cy="9.4" r="1.1" fill="currentColor" stroke="none"/></svg>';

function cairoToday() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (e) {
    const d = new Date(), p = x => String(x).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
}
const dayIndex = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.parse(DAY0 + 'T00:00:00Z')) / 86400000);
function library() {
  const a = site && site.cards;
  return (Array.isArray(a) && a.length) ? a : CARDS;
}
function cardForDate(iso) {
  const L = library(), k = ((dayIndex(iso) % L.length) + L.length) % L.length, c = L[k];
  return { t: c.t || 'معلومة', h: c.h || c.title || '', b: cardLines(c), s: c.s || c.source || '' };
}
const cardLines = c => Array.isArray(c.b || c.body) ? (c.b || c.body) : String(c.body || '').split('\n').filter(Boolean);
function cardToday() {
  const t = cairoToday();
  const own = (site.daily || []).find(d => d && d.date === t);
  if (own) return { type: own.type || 'معلومة', title: own.title || '', b: cardLines(own), s: own.source || '', own: true };
  const c = cardForDate(t);
  return { type: c.t, title: c.h, b: c.b, s: c.s, own: false };
}

function streakGet() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) {}
  if (!o || typeof o !== 'object') o = {};
  o.n = Math.max(0, parseInt(o.n, 10) || 0);
  o.best = Math.max(o.n, parseInt(o.best, 10) || 0);
  o.days = Array.isArray(o.days) ? o.days : [];
  return o;
}
function streakSave(o) { try { localStorage.setItem(SKEY, JSON.stringify(o)); } catch (e) {} }
const claimedToday = () => streakGet().days.indexOf(cairoToday()) >= 0;
function claimCard() {
  const t = cairoToday(), s = streakGet();
  if (s.days.indexOf(t) >= 0) return { ok: false, s: s, opened: null };
  const before = unlockedN(s.n);
  s.n += 1;
  s.days.push(t);
  if (s.days.length > 400) s.days = s.days.slice(-400);
  if (s.n > s.best) s.best = s.n;
  streakSave(s);
  const after = unlockedN(s.n);
  let opened = null;
  if (after > before) { opened = SKINS[after - 1].id; try { localStorage.setItem(UKEY, opened); } catch (e) {} }
  return { ok: true, s: s, opened: opened };
}

const skinGet = () => { try { const v = localStorage.getItem(TKEY) || 'bahri'; return v === 'grey' ? 'sky' : (v === 'wine' ? 'olive' : v); } catch (e) { return 'bahri'; } };
/* الثيم المحفوظ لو بقى مقفول بعد ترتيب الثيمات: ننزّله لأعلى ثيم مفتوح ونسجّله */
function skinFix() {
  const st = streakGet(), u = unlockedN(st.n), cur = skinGet();
  const i = SKINS.findIndex(s => s.id === cur);
  if (i >= 0 && i < u) return cur;
  const id = SKINS[Math.max(0, u - 1)].id;
  try { localStorage.setItem(TKEY, id); } catch (e) {}
  return id;
}
function applySkin(id) {
  const root = document.documentElement;
  if (!id || id === 'bahri') root.removeAttribute('data-skin'); else root.setAttribute('data-skin', id);
  const old = document.getElementById('kingribbon');
  if (id === 'king') {
    if (!old) {
      const r = document.createElement('div');
      r.id = 'kingribbon';
      r.innerHTML = GCROWN + '<span>كينج الدفعة</span>';
      document.body.appendChild(r);
    }
  } else if (old) old.remove();
}
function skinSet(id) {
  const st = streakGet();
  const idx = SKINS.findIndex(s => s.id === id);
  if (idx < 0 || idx >= unlockedN(st.n)) return;
  try { localStorage.setItem(TKEY, id); } catch (e) {}
  applySkin(id);
  try { localStorage.removeItem(UKEY); } catch (e) {}
}

function fabPaint() {
  const d = document.getElementById('fabDot');
  if (d) d.hidden = claimedToday();
  const n = document.getElementById('palN');
  if (n) n.textContent = ar(unlockedN(streakGet().n));
}
function mountGift() {
  if (document.getElementById('fab')) return;
  const f = document.createElement('button');
  f.id = 'fab'; f.type = 'button'; f.className = 'fab';
  f.setAttribute('aria-label', 'كارت النهاردة');
  f.innerHTML = GGIFT + '<span class="fabcrown">' + GCROWN + '</span><span class="fabdot" id="fabDot"></span>';
  f.onclick = () => { location.hash = '#/gift'; };
  document.body.appendChild(f);
  const bell = document.querySelector('.notibtn');
  if (bell && bell.parentNode) {
    const p = document.createElement('button');
    p.id = 'palBtn'; p.type = 'button'; p.className = 'notibtn pal';
    p.setAttribute('aria-label', 'الثيمات'); p.title = 'الثيمات';
    p.innerHTML = GPAL + '<span class="nb" id="palN">' + ar(unlockedN(streakGet().n)) + '</span>';
    p.onclick = () => themePop();
    bell.parentNode.insertBefore(p, bell);
  }
  fabPaint();
}

function themePop() {
  closeThemePop();
  const st = streakGet(), u = unlockedN(st.n), cur = skinGet();
  const w = document.createElement('div');
  w.className = 'notiwrap'; w.id = 'palWrap';
  w.innerHTML = '<div class="palpop"><div class="palhead"><b>الثيمات</b><span>' + ar(u) + ' من ' + ar(SKINS.length) + '</span></div>'
    + SKINS.slice(0, u).map(s => '<button class="palrow' + (s.id === cur ? ' on' : '') + '" type="button" data-pick="' + s.id + '">'
      + '<span class="palsw"><i style="background:' + s.sw[0] + '"></i><i style="background:' + s.sw[1] + '"></i><i style="background:' + s.sw[2] + '"></i></span>'
      + '<b>' + esc(s.ar) + '</b>' + (s.id === cur ? '<em>مفعّل</em>' : '') + '</button>').join('')
    + '<a class="palall" href="#/themes">كل الثيمات</a></div>';
  document.body.appendChild(w);
  w.addEventListener('click', e => { if (e.target === w) closeThemePop(); });
  w.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { skinSet(b.dataset.pick); closeThemePop(); render(); });
}
function closeThemePop() { const w = document.getElementById('palWrap'); if (w) w.remove(); }

function giftView() {
  const t = cairoToday(), st = streakGet(), c = cardToday();
  const claimed = st.days.indexOf(t) >= 0;
  const need = nextAt(st.n), left = cardsLeft(st.n);
  const pct = need ? Math.min(100, Math.round((st.n / need) * 100)) : 100;
  const opened = claimed && st.n > 0 && st.n % 10 === 0 ? SKINS[unlockedN(st.n) - 1] : null;
  app.style.setProperty('--c', '#0b3b4f');
  app.innerHTML = '<div class="crumb"><a href="#/">الرئيسية</a> / كارت النهاردة</div>'
    + '<div class="gwrap"><div class="gcard' + (claimed ? ' done' : '') + '">'
    + (claimed ? '<div class="gstamp">استلمت النهاردة</div>' : '')
    + '<div class="glab">' + esc(c.type) + '</div>'
    + '<h2 class="gtitle">' + esc(c.title) + '</h2>'
    + '<div class="gbody">' + c.b.map(l => '<p>' + esc(l) + '</p>').join('') + '</div>'
    + (c.s ? '<div class="gsrc">' + esc(c.s) + '</div>' : '')
    + '<div class="gcount"><b>استلمت ' + ar(st.n) + ' كارت</b>'
    + '<div class="gbar"><i style="width:' + pct + '%"></i></div>'
    + '<div class="gneed"><span>' + (need ? 'فاضل ' + ar(left) + ' كارت على ثيم جديد' : 'خدت كل الثيمات') + '</span>'
    + '<span>' + (need ? ar(st.n) + ' من ' + ar(need) : ar(st.n)) + '</span></div></div>'
    + (claimed
      ? '<button class="gbtn off" type="button" disabled>الكارت الجديد بكرة</button>'
        + (opened ? '<p class="gopen">فتحلك ثيم جديد: ' + esc(opened.ar) + ' · <a href="#/themes">شوفه</a></p>' : '')
      : '<button class="gbtn" type="button" id="gclaim">استلم كارت النهاردة</button>')
    + '</div></div>';
  const b = $('#gclaim');
  if (b) b.onclick = () => {
    const r = claimCard();
    fabPaint();
    render();
    if (r.opened) unlockSheet(r.opened);
  };
}

function themesView() {
  const st = streakGet(), n = st.n, cur = skinGet();
  app.style.setProperty('--c', '#0b3b4f');
  app.innerHTML = '<div class="crumb"><a href="#/">الرئيسية</a> / الثيمات</div>'
    + '<div class="thhead"><h1>الثيمات</h1><span>' + ar(unlockedN(n)) + ' مفتوحين من ' + ar(SKINS.length) + '</span></div>'
    + '<p class="thsub">كل ١٠ كروت بتفتح ثيم جديد</p><div class="thgrid">'
    + SKINS.map((s, i) => {
      const at = i * 10, locked = n < at, on = s.id === cur, king = s.id === 'king';
      return '<button class="tht' + (on ? ' on' : '') + (locked ? ' lock' : '') + (king ? ' king' : '') + '" type="button" data-skin="' + s.id + '"' + (king ? '' : ' style="--tb:' + s.sw[0] + ';--ti:' + s.sw[2] + '"') + (locked ? ' disabled' : '') + '>'
        + (king ? '<span class="thcrown">' + GCROWN + '</span>' : '')
        + '<span class="thsw"><i style="background:' + s.sw[0] + '"></i><i style="background:' + s.sw[1] + '"></i><i style="background:' + s.sw[2] + '"></i></span>'
        + '<b>' + esc(s.ar) + '</b>'
        + (on ? '<small>مفعّل</small>' : locked ? '<small>' + GLOCK + ' بعد <b>' + ar(at - n) + '</b> كارت</small>' : '<small>متاح</small>')
        + '</button>';
    }).join('')
    + '</div>';
  app.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => { skinSet(b.dataset.skin); render(); toast('اتغيّر الثيم'); });
}

function unlockSheet(id) {
  const s = skinById(id), king = id === 'king', st = streakGet();
  const w = document.createElement('div');
  w.className = 'usheet'; w.id = 'unlockSheet';
  w.innerHTML = '<div class="ucard' + (king ? ' king' : '') + '">'
    + '<div class="uhalo">' + GCROWN + '</div>'
    + '<h3>' + (king ? 'كينج الدفعة بقى ليك' : 'فتحلك ثيم جديد') + '</h3>'
    + '<p class="uname">' + esc(s.ar) + '</p>'
    + '<div class="usw"><i style="background:' + s.sw[0] + '"></i><i style="background:' + s.sw[1] + '"></i><i style="background:' + s.sw[2] + '"></i></div>'
    + '<p class="utx">' + (king
      ? 'كمّلت ' + ar(st.n) + ' كارت. بقى عندك الـ' + ar(SKINS.length) + ' ثيم كلهم، وآخرهم ده مش زي الباقي.'
      : 'بقى عندك <b>' + ar(unlockedN(st.n)) + ' ثيمات</b> من ' + ar(SKINS.length) + (nextAt(st.n) ? '، واللي بعده على ' + ar(nextAt(st.n)) + ' كارت.' : '، وخدتهم كلهم.')) + '</p>'
    + '<button class="gbtn" type="button" id="uTry">جرّبه دلوقتي</button>'
    + '<button class="gbtn off" type="button" id="uLater">بعدين</button></div>';
  document.body.appendChild(w);
  const shut = () => { w.remove(); try { localStorage.removeItem(UKEY); } catch (e) {} };
  w.querySelector('#uTry').onclick = () => { skinSet(id); shut(); location.hash = '#/'; render(); };
  w.querySelector('#uLater').onclick = shut;
  w.addEventListener('click', e => { if (e.target === w) shut(); });
}

function unlockSoon() {
  let id = '';
  try { id = localStorage.getItem(UKEY) || ''; } catch (e) {}
  if (!id) return;
  const go = () => {
    const wel = document.getElementById('wel');
    if (wel && wel.classList.contains('on')) { setTimeout(go, 700); return; }
    if (document.getElementById('unlockSheet')) return;
    unlockSheet(id);
  };
  setTimeout(go, 1200);
}


async function load() {
  let ok = true;
  try {
    const [f, c] = await Promise.all([fetch('/api/files').then(r => r.json()), fetch('/api/config').then(r => r.json())]);
    files = Array.isArray(f) ? f : []; meta = c;
  } catch { ok = false; toast('مش قادر أحمّل الملفات'); }
  try {
    const s = await fetch('/api/site').then(r => r.json());
    if (s && !Array.isArray(s)) {
      site = pickSite(s);
      /* الأقسام جاهزة من السيرفر: الأصلي + اللي اتضاف من تاب المواد، لكل ترم */
      if (Array.isArray(s.sections)) meta.sections = s.sections;
      if (Array.isArray(s.sections2)) meta.sections2 = s.sections2;
    }
  } catch {}
  if (!ok && !files.length) return slowState();   /* لسه بتحاول: نسيب كارت التحميل والزرار */
  render();
}

function fileRow(f) {
  return `<div class="file"><div class="pdf">PDF</div><div class="info">
    <div class="t">${esc(f.title)}</div>
    <div class="m"><span class="tag">${TYPES[f.type] || f.type}</span>${esc(subName(f.section, f.subject))} · ${size(f.size)} · ${date(f.date)}</div>
  </div>
  <div class="acts"><a class="btn pri" target="_blank" rel="noopener" href="/api/files/${f.id}" data-open="${f.id}">فتح</a><a class="btn" href="/api/files/${f.id}/download" data-dl="${f.id}">تحميل</a><button class="btn ib fav ${favs.has(f.id) ? 'on' : ''}" data-fav="${f.id}" title="${favs.has(f.id) ? 'شيل من المفضلة' : 'ضيف للمفضلة'}" aria-pressed="${favs.has(f.id)}">${ICO.star}</button><button class="btn ib" data-menu="${f.id}" title="خيارات الملف" aria-haspopup="menu" aria-expanded="false">⋮</button></div></div>`;
}

function render() {
  clearTimeout(ldTimer);
  clearInterval(tick);
  syncFav();
  notiSync();
  trackView();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); // ['s','chemistry','thermo']
  if (parts[0] === 'fav') return favoritesView();
  if (parts[0] === 'notifs') return notifsView();
  if (parts[0] === 'gift') return giftView();
  if (parts[0] === 'themes') return themesView();
  if (query) return searchView();
  if (parts[0] === 't2') {                                  /* الترم الثاني */
    if (parts[1] && secById(parts[1], 's2')) {
      if (parts[2]) return subjectView(parts[1], parts[2], 's2');
      return sectionView(parts[1], 's2');
    }
    return homeView('s2');
  }
  if (parts[0] === 's' && secById(parts[1])) {              /* الترم الأول (الروابط القديمة زي ما هي) */
    if (parts[2]) return subjectView(parts[1], parts[2], 's1');
    return sectionView(parts[1], 's1');
  }
  homeView('s1');
}

function bindCommon() {
  document.querySelectorAll('[data-menu]').forEach(b => b.onclick = e => { e.preventDefault(); fileMenu(b.dataset.menu, b); });
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; render(); });
  const mg = $('#mg'); if (mg) mg.onclick = openAdmin;
  const ib = $('#instBtn'); if (ib) { ib.onclick = () => window.openInstall && window.openInstall(); if (window.syncInstall) window.syncInstall(); }
  document.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => toggleFav(b.dataset.fav));
  document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => openZoom(b.dataset.zoom));
  document.querySelectorAll('[data-vplay]').forEach(b => b.onclick = () => vToggle(b.closest('.avoice')));
  document.querySelectorAll('[data-open],[data-dl]').forEach(a => a.onclick = () => hit('f', a.dataset.open || a.dataset.dl));
}

function toggleFav(id) {
  const was = favs.has(id);
  if (was) favs.delete(id); else favs.add(id);
  saveFavs(); syncFav();
  document.querySelectorAll('[data-fav="' + id + '"]').forEach(b => {
    b.classList.toggle('on', !was);
    b.setAttribute('aria-pressed', String(!was));
    b.title = was ? 'ضيف للمفضلة' : 'شيل من المفضلة';
  });
  toast(was ? 'اتشال من المفضلة' : 'اتحفظ في المفضلة · شوفها في النجمة فوق');
  if (location.hash.indexOf('#/fav') === 0) render();
}

function favoritesView() {
  const list = files.filter(f => favs.has(f.id));
  app.style.setProperty('--c', '#c98a00');
  app.innerHTML = '<div class="crumb"><a href="#/">الرئيسية</a> / المفضلة</div>'
    + '<div class="head" style="--c:var(--gold)"><div class="ic">' + ICO.star + '</div><div><h1>مفضلتي</h1><div class="sm">' + list.length + ' ملف محفوظ على الجهاز ده</div></div></div>'
    + '<div class="list">' + (list.map(fileRow).join('') || '<div class="empty">لسه مفيش ملفات في المفضلة. دوس على النجمة في أي ملف وهتلاقيه هنا</div>') + '</div>';
  bindCommon();
}

/* ===== حالة التحميل: ذرة الموقع ===== */
let ldTimer = null;
const LD_SLOW = 'السيرفر بطيء شوية، لسه بنحاول';
const LD_FIRST = 'ثواني بنجهز الملفات';
function atomLoading() {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const E = 'M 23,75 a 52,20 0 1,0 104,0 a 52,20 0 1,0 -104,0';
  const spins = [{ r: 0, dur: '9s', delay: '0s', t: 0.6 }, { r: 60, dur: '9s', delay: '-3s', t: 2.7 }, { r: 120, dur: '9s', delay: '-6s', t: 4.8 }];
  let out = '<svg class="ldatom" viewBox="0 0 150 150" width="132" height="132" fill="none" aria-hidden="true">';
  spins.forEach(o => { out += '<ellipse cx="75" cy="75" rx="52" ry="20" transform="rotate(' + o.r + ' 75 75)" stroke="currentColor" stroke-width="1.9" opacity=".45"/>'; });
  out += '<circle cx="70" cy="75" r="5.4" fill="currentColor"/><circle cx="80" cy="75" r="5.4" class="elec"/>';
  spins.forEach(o => {
    out += '<g transform="rotate(' + o.r + ' 75 75)">';
    if (calm) {
      const x = 75 + 52 * Math.cos(o.t), y = 75 + 20 * Math.sin(o.t);
      out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5" class="elec"/>';
    } else {
      out += '<circle r="5" class="elec lde" style="offset-path:path(&quot;' + E + '&quot;);animation-duration:' + o.dur + ';animation-delay:' + o.delay + '"/>';
    }
    out += '</g>';
  });
  return out + '</svg>';
}
function loadingCard() {
  return '<div class="ldwrap"><div class="ldcard" role="status" aria-live="polite">' + atomLoading() +
    '<p class="ldmsg">' + LD_FIRST + '</p>' +
    '<button class="btn pri ldretry" type="button" hidden>جرب تاني</button></div></div>';
}
function slowState() {
  const m = document.querySelector('.ldcard .ldmsg');
  if (!m) return;
  if (m.textContent !== LD_SLOW) m.textContent = LD_SLOW;
  const b = document.querySelector('.ldretry');
  if (b) b.hidden = false;
}
function loadingView() {
  clearInterval(tick);
  app.style.setProperty('--c', '#0b3b4f');
  app.innerHTML = HERO_HTML + loadingCard();
  const b = app.querySelector('.ldretry');
  if (b) b.onclick = () => { clearTimeout(ldTimer); loadingView(); load(); };
  clearTimeout(ldTimer);
  ldTimer = setTimeout(slowState, 10000);
}

/* الهيرو ثابت: بنستخدمه في الرئيسية وفي حالة التحميل */
const HERO_HTML = `<div class="hero"><div class="hero-sci" aria-hidden="true"><svg class="atom" viewBox="0 0 150 150" width="150" height="150" fill="none" stroke="currentColor" stroke-width="2">
      <g><ellipse cx="75.0" cy="75.0" rx="66.0" ry="25.500000000000004" transform="rotate(0 75.0 75.0)"/><ellipse cx="75.0" cy="75.0" rx="66.0" ry="25.500000000000004" transform="rotate(60 75.0 75.0)"/><ellipse cx="75.0" cy="75.0" rx="66.0" ry="25.500000000000004" transform="rotate(120 75.0 75.0)"/></g><circle cx="75.0" cy="75.0" r="5" fill="currentColor" stroke="none"/>
      <g class="spin" style="transform-origin:75.0px 75.0px;animation-duration:6s;animation-delay:-0s">
          <circle cx="141.0" cy="75.0" r="4.6" fill="currentColor" stroke="none"/></g><g class="spin" style="transform-origin:75.0px 75.0px;animation-duration:4s;animation-delay:-1s">
          <circle cx="141.0" cy="75.0" r="4.6" fill="currentColor" stroke="none"/></g><g class="spin" style="transform-origin:75.0px 75.0px;animation-duration:12s;animation-delay:-2s">
          <circle cx="141.0" cy="75.0" r="4.6" fill="currentColor" stroke="none"/></g></svg><div class="hs-dna"><svg class="dna" viewBox="0 0 80 210" width="80" height="210" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
      <path d="M 40 0 L 46 4 L 52 8 L 56 11 L 60 15 L 62 19 L 62 22 L 60 26 L 57 30 L 53 34 L 47 38 L 41 41 L 35 45 L 29 49 L 24 52 L 21 56 L 19 60 L 18 64 L 19 68 L 22 71 L 26 75 L 32 79 L 38 82 L 44 86 L 50 90 L 55 94 L 59 98 L 61 101 L 62 105 L 61 109 L 59 112 L 55 116 L 50 120 L 44 124 L 38 128 L 32 131 L 26 135 L 22 139 L 19 142 L 18 146 L 19 150 L 21 154 L 24 158 L 29 161 L 35 165 L 41 169 L 47 172 L 53 176 L 57 180 L 60 184 L 62 188 L 62 191 L 60 195 L 56 199 L 52 202 L 46 206 L 40 210"/><path d="M 40 0 L 34 4 L 28 8 L 24 11 L 20 15 L 18 19 L 18 22 L 20 26 L 23 30 L 27 34 L 33 38 L 39 41 L 45 45 L 51 49 L 56 52 L 59 56 L 61 60 L 62 64 L 61 68 L 58 71 L 54 75 L 48 79 L 42 82 L 36 86 L 30 90 L 25 94 L 21 98 L 19 101 L 18 105 L 19 109 L 21 112 L 25 116 L 30 120 L 36 124 L 42 128 L 48 131 L 54 135 L 58 139 L 61 142 L 62 146 L 61 150 L 59 154 L 56 158 L 51 161 L 45 165 L 39 169 L 33 172 L 27 176 L 23 180 L 20 184 L 18 188 L 18 191 L 20 195 L 24 199 L 28 202 L 34 206 L 40 210"/>
      <g stroke-width="1.8"><line x1="56" y1="10" x2="24" y2="10" opacity="0.81"/><line x1="62" y1="21" x2="18" y2="21" opacity="1.00"/><line x1="56" y1="32" x2="24" y2="32" opacity="0.81"/><line x1="40" y1="42" x2="40" y2="42" opacity="0.35"/><line x1="24" y1="52" x2="56" y2="52" opacity="0.81"/><line x1="18" y1="63" x2="62" y2="63" opacity="1.00"/><line x1="24" y1="74" x2="56" y2="74" opacity="0.81"/><line x1="40" y1="84" x2="40" y2="84" opacity="0.35"/><line x1="56" y1="94" x2="24" y2="94" opacity="0.81"/><line x1="62" y1="105" x2="18" y2="105" opacity="1.00"/><line x1="56" y1="116" x2="24" y2="116" opacity="0.81"/><line x1="40" y1="126" x2="40" y2="126" opacity="0.35"/><line x1="24" y1="136" x2="56" y2="136" opacity="0.81"/><line x1="18" y1="147" x2="62" y2="147" opacity="1.00"/><line x1="24" y1="158" x2="56" y2="158" opacity="0.81"/></g></svg></div><svg class="benzene" viewBox="0 0 96 96" width="96" height="96" fill="none" stroke="currentColor" stroke-width="2.2">
      <polygon points="48.0,9.6 81.3,28.8 81.3,67.2 48.0,86.4 14.7,67.2 14.7,28.8"/><circle cx="48.0" cy="48.0" r="21.504000000000005"/><circle cx="48.0" cy="9.6" r="4" fill="currentColor" stroke="none"/><circle cx="81.3" cy="28.8" r="4" fill="currentColor" stroke="none"/><circle cx="81.3" cy="67.2" r="4" fill="currentColor" stroke="none"/><circle cx="48.0" cy="86.4" r="4" fill="currentColor" stroke="none"/><circle cx="14.7" cy="67.2" r="4" fill="currentColor" stroke="none"/><circle cx="14.7" cy="28.8" r="4" fill="currentColor" stroke="none"/></svg><svg class="flask" viewBox="0 0 96 126" width="64" height="84" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M34 8h28M38 8v34L18 100a10 10 0 0 0 9 15h42a10 10 0 0 0 9-15L58 42V8"/>
      <path d="M27 86h42"/>
      <g class="bub"><circle cx="41" cy="70" r="3.4"/><circle cx="52" cy="62" r="2.6"/><circle cx="47" cy="78" r="2"/></g></svg></div><h1>أهلاً بدفعة 84</h1><p>كل المحاضرات والسكاشن والامتحانات في مكان واحد. اختار قسمك، وبعدين المادة.</p></div>`;

function homeView(sem) {
  sem = sem === 's2' ? 's2' : 's1';
  const two = sem === 's2';
  app.style.setProperty('--c', '#0b3b4f');
  app.innerHTML = HERO_HTML + `
  ${semSwitch(sem)}
  <div class="grid">${secList(sem).map(s => {
    const n = files.filter(f => f.section === s.id && semOfSub(s.id, f.subject) === sem).length;
    const m = s.subs.length;
    return `<a class="sec" href="${secHref(sem, s.id)}" style="--c:${secColor(s)}"><div class="ic">${secIcon(s)}</div><h2>${esc(s.ar)}</h2><div class="en">${esc(s.en || '')}</div><div class="n">${n} ملف · ${m} مادة</div></a>`;
  }).join('')}</div>
  ${datesBlock()}${annBlock()}${linksBlock()}
  <div class="manage"><button class="btn" id="mg">${BLK_ICONS.gear} إدارة المحتوى</button><button class="btn" id="instBtn" hidden>${BLK_ICONS.install} تثبيت التطبيق</button></div>`;
  bindCommon();
  startCountdown();
}

function sectionView(id, sem) {
  sem = sem === 's2' ? 's2' : 's1';
  const s = secById(id, sem), c = secColor(s);
  app.style.setProperty('--c', c);
  const crumb = `<div class="crumb"><a href="#/">الرئيسية</a> / <a href="${semRoot(sem)}">${semAr(sem)}</a> / ${esc(s.ar)}</div>`;
  const head = `<div class="head" style="--c:${c}"><div class="ic">${secIcon(s)}</div><div><h1>${esc(s.ar)}</h1><div class="sm">${esc(s.en || '')} · ${s.subs.length} مادة</div></div></div>`;
  if (!s.subs.length) {
    app.innerHTML = crumb + head
      + `<div class="emptybox"><div class="ebic">${FOLDER_ICO}</div><h2>لسه مفيش مواد في القسم ده</h2><p>${esc(s.ar)} في ${semAr(sem)} هيظهر هنا أول ما المواد تتنزل.</p><a class="btn" href="#/">ارجع لصفحة الترم الأول</a></div>`;
    bindCommon();
    return;
  }
  app.innerHTML = crumb + head
    + `<div class="grid subs">${s.subs.map(sub => {
    const n = files.filter(f => f.section === id && f.subject === sub.id).length;
    return `<a class="sec sub" href="${secHref(sem, id)}/${sub.id}" style="--c:${c}"><h2>${esc(sub.ar)}</h2><div class="n">${n} ملف</div></a>`;
  }).join('')}</div>`;
}

function subjectView(id, subId, sem) {
  sem = sem === 's2' ? 's2' : 's1';
  const s = secById(id, sem), sub = s && s.subs.find(x => x.id === subId);
  if (!sub) return sectionView(id, sem);
  const c = secColor(s), all = files.filter(f => f.section === id && f.subject === subId);
  const list = all.filter(f => filter === 'all' || f.type === filter);
  app.style.setProperty('--c', c);
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> / <a href="${secHref(sem, id)}">${esc(s.ar)}</a> / ${esc(sub.ar)}</div>
  <div class="head" style="--c:${c}"><div class="ic">${secIcon(s)}</div><div><h1>${esc(sub.ar)}</h1><div class="sm">${esc(s.ar)} · ${all.length} ملف</div></div></div>
  ${subLinksBlock(id, subId)}
  <div class="drop" id="drop" style="--c:${c}"><b>ارفع ملف PDF</b><small>اسحب الملف هنا أو اضغط للاختيار · حتى 50 ميجا</small><input id="pick" type="file" accept="application/pdf" multiple hidden></div>
  <div class="chips">${['all', ...Object.keys(TYPES)].map(t => `<button class="chip ${filter === t ? 'on' : ''}" data-f="${t}">${t === 'all' ? 'الكل' : TYPES[t]}</button>`).join('')}</div>
  <div class="list">${list.map(fileRow).join('') || '<div class="empty">مفيش ملفات في المادة دي لسه</div>'}</div>`;
  const lke = $('#lkedit'); if (lke) lke.onclick = () => openSubLinks(id, subId);
  const d = $('#drop'), p = $('#pick');
  d.onclick = () => p.click(); p.onchange = () => ask([...p.files], id, subId);
  d.ondragover = e => { e.preventDefault(); d.classList.add('over'); };
  d.ondragleave = () => d.classList.remove('over');
  d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); ask([...e.dataTransfer.files], id, subId); };
  bindCommon();
}

function searchView() {
  const r = files.filter(f => f.title.toLowerCase().includes(query) || subName(f.section, f.subject).toLowerCase().includes(query));
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> / نتائج البحث</div>
  <h3>نتائج البحث (${r.length})</h3><div class="list">${r.map(fileRow).join('') || '<div class="empty">مفيش نتائج</div>'}</div>`;
  bindCommon();
}

/* الرفع: الملفات الصغيرة طلب واحد، والكبيرة بتتبعت قطع عشان حد السيرفر الوسيط 1 ميجا */
const CHUNK = 800000;
async function errText(r) {
  const t = await r.text().catch(() => '');
  try { const j = JSON.parse(t); if (j && j.error) return j.error; } catch {}
  if (r.status === 413) return 'الملف كبير على السيرفر';
  if (r.status === 401) return 'كود الرفع غلط';
  return 'فشل الرفع';
}
async function upFile(f, m, onProg) {
  const h = { 'x-section': m.section, 'x-subject': m.subject, 'x-type': m.type, 'x-title': encodeURIComponent(m.title), 'x-code': m.code };
  if (f.size <= CHUNK) {
    const r = await fetch('/api/files', { method: 'POST', headers: h, body: f });
    if (!r.ok) throw new Error(await errText(r));
    return;
  }
  const s = await fetch('/api/upload/start', { method: 'POST', headers: { ...h, 'x-size': String(f.size) } });
  if (!s.ok) throw new Error(await errText(s));
  const { id } = await s.json();
  for (let off = 0; off < f.size; off += CHUNK) {
    const part = f.slice(off, Math.min(off + CHUNK, f.size));
    let ok = false, last = '';
    for (let t = 0; t < 3 && !ok; t++) {
      const r = await fetch('/api/upload/chunk', { method: 'POST', headers: { 'x-id': id, 'x-code': m.code, 'Content-Type': 'application/octet-stream' }, body: part });
      if (r.ok) ok = true; else last = await errText(r);
    }
    if (!ok) throw new Error(last || 'فشل الرفع');
    onProg && onProg(Math.min(off + CHUNK, f.size), f.size);
  }
  const fin = await fetch('/api/upload/finish', { method: 'POST', headers: { 'x-id': id, 'x-code': m.code } });
  if (!fin.ok) throw new Error(await errText(fin));
}

function ask(fs, section, subject) {
  fs = fs.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!fs.length) return toast('PDF بس من فضلك');
  const big = fs.filter(f => f.size > 50 * 1024 * 1024);
  if (big.length) return toast('الحد الأقصى 50 ميجا للملف الواحد');
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box"><h3>رفع ${fs.length} ملف</h3>
  <div class="sm" style="color:var(--muted)">${esc(subName(section, subject))}</div>
  ${fs.length === 1 ? `<label>اسم الملف</label><input id="mt" value="${esc(fs[0].name.replace(/\.pdf$/i, ''))}">` : '<div style="color:var(--muted);margin-top:8px">هتتسمى بأسماء ملفاتها</div>'}
  <label>النوع</label><select id="my">${Object.entries(TYPES).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
  ${meta.needsCode ? '<label>كود الرفع</label><input id="mc" type="password" autocomplete="off">' : ''}
  <div id="mpg" style="display:none;margin-top:14px">
    <div style="height:10px;background:#e3ebef;border-radius:99px;overflow:hidden"><div id="mbar" style="height:100%;width:0%;background:var(--c,#1f9d6b);transition:width .2s"></div></div>
    <div id="mpt" class="sm" style="color:var(--muted);margin-top:6px">0%</div>
  </div>
  <div class="row"><button class="btn pri" id="ok">رفع</button><button class="btn" id="no">إلغاء</button></div></div>`;
  document.body.append(m);
  $('#no').onclick = () => m.remove();
  const btn = $('#ok'), pgr = $('#mpg'), bar = $('#mbar'), ptxt = $('#mpt');
  const showProg = (pct, label) => {
    pct = Math.max(0, Math.min(100, pct));
    pgr.style.display = 'block';
    bar.style.width = pct + '%';
    ptxt.textContent = `${label} · ${Math.round(pct)}%`;
  };
  btn.onclick = async () => {
    const type = $('#my').value, code = $('#mc') ? $('#mc').value : '';
    btn.disabled = true; btn.textContent = 'بيترفع...';
    let bad = '';
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i];
      const title = fs.length === 1 ? ($('#mt').value.trim() || f.name) : f.name.replace(/\.pdf$/i, '');
      const label = fs.length > 1 ? `بيترفع ${i + 1}/${fs.length}` : 'بيترفع';
      showProg(0, label);
      try {
        await upFile(f, { section: section, subject: subject, type: type, title: title, code: code }, (done, total) => showProg(done / total * 100, label));
        showProg(100, label);
      } catch (e) { bad = e.message || 'فشل الرفع'; break; }
    }
    m.remove();
    if (bad) return toast(bad);
    await load(); toast('تم الرفع ✅');
  };
}

/* قايمة الخيارات اللي بتتفتح من زرار التلات نقط في صف الملف. */
function closeFileMenu() {
  const d = document.getElementById('fmenu');
  if (d) d.remove();
  document.querySelectorAll('[data-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
}

/* الملفات اللي بتتعرض دلوقتي بنفس ترتيبها: بنعرف منها مين فوق الملف ومين تحته.
   بترجع null في الأماكن اللي الترتيب فيها مالوش معنى (المفضلة، البحث، الإشعارات)
   عشان خيارين التحريك يختفوا هناك ويفضلوا في صفحة المادة بس. */
function shownList() {
  if (query) return null;
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const sem = parts[0] === 't2' ? 's2' : parts[0] === 's' ? 's1' : '';
  if (!sem || !parts[1] || !parts[2]) return null;
  return files.filter(f => f.section === parts[1] && f.subject === parts[2] && (filter === 'all' || f.type === filter));
}

/* زرار التلات نقط: بيفتح قايمة صغيرة تحت الزرار — تغيير الاسم، وتحريك الملف فوق أو تحت
   جوه مادته، وحذف الملف. التحريك بيظهر في صفحة المادة بس، وأول ملف في القايمة
   «تحريك لأعلى» عنده بتبقى باهتة، وآخر ملف نفس الحكاية مع «تحريك لأسفل».
   القايمة بتتحسب بالبكسل من مكان الزرار عشان تفضل جوه الشاشة على الموبايل والكمبيوتر. */
function fileMenu(id, anchor) {
  const f = files.find(x => x.id === id);
  if (!f) return;
  closeFileMenu();
  const list = shownList();
  const at = list ? list.findIndex(x => x.id === id) : -1;
  const canUp = at > 0;
  const canDown = at >= 0 && at < list.length - 1;
  const d = document.createElement('div');
  d.className = 'fmenu'; d.id = 'fmenu'; d.setAttribute('role', 'menu');
  d.innerHTML = `<button type="button" role="menuitem" data-act="ren">تغيير الاسم</button>`
    + (at >= 0 ? `<div class="fsep" role="separator"></div>`
      + `<button type="button" role="menuitem" data-act="up"${canUp ? '' : ' disabled'}>${ICO.up}<span>تحريك لأعلى</span></button>`
      + `<button type="button" role="menuitem" data-act="down"${canDown ? '' : ' disabled'}>${ICO.down}<span>تحريك لأسفل</span></button>` : '')
    + `<button type="button" role="menuitem" data-act="del" class="del">حذف الملف</button>`;
  document.body.append(d);
  const r = anchor.getBoundingClientRect();
  const w = d.offsetWidth, h = d.offsetHeight;
  const left = Math.min(Math.max(8, r.left), Math.max(8, innerWidth - w - 8));
  let top = r.bottom + 8;
  if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 8);
  d.style.left = left + 'px'; d.style.top = top + 'px';
  anchor.setAttribute('aria-expanded', 'true');
  const shut = () => {
    d.remove();
    anchor.setAttribute('aria-expanded', 'false');
    removeEventListener('keydown', onKey);
    removeEventListener('scroll', shut, true);
    removeEventListener('resize', shut);
    document.removeEventListener('click', onDoc, true);
  };
  const onKey = e => { if (e.key === 'Escape') shut(); };
  const onDoc = e => { if (!d.contains(e.target) && !anchor.contains(e.target)) shut(); };
  addEventListener('keydown', onKey);
  addEventListener('scroll', shut, true);
  addEventListener('resize', shut);
  setTimeout(() => document.addEventListener('click', onDoc, true), 0);
  d.querySelector('[data-act="ren"]').onclick = () => { shut(); renameFile(id); };
  const up = d.querySelector('[data-act="up"]'), dn = d.querySelector('[data-act="down"]');
  if (up) up.onclick = () => { if (!canUp) return; shut(); moveFile(id, list[at - 1].id, 'up'); };
  if (dn) dn.onclick = () => { if (!canDown) return; shut(); moveFile(id, list[at + 1].id, 'down'); };
  d.querySelector('[data-act="del"]').onclick = () => { shut(); del(id); };
}

/* تحريك الملف خطوة واحدة: بياخد مكان الملف اللي جنبه في نفس المادة، واللي جنبه
   بينزل مكانه. الترتيب بيتحفظ في فهرس الملفات، فبيفضل زي ما هو بعد أي تحديث
   ولأي حد بيفتح الموقع، والملف الجديد بيرفع لفوق زي ما كان. */
async function moveFile(id, otherId, dir) {
  let code = adminCode;
  if (meta.needsCode && !code) {
    code = await askCode();
    if (!code) return;
  }
  let r = null;
  try {
    r = await fetch('/api/files/' + id + '/move', { method: 'POST', headers: { 'x-code': code || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ with: otherId, dir: dir }) });
  } catch (e) {}
  if (!r || !r.ok) return toast((r && (await r.json().catch(() => ({}))).error) || 'مش قادر أحرّك الملف دلوقتي');
  if (code) adminCode = code;
  await load();
  flashMoved(id);
  toast(dir === 'up' ? 'اتحرك لفوق ✅' : 'اتحرك لتحت ✅');
}

/* كود الرفع لما يبقى لسه مش متسجل في الجلسة: نفس شكل نافذة تغيير الاسم.
   بيتكتب مرة واحدة، وبعد كده التحريك بيروح على طول. */
function askCode() {
  return new Promise(resolve => {
    const m = document.createElement('div'); m.className = 'modal'; m.id = 'mvc';
    m.innerHTML = `<div class="box"><h3>كود الرفع</h3>
    <p class="sm" style="color:var(--muted)">مرة واحدة في الجلسة، وبعد كده الترتيب بيتحرك على طول.</p>
    <label for="mvcI">كود الرفع</label><input id="mvcI" type="password" autocomplete="off">
    <div class="row"><button class="btn pri" id="mvcOk">حفظ</button><button class="btn" id="mvcNo">إلغاء</button></div></div>`;
    document.body.append(m);
    const inp = $('#mvcI');
    if (inp) inp.focus();
    const shut = v => { m.remove(); resolve(v); };
    $('#mvcNo').onclick = () => shut('');
    $('#mvcOk').onclick = () => shut(inp.value.trim());
    inp.onkeydown = e => { if (e.key === 'Enter') shut(inp.value.trim()); if (e.key === 'Escape') shut(''); };
    m.addEventListener('click', e => { if (e.target === m) shut(''); });
  });
}

/* اللمحة اللي بتوري الملف اللي اتحرك مكانه بعد الترتيب. */
function flashMoved(id) {
  const b = document.querySelector('[data-menu="' + id + '"]');
  const row = b && b.closest('.file');
  if (!row) return;
  row.classList.add('moved');
  setTimeout(() => row.classList.remove('moved'), 1900);
}

/* تغيير اسم ملف بعد الرفع: الاسم بس. الملف ولينكه ما بيتحركوش، والاسم الجديد بيظهر
   في الصف وصفحة المادة والبحث واسم التحميل، لأنه كله بيقرا نفس الاسم من فهرس الملفات. */
function renameFile(id) {
  const f = files.find(x => x.id === id);
  if (!f) return;
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'ren';
  m.innerHTML = `<div class="box"><h3>تغيير اسم الملف</h3>
  <p class="sm" style="color:var(--muted)">الاسم بس هو اللي بيتغير. الملف نفسه ولينكه زي ما هما.</p>
  <label>اسم الملف</label><input id="rnt" maxlength="150" value="${esc(f.title)}">
  ${meta.needsCode && !adminCode ? '<label>كود الرفع</label><input id="rnc" type="password" autocomplete="off">' : ''}
  <div class="row"><button class="btn pri" id="rnok">حفظ</button><button class="btn" id="rnno">إلغاء</button></div></div>`;
  document.body.append(m);
  const inp = $('#rnt');
  if (inp) { inp.focus(); inp.select(); }
  const shut = () => m.remove();
  $('#rnno').onclick = shut;
  const go = async () => {
    const title = inp.value.replace(/\s+/g, ' ').trim();
    if (!title) return toast('اكتب اسم الملف');
    if (title === f.title) { shut(); return; }
    const code = $('#rnc') ? $('#rnc').value.trim() : adminCode;
    if (meta.needsCode && !code) return toast('اكتب الكود');
    const btn = $('#rnok'); btn.disabled = true; btn.textContent = 'بيتحفظ...';
    let r = null;
    try {
      r = await fetch('/api/files/' + id + '/rename', { method: 'POST', headers: { 'x-code': code || '', 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title }) });
    } catch (e) {}
    btn.disabled = false; btn.textContent = 'حفظ';
    if (!r || !r.ok) return toast((r && (await r.json().catch(() => ({}))).error) || 'مش قادر أغيّر الاسم دلوقتي');
    const saved = await r.json().catch(() => null);
    if (code) adminCode = code;
    f.title = (saved && saved.title) || title;
    shut();
    render(); toast('اتغير الاسم ✅');
  };
  $('#rnok').onclick = go;
  if (inp) inp.onkeydown = e => { if (e.key === 'Enter') go(); if (e.key === 'Escape') shut(); };
}

async function del(id) {
  if (!confirm('متأكد إنك عايز تحذف الملف ده؟')) return;
  const code = meta.needsCode ? prompt('كود الحذف') : '';
  const r = await fetch('/api/files/' + id, { method: 'DELETE', headers: { 'x-code': code || '' } });
  if (!r.ok) return toast((await r.json().catch(() => ({}))).error || 'مش قادر أحذف');
  await load(); toast('اتحذف');
}


/* ===== المواعيد المهمة · الإعلانات · الروابط ===== */
const BLK_ICONS = {
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M3 11v2a1 1 0 0 0 1 1h3l7 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  install: '<svg viewBox="0 0 24 24"><path d="M12 3v11"/><path d="m8 10 4 4 4-4"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>'
};
const MICO = {
  img: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17.5 5-5 4 4 3-3 4 4"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/></svg>'
};

/* ===== مرفقات الإعلانات: صورة + تسجيل صوتي ===== */
const durTxt = sec => { sec = Math.max(0, Math.round(Number(sec) || 0)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
/* الموجات ثابتة لكل ملف (نفس البذرة = نفس الشكل) */
function waveBars(seed, n) {
  let h = 2166136261 >>> 0;
  const s = String(seed || 'x');
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const out = [];
  for (let i = 0; i < (n || 40); i++) {
    h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
    out.push(26 + (h % 74));
  }
  return out.map(v => '<i style="--h:' + v + '%"></i>').join('');
}
let vAudio = null, vPill = null;
function vPlayIcon(pill, playing) { const b = pill && pill.querySelector('.vplay'); if (b) b.innerHTML = playing ? MICO.pause : MICO.play; }
function vPaint(force) {
  if (!vPill) return;
  const bars = vPill.querySelectorAll('.vwave i');
  if (!bars.length) return;
  const d = vAudio && isFinite(vAudio.duration) ? vAudio.duration : 0;
  const f = force != null ? force : (d ? Math.min(1, vAudio.currentTime / d) : 0);
  const k = Math.round(f * bars.length);
  bars.forEach((b, i) => b.classList.toggle('on', i < k));
}
function vAudioEl() {
  if (vAudio) return vAudio;
  vAudio = new Audio();
  vAudio.preload = 'metadata';
  vAudio.addEventListener('play', () => { if (vPill) { vPill.classList.add('playing'); vPlayIcon(vPill, true); } });
  vAudio.addEventListener('pause', () => { if (vPill) { vPill.classList.remove('playing'); vPlayIcon(vPill, false); } });
  vAudio.addEventListener('timeupdate', () => {
    if (!vPill) return;
    vPaint();
    const el = vPill.querySelector('.vdur');
    if (el && vAudio.currentTime > 0) el.textContent = durTxt(vAudio.currentTime);
  });
  vAudio.addEventListener('loadedmetadata', () => {
    const el = vPill && vPill.querySelector('.vdur');
    if (el && isFinite(vAudio.duration) && vAudio.currentTime < 1) el.textContent = durTxt(vAudio.duration);
  });
  vAudio.addEventListener('ended', () => { if (vPill) { vPill.classList.remove('playing'); vPlayIcon(vPill, false); vPaint(1); } });
  return vAudio;
}
function vToggle(pill) {
  const a = vAudioEl(), src = pill && pill.dataset.vsrc;
  if (!src) return;
  if (vPill === pill && !a.paused) { a.pause(); return; }
  if (vPill && vPill !== pill) { const old = vPill; a.pause(); old.classList.remove('playing'); vPlayIcon(old, false); }
  vPill = pill;
  if (a.dataset.src !== src) { a.dataset.src = src; a.src = src; }
  vPaint(0);
  const d = pill.querySelector('.vdur');
  if (d && pill.dataset.dur && !isFinite(a.duration)) d.textContent = durTxt(pill.dataset.dur);
  a.play().catch(() => { pill.classList.remove('playing'); vPlayIcon(pill, false); });
}
function openZoom(url) {
  let z = document.getElementById('zoom');
  if (!z) {
    z = document.createElement('div'); z.className = 'zoom'; z.id = 'zoom';
    z.innerHTML = '<button class="zx" type="button" aria-label="إغلاق">✕</button><img alt="">';
    document.body.append(z);
    z.addEventListener('click', e => { if (e.target === z || e.target.closest('.zx')) closeZoom(); });
    addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Esc') closeZoom(); });
  }
  z.querySelector('img').src = url;
  z.classList.add('on');
  document.body.classList.add('zoom-open');
}
function closeZoom() {
  const z = document.getElementById('zoom');
  if (z) z.classList.remove('on');
  document.body.classList.remove('zoom-open');
}

function parseAt(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(String(s || '').trim());
  if (!m) return NaN;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)).getTime();
}
const dayName = t => new Date(t).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
const clock = t => new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
function leftText(ms) {
  if (ms <= 0) return 'بدأ';
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, mi = Math.floor(ms / 60000) % 60, se = Math.floor(ms / 1000) % 60;
  if (d > 0) return `${d} يوم · ${h} ساعة · ${mi} دقيقة`;
  if (h > 0) return `${h} ساعة · ${mi} دقيقة · ${se} ثانية`;
  return `${mi} دقيقة · ${se} ثانية`;
}
function startCountdown() {
  clearInterval(tick);
  const el = $('#cdnum'); if (!el) return;
  const target = +el.dataset.cd;
  const upd = () => { el.textContent = leftText(target - Date.now()); };
  upd(); tick = setInterval(upd, 1000);
}
function datesBlock() {
  const now = Date.now();
  const up = site.exams.filter(x => parseAt(x.at) > now).sort((a, b) => parseAt(a.at) - parseAt(b.at));
  const past = site.exams.filter(x => parseAt(x.at) <= now).sort((a, b) => parseAt(b.at) - parseAt(a.at));
  const ex = up.concat(past), next = up[0];
  const cd = next ? `<div class="cd"><div class="cdtxt"><div class="cdl">باقي على</div><b>${esc(next.title)}</b><div class="cds">${dayName(parseAt(next.at))}${/T/.test(next.at) ? ' · ' + clock(parseAt(next.at)) : ''}</div></div><div id="cdnum" class="cdnum" data-cd="${parseAt(next.at)}"></div></div>` : '';
  const rows = ex.map(x => {
    const t = parseAt(x.at), past = t <= now, dd = Math.ceil((t - now) / 86400000);
    return `<div class="drow${past ? ' past' : ''}"><div class="dt"><b>${esc(x.title)}</b>${x.place ? `<small>${esc(x.place)}</small>` : ''}</div><div class="dd">${dayName(t)}${/T/.test(x.at) ? ' · ' + clock(t) : ''}</div><div class="dn">${past ? 'انتهى' : dd <= 0 ? 'النهاردة' : 'باقي ' + dd + ' يوم'}</div></div>`;
  }).join('');
  return `<section class="blk"><div class="bh"><span class="bi">${BLK_ICONS.cal}</span><h3>جداول الامتحانات والمواعيد المهمة</h3></div>${cd}${rows ? `<div class="dates">${rows}</div>` : '<div class="empty sm">لسه مفيش مواعيد مضافة</div>'}</section>`;
}
function annBlock() {
  const list = site.announcements.map(a => {
    const img = a.image ? `<button class="aimg" type="button" data-zoom="${esc(a.image)}" aria-label="تكبير الصورة"><img src="${esc(a.image)}" alt="" loading="lazy" decoding="async"></button>` : '';
    const vo = a.voice ? `<div class="avoice" data-vsrc="${esc(a.voice)}" data-dur="${a.vdur || 0}"><button class="vplay" type="button" data-vplay="1" aria-label="تشغيل التسجيل">${MICO.play}</button><span class="vwave" aria-hidden="true">${waveBars(a.voice)}</span><span class="vdur">${a.vdur ? durTxt(a.vdur) : '0:00'}</span></div>` : '';
    const meta = (a.at || a.link) ? `<div class="am">${esc(a.at || '')}${a.link ? ` <a href="${esc(a.link)}" target="_blank" rel="noopener">التفاصيل ↗</a>` : ''}</div>` : '';
    return `<div class="ann"><div class="atx">${esc(a.text)}</div>${img}${vo}${meta}</div>`;
  }).join('');
  return `<section class="blk"><div class="bh"><span class="bi">${BLK_ICONS.bell}</span><h3>إعلانات مهمة</h3></div>${list ? `<div class="anns">${list}</div>` : '<div class="empty sm">لسه مفيش إعلانات</div>'}</section>`;
}
/* روابط المادة: نفس كارت الروابط بتاع الرئيسية، تحت هيدر المادة وفوق الملفات */
function subLinksBlock(sec, sub) {
  const list = (site.subLinks || {})[sec + '/' + sub] || [];
  const cards = list.map(l => `<a class="lk" href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(l.title)}</b><small>${esc(hostOf(l.url))} \u2197</small></a>`).join('');
  return `<section class="blk" id="sublinks"><div class="bh"><span class="bi">${BLK_ICONS.link}</span><h3>روابط المادة</h3><span class="bcount">${list.length} روابط</span><button class="btn ib bedit" id="lkedit" type="button" title="تعديل الروابط">${BLK_ICONS.pencil}</button></div>${cards ? `<div class="lks">${cards}</div>` : '<div class="empty sm">لسه مفيش روابط للمادة دي</div>'}</section>`;
}

function linksBlock() {
  const list = site.links.map(l => `<a class="lk" href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(l.title)}</b><small>${esc(l.note || hostOf(l.url))}</small></a>`).join('');
  return `<section class="blk"><div class="bh"><span class="bi">${BLK_ICONS.link}</span><h3>روابط مهمة</h3></div>${list ? `<div class="lks">${list}</div>` : '<div class="empty sm">لسه مفيش روابط مضافة</div>'}</section>`;
}

function openAdmin() {
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'admin';
  m.innerHTML = `<div class="box"><h3>إدارة المحتوى</h3><p class="sm" style="color:var(--muted)">المواعيد والإعلانات والروابط بتتعدل من هنا. اكتب كود الرفع.</p>
  <label>الكود</label><input id="ak" type="password" autocomplete="off">
  <div class="row"><button class="btn pri" id="aok">دخول</button><button class="btn" id="ano">إلغاء</button></div></div>`;
  document.body.append(m);
  $('#ano').onclick = () => m.remove();
  const go = async () => {
    adminCode = $('#ak').value.trim();
    if (!adminCode) return toast('اكتب الكود');
    const r = await fetch('/api/site', { method: 'POST', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(site) });
    if (!r.ok) return toast((await r.json().catch(() => ({}))).error || 'الكود غلط');
    m.remove(); draft = JSON.parse(JSON.stringify(site)); editorModal();
  };
  $('#aok').onclick = go;
  $('#ak').onkeydown = e => { if (e.key === 'Enter') go(); };
}

/* خانة مرفق واحدة جوه الإعلان: فاضية (زرار اختيار) أو مليانة (معاينة + تغيير + شيل) */
function mediaSlot(a, i, kind) {
  const val = kind === 'image' ? a.image : a.voice;
  if (!val) {
    const isImg = kind === 'image';
    return `<div class="mslot" data-slot="${kind}-${i}"><button class="madd" type="button" data-pick="${kind}" data-i="${i}">`
      + `<span class="mic">${isImg ? MICO.img : MICO.mic}</span>`
      + `<span>${isImg ? 'اختيار صورة' : 'ارفع صوت'}<small>${isImg ? 'JPG أو PNG · لحد 5 ميجا' : 'MP3 أو M4A · لحد 2 ميجا'}</small></span></button></div>`;
  }
  if (kind === 'image') {
    return `<div class="mslot has" data-slot="image-${i}"><img class="mthumb" src="${esc(val)}" alt="">`
      + `<span class="mmeta"><b>الصورة</b><small dir="ltr" data-dim="${i}" data-size="${a.isize ? size(a.isize) : ''}">${a.isize ? size(a.isize) : ''}</small></span>`
      + `<button class="btn mbtn" type="button" data-pick="image" data-i="${i}">تغيير</button>`
      + `<button class="btn mbtn del" type="button" data-drop="image" data-i="${i}" aria-label="شيل الصورة">✕ شيل</button></div>`;
  }
  return `<div class="mslot has v" data-slot="voice-${i}"><button class="vplay sm" type="button" data-vprev="${esc(val)}" aria-label="تشغيل التسجيل">${MICO.play}</button>`
    + `<span class="vwave sm" aria-hidden="true">${waveBars(val, 16)}</span><span class="vdur">${a.vdur ? durTxt(a.vdur) : ''}</span>`
    + `<button class="btn mbtn" type="button" data-pick="voice" data-i="${i}">تغيير</button>`
    + `<button class="btn mbtn del" type="button" data-drop="voice" data-i="${i}" aria-label="شيل التسجيل">✕ شيل</button></div>`;
}

/* اختيار ملف المرفق، قياس مدة الصوت، والرفع على أجزاء */
let mediaInput = null, prevAudio = null, edDraw = null;
function pickMedia(i, kind) {
  if (!mediaInput) {
    mediaInput = document.createElement('input');
    mediaInput.type = 'file'; mediaInput.hidden = true;
    document.body.append(mediaInput);
  }
  mediaInput.accept = kind === 'image' ? 'image/jpeg,image/png,.jpg,.jpeg,.png' : 'audio/mpeg,audio/mp4,.mp3,.m4a';
  mediaInput.value = '';
  mediaInput.onchange = () => { const f = mediaInput.files && mediaInput.files[0]; if (f) addMedia(i, kind, f); };
  mediaInput.click();
}
function audioDur(f) {
  return new Promise(res => {
    let done = false;
    const a = new Audio(), url = URL.createObjectURL(f);
    const fin = v => { if (done) return; done = true; try { URL.revokeObjectURL(url); } catch (e) {} res(v); };
    a.preload = 'metadata';
    a.onloadedmetadata = () => fin(isFinite(a.duration) ? Math.round(a.duration) : 0);
    a.onerror = () => fin(0);
    setTimeout(() => fin(0), 5000);
    a.src = url;
  });
}
function previewVoice(url) {
  if (!prevAudio) prevAudio = new Audio();
  if (prevAudio.dataset.src === url && !prevAudio.paused) { prevAudio.pause(); return; }
  prevAudio.dataset.src = url; prevAudio.src = url;
  prevAudio.play().catch(() => toast('مش قادر أشغل التسجيل'));
}
async function upMedia(f, kind, dur, onProg) {
  const s = await fetch('/api/media/start', { method: 'POST', headers: { 'x-code': adminCode, 'x-kind': kind, 'x-size': String(f.size), 'x-dur': String(dur || 0) } });
  if (!s.ok) throw new Error(await errText(s));
  const { id } = await s.json();
  for (let off = 0; off < f.size; off += CHUNK) {
    const part = f.slice(off, Math.min(off + CHUNK, f.size));
    let ok = false, last = '';
    for (let t = 0; t < 3 && !ok; t++) {
      const r = await fetch('/api/media/chunk', { method: 'POST', headers: { 'x-id': id, 'x-code': adminCode, 'Content-Type': 'application/octet-stream' }, body: part });
      if (r.ok) ok = true; else last = await errText(r);
    }
    if (!ok) throw new Error(last || 'فشل الرفع');
    onProg && onProg(Math.min(off + CHUNK, f.size) / f.size);
  }
  const fin = await fetch('/api/media/finish', { method: 'POST', headers: { 'x-id': id, 'x-code': adminCode } });
  if (!fin.ok) throw new Error(await errText(fin));
  return fin.json();
}
async function addMedia(i, kind, f) {
  const a = draft.announcements[i];
  if (!a) return;
  const isImg = kind === 'image';
  const okType = isImg ? (/^image\/(jpeg|png)$/i.test(f.type) || /\.(jpe?g|png)$/i.test(f.name))
                       : (/^audio\/(mpeg|mp4|x-m4a|m4a)$/i.test(f.type) || /\.(mp3|m4a)$/i.test(f.name));
  if (!okType) return toast(isImg ? 'الصورة لازم تكون JPG أو PNG' : 'التسجيل لازم يكون MP3 أو M4A');
  if (isImg && f.size > 5 * 1024 * 1024) return toast('الصورة أكبر من 5 ميجا');
  if (!isImg && f.size > 2 * 1024 * 1024) return toast('التسجيل أكبر من 2 ميجا');
  const slot = document.querySelector('#ed [data-slot="' + kind + '-' + i + '"]');
  const paint = p => { if (slot) slot.innerHTML = '<span class="mprog">بيترفع… ' + Math.round(p * 100) + '%</span>'; };
  paint(0);
  try {
    const dur = isImg ? 0 : await audioDur(f);
    const r = await upMedia(f, kind, dur, paint);
    if (isImg) { a.image = r.url; a.isize = r.size; }
    else { a.voice = r.url; a.vdur = r.dur || dur || 0; }
  } catch (e) { toast(e.message || 'فشل الرفع'); }
  if (edDraw) edDraw();
}

function editorHTML() {
  const ex = draft.exams.map((x, i) => `<div class="erow"><input data-k="exams" data-i="${i}" data-f="title" value="${esc(x.title)}" placeholder="اسم المادة أو الموعد"><input data-k="exams" data-i="${i}" data-f="at" type="datetime-local" value="${esc(x.at)}"><input data-k="exams" data-i="${i}" data-f="place" value="${esc(x.place || '')}" placeholder="المكان (اختياري)"><button class="x" data-rm="exams" data-i="${i}" title="حذف">✕</button></div>`).join('');
  const an = draft.announcements.map((a, i) => `<div class="erow"><textarea data-k="announcements" data-i="${i}" data-f="text" rows="2" placeholder="نص الإعلان">${esc(a.text)}</textarea><input data-k="announcements" data-i="${i}" data-f="at" value="${esc(a.at || '')}" placeholder="التاريخ (اختياري)"><input data-k="announcements" data-i="${i}" data-f="link" value="${esc(a.link || '')}" placeholder="رابط (اختياري)" dir="ltr"><button class="x" data-rm="announcements" data-i="${i}" title="حذف">✕</button><div class="amed">${mediaSlot(a, i, 'image')}${mediaSlot(a, i, 'voice')}</div></div>`).join('');
  const lk = draft.links.map((l, i) => `<div class="erow"><input data-k="links" data-i="${i}" data-f="title" value="${esc(l.title)}" placeholder="اسم الرابط"><input data-k="links" data-i="${i}" data-f="url" value="${esc(l.url)}" placeholder="https://..." dir="ltr"><input data-k="links" data-i="${i}" data-f="note" value="${esc(l.note || '')}" placeholder="وصف قصير (اختياري)"><button class="x" data-rm="links" data-i="${i}" title="حذف">✕</button></div>`).join('');
  return `<div class="eg"><h4>المواعيد والامتحانات</h4>${ex}<button class="btn add" data-add="exams">+ موعد</button></div>
  <div class="eg"><h4>الإعلانات</h4>${an}<button class="btn add" data-add="announcements">+ إعلان</button></div>
  <div class="eg"><h4>الروابط</h4>${lk}<button class="btn add" data-add="links">+ رابط</button></div>`;
}

function bindEd(draw) {
  document.querySelectorAll('#ed [data-k]').forEach(el => el.oninput = () => { draft[el.dataset.k][+el.dataset.i][el.dataset.f] = el.value; });
  document.querySelectorAll('#ed [data-rm]').forEach(b => b.onclick = () => { draft[b.dataset.rm].splice(+b.dataset.i, 1); draw(); });
  document.querySelectorAll('#ed [data-pick]').forEach(b => b.onclick = () => pickMedia(+b.dataset.i, b.dataset.pick));
  document.querySelectorAll('#ed [data-drop]').forEach(b => b.onclick = () => {
    const a = draft.announcements[+b.dataset.i]; if (!a) return;
    if (b.dataset.drop === 'image') { delete a.image; delete a.isize; } else { delete a.voice; delete a.vdur; }
    draw();
  });
  document.querySelectorAll('#ed [data-vprev]').forEach(b => b.onclick = () => previewVoice(b.dataset.vprev));
  document.querySelectorAll('#ed .mthumb').forEach(im => {
    const dim = im.parentNode.querySelector('[data-dim]');
    const upd = () => { if (dim && im.naturalWidth) dim.textContent = im.naturalWidth + '×' + im.naturalHeight + (dim.dataset.size ? ' · ' + dim.dataset.size : ''); };
    if (im.complete && im.naturalWidth) upd(); else im.onload = upd;
  });
  document.querySelectorAll('#ed [data-add]').forEach(b => b.onclick = () => {
    const k = b.dataset.add;
    draft[k].push(k === 'exams' ? { title: '', at: '', place: '' } : k === 'announcements' ? { text: '', at: '', link: '' } : { title: '', url: '', note: '' });
    draw();
  });
}

/* ===== نافذة إدارة المحتوى: تاب الإعدادات زي ما هو، وتاب إحصائيات الزيارات ===== */
let statsRange = '7', statsDay = '', statsPrefetched = null;

/* ===== تاب المواد: إضافة وتعديل وحذف مواد كل قسم في الترمين =====
   كل عملية بتتحفظ لوحدها على طول، ومفيش زرار حفظ للنافذة. الكود بيتولد من الاسم
   ويفضل قابل للتعديل، وبيبان في لينك المادة. */
const PENCIL_ICO = '<svg viewBox="0 0 24 24"><path d="M4 20h4L18.6 9.4a2.6 2.6 0 0 0-3.7-3.7L4.3 16.3 4 20z"/><path d="M13.6 6.4 17.6 10.4"/></svg>';
const TRASH_ICO = '<svg viewBox="0 0 24 24"><path d="M4 7h16M9.5 7V4.6h5V7M6.6 7l.8 12.1a1.9 1.9 0 0 0 1.9 1.8h5.4a1.9 1.9 0 0 0 1.9-1.8L17.4 7"/><path d="M10.4 11.2v6M13.6 11.2v6"/></svg>';
let subSem = 's1', subSec = '', subRows = null, subTot = { subs: 0, files: 0 }, subForm = null, subBusy = false;

/* حروف عربي → لاتيني عشان كود المادة يتولد من الاسم */
const AR2LAT = { 'ا': 'a', 'أ': 'a', 'إ': 'a', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'a', 'ء': '', 'ئ': 'y', 'ؤ': 'w', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
function slugOf(name) {
  let out = '';
  for (const ch of String(name || '').toLowerCase()) {
    if (/[a-z0-9]/.test(ch)) out += ch;
    else if (AR2LAT[ch] !== undefined) out += AR2LAT[ch];
    else out += '-';
  }
  return out.replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}
function freeCode(base) {
  const used = new Set((subRows || []).map(r => r.id));
  if (subForm && subForm.mode === 'edit') used.delete(subForm.id);
  const b = base || 'mada';
  let code = b, i = 2;
  while (used.has(code)) code = b.slice(0, 36) + '-' + i++;
  return code;
}
function subRowHTML(r) {
  const acts = r.hidden
    ? `<button class="sbbtn sbrestore" type="button" data-sbrestore="${esc(r.id)}" title="استرجاع المادة">استرجاع</button>`
    : `<button class="sbbtn" type="button" data-sbedit="${esc(r.id)}" title="تعديل المادة" aria-label="تعديل ${esc(r.ar)}">${PENCIL_ICO}</button>`
      + `<button class="sbbtn sbdel" type="button" data-sbdel="${esc(r.id)}" title="حذف المادة" aria-label="حذف ${esc(r.ar)}">${TRASH_ICO}</button>`;
  return `<div class="sbrow${r.hidden ? ' off' : ''}"><div class="sbinfo"><b>${esc(r.ar)}</b><small>${r.hidden ? 'متشالة من الموقع' : r.files + ' ملف'}</small></div><div class="sbacts">${acts}</div></div>`;
}
function subFormHTML() {
  const f = subForm, edit = f.mode === 'edit', sec = secById(subSec, subSem);
  const locked = edit && (f.base || f.files > 0);
  return `<div class="sbform">
    <h4>${edit ? 'تعديل المادة' : 'مادة جديدة'}</h4>
    <label for="sbname">اسم المادة</label>
    <input id="sbname" value="${esc(f.ar)}" autocomplete="off" placeholder="مثال: تشريح النبات">
    <label for="sbcode">الكود</label>
    <input id="sbcode" value="${esc(f.code)}" dir="ltr" autocomplete="off" spellcheck="false"${locked ? ' disabled' : ''}>
    <p class="sbhint">${locked
      ? (f.base ? 'دي مادة أصلية، كودها ثابت عشان اللينكات القديمة تفضل شغالة.' : 'المادة فيها ملفات، فكودها ثابت عشان ملفاتها ولينكاتها.')
      : 'الكود ده اللي بيبان في لينك المادة، الحروف وحدها صغيرة وأرقام، من غير مسافات.'}</p>
    <p class="sbwhere">${edit ? 'في' : 'هتتضاف في'}: <b>${semAr(subSem)} · ${esc(sec ? sec.ar : '')}</b></p>
    <div class="sbbtns"><button class="btn pri" type="button" id="sbsave">${subBusy ? 'بيتحفظ…' : 'يحفظ'}</button><button class="btn" type="button" id="sbcancel">إلغاء</button></div>
  </div>`;
}
function subsHTML() {
  const secs = secList(subSem);
  if (!subSec || !secs.some(s => s.id === subSec)) subSec = (secs[0] || {}).id;
  if (!subRows) return '<div class="stload">بيتحمّل…</div>';
  const rows = subRows;
  const tail = subForm ? subFormHTML()
    : (rows.length ? '' : `<div class="sbempty"><b>لسه مفيش مواد في القسم ده في ${semAr(subSem)}</b><span>أول ما تضيف مادة، هتبان هنا للطلبة على طول.</span></div>`)
      + `<button class="btn add sbsadd" type="button" id="sbadd">+ مادة جديدة</button>`;
  return `<div class="sbhead">
      <div class="semsw" role="group" aria-label="اختار الترم">${[['s1', 'الترم الأول'], ['s2', 'الترم الثاني']].map(([id, t]) =>
        `<button class="semsw-seg${subSem === id ? ' on' : ''}" type="button" data-subsem="${id}" aria-pressed="${subSem === id}">${t}</button>`).join('')}</div>
      <select id="subsec" class="sbsec" aria-label="اختار القسم">${secs.map(s => `<option value="${s.id}"${s.id === subSec ? ' selected' : ''}>${esc(s.ar)}</option>`).join('')}</select>
    </div>
    <div class="sbsum">المواد <b>${subTot.subs} مادة · ${subTot.files} ملف</b></div>
    <div class="sblist">${rows.map(subRowHTML).join('')}${tail}</div>`;
}
function focusName() {
  const n = $('#sbname');
  if (!n) return;
  try { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } catch (e) {}
}
function paintSubs() {
  const box = $('#asubs'); if (!box) return;
  box.innerHTML = subsHTML();
  if (!subRows) return;
  document.querySelectorAll('#asubs [data-subsem]').forEach(b => b.onclick = () => {
    if (subBusy) return;
    subSem = b.dataset.subsem; subForm = null; subRows = null; paintSubs(); loadSubs();
  });
  const sel = $('#subsec');
  if (sel) sel.onchange = () => { if (subBusy) return; subSec = sel.value; subForm = null; subRows = null; paintSubs(); loadSubs(); };
  const add = $('#sbadd');
  if (add) add.onclick = () => { subForm = { mode: 'add', ar: '', code: '', touched: false }; paintSubs(); focusName(); };
  document.querySelectorAll('#asubs [data-sbedit]').forEach(b => b.onclick = () => {
    const r = (subRows || []).find(x => x.id === b.dataset.sbedit); if (!r) return;
    subForm = { mode: 'edit', id: r.id, ar: r.ar, code: r.id, base: r.base, files: r.files, touched: true };
    paintSubs(); focusName();
  });
  document.querySelectorAll('#asubs [data-sbdel]').forEach(b => b.onclick = () => askDelSub(b.dataset.sbdel));
  document.querySelectorAll('#asubs [data-sbrestore]').forEach(b => b.onclick = () => postSub({ op: 'restore', id: b.dataset.sbrestore }));
  const name = $('#sbname'), code = $('#sbcode'), save = $('#sbsave'), cx = $('#sbcancel');
  if (name) name.oninput = () => {
    subForm.ar = name.value;
    if (subForm.mode === 'add' && !subForm.touched) {
      subForm.code = freeCode(slugOf(name.value));
      if (code) code.value = subForm.code;
    }
  };
  if (code) code.oninput = () => {
    subForm.touched = true;
    const v = code.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-');
    subForm.code = v;
    if (code.value !== v) code.value = v;
  };
  if (cx) cx.onclick = () => { if (subBusy) return; subForm = null; paintSubs(); };
  if (save) save.onclick = () => {
    if (subBusy) return;
    const nm = (subForm.ar || '').trim();
    if (!nm) return toast('اكتب اسم المادة');
    const cd = (subForm.code || '').trim();
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(cd)) return toast('الكود لازم حروف إنجليزي صغيرة وأرقام وشرطات');
    postSub({ op: subForm.mode === 'add' ? 'add' : 'edit', id: subForm.mode === 'edit' ? subForm.id : cd, ar: nm, newId: cd });
  };
}
function askDelSub(id) {
  const r = (subRows || []).find(x => x.id === id);
  if (!r) return;
  if (r.files > 0) return toast('المادة فيها ' + r.files + ' ملف. انقل الملفات أو امسحها الأول، وبعدها امسح المادة.');
  if (!confirm('نمسح «' + r.ar + '»؟ المادة هتتشال من الموقع على طول.')) return;
  postSub({ op: 'del', id: id });
}
async function loadSubs() {
  const box = $('#asubs'); if (!box) return;
  if (!subSec || !secList(subSem).some(s => s.id === subSec)) subSec = (secList(subSem)[0] || {}).id;
  subRows = null; paintSubs();
  let d = null;
  try {
    const r = await fetch('/api/subs?sem=' + subSem + '&section=' + encodeURIComponent(subSec), { headers: { 'x-code': adminCode }, cache: 'no-store' });
    if (r.ok) d = await r.json();
  } catch (e) {}
  if (!box.isConnected) return;
  if (!d) { subRows = []; subTot = { subs: 0, files: 0 }; box.innerHTML = '<div class="empty sm">مش قادر أجيب المواد دلوقتي. جرّب تاني.</div>'; return; }
  subRows = d.rows || []; subTot = d.total || { subs: 0, files: 0 };
  paintSubs();
}
async function postSub(body) {
  if (subBusy) return;
  subBusy = true;
  const save = $('#sbsave'); if (save) { save.disabled = true; save.textContent = 'بيتحفظ…'; }
  let r = null, d = null;
  try {
    r = await fetch('/api/subs', { method: 'POST', cache: 'no-store', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ sem: subSem, section: subSec }, body)) });
    d = await r.json().catch(() => null);
  } catch (e) {}
  subBusy = false;
  if (!r || !r.ok) {
    if (save) { save.disabled = false; save.textContent = 'يحفظ'; }
    toast((d && d.error) || 'مش قادر أحفظ دلوقتي');
    return;
  }
  subRows = d.rows || []; subTot = d.total || { subs: 0, files: 0 };
  subForm = null;
  paintSubs();
  toast((d.message || 'اتحفظ') + ' ✅');
  /* الأقسام في الصفحة تتحدث من غير ما النافذة تقفل */
  try {
    const s2 = await fetch('/api/site', { cache: 'no-store' }).then(x => x.json());
    if (s2 && !Array.isArray(s2)) {
      site = pickSite(s2);
      if (Array.isArray(s2.sections)) meta.sections = s2.sections;
      if (Array.isArray(s2.sections2)) meta.sections2 = s2.sections2;
    }
  } catch (e) {}
}

/* ===== تاب الكارت اليومي في إدارة المحتوى ===== */
const DL_TYPES = ['حديث', 'معلومة', 'نصيحة'];
let dlForm = null, dlBusy = false, dlLibBusy = false;
const dlPlus = n => { const d = new Date(Date.parse(cairoToday() + 'T00:00:00Z') + n * 86400000); return d.toISOString().slice(0, 10); };
const dlFind = date => (draft.daily || []).find(d => d && d.date === date);
const dlLib = () => (Array.isArray(draft.cards) && draft.cards.length) ? draft.cards : CARDS.map(c => ({ t: c.t, h: c.h, b: (c.b || []).slice(), s: c.s || '' }));
function dlCardHTML(c, i) {
  return '<div class="dlcard" data-li="' + i + '">'
    + '<div class="dlchead"><span class="dlnum">' + ar(i + 1) + '</span>'
    + '<span class="dlctype">' + esc(c.t || '') + '</span>'
    + '<span class="dlcbtns"><button type="button" class="dlmv" data-mv="up" data-i="' + i + '" aria-label="طلّع فوق">&#9650;</button>'
    + '<button type="button" class="dlmv" data-mv="dn" data-i="' + i + '" aria-label="نزّل تحت">&#9660;</button>'
    + '<button type="button" class="dlmv del" data-rm="' + i + '" aria-label="احذف الكارت">&#10005;</button></span></div>'
    + '<input class="dlct" data-f="h" data-i="' + i + '" value="' + esc(c.h || '') + '" placeholder="العنوان" autocomplete="off">'
    + '<textarea class="dlcb" data-f="b" data-i="' + i + '" rows="2" placeholder="النص، وكل سطر لوحده">' + esc((c.b || []).join('\n')) + '</textarea>'
    + '<input class="dlcs" data-f="s" data-i="' + i + '" value="' + esc(c.s || '') + '" placeholder="المصدر (اختياري)" autocomplete="off">'
    + '<div class="dlchips">' + DL_TYPES.map(x => '<button type="button" class="dlchip' + (c.t === x ? ' on' : '') + '" data-lt="' + i + '" data-v="' + x + '">' + x + '</button>').join('') + '</div></div>';
}
function dlHTML() {
  const t = cairoToday(), lib = dlLib();
  if (!dlForm) dlForm = { date: t, type: 'حديث', title: '', body: '', source: '' };
  const f = dlForm;
  const rows = Array.from({ length: 14 }, (_, i) => dlPlus(i)).map(d => {
    const own = dlFind(d), lib0 = cardForDate(d);
    const when = d === t ? 'النهاردة' : new Date(d + 'T12:00:00Z').toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short' });
    return '<div class="dlrow' + (own ? ' has' : '') + '" data-dl="' + d + '"><span class="dlwhen">' + esc(when) + '</span>'
      + '<small>' + (own ? 'مكتوب: ' + esc(own.title || '') : 'من المكتبة: ' + esc(lib0.h || '')) + '</small>'
      + '<b>' + (own ? 'مكتوب' : 'فاضي') + '</b></div>';
  }).join('');
  return '<div class="dlnote">المكتبة فيها ' + ar(lib.length) + ' كارت، والترتيب اللي تحت هو اللي بيتقدّم يوم بيوم: كارت واحد كل يوم، من الأول لآخر واحد وبعدين يرجع للأول. أي يوم ليه كارت مكتوب لوحده بيكسب على المكتبة.</div>'
    + '<div class="eg"><h4>مكتبة الكروت · الترتيب</h4><div class="dllib">' + lib.map(dlCardHTML).join('') + '</div>'
    + '<div class="sbbtns"><button class="btn pri" type="button" id="dlLibSave">' + (dlLibBusy ? 'بيتحفظ…' : 'حفظ المكتبة') + '</button>'
    + '<button class="btn" type="button" id="dlAdd">+ كارت جديد</button></div></div>'
    + '<div class="eg"><h4>كارت يوم معيّن</h4>'
    + '<label for="dlDate">التاريخ</label><input id="dlDate" type="date" value="' + esc(f.date) + '" dir="ltr">'
    + '<div class="dlchips">' + DL_TYPES.map(x => '<button type="button" class="dlchip' + (f.type === x ? ' on' : '') + '" data-dlt="' + x + '">' + x + '</button>').join('') + '</div>'
    + '<label for="dlTitle">العنوان</label><input id="dlTitle" value="' + esc(f.title) + '" placeholder="سطر قصير" autocomplete="off">'
    + '<label for="dlBody">النص</label><textarea id="dlBody" rows="4" placeholder="النص، وكل سطر لوحده">' + esc(f.body) + '</textarea>'
    + '<label for="dlSource">المصدر (اختياري)</label><input id="dlSource" value="' + esc(f.source) + '" placeholder="رواه البخاري ومسلم" autocomplete="off">'
    + '<div class="sbbtns"><button class="btn pri" type="button" id="dlSave">' + (dlBusy ? 'بيتحفظ…' : 'حفظ كارت اليوم') + '</button>'
    + '<button class="btn" type="button" id="dlNew">كارت جديد</button></div></div>'
    + '<div class="eg"><h4>الأيام الجاية · ١٤ يوم</h4><div class="dllist">' + rows + '</div></div>';
}
function paintDaily() {
  const box = $('#adaily'); if (!box) return;
  if (!Array.isArray(draft.cards) || !draft.cards.length) draft.cards = dlLib();
  box.innerHTML = dlHTML();
  const g = id => $('#' + id);
  const grab = () => { dlForm.title = g('dlTitle').value; dlForm.body = g('dlBody').value; dlForm.source = g('dlSource').value; };
  g('dlDate').onchange = e => { grab(); dlForm.date = e.target.value; const own = dlFind(dlForm.date); if (own) dlForm = { date: own.date, type: own.type || 'معلومة', title: own.title || '', body: own.body || '', source: own.source || '' }; paintDaily(); };
  document.querySelectorAll('#adaily [data-dlt]').forEach(b => b.onclick = () => { grab(); dlForm.type = b.dataset.dlt; paintDaily(); });
  g('dlTitle').oninput = () => { dlForm.title = g('dlTitle').value; };
  g('dlBody').oninput = () => { dlForm.body = g('dlBody').value; };
  g('dlSource').oninput = () => { dlForm.source = g('dlSource').value; };
  g('dlSave').onclick = dlSave;
  g('dlNew').onclick = () => { dlForm = { date: dlPlus(1), type: 'حديث', title: '', body: '', source: '' }; paintDaily(); };
  document.querySelectorAll('#adaily [data-dl]').forEach(r => r.onclick = () => {
    const d = r.dataset.dl, own = dlFind(d);
    dlForm = own ? { date: own.date, type: own.type || 'معلومة', title: own.title || '', body: own.body || '', source: own.source || '' }
                 : { date: d, type: 'حديث', title: '', body: '', source: '' };
    paintDaily();
  });
  /* المكتبة: تعديل في المكان، ترتيب، حذف، إضافة */
  document.querySelectorAll('#adaily [data-f]').forEach(el => el.oninput = () => {
    const i = +el.dataset.i, c = draft.cards[i]; if (!c) return;
    if (el.dataset.f === 'b') c.b = el.value.split('\n').map(x => x.replace(/\s+$/, '')); else c[el.dataset.f] = el.value;
  });
  document.querySelectorAll('#adaily [data-lt]').forEach(b => b.onclick = () => { const c = draft.cards[+b.dataset.lt]; if (c) { c.t = b.dataset.v; paintDaily(); } });
  document.querySelectorAll('#adaily [data-mv]').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, lib = draft.cards, j = b.dataset.mv === 'up' ? i - 1 : i + 1;
    if (j < 0 || j >= lib.length) return;
    const x = lib[i]; lib[i] = lib[j]; lib[j] = x; paintDaily();
  });
  document.querySelectorAll('#adaily [data-rm]').forEach(b => b.onclick = () => {
    if (!confirm('تحذف الكارت ده من المكتبة؟')) return;
    draft.cards.splice(+b.dataset.rm, 1); paintDaily();
  });
  g('dlAdd').onclick = () => { draft.cards.push({ t: 'معلومة', h: '', b: [''], s: '' }); paintDaily(); const l = document.querySelectorAll('#adaily .dlcard'); if (l.length) l[l.length - 1].scrollIntoView({ block: 'center' }); };
  g('dlLibSave').onclick = dlLibSave;
}
async function dlLibSave() {
  const lib = draft.cards || [];
  draft.cards = lib.map(c => ({ t: c.t || 'معلومة', h: String(c.h || '').trim(), b: (c.b || []).map(x => String(x).trim()).filter(x => x !== ''), s: String(c.s || '').trim() }));
  if (!draft.cards.length) return toast('المكتبة فاضية، ضيف كارت الأول');
  dlLibBusy = true; paintDaily();
  let r = null;
  try { r = await fetch('/api/site', { method: 'POST', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }); } catch (e) {}
  dlLibBusy = false;
  if (!r || !r.ok) { paintDaily(); return toast('مش قادر أحفظ'); }
  const saved = await r.json().catch(() => null);
  if (!saved) { paintDaily(); return toast('اتحفظ بس مفيش رد من السيرفر'); }
  site = pickSite(saved); draft = JSON.parse(JSON.stringify(site));
  const ok = Array.isArray(saved.cards) && saved.cards.length;
  paintDaily();
  toast(ok ? 'اتحفظت المكتبة ✅' : 'اتحفظ، بس السيرفر مش بيرجّع المكتبة — قولّي');
}
async function dlSave() {
  const f = dlForm;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date || '')) return toast('اختار التاريخ');
  if (!String(f.title || '').trim() && !String(f.body || '').trim()) return toast('اكتب عنوان أو نص للكارت');
  const rows = (draft.daily || []).filter(d => d && d.date !== f.date);
  rows.push({ date: f.date, type: f.type, title: String(f.title || '').trim(), body: String(f.body || '').trim(), source: String(f.source || '').trim() });
  rows.sort((a, b) => (a.date < b.date ? -1 : 1));
  draft.daily = rows;
  dlBusy = true; paintDaily();
  let r = null;
  try { r = await fetch('/api/site', { method: 'POST', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(draft) }); } catch (e) {}
  dlBusy = false;
  if (!r || !r.ok) { paintDaily(); return toast((r && (await r.json().catch(() => ({}))).error) || 'مش قادر أحفظ'); }
  const saved = await r.json().catch(() => null);
  if (!saved) { paintDaily(); return toast('اتحفظ بس مفيش رد من السيرفر'); }
  site = pickSite(saved);
  draft = JSON.parse(JSON.stringify(site));
  paintDaily();
  toast(Array.isArray(saved.daily) ? 'اتحفظ ✅' : 'اتحفظ، بس السيرفر مش بيرجّع الكارت، اتأكد');
}

function editorModal() {
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'admin';
  m.innerHTML = `<div class="box wide">
  <div class="ahead">
    <div class="atitle"><h3>إدارة المحتوى</h3><p class="sm" id="asub">المواعيد والإعلانات والروابط</p></div>
    <div class="atabs" role="tablist">
      <button class="atab on" type="button" role="tab" aria-selected="true" data-atab="site">إعدادات الموقع</button>
      <button class="atab" type="button" role="tab" aria-selected="false" data-atab="subs">المواد</button>
      <button class="atab" type="button" role="tab" aria-selected="false" data-atab="sections">الأقسام</button>
      <button class="atab" type="button" role="tab" aria-selected="false" data-atab="stats">إحصائيات الزيارات</button>
      <button class="atab" type="button" role="tab" aria-selected="false" data-atab="daily">الكارت اليومي</button>
    </div>
  </div>
  <div id="ed"></div>
  <div id="asubs" hidden></div>
  <div id="asecs" hidden></div>
  <div id="astats" hidden></div>
  <div id="adaily" hidden></div>
  <div class="row" id="arow"><span class="anote" id="anote" hidden>التغييرات بتتحفظ أول ما تأكد</span><button class="btn pri" id="sv">حفظ</button><button class="btn" id="cx">إغلاق</button></div></div>`;
  document.body.append(m);
  const draw = () => { $('#ed').innerHTML = editorHTML(); bindEd(draw); };
  edDraw = draw;
  draw();
  /* الإغلاق بيحدّث الصفحة اللي ورا النافذة، فأي مادة اتضافت أو اتعدلت بتظهر على طول */
  $('#cx').onclick = () => { m.remove(); load(); };
  $('#sv').onclick = saveSite;
  const paint = name => {
    document.querySelectorAll('#admin [data-atab]').forEach(b => {
      const on = b.dataset.atab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('#asub').textContent = name === 'site' ? 'المواعيد والإعلانات والروابط'
      : name === 'subs' ? 'مواد كل قسم في الترم الأول والثاني'
      : name === 'sections' ? 'أقسام الموقع في الترم الأول والثاني'
      : name === 'daily' ? 'كارت النهاردة اللي بيظهر للطلبة'
      : 'أرقام مجهولة: مفيش أسماء ولا عناوين';
  };
  const tab = name => {
    if (name === 'daily') {
      paint('daily');
      $('#ed').hidden = true; $('#sv').hidden = true; $('#astats').hidden = true; $('#asubs').hidden = true; $('#asecs').hidden = true;
      $('#adaily').hidden = false; $('#anote').hidden = false; $('#arow').classList.add('sbs');
      dlForm = null; paintDaily();
      return;
    }
    /* تاب الإحصائيات بيفتح بكود إدارة المحتوى نفسه، مفيش كود تاني */
    if (name === 'stats') {
      paint('stats');
      $('#ed').hidden = true; $('#sv').hidden = true; $('#astats').hidden = false; $('#adaily').hidden = true;
      $('#asubs').hidden = true; $('#asecs').hidden = true; $('#anote').hidden = true; $('#arow').classList.remove('sbs');
      loadStats();
      return;
    }
    const subs = name === 'subs', secsTab = name === 'sections';
    paint(name);
    $('#ed').hidden = subs || secsTab; $('#sv').hidden = subs || secsTab; $('#astats').hidden = true; $('#adaily').hidden = true;
    $('#asubs').hidden = !subs; $('#asecs').hidden = !secsTab;
    $('#anote').hidden = !(subs || secsTab); $('#arow').classList.toggle('sbs', subs || secsTab);
    if (subs) loadSubs();
    if (secsTab) { secForm = null; secPick = false; paintSecs(); }
  };
  document.querySelectorAll('#admin [data-atab]').forEach(b => b.onclick = () => tab(b.dataset.atab));
}

const num = n => Number(n || 0).toLocaleString('en-US');
const secAr = id => { const s = secById(id); return s ? s.ar : 'قسم'; };
const stTime = iso => { try { return new Date(iso).toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
const stDay = k => { try { return new Date(k + 'T12:00:00').toLocaleDateString('ar-EG', { weekday: 'long' }); } catch (e) { return k; } };
/* اليوم الكامل بالتاريخ، زي «الخميس 17 ديسمبر 2026» */
const stFullDay = k => { try { return new Date(k + 'T12:00:00').toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/،/g, ''); } catch (e) { return k; } };
const CAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>';

async function loadStats() {
  const box = $('#astats'); if (!box) return;
  if (!box.innerHTML) box.innerHTML = '<div class="stload">بيتحمّل…</div>';
  let d = statsPrefetched;
  statsPrefetched = null;
  if (!d) {
    try {
      const q = statsRange === 'day' ? 'range=day&d=' + encodeURIComponent(statsDay) : 'range=' + statsRange;
      const r = await fetch('/api/stats?' + q, { headers: { 'x-code': adminCode }, cache: 'no-store' });
      if (r.ok) d = await r.json();
    } catch (e) {}
  }
  if (!box.isConnected) return;
  if (!d) { box.innerHTML = '<div class="empty sm">مش قادر أجيب الأرقام دلوقتي. جرّب تاني.</div>'; return; }
  box.innerHTML = statsHTML(d);
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { statsRange = b.dataset.r; statsDay = ''; loadStats(); });
  const pick = box.querySelector('#stdaypick');
  if (pick) pick.onchange = () => {
    const v = String(pick.value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    statsRange = 'day'; statsDay = v; loadStats();
  };
  const clr = box.querySelector('[data-dayclear]');
  if (clr) clr.onclick = () => { statsRange = '7'; statsDay = ''; loadStats(); };
}

function statsHTML(d) {
  const t = d.total || { visits: 0, devices: 0, files: 0 };
  const week = d.week || [], secs = d.sections || [], list = d.files || [];
  const isDay = d.range === 'day' && !!d.day;
  const dayKey = isDay ? String(d.day) : '';
  const todayKey = (() => { try { return new Date().toLocaleDateString('en-CA'); } catch (e) { return ''; } })();
  const maxW = Math.max(1, ...week.map(w => w.n));
  const maxS = Math.max(1, ...secs.map(x => x.n));
  const empty = !!d.empty;
  const up = (() => {
    let dt = new Date(d.at);
    if (isNaN(dt)) return '';
    const same = dt.toDateString() === new Date().toDateString();
    return (same ? 'النهاردة ' : dt.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) + ' ') + stTime(d.at);
  })();
  const rg = (k, label) => `<button class="rg${statsRange === k ? ' on' : ''}" type="button" data-r="${k}" aria-pressed="${statsRange === k}">${label}</button>`;
  /* سطر اختيار يوم معين: الشيب نفسه هو حقل التاريخ الأصلي بتاع الموبايل، مخفي تحت الشكل */
  const dayRow = `<div class="stday"><span class="stdate${isDay ? ' on' : ''}" title="اختار يوم">${CAL_ICON}<span class="stdatetx">${isDay ? esc(stFullDay(dayKey)) : 'يوم معين'}</span><input type="date" id="stdaypick" value="${isDay ? dayKey : ''}"${d.firstDay ? ` min="${esc(d.firstDay)}"` : ''}${todayKey ? ` max="${todayKey}"` : ''} aria-label="اختار يوم"></span>${isDay ? '<button class="stx" type="button" data-dayclear aria-label="مسح اليوم">✕</button>' : ''}</div>`;
  const head = `<div class="sttop"><div class="stupd">آخر تحديث ${esc(up)}</div><div class="strange" role="group" aria-label="المدة">${rg('today', 'اليوم')}${rg('7', '7 أيام')}${rg('30', '30 يوم')}${rg('90', '90 يوم')}${rg('all', 'الإجمالي')}</div></div>${dayRow}`;
  /* يوم من غير أرقام: رسالة واضحة بدل أصفار */
  if (isDay && empty) return head + '<div class="stempty"><b>مفيش أرقام لليوم ده</b><span>مفيش زيارات متسجلة في اليوم ده. اختار يوم تاني.</span></div>';

  const weekHTML = week.some(w => w.n)
    ? `<div class="stbars">${week.map(w => `<div class="sb${isDay && w.d === dayKey ? ' on' : ''}"><span class="sbv">${num(w.n)}</span><div class="sbarw"><i style="height:${w.n ? Math.max(9, Math.round(w.n / maxW * 100)) : 0}%"></i></div><span class="sbl">${stDay(w.d)}</span></div>`).join('')}</div>`
    : `<div class="stempty"><b>لسه مفيش زيارات في الأسبوع ده</b><span>العد ما بدأش. أول زيارة هتظهر هنا على طول.</span></div>
       <div class="stdays">${week.map(w => `<span>${stDay(w.d)}</span>`).join('')}</div>`;

  const secHTML = secs.length
    ? secs.map(x => `<div class="srow"><div class="snm"><span>${esc(secAr(x.id))}</span><i class="sdot" style="--d:${color(x.id)}"></i></div><div class="sbar"><i style="width:${Math.max(4, Math.round(x.n / maxS * 100))}%;--d:${color(x.id)}"></i></div><div class="sv">${num(x.n)}</div></div>`).join('')
    : '<div class="stempty"><b>لسه مفيش أقسام اتفتحت</b><span>أول ما حد يفتح قسم، هتلاقيه هنا.</span></div>';

  const fileHTML = list.length
    ? list.map((f, i) => `<div class="frow"><span class="frk">${i + 1}</span><div class="ftx"><b>${esc(f.title)}</b><small>${esc(TYPES[f.type] || 'ملف')} · ${esc(secAr(f.section))}</small></div><span class="fnn">${num(f.n)}</span></div>`).join('')
    : '<div class="stempty"><b>لسه مفيش ملفات اتفتحت</b><span>الملفات الأكثر فتحًا هتظهر هنا بالترتيب.</span></div>';

  return `${head}
  <div class="stcards">
    <div class="stc hl"><span class="stcl">الزيارات</span><span class="stcv">${num(t.visits)}</span><span class="stcn">صفحات مفتوحة</span></div>
    <div class="stc"><span class="stcl">أجهزة مختلفة</span><span class="stcv">${num(t.devices)}</span><span class="stcn">كل جهاز بيتحسب مرة</span></div>
    <div class="stc"><span class="stcl">ملفات مفتوحة</span><span class="stcv">${num(t.files)}</span><span class="stcn">فتح أو تحميل</span></div>
  </div>
  <div class="stgrid">
    <section class="stbox"><div class="sbh"><h4>${isDay ? 'الزيارات في الأسبوع اللي فيه اليوم ده' : 'الزيارات على مدار الأسبوع'}</h4></div>${weekHTML}<p class="stnote">${isDay ? 'عمود لكل يوم. اليوم اللي مختاره بالذهبي.' : 'عمود لكل يوم بعدد زياراته. مفيش خط اتجاه ولا تقديرات.'}</p></section>
    <section class="stbox"><div class="sbh"><h4>أكثر الأقسام فتحًا</h4></div>${secHTML}<p class="stnote">الزيارة الواحدة ممكن تفتح أكتر من قسم.</p></section>
  </div>
  <section class="stbox"><div class="sbh"><h4>أكثر الملفات فتحًا</h4></div>${fileHTML}</section>
  ${empty ? '<div class="stfirst"><span>لسه · المرة الأولى النهاردة · لسه مفيش زيارات قبل كده</span></div>' : ''}`;
}

async function saveSite() {
  for (const x of draft.exams) if (!x.title.trim() || !x.at) return toast('كمّل اسم الموعد وتاريخه');
  for (const a of draft.announcements) if (!a.text.trim()) return toast('في إعلان فاضي');
  for (const l of draft.links) { if (!l.title.trim()) return toast('في رابط من غير اسم'); if (!/^https?:\/\//i.test(l.url.trim())) return toast('الرابط لازم يبدأ بـ https://'); }
  const btn = $('#sv'); if (btn) { btn.disabled = true; btn.textContent = 'بيتحفظ...'; }
  const r = await fetch('/api/site', { method: 'POST', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(draft) });
  if (btn) { btn.disabled = false; btn.textContent = 'حفظ'; }
  if (!r.ok) return toast((await r.json().catch(() => ({}))).error || 'مش قادر أحفظ');
  const saved = await r.json();
  site = pickSite(saved);
  const m = $('#admin'); if (m) m.remove();
  render(); toast('اتحفظ ✅');
}

/* ===== محرر روابط المادة (كود الرفع مرة واحدة، وبعدها فورم الروابط) ===== */
function openSubLinks(sec, sub) {
  const start = () => {
    draft = { key: sec + '/' + sub, rows: JSON.parse(JSON.stringify((site.subLinks || {})[sec + '/' + sub] || [])) };
    subLinksModal(sec, sub);
  };
  if (adminCode) return start();
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'admin';
  m.innerHTML = `<div class="box"><h3>روابط المادة</h3><p class="sm" style="color:var(--muted)">روابط ${esc(subName(sec, sub))} بتتعدل من هنا. اكتب كود الرفع.</p>
  <label>الكود</label><input id="ak" type="password" autocomplete="off">
  <div class="row"><button class="btn pri" id="aok">دخول</button><button class="btn" id="ano">إلغاء</button></div></div>`;
  document.body.append(m);
  $('#ano').onclick = () => m.remove();
  const go = async () => {
    const c = $('#ak').value.trim();
    if (!c) return toast('اكتب الكود');
    let ok = false;
    try { ok = (await fetch('/api/code', { method: 'POST', headers: { 'x-code': c } })).ok; } catch (e) {}
    if (!ok) return toast('الكود غلط');
    adminCode = c; m.remove(); start();
  };
  $('#aok').onclick = go;
  $('#ak').onkeydown = e => { if (e.key === 'Enter') go(); };
}

function subLinksModal(sec, sub) {
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'admin';
  m.innerHTML = `<div class="box wide"><h3>روابط المادة</h3><p class="sm">روابط ${esc(subName(sec, sub))} · بتظهر في صفحة المادة تحت الهيدر. الاسم والرابط بس اللي بيظهروا للطلبة.</p><div id="ed"></div>
  <div class="row"><button class="btn pri" id="sv">حفظ</button><button class="btn" id="cx">إغلاق</button></div></div>`;
  document.body.append(m);
  const draw = () => {
    const rows = draft.rows.map((l, i) => `<div class="erow"><input data-li="${i}" data-lf="title" value="${esc(l.title || '')}" placeholder="اسم الرابط"><input data-li="${i}" data-lf="url" value="${esc(l.url || '')}" placeholder="https://..." dir="ltr"><button class="x" data-lrm="${i}" title="حذف">✕</button></div>`).join('');
    $('#ed').innerHTML = `<div class="eg"><h4>الروابط</h4>${rows}<button class="btn add" id="lkadd" type="button">+ رابط</button></div>`;
    document.querySelectorAll('#ed [data-li]').forEach(el => el.oninput = () => {
      const row = draft.rows[+el.dataset.li]; if (row) row[el.dataset.lf] = el.value;
    });
    document.querySelectorAll('#ed [data-lrm]').forEach(b => b.onclick = () => { draft.rows.splice(+b.dataset.lrm, 1); draw(); });
    $('#lkadd').onclick = () => { draft.rows.push({ title: '', url: '' }); draw(); };
  };
  draw();
  $('#cx').onclick = () => m.remove();
  $('#sv').onclick = () => saveSubLinks(m);
}

async function saveSubLinks(m) {
  for (const l of draft.rows) {
    if (!String(l.title || '').trim()) return toast('في رابط من غير اسم');
    if (!/^https?:\/\//i.test(String(l.url || '').trim())) return toast('الرابط لازم يبدأ بـ https://');
  }
  const next = pickSite(site);
  next.subLinks = Object.assign({}, next.subLinks);
  const rows = draft.rows.map(l => ({ title: String(l.title).trim(), url: String(l.url).trim() }));
  if (rows.length) next.subLinks[draft.key] = rows; else delete next.subLinks[draft.key];
  const btn = $('#sv'); if (btn) { btn.disabled = true; btn.textContent = 'بيتحفظ...'; }
  let r = null;
  try { r = await fetch('/api/site', { method: 'POST', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(next) }); } catch (e) {}
  if (btn) { btn.disabled = false; btn.textContent = 'حفظ'; }
  if (!r || !r.ok) return toast((r && (await r.json().catch(() => ({}))).error) || 'مش قادر أحفظ');
  site = pickSite(await r.json());
  m.remove();
  render(); toast('اتحفظ ✅');
}

$('#q').oninput = e => { query = e.target.value.trim().toLowerCase(); render(); };
addEventListener('hashchange', () => { filter = 'all'; render(); scrollTo(0, 0); });
loadingView();
load();

/* ===== الوضع الليلي (الزرار جنب الشعار) ===== */
(function () {
  const root = document.documentElement, btn = document.getElementById('theme'), KEY = 'theme84';
  if (!btn) return;
  const set = t => {
    const dark = t === 'dark';
    if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    const label = dark ? 'الوضع النهاري' : 'الوضع الليلي';
    btn.setAttribute('aria-label', label); btn.title = label;
  };
  set(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  btn.addEventListener('click', () => {
    const t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    set(t);
    try { localStorage.setItem(KEY, t); } catch (e) {}
  });
})();

/* ===== تثبيت التطبيق على الموبايل (PWA) ===== */
(function () {
  const KEY = 'inst84';
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let evt = null;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }

  function build() {
    let d = document.getElementById('inst');
    if (d) return d;
    d = document.createElement('div');
    d.className = 'sheetwrap';
    d.id = 'inst';
    const steps = ios && !evt;
    d.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="instT">'
      + '<div class="sh-ic"><img src="icon-192.png" alt=""></div>'
      + '<h3 id="instT">ثبّت «علوم إسكندرية · دفعة 84»</h3>'
      + (steps
        ? '<p>على الآيفون من سفاري: اضغط زرار المشاركة، وبعدين «إضافة إلى الشاشة الرئيسية».</p><div class="steps">١ · زرار المشاركة تحت في سفاري<br>٢ · «إضافة إلى الشاشة الرئيسية»<br>٣ · «إضافة»</div>'
        : '<p>هتلاقي الموقع على شاشة موبايلك زي أي تطبيق، بيفتح أسرع ومن غير ما تكتب اللينك كل مرة.</p><button class="btn pri" id="instGo">تثبيت التطبيق</button>')
      + '<button class="btn" id="instNo">مش دلوقتي</button></div>';
    document.body.appendChild(d);
    d.addEventListener('click', e => { if (e.target === d) close(); });
    const no = d.querySelector('#instNo'); if (no) no.onclick = close;
    const go = d.querySelector('#instGo');
    if (go) go.onclick = async () => {
      if (!evt) return;
      evt.prompt();
      try { await evt.userChoice; } catch (e) {}
      evt = null; close();
    };
    return d;
  }
  function open() { build().classList.add('on'); }
  function close() {
    const d = document.getElementById('inst'); if (d) d.classList.remove('on');
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
    /* الإشعارات بتيجي آخر خطوة، بعد التثبيت، فمش بيتزاحموا */
    if (window.pushAskSoon) setTimeout(window.pushAskSoon, 400);
  }
  window.openInstall = open;

  function sync() {
    const b = document.getElementById('instBtn');
    if (b) b.hidden = standalone || !(evt || ios);
  }
  window.syncInstall = sync;

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; sync(); });
  window.addEventListener('appinstalled', () => { evt = null; try { localStorage.setItem(KEY, '1'); } catch (e) {} close(); sync(); });

  /* هل ينفع نسأل عن التثبيت دلوقتي؟ (مش متثبت، مش اتقفل قبل كده، المتصفح بيدعمه، وشاشة موبايل) */
  function canAsk() {
    let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) {}
    return !standalone && !seen && !!(evt || ios) && matchMedia('(max-width:820px)').matches;
  }
  /* بتتنادى بعد شاشة الترحيب: نفس الزيارة، وورا بعضها مش مع بعض */
  window.instAfterWelcome = function () {
    if (canAsk()) open();
    else if (window.pushAskSoon) window.pushAskSoon();
  };

  setTimeout(() => {
    if (window.welShown) return;   /* الترحيب ظهر في الزيارة دي، ورسالة التثبيت بتيجي بعده من زرار «يلا نبدأ» */
    if (canAsk()) open();
    else if (window.pushAskSoon) window.pushAskSoon();
  }, 2600);
})();

/* ===== شاشة الترحيب: أول زيارة بس ===== */
(function () {
  const KEY = 'wel84', d = document.getElementById('wel');
  if (!d) return;
  let seen = false; try { seen = !!localStorage.getItem(KEY); } catch (e) {}
  if (seen) return;
  let open = false, last = null;
  function shut() {
    if (!open) return;
    open = false;
    d.classList.remove('on');
    document.body.classList.remove('wel-open');
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
    if (last && last.focus) { try { last.focus({ preventScroll: true }); } catch (e) {} }
  }
  function show() {
    if (open) return;
    open = true;
    window.welShown = true;
    try { localStorage.setItem(KEY, '1'); } catch (e) {}   /* بيتسجل أول ما تظهر، فمش هتظهر تاني في المتصفح ده */
    last = document.activeElement;
    d.classList.add('on');
    document.body.classList.add('wel-open');
    const card = d.querySelector('.welcard');
    if (card) { try { card.focus({ preventScroll: true }); } catch (e) {} }
  }
  const x = d.querySelector('#welX'), go = d.querySelector('#welGo');
  if (x) x.addEventListener('click', shut);
  if (go) go.addEventListener('click', () => {
    shut();
    /* «يلا نبدأ»: الترحيب يقفل الأول، وبعده على طول رسالة التثبيت في نفس الزيارة */
    setTimeout(() => { if (window.instAfterWelcome) window.instAfterWelcome(); }, 200);
  });
  d.addEventListener('click', e => { if (e.target === d) shut(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Esc') shut(); });
  setTimeout(show, 400);
})();

/* ===== الإشعارات: الجرس + القائمة (إعلانات · ملفات جديدة · مواعيد) ===== */
const NKEY = 'notif84', NMAX = 8;
let nSeen = new Set(), nBase = false, nOpenNow = false;
try { const o = JSON.parse(localStorage.getItem(NKEY) || 'null'); if (o && Array.isArray(o.seen)) { nSeen = new Set(o.seen); nBase = !!o.base; } } catch (e) {}
const nSave = () => { try { localStorage.setItem(NKEY, JSON.stringify({ base: true, seen: [...nSeen].slice(-500) })); } catch (e) {} };
const nHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const NICON = {
  ann: '<svg viewBox="0 0 24 24"><path d="M3 11v2a1 1 0 0 0 1 1h3l7 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/></svg>',
  file: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  date: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>'
};
/* «7/12» أو «7/12/2026» اللي بيتكتب في الإعلان */
function nAnnTime(s) {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(String(s || '').trim());
  if (!m) return 0;
  const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : new Date().getFullYear();
  const t = new Date(y, +m[2] - 1, +m[1]).getTime();
  return isNaN(t) ? 0 : t;
}
function nRel(ms) {
  if (!ms) return '';
  const d = new Date(ms), now = new Date();
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dd = Math.round((day(now) - day(d)) / 86400000);
  const clk = d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
  if (dd <= 0) return 'النهاردة · ' + clk;
  if (dd === 1) return 'امبارح · ' + clk;
  if (dd === 2) return 'من يومين';
  if (dd <= 10) return 'من ' + dd + ' أيام';
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
}
function notiItems() {
  const out = [], now = Date.now();
  (site.exams || []).forEach(x => {
    const t = parseAt(x.at);
    if (!t || t < now - 3 * 86400000) return;          /* المواعيد اللي عدت من 3 أيام مش إشعار */
    const dd = Math.ceil((t - now) / 86400000);
    out.push({
      id: 'd' + nHash(x.title + '|' + x.at), kind: 'date',
      title: 'ميعاد قريب: ' + x.title,
      body: dayName(t) + (/T/.test(x.at) ? ' · ' + clock(t) : '') + (x.place ? ' · ' + x.place : ''),
      meta: t <= now ? 'النهاردة' : dd <= 1 ? 'باقي يوم' : 'باقي ' + dd + ' أيام',
      ts: Math.min(t, now), nav: '#/', pri: 0
    });
  });
  (files || []).slice(0, 80).forEach(f => {
    const t = new Date(f.date).getTime() || 0;
    out.push({
      id: 'f' + f.id, kind: 'file',
      title: 'ملف جديد في ' + subName(f.section, f.subject),
      body: f.title, meta: nRel(t), ts: t, nav: subHref(f.section, f.subject), pri: 1
    });
  });
  (site.announcements || []).forEach((a, i) => {
    const t = nAnnTime(a.at);
    out.push({
      id: 'a' + nHash(a.text), kind: 'ann', title: 'إعلان جديد', body: a.text,
      meta: t ? nRel(t) : (a.at || 'إعلان'), ts: t || 0, nav: a.link || '', pri: 2, ord: i,
      img: a.image || '', vdur: a.vdur || 0
    });
  });
  out.sort((a, b) => (b.ts - a.ts) || (a.pri - b.pri) || ((a.ord || 0) - (b.ord || 0)));
  return out;
}
function notiSync() {
  const items = notiItems();
  if (!nBase) { items.forEach(x => nSeen.add(x.id)); nBase = true; nSave(); }   /* أول زيارة: اللي موجود مش جديد */
  const n = items.filter(x => !nSeen.has(x.id)).length;
  const badge = $('#notiN'), btn = $('#notiBtn');
  if (badge) { badge.textContent = n > 9 ? '9+' : String(n); badge.hidden = !n; }
  if (btn) {
    btn.classList.toggle('has', n > 0);
    btn.setAttribute('aria-label', n ? 'الإشعارات · ' + n + ' جديد' : 'الإشعارات');
    btn.title = n ? 'الإشعارات · ' + n + ' جديد' : 'الإشعارات';
  }
  if (nOpenNow) notiPaint();
}
function notiRow(x) {
  const un = !nSeen.has(x.id);
  const chip = x.vdur ? '<span class="nchip">' + MICO.play + durTxt(x.vdur) + '</span>' : '';
  const thumb = x.img ? '<span class="nthumb"><img src="' + esc(x.img) + '" alt="" loading="lazy" decoding="async"></span>' : '';
  return '<button class="nrow' + (un ? ' un' : '') + '" type="button" data-nid="' + esc(x.id) + '">'
    + '<span class="nico ' + x.kind + '">' + NICON[x.kind] + '</span>'
    + '<span class="ntx"><span class="ntt">' + esc(x.title) + '</span>'
    + '<span class="nbd">' + esc(x.body) + '</span>'
    + '<span class="nmt">' + chip + esc(x.meta || '') + (un ? '<span class="ndot"></span>' : '') + '</span></span>'
    + thumb + '</button>';
}
function notiPaint() {
  const box = $('#notiPanel'); if (!box) return;
  const items = notiItems();
  box.innerHTML = '<div class="nhandle"></div>'
    + '<div class="nh"><b>الإشعارات</b><button class="nall" type="button" data-nall="1">تحديد الكل كمقروء</button></div>'
    + '<div class="nlist">' + (items.slice(0, NMAX).map(notiRow).join('') || '<div class="nempty">لسه مفيش إشعارات</div>') + '</div>'
    + '<a class="nfoot" href="#/notifs" data-nfoot="1">' + (items.length > NMAX ? 'عرض كل الإشعارات' : 'كل الإشعارات') + '</a>';
}
function notiPlace() {
  const w = $('#notiWrap'), p = $('#notiPanel'), b = $('#notiBtn');
  if (!w || !p || !b || w.hidden) return;
  if (matchMedia('(max-width:560px)').matches) { p.removeAttribute('style'); return; }
  const r = b.getBoundingClientRect(), wide = Math.min(376, innerWidth - 24);
  p.style.left = Math.max(12, Math.min(r.left, innerWidth - wide - 12)) + 'px';
  p.style.top = Math.round(r.bottom + 10) + 'px';
  p.style.right = 'auto'; p.style.bottom = 'auto';
}
function notiClose() {
  const w = $('#notiWrap'); if (!w || w.hidden) return;
  w.hidden = true; nOpenNow = false;
  const b = $('#notiBtn'); if (b) b.setAttribute('aria-expanded', 'false');
  document.documentElement.classList.remove('noti-open');
}
function notiGo(id) {
  const x = notiItems().find(v => v.id === id); if (!x) return;
  nSeen.add(id); nSave(); notiSync(); notiClose();
  if (/^https?:\/\//i.test(x.nav)) { window.open(x.nav, '_blank', 'noopener'); return; }
  if (x.nav && x.nav !== location.hash) location.hash = x.nav; else render();
}
function notiOpenPanel() {
  let w = $('#notiWrap');
  if (!w) {
    w = document.createElement('div'); w.className = 'notiwrap'; w.id = 'notiWrap'; w.hidden = true;
    w.innerHTML = '<div class="noti" id="notiPanel" role="dialog" aria-modal="true" aria-label="الإشعارات"></div>';
    document.body.append(w);
    w.addEventListener('click', e => {
      if (e.target === w) return notiClose();
      if (e.target.closest('[data-nall]')) {
        notiItems().forEach(x => nSeen.add(x.id)); nSave(); notiPaint(); notiSync();
        toast('اتعلموا كلهم كمقروءين'); return;
      }
      const row = e.target.closest('[data-nid]');
      if (row) return notiGo(row.dataset.nid);
      if (e.target.closest('[data-nfoot]')) notiClose();   /* اللينك نفسه بيوّدي لصفحة الإشعارات */
    });
  }
  w.hidden = false; nOpenNow = true;
  notiPaint(); notiPlace();
  const b = $('#notiBtn'); if (b) b.setAttribute('aria-expanded', 'true');
  if (matchMedia('(max-width:560px)').matches) document.documentElement.classList.add('noti-open');
}
function notifsView() {
  const items = notiItems();
  app.style.setProperty('--c', 'var(--deep)');
  app.innerHTML = '<div class="crumb"><a href="#/">الرئيسية</a> / الإشعارات</div>'
    + '<div class="head" style="--c:var(--deep)"><div class="ic">' + NICON.ann + '</div><div><h1>الإشعارات</h1>'
    + '<div class="sm">' + items.length + ' إشعار · إعلانات ومواعيد وملفات جديدة</div></div></div>'
    + '<div class="npage">' + (items.map(notiRow).join('') || '<div class="nempty">لسه مفيش إشعارات</div>') + '</div>';
  app.querySelectorAll('[data-nid]').forEach(b => b.onclick = () => notiGo(b.dataset.nid));
}
(function () {
  const btn = $('#notiBtn'); if (!btn) return;
  btn.addEventListener('click', e => { e.stopPropagation(); nOpenNow ? notiClose() : notiOpenPanel(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Esc') notiClose(); });
  addEventListener('resize', () => { if (nOpenNow) notiPlace(); });
  addEventListener('hashchange', () => notiClose());
  notiSync();
})();

/* ===== الإشعارات الخارجية (Push): إعلانات ومواعيد بس، الملفات في الجرس ===== */
(function () {
  const KEY = 'push84';
  let cfg = null;
  const supported = () => ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  const rawKey = s => {
    const p = '='.repeat((4 - (s.length % 4)) % 4);
    const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
    const u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  };
  const mark = () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} };
  const asked = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  async function conf() {
    if (cfg) return cfg;
    try { cfg = await fetch('/api/push/status').then(r => r.json()); } catch (e) { cfg = { enabled: false }; }
    return cfg;
  }
  async function turnOn() {
    const c = await conf();
    if (!c || !c.enabled || !c.key || !supported()) return false;
    let p = Notification.permission;
    if (p === 'default') p = await Notification.requestPermission();
    if (p !== 'granted') return false;
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: rawKey(c.key) });
    const r = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub) });
    return r.ok;
  }
  window.notiTurnOn = turnOn;
  function card() {
    let d = document.getElementById('pushAsk');
    if (d) return d;
    d = document.createElement('div');
    d.className = 'sheetwrap pushsheet'; d.id = 'pushAsk';
    d.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="pushT">'
      + '<div class="sh-ic"><img src="icon-192.png" alt=""></div>'
      + '<h3 id="pushT">خلّي الإشعارات توصلك</h3>'
      + '<p>هنبعتلك إشعار أول ما ينزل إعلان مهم أو ميعاد جديد، حتى لو الموقع مقفول.</p>'
      + '<div class="pchips"><span class="pch">' + NICON.ann + ' إعلانات</span><span class="pch">' + NICON.date + ' مواعيد</span></div>'
      + '<button class="btn pri" id="pushGo" type="button">فعّل الإشعارات</button>'
      + '<button class="btn" id="pushNo" type="button">مش دلوقتي</button>'
      + '<p class="pnote">الملفات الجديدة مش هتوصلك بره الموقع، هتلاقيها في الجرس.</p></div>';
    document.body.append(d);
    d.addEventListener('click', e => { if (e.target === d) shut(); });
    d.querySelector('#pushNo').onclick = shut;
    d.querySelector('#pushGo').onclick = async e => {
      const b = e.currentTarget;
      b.disabled = true; b.textContent = 'بيتظبط...';
      let ok = false;
      try { ok = await turnOn(); } catch (err) { ok = false; }
      shut();
      if (ok) toast('تم ✅ أول ما ينزل إعلان أو ميعاد هيوصلك');
      else if (window.Notification && Notification.permission === 'denied') toast('الإشعارات مقفولة من إعدادات المتصفح');
      else toast('مش قادر أفعّل الإشعارات دلوقتي');
    };
    return d;
  }
  function shut() { const d = document.getElementById('pushAsk'); if (d) d.classList.remove('on'); mark(); }
  /* بتتنادى بعد الترحيب والتثبيت بس، ومش بتظهر لو السيرفر مش مجهز للإشعارات */
  window.pushAskSoon = async function () {
    if (!supported() || asked()) return;
    const c = await conf();
    if (!c || !c.enabled) return;
    if (Notification.permission === 'denied') return;
    if (Notification.permission === 'granted') { try { await turnOn(); } catch (e) {} return; }
    setTimeout(() => { card().classList.add('on'); }, 250);
  };
})();

/* تشغيل زرار الهدية والثيم المحفوظ */
applySkin(skinFix());
mountGift();
unlockSoon();

/* ===== تاب الأقسام: إضافة قسم وتعديله وحذفه، بترم وأيقونة ولون =====
   الأقسام الأصلية السبعة بتتعدّل (اسم/وصف/أيقونة/لون) ومش بتتمسح،
   والأقسام المضافة بتتحفظ في المستند (secs) وبتتمسح بس لو ملهاش مواد ولا ملفات. */
let secSem = 's1', secForm = null, secPick = false, secBusy = false;
const SEC_COLORS = ['#1f9d6b', '#2f6fdb', '#b06a2c', '#8b5cf6', '#d9822b', '#0e8f9e', '#b8446a', '#0b3b4f'];
const SEC_GROUPS = [
  ['الكيمياء', ['flask', 'molecule', 'beaker', 'testtube', 'balance']],
  ['الأحياء', ['microbe', 'dna', 'cell', 'plant', 'animal', 'insect', 'fish']],
  ['الفيزياء', ['atom', 'magnet', 'wave', 'radiation']],
  ['الأرض والبيئة', ['strata', 'crystal', 'fossil', 'volcano', 'globe', 'drop']],
  ['رياضيات وحاسب وإحصاء', ['sigma', 'curve', 'chart', 'code', 'chip']],
  ['عام', ['book', 'cap', 'library', 'gear', 'building']]
];
const SEC_KEYS = SEC_GROUPS.reduce((a, g) => a.concat(g[1]), []);
const secFilesIn = (sem, id) => files.filter(f => f.section === id && semOfSub(id, f.subject) === sem).length;
function secChip(k, on, px) {
  return '<button class="sbbtn' + (on ? ' on' : '') + '" type="button" data-secicon="' + k + '" title="' + (ICO_AR[k] || '') + '" style="width:100%;height:auto;min-height:56px;display:flex;flex-direction:column;justify-content:center;gap:5px;padding:7px 3px 5px;'
    + (on ? 'border-color:var(--deep);background:color-mix(in srgb,var(--deep) 12%,var(--card));color:var(--deep)' : '') + '">'
    + '<svg viewBox="0 0 24 24" style="width:' + (px || 19) + 'px;height:' + (px || 19) + 'px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block">' + (ICO36[k] || '') + '</svg>'
    + '<span style="font-size:.66rem;font-weight:700;line-height:1.15;text-align:center;color:' + (on ? 'var(--deep)' : 'var(--muted)') + '">' + (ICO_AR[k] || k) + '</span></button>';
}
function secCardHTML(o) {
  const ic = ICO36[o.icon] ? '<svg viewBox="0 0 24 24">' + ICO36[o.icon] + '</svg>' : icon(o.id);
  return '<a class="sec" href="#/" style="--c:' + accent(o.color || '#0b3b4f') + '"><div class="ic">' + ic + '</div><h2>' + esc(o.ar || 'اسم القسم') + '</h2><div class="en">' + esc(o.en || '') + '</div><div class="n">' + (o.n || '0 ملف · 0 مادة') + '</div></a>';
}
function secRowHTML(s) {
  const n = secFilesIn(secSem, s.id), m = (s.subs || []).length, c = accent(s.color || color(s.id));
  const del = s.custom ? '<button class="sbbtn sbdel" type="button" data-secdel="' + esc(s.id) + '" title="حذف القسم">' + TRASH_ICO + '</button>' : '';
  return '<div class="sbrow"><span style="flex:none;width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:color-mix(in srgb,' + c + ' 14%,var(--card));color:' + c + '">'
    + '<svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block">' + (ICO36[secIconKey(s)] || '') + '</svg></span>'
    + '<div class="sbinfo"><b>' + esc(s.ar) + '</b><small>' + n + ' ملف · ' + m + ' مادة' + (s.custom ? '' : ' · قسم أساسي') + '</small></div>'
    + '<div class="sbacts"><button class="sbbtn" type="button" data-secedit="' + esc(s.id) + '" title="تعديل القسم">' + PENCIL_ICO + '</button>' + del + '</div></div>';
}
function secPickHTML() {
  const f = secForm;
  return '<div class="sbform"><h4>أيقونة القسم</h4>'
    + '<p class="sbhint">' + SEC_KEYS.length + ' أيقونة في ' + SEC_GROUPS.length + ' مجموعات — كل أيقونة تحتها اسمها، والمختارة محددة بالإطار.</p>'
    + SEC_GROUPS.map(g => '<div style="margin:0 0 10px"><div class="sbhint" style="margin:0 0 6px;font-weight:700">' + g[0] + ' · ' + g[1].length + '</div><div class="sbico" style="grid-template-columns:repeat(5,1fr)">' + g[1].map(k => secChip(k, k === f.icon)).join('') + '</div></div>').join('')
    + '<div class="sbbtns"><button class="btn pri" type="button" id="secpickok">تم</button><button class="btn" type="button" id="secpickcx">إلغاء</button></div></div>';
}
function secFormHTML() {
  const f = secForm, edit = f.mode === 'edit', s = edit ? secById(f.id, secSem) : null;
  const quick = [f.icon].concat(SEC_KEYS.filter(k => k !== f.icon)).slice(0, 6);
  return '<div class="sbform"><h4>' + (edit ? 'تعديل القسم' : 'قسم جديد') + '</h4>'
    + '<label for="sbnm">اسم القسم</label><input id="sbnm" value="' + esc(f.ar) + '" autocomplete="off" placeholder="مثال: قسم الجيولوجيا">'
    + '<label for="sben">الاسم بالإنجليزي</label><input id="sben" value="' + esc(f.en) + '" dir="ltr" autocomplete="off" spellcheck="false" placeholder="Geology">'
    + '<label for="sbds">وصف قصير</label><input id="sbds" value="' + esc(f.ds) + '" autocomplete="off" placeholder="سطر واحد يوصف القسم">'
    + '<label>الترم</label><div class="semsw" role="group" aria-label="اختار الترم">'
    + SEMS.map(x => '<button class="semsw-seg' + (secSem === x.id ? ' on' : '') + '" type="button" data-secsem="' + x.id + '">' + x.ar + '</button>').join('') + '</div>'
    + '<p class="sbhint">القسم بيظهر في الترم اللي تختاره بس، مش في الاتنين.</p>'
    + '<label>الأيقونة</label><div class="sbico" style="grid-template-columns:repeat(5,1fr)">' + quick.map(k => secChip(k, k === f.icon)).join('') + '</div>'
    + '<p class="sbhint"><button class="btn" type="button" id="secmore" style="padding:5px 10px;font-size:.78rem">كل الأيقونات · ' + SEC_KEYS.length + '</button></p>'
    + '<label>اللون</label><div class="sbcols">' + SEC_COLORS.map(c => '<button type="button" data-seccolor="' + c + '" style="width:30px;height:30px;border-radius:10px;border:2px solid ' + (c === f.color ? 'var(--ink)' : 'transparent') + ';background:' + c + ';cursor:pointer"></button>').join('') + '</div>'
    + '<div class="sbprev"><div class="lbl">كده هيبان في شبكة الأقسام:</div><div id="secprev">' + secCardHTML({ ar: f.ar, en: f.en, icon: f.icon, color: f.color, id: edit && s ? s.id : '' }) + '</div></div>'
    + '<p class="sbwhere">' + (edit ? 'في' : 'هيتضاف في') + ': <b>شبكة الأقسام — ' + semAr(secSem) + '</b></p>'
    + '<div class="sbbtns"><button class="btn pri" type="button" id="secsave">' + (secBusy ? 'بيتحفظ…' : 'يحفظ') + '</button><button class="btn" type="button" id="seccancel">إلغاء</button></div></div>';
}
function secsHTML() {
  const list = secList(secSem) || [];
  const tot = list.reduce((a, s) => ({ n: a.n + secFilesIn(secSem, s.id), m: a.m + (s.subs || []).length }), { n: 0, m: 0 });
  const tail = secForm ? (secPick ? secPickHTML() : secFormHTML()) : '<button class="btn add sbsadd" type="button" id="secadd">+ قسم جديد</button>';
  return '<div class="sbhead"><div class="semsw" role="group" aria-label="اختار الترم">'
    + SEMS.map(x => '<button class="semsw-seg' + (secSem === x.id ? ' on' : '') + '" type="button" data-secsem="' + x.id + '">' + x.ar + '</button>').join('')
    + '</div></div><div class="sbsum">الأقسام <b>' + list.length + ' أقسام · ' + tot.m + ' مادة · ' + tot.n + ' ملف</b></div>'
    + '<div class="sblist">' + list.map(secRowHTML).join('') + tail + '</div>';
}
function paintSecs() {
  const box = $('#asecs'); if (!box) return;
  box.innerHTML = secsHTML();
  box.querySelectorAll('[data-secsem]').forEach(b => b.onclick = () => {
    if (secBusy) return;
    const next = b.dataset.secsem;
    if (next === secSem) return;
    secSem = next;
    if (secForm && secForm.mode === 'add') { paintSecs(); return; }
    secForm = null; secPick = false; paintSecs();
  });
  const add = $('#secadd');
  if (add) add.onclick = () => { secForm = { mode: 'add', ar: '', en: '', ds: '', icon: 'flask', color: SEC_COLORS[0] }; secPick = false; paintSecs(); const n = $('#sbnm'); if (n) n.focus(); };
  box.querySelectorAll('[data-secedit]').forEach(b => b.onclick = () => {
    const s = secById(b.dataset.secedit, secSem); if (!s) return;
    secForm = { mode: 'edit', id: s.id, ar: s.ar, en: s.en || '', ds: s.ds || '', icon: secIconKey(s), color: s.color || secColor(s) };
    secPick = false; paintSecs();
  });
  box.querySelectorAll('[data-secdel]').forEach(b => b.onclick = () => delSec(b.dataset.secdel));
  box.querySelectorAll('[data-secicon]').forEach(b => b.onclick = () => { if (!secForm) return; secForm.icon = b.dataset.secicon; paintSecs(); });
  box.querySelectorAll('[data-seccolor]').forEach(b => b.onclick = () => { if (!secForm) return; secForm.color = b.dataset.seccolor; paintSecs(); });
  const more = $('#secmore'); if (more) more.onclick = () => { secPick = true; paintSecs(); };
  const pok = $('#secpickok'); if (pok) pok.onclick = () => { secPick = false; paintSecs(); };
  const pcx = $('#secpickcx'); if (pcx) pcx.onclick = () => { secPick = false; paintSecs(); };
  const nm = $('#sbnm'), en = $('#sben'), ds = $('#sbds');
  if (nm) nm.oninput = () => { secForm.ar = nm.value; secRefresh(); };
  if (en) en.oninput = () => { secForm.en = en.value; secRefresh(); };
  if (ds) ds.oninput = () => { secForm.ds = ds.value; };
  const save = $('#secsave'); if (save) save.onclick = saveSec;
  const cx = $('#seccancel'); if (cx) cx.onclick = () => { secForm = null; secPick = false; paintSecs(); };
}
function secRefresh() {
  const p = $('#secprev'); if (!p || !secForm) return;
  p.innerHTML = secCardHTML({ ar: secForm.ar, en: secForm.en, icon: secForm.icon, color: secForm.color, id: secForm.id || '' });
}
function freeSecId(base) {
  const used = new Set([].concat((secList('s1') || []).map(s => s.id), (secList('s2') || []).map(s => s.id)));
  const b = (base || 'qism').slice(0, 32) || 'qism';
  let id = b, i = 2;
  while (used.has(id)) id = b + '-' + i++;
  return id;
}
async function postSecs(mut, msg) {
  if (secBusy) return;
  secBusy = true; paintSecs();
  const body = JSON.parse(JSON.stringify({ secs: site.secs || { s1: [], s2: [] }, secmeta: site.secmeta || {} }));
  body.secs.s1 = body.secs.s1 || []; body.secs.s2 = body.secs.s2 || [];
  mut(body);
  let r = null, d = null;
  try {
    r = await fetch('/api/site', { method: 'POST', cache: 'no-store', headers: { 'x-code': adminCode, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({}, site, body)) });
    d = await r.json().catch(() => null);
  } catch (e) {}
  secBusy = false;
  if (!r || !r.ok) { paintSecs(); return toast((d && d.error) || 'مش قادر أحفظ دلوقتي'); }
  site = pickSite(d);
  if (Array.isArray(d.sections)) meta.sections = d.sections;
  if (Array.isArray(d.sections2)) meta.sections2 = d.sections2;
  secForm = null; secPick = false; paintSecs(); toast(msg || 'اتحفظ ✅');
}
function saveSec() {
  const f = secForm; if (!f) return;
  const ar = String(f.ar || '').trim();
  if (!ar) return toast('اكتب اسم القسم');
  const en = String(f.en || '').trim(), ds = String(f.ds || '').trim();
  const icon = f.icon || 'flask', color = f.color || SEC_COLORS[0];
  if (f.mode === 'add') {
    const id = freeSecId(slugOf(ar || en));
    return postSecs(b => { b.secs[secSem].push({ id, ar, en, ds, icon, color }); }, 'اتضاف ✅');
  }
  const s = secById(f.id, secSem); if (!s) return;
  return postSecs(b => {
    if (s.custom) {
      const row = b.secs[secSem].find(x => x.id === f.id) || b.secs.s1.find(x => x.id === f.id) || b.secs.s2.find(x => x.id === f.id);
      if (row) { row.ar = ar; row.en = en; row.ds = ds; row.icon = icon; row.color = color; }
    } else {
      b.secmeta[f.id] = { ar, en, ds, icon, color };
    }
  }, 'اتعدل ✅');
}
function delSec(id) {
  const s = secById(id, secSem); if (!s) return;
  const n = secFilesIn(secSem, id), m = (s.subs || []).length;
  if (m > 0 || n > 0) return toast('القسم فيه ' + m + ' مادة و' + n + ' ملف. انقلهم أو امسحهم الأول، وبعدها امسح القسم.');
  if (!s.custom) return toast('ده قسم أساسي في الموقع، مينفعش يتمسح. تقدر تعدّل اسمه ولونه.');
  if (!confirm('نمسح «' + s.ar + '» من ' + semAr(secSem) + '؟')) return;
  return postSecs(b => { b.secs[secSem] = b.secs[secSem].filter(x => x.id !== id); }, 'اتشال ✅');
  }
