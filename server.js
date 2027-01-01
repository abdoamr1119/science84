// خادم بدون مكتبات خارجية. تشغيل: node server.js
// التخزين: Supabase (سحابي دائم). السيرفر بيرفض يشتغل من غير SUPABASE_URL + SUPABASE_KEY
// إلا لو اتحدد ALLOW_LOCAL_STORAGE=1 (للتشغيل المحلي بس).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Readable } = require('stream');

const PORT = process.env.PORT || 3000;
const CODE = process.env.UPLOAD_CODE || ''; // لو اتحدد: الرفع والحذف يحتاجوا الكود ده
const SB_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_KEY || '';
const BUCKET = process.env.SUPABASE_BUCKET || 'files';
const CLOUD = !!(SB_URL && SB_KEY);
const MAX = 50 * 1024 * 1024;

// ===== التخزين: Tigris (S3 متوافق) أو Supabase Storage =====
// لو TIGRIS_BUCKET + TIGRIS_KEY_ID + TIGRIS_SECRET متظبطين، كل الكائنات (ملفات PDF ومحتوى الصفحة
// والمرفقات) بتتخزن في Tigris بنفس المفاتيح بالظبط. Supabase بيفضل للفهرس (جدول files) وباقي الخدمات.
const TIGRIS = {
  bucket: process.env.TIGRIS_BUCKET || '',
  keyId: process.env.TIGRIS_KEY_ID || '',
  secret: process.env.TIGRIS_SECRET || '',
  endpoint: process.env.TIGRIS_ENDPOINT || 'https://t3.storage.dev',
  region: process.env.TIGRIS_REGION || 'auto',
  style: process.env.TIGRIS_STYLE || 'virtual',
};
const S3ON = !!(TIGRIS.bucket && TIGRIS.keyId && TIGRIS.secret);
const s3 = S3ON ? require('./s3.js').makeClient(TIGRIS) : null;

// ===== مرفقات الإعلانات: صورة واحدة وصوت واحد لكل إعلان =====
// الصورة لحد 5 ميجا (JPG أو PNG) والتسجيل لحد 2 ميجا (MP3 أو M4A).
// الملفات بتتخزن في نفس مكان ملفات الموقع (نفس البكت) تحت _site/media.
const MEDIA_DIR = '_site/media';
const MEDIA = {
  image: { max: 5 * 1024 * 1024, big: 'الصورة أكبر من 5 ميجا' },
  voice: { max: 2 * 1024 * 1024, big: 'التسجيل أكبر من 2 ميجا' }
};
const MEDIA_RE = /^[A-Za-z0-9]+\.(jpg|png|mp3|m4a)$/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// ===== الإشعارات الخارجية (Web Push): محتاجة مفاتيح VAPID في متغيرات البيئة =====
// VAPID_PUBLIC_KEY (base64url) و VAPID_PRIVATE_KEY (PEM أو base64url) و VAPID_SUBJECT اختياري
const VAPID_PUB = (process.env.VAPID_PUBLIC_KEY || '').trim();
const VAPID_PRIV = (process.env.VAPID_PRIVATE_KEY || '').trim();
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:noreply@84-material-by-abdo.abasthan.app').trim();
// لو المفاتيح مش في متغيرات البيئة، السيرفر بيولّدها أول مرة ويحفظها في مكان خاص بيه
// (بكت خاص في التخزين السحابي، مش عام) — والمفتاح العام بس هو اللي بيتبعت للمتصفح.
const PRIV_BUCKET = (process.env.SUPABASE_PRIVATE_BUCKET || '_private').trim();
let vapidCache = null, vapidRetryAt = 0;

// ===== حماية: ممنوع الوقوع على التخزين المحلي بصمت =====
// على الاستضافة القرص مؤقت (بيتمسح مع كل إعادة نشر أو سكون)، فلو SUPABASE_URL/SUPABASE_KEY
// ناقصين كان السيرفر بيشتغل على القرص المحلي والملفات بتضيع. دلوقتي بيقف ويقول السبب.
const LOCAL_OK = process.env.ALLOW_LOCAL_STORAGE === '1'
  || process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'dev';
if (!CLOUD && !LOCAL_OK) {
  const missing = [!SB_URL && 'SUPABASE_URL', !SB_KEY && 'SUPABASE_KEY'].filter(Boolean).join(' و ');
  console.error('✗ السيرفر وقف: التخزين السحابي مش متظبط (' + missing + ' ناقص).');
  console.error('  التشغيل على الاستضافة من غير تخزين سحابي معناه إن الملفات هتضيع مع أول إعادة نشر أو سكون.');
  console.error('  ظبّط SUPABASE_URL و SUPABASE_KEY في إعدادات الاستضافة.');
  console.error('  للتشغيل على جهازك بتخزين محلي: ALLOW_LOCAL_STORAGE=1 node server.js');
  process.exit(1);
}
if (!CLOUD) console.warn('⚠ تخزين محلي (ALLOW_LOCAL_STORAGE=1) — الملفات على القرص، للتشغيل المحلي بس.');

const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const LOCAL_DB = path.join(DATA, 'files.json'), LOCAL_UP = path.join(DATA, 'uploads');
let localFiles = [];
if (!CLOUD) {
  fs.mkdirSync(LOCAL_UP, { recursive: true });
  try { localFiles = JSON.parse(fs.readFileSync(LOCAL_DB, 'utf8')); } catch {}
}
const saveLocal = () => fs.writeFileSync(LOCAL_DB, JSON.stringify(localFiles, null, 1));

const SECTIONS = [
  { id: 'chemistry', ar: 'قسم الكيمياء', en: 'Chemistry', subs: [
    { id: 'thermodynamics', ar: 'THERMODYNAMICS' },
    { id: 'organic241', ar: 'ORGANIC 241' },
    { id: 'safety', ar: 'SAFETY' },
    { id: 'sp', ar: 'SP' },
    { id: 'organic245', ar: 'ORGANIC 245' },
    { id: 'statistics', ar: 'احصاء' }
  ] },
  { id: 'biochemistry', ar: 'قسم الكيمياء الحيوية', en: 'Biochemistry', subs: [
    { id: 'biomolecules', ar: 'Structures & Functions of Biomolecules' },
    { id: 'protein', ar: 'Protein' }
  ] },
  { id: 'physics', ar: 'قسم الفيزياء', en: 'Physics', subs: [
    { id: 'optics', ar: 'OPTICS' },
    { id: 'modern-physics', ar: 'MODERN PHYSICS' },
    { id: 'lab205', ar: 'عملي 205' },
    { id: 'radiation', ar: 'فيزياء اشعاعية' },
    { id: 'biophysics', ar: 'الفيزياء الحيوية' }
  ] },
  { id: 'zoology', ar: 'قسم علم الحيوان', en: 'Zoology', subs: [
    { id: 'cell-biology', ar: 'CELL BIOLOGY' },
    { id: 'entomology', ar: 'INTRODUCTION TO ENTOMOLOGY' },
    { id: 'histology', ar: 'HISTOLOGY' },
    { id: 'invert-taxonomy', ar: 'بيولوجيا وتصنيف اللافقاريات' },
    { id: 'invertebrates', ar: 'بيولوجيا اللافقاريات' }
  ] },
  { id: 'botany', ar: 'قسم علم النبات', en: 'Botany', subs: [
    { id: 'micro-basics', ar: 'اساسيات ميكرو' },
    { id: 'plant-cell', ar: 'خلية نباتية' }
  ] },
  { id: 'environment', ar: 'قسم علوم البيئة', en: 'Environmental Science', subs: [
    { id: 'earth-basics', ar: 'اساسيات ارض' },
    { id: 'env-intro', ar: 'مقدمة في علوم البيئة' }
  ] },
  { id: 'university', ar: 'مواد متطلب الجامعة والحر', en: 'University Requirements', subs: [
    { id: 'ethics', ar: 'اخلاقيات المهنة' },
    { id: 'skills', ar: 'مهارات' },
    { id: 'law-intro', ar: 'مدخل الى القانون' },
    { id: 'quality-intro', ar: 'مدخل الى الجودة' }
  ] }
];
const TYPES = ['lecture', 'section', 'exam', 'summary', 'other'];

/* ===== المواد اللي بتتضاف من تاب «المواد» =====
   المواد الأصلية فوق ثابتة في الكود وبتفضل زي ما هي. اللي بيتضاف من النافذة بيتحفظ في
   نفس محتوى الموقع (content.json) وبيتدمج مع الأصلي وقت القراءة:
   subjects = مواد جديدة · renames = تغيير اسم مادة أصلية · hidden = مادة أصلية متشالة.
   s1 = الترم الأول، s2 = الترم الثاني. كود المادة فريد جوه القسم في الترمين،
   لأن الملف بيتسجل باسم القسم وكود المادة بس. */
const SEMS = ['s1', 's2'];
const SUBJ_RE = /^[a-z0-9][a-z0-9-]{1,39}$/;
const subjId = v => { const s = String(v == null ? '' : v).trim().toLowerCase(); return SUBJ_RE.test(s) ? s : ''; };
const blankMap = () => ({ s1: {}, s2: {} });

function cleanSubjects(src, secs) {
  const out = blankMap(), used = {};
  for (const s of SECTIONS) used[s.id] = new Set(s.subs.map(x => x.id));   /* كود الأصلية محجوز */
  for (const sem of SEMS) for (const x of ((secs || {})[sem] || [])) used[x.id] = new Set();   /* الأقسام المضافة */
  const raw = src && typeof src === 'object' && src.subjects && typeof src.subjects === 'object' && !Array.isArray(src.subjects) ? src.subjects : {};
  for (const sem of SEMS) {
    const per = raw[sem] && typeof raw[sem] === 'object' && !Array.isArray(raw[sem]) ? raw[sem] : {};
    for (const secId of Object.keys(per).slice(0, 40)) {
      if (!used[secId]) continue;
      const rows = [];
      for (const x of (Array.isArray(per[secId]) ? per[secId] : []).slice(0, 150)) {
        if (!x || typeof x !== 'object') continue;
        const id = subjId(x.id), ar = cleanText(x.ar, 80);
        if (!id || !ar || used[secId].has(id)) continue;
        used[secId].add(id); rows.push({ id, ar });
      }
      if (rows.length) out[sem][secId] = rows;
    }
  }
  return out;
}
function cleanRenames(src) {
  const out = {};
  const raw = src && typeof src === 'object' && src.renames && typeof src.renames === 'object' && !Array.isArray(src.renames) ? src.renames : {};
  for (const k of Object.keys(raw).slice(0, 400)) {
    const parts = String(k).split('/');
    const sec = SECTIONS.find(x => x.id === parts[0]);
    if (!sec || !sec.subs.some(x => x.id === parts[1])) continue;
    const ar = cleanText(raw[k], 80);
    if (ar) out[sec.id + '/' + parts[1]] = ar;
  }
  return out;
}
function cleanHidden(src) {
  const out = blankMap();
  const raw = src && typeof src === 'object' && src.hidden && typeof src.hidden === 'object' && !Array.isArray(src.hidden) ? src.hidden : {};
  for (const sem of SEMS) {
    const per = raw[sem] && typeof raw[sem] === 'object' && !Array.isArray(raw[sem]) ? raw[sem] : {};
    for (const secId of Object.keys(per).slice(0, 40)) {
      const sec = SECTIONS.find(x => x.id === secId); if (!sec) continue;
      const ids = (Array.isArray(per[secId]) ? per[secId] : []).map(subjId).filter(id => id && sec.subs.some(x => x.id === id));
      if (ids.length) out[sem][secId] = Array.from(new Set(ids)).slice(0, 150);
    }
  }
  return out;
}
/* الأقسام الفعلية للترم: الأصلي (الترم الأول بس) + اللي اتضاف، ناقص اللي اتشال، مع الأسماء المعدلة */

/* ===== أقسام مضافة من تاب الأقسام =====
   الأقسام الأصلية ثابتة في SECTIONS، والمضافة بتتحفظ في المستند: secs = {s1:[],s2:[]}
   و secmeta تعديلات على أي قسم (أصلي أو مضاف): الاسم والوصف والأيقونة واللون. */
/* نفس مجموعة أيقونات الأقسام اللي في app.js (32 أيقونة) + أيقونات قديمة محفوظة قبل كده، عشان أي أيقونة يختارها المسؤول تتحفظ زي ما هي */
const SEC_ICONS = ['flask','molecule','beaker','testtube','balance','microbe','dna','cell','plant','animal','insect','fish','atom','magnet','wave','radiation','strata','crystal','fossil','volcano','globe','drop','sigma','curve','chart','code','chip','book','cap','library','gear','building','microscope','telescope','planet','pipette','scale','openbook','notebook','bookmark','heart','pulse','pill','stetho','palette','music','camera','film','brush','star','bulb','rocket','layers','pin','calc'];
const secCode = v => { const x = String(v == null ? '' : v).trim().toLowerCase(); return /^[a-z0-9][a-z0-9-]{1,39}$/.test(x) ? x : ''; };
const cleanColor = v => { const x = String(v == null ? '' : v).trim(); return /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : ''; };
function cleanSecs(src) {
  const out = { s1: [], s2: [] };
  const raw = src && typeof src === 'object' && src.secs && typeof src.secs === 'object' && !Array.isArray(src.secs) ? src.secs : {};
  const used = new Set(SECTIONS.map(x => x.id));
  for (const sem of SEMS) {
    for (const x of (Array.isArray(raw[sem]) ? raw[sem].slice(0, 40) : [])) {
      if (!x || typeof x !== 'object') continue;
      const id = secCode(x.id), ar = cleanText(x.ar, 80), en = cleanText(x.en, 80);
      if (!id || !ar || used.has(id)) continue;
      used.add(id);
      out[sem].push({ id, ar, en, ds: cleanText(x.ds, 160), icon: SEC_ICONS.indexOf(String(x.icon || '')) >= 0 ? String(x.icon) : 'flask', color: cleanColor(x.color) || '#0b3b4f' });
    }
  }
  return out;
}
function cleanSecmeta(src, secs) {
  const out = {};
  const raw = src && typeof src === 'object' && src.secmeta && typeof src.secmeta === 'object' && !Array.isArray(src.secmeta) ? src.secmeta : {};
  const ok = new Set(SECTIONS.map(x => x.id));
  for (const sem of SEMS) for (const x of ((secs || {})[sem] || [])) ok.add(x.id);
  for (const k of Object.keys(raw).slice(0, 80)) {
    const id = secCode(k);
    if (!id || !ok.has(id) || !raw[k] || typeof raw[k] !== 'object') continue;
    const m = {}, ar = cleanText(raw[k].ar, 80), en = cleanText(raw[k].en, 80), ds = cleanText(raw[k].ds, 160);
    if (ar) m.ar = ar;
    if (raw[k].en !== undefined) m.en = en;
    if (ds) m.ds = ds;
    if (SEC_ICONS.indexOf(String(raw[k].icon || '')) >= 0) m.icon = String(raw[k].icon);
    if (cleanColor(raw[k].color)) m.color = cleanColor(raw[k].color);
    if (Object.keys(m).length) out[id] = m;
  }
  return out;
}
function sectionsOf(data, sem) {
  const extra = (data && data.subjects && data.subjects[sem]) || {};
  const hid = (data && data.hidden && data.hidden[sem]) || {};
  const ren = (data && data.renames) || {};
  const meta = (data && data.secmeta) || {};
  const list = SECTIONS.map(s => {
    const subs = [];
    if (sem !== 's2') {
      for (const x of s.subs) {
        if ((hid[s.id] || []).indexOf(x.id) >= 0) continue;
        subs.push({ id: x.id, ar: ren[s.id + '/' + x.id] || x.ar, base: 1 });
      }
    }
    for (const x of (extra[s.id] || [])) subs.push({ id: x.id, ar: x.ar });
    return { id: s.id, ar: s.ar, en: s.en, subs };
  });
  /* الأقسام اللي اتضافت من اللوحة، وموادها من نفس خريطة المواد */
  for (const x of (((data && data.secs) || {})[sem] || [])) {
    const subs = (extra[x.id] || []).map(v => ({ id: v.id, ar: v.ar }));
    list.push({ id: x.id, ar: x.ar, en: x.en || '', ds: x.ds || '', icon: x.icon || '', color: x.color || '', custom: 1, subs });
  }
  return list.map(s => {
    const m = meta[s.id];
    if (!m) return s;
    const o = Object.assign({}, s);
    if (m.ar) o.ar = m.ar;
    if (m.en !== undefined) o.en = m.en;
    if (m.ds) o.ds = m.ds;
    if (m.icon) o.icon = m.icon;
    if (m.color) o.color = m.color;
    return o;
  });
}
/* كل مواد القسم في الترمين (المادة بتتحمل بقسم وكود بس) */
function subsIn(section, data) {
  const out = [];
  for (const sem of SEMS) {
    const s = sectionsOf(data, sem).find(x => x.id === section);
    if (s) for (const x of s.subs) out.push({ id: x.id, ar: x.ar, sem, base: !!x.base });
  }
  return out;
}
const withSections = d => Object.assign({}, d, { sections: sectionsOf(d, 's1'), sections2: sectionsOf(d, 's2') });
/* القسم موجود في أي ترم (أصلي أو مضاف) */
const findSec = (id, data) => { for (const sem of SEMS) { const s = sectionsOf(data, sem).find(x => x.id === id); if (s) return s; } return null; };
/* صفوف تاب المواد: كل مادة في القسم والترم، وعدد ملفاتها، والمتشالة كمان */
function subsView(data, sem, section, list) {
  const sec = sectionsOf(data, sem).find(x => x.id === section) || { subs: [] };
  const hid = ((data.hidden || {})[sem] || {})[section] || [];
  const base = ((SECTIONS.find(x => x.id === section) || {}).subs) || [];
  const rows = sec.subs.map(x => ({ id: x.id, ar: x.ar, base: !!x.base, hidden: false, files: list.filter(f => f.section === section && f.subject === x.id).length }));
  for (const id of hid) {
    const b = base.find(x => x.id === id);
    if (b) rows.push({ id: b.id, ar: b.ar, base: true, hidden: true, files: 0 });
  }
  return {
    sem, section,
    rows,
    total: { subs: rows.filter(r => !r.hidden).length, files: rows.filter(r => !r.hidden).reduce((a, r) => a + r.files, 0) }
  };
}

// محتوى الصفحة الرئيسية: المواعيد والإعلانات والروابط (بيتحفظ في Supabase أو على القرص)
const SITE_PATH = '_site/content.json';
const LOCAL_SITE = path.join(DATA, 'site.json');


const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8' };
// أيقونات التطبيق محفوظة base64 في icons.json وبتتقدّم من نفس السيرفر
const ICONS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'icons.json'), 'utf8')); } catch (e) { return {}; } })();
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
const authed = req => !CODE || req.headers['x-code'] === CODE;

function validTarget(section, subject, data) {
  if (!findSec(section, data)) return null;
  const hit = subsIn(section, data).find(x => x.id === subject);
  return hit ? { section, subject: hit.id, sem: hit.sem } : null;
}
const siteOr = async () => { try { return await readSite(); } catch (e) { return cleanSite(null); } };

// مسار المرفق جوه الموقع: /m/<اسم>.jpg — الاسم بس اللي بيتحفظ في المحتوى
const cleanMedia = v => {
  const u = String(v == null ? '' : v).trim().slice(0, 80);
  return /^\/m\/[A-Za-z0-9]+\.(?:jpg|png|mp3|m4a)$/.test(u) ? u : '';
};
const cleanText = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
const cleanUrl = v => { const u = String(v || '').trim().slice(0, 400); return /^(https?:\/\/|mailto:)/i.test(u) ? u : ''; };
function cleanSite(input) {
  const src = input && typeof input === 'object' ? input : {};
  const arr = v => (Array.isArray(v) ? v.slice(0, 80) : []);
  const secs = cleanSecs(src);
  const subjects = cleanSubjects(src, secs), renames = cleanRenames(src), hidden = cleanHidden(src);
  const self = { subjects, renames, hidden };
  const out = { exams: [], announcements: [], links: [], subLinks: {}, subjects, renames, hidden, secs, secmeta: cleanSecmeta(src, secs) };
  for (const x of arr(src.exams)) {
    if (!x || typeof x !== 'object') continue;
    const title = cleanText(x.title, 120), at = cleanText(x.at, 30);
    if (!title || !/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2})?$/.test(at)) continue;
    out.exams.push({ title, at, place: cleanText(x.place, 80) });
  }
  for (const x of arr(src.announcements)) {
    if (!x || typeof x !== 'object') continue;
    const text = cleanText(x.text, 600);
    if (!text) continue;
    const a = { text, at: cleanText(x.at, 60), link: cleanUrl(x.link) };
    const img = cleanMedia(x.image), vo = cleanMedia(x.voice);
    if (img) { a.image = img; a.isize = Math.max(0, Math.min(20 * 1024 * 1024, Math.round(Number(x.isize) || 0))); }
    if (vo) { a.voice = vo; a.vdur = Math.max(0, Math.min(3600, Math.round(Number(x.vdur) || 0))); }
    out.announcements.push(a);
  }
  for (const x of arr(src.links)) {
    if (!x || typeof x !== 'object') continue;
    const title = cleanText(x.title, 120), url = cleanUrl(x.url);
    if (!title || !url) continue;
    out.links.push({ title, url, note: cleanText(x.note, 140) });
  }
  /* روابط كل مادة: مفتاحها "القسم/المادة"، والاسم والرابط بس اللي بيتحفظوا */
  const subs = src.subLinks && typeof src.subLinks === 'object' && !Array.isArray(src.subLinks) ? src.subLinks : {};
  for (const k of Object.keys(subs).slice(0, 400)) {
    const parts = String(k).split('/');
    const t = validTarget(parts[0], parts[1], self);
    if (!t) continue;
    const rows = [];
    for (const x of (Array.isArray(subs[k]) ? subs[k] : []).slice(0, 30)) {
      if (!x || typeof x !== 'object') continue;
      const title = cleanText(x.title, 120), url = cleanUrl(x.url);
      if (title && url) rows.push({ title, url });
    }
    if (rows.length) out.subLinks[t.section + '/' + t.subject] = rows;

  /* مكتبة الكروت اليومية: الترتيب اللي بيتقدّم يوم بيوم، وكارت مكتوب ليوم معيّن */
  out.cards = [];
  for (const x of (Array.isArray(src.cards) ? src.cards : []).slice(0, 300)) {
    if (!x || typeof x !== 'object') continue;
    const h = cleanText(x.h || x.title, 140);
    const raw = Array.isArray(x.b || x.body) ? (x.b || x.body) : String(x.body || '').split('\n');
    const b = raw.map(l => cleanText(l, 500)).filter(Boolean).slice(0, 14);
    if (!h && !b.length) continue;
    out.cards.push({ t: cleanText(x.t || x.type, 20), h, b, s: cleanText(x.s || x.source, 180) });
  }
  out.daily = [];
  for (const x of (Array.isArray(src.daily) ? src.daily : []).slice(0, 400)) {
    if (!x || typeof x !== 'object') continue;
    const date = cleanText(x.date, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    out.daily.push({ date, type: cleanText(x.type, 20), title: cleanText(x.title, 140), body: cleanText(x.body, 900), source: cleanText(x.source, 180) });
  }
  }
  out.exams.sort((a, b) => a.at.localeCompare(b.at));
  return out;
}

let siteLoad = null;
async function readSite() {
  if (!CLOUD) {
    try { return cleanSite(JSON.parse(fs.readFileSync(LOCAL_SITE, 'utf8'))); } catch { return cleanSite(null); }
  }
  const hit = cacheGet('site');
  if (hit) return hit;
  if (netDown() && snapSite) return snapSite;
  /* طلب واحد للتخزين بالكتير: لو ٢٠ زائر فتحوا في نفس اللحظة، كلهم بيستنّوا نفس القراءة */
  if (siteLoad) return siteLoad;
  const gen = siteGen;
  siteLoad = (async () => {
    try {
      const r = await stGetJson(SITE_PATH);
      if (r.ok && r.body && typeof r.body === 'object') {
        const data = cleanSite(r.body);
        snapSite = data; saveSnap(snapPath('site.json'), data);
        markNetUp();
        return gen === siteGen ? cacheSet('site', data) : data;
      }
    } catch (e) { markNetDown(); console.error('site_failed · بنقرا من اللقطة المحلية:', e.message); }
    if (snapSite) return snapSite;
    return cleanSite(null);
  })().finally(() => { siteLoad = null; });
  return siteLoad;
}

async function writeSite(data) {
  const body = JSON.stringify(data);
  if (!CLOUD) {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(LOCAL_SITE, body);
    invalidateSite();
    return;
  }
  const up = await stPutJson(SITE_PATH, body);
  if (!up.ok) throw new Error('site_save_failed ' + JSON.stringify(up.body));
  invalidateSite();
}

// اشتراكات الإشعارات (زي محتوى الصفحة: في Supabase أو على القرص محليًا)
const SUBS_PATH = '_site/push-subs.json';
async function readSubs() {
  if (!CLOUD) {
    try { const a = JSON.parse(fs.readFileSync(path.join(DATA, 'push-subs.json'), 'utf8')); return Array.isArray(a) ? a : []; } catch { return []; }
  }
  const r = await stGetJson(SUBS_PATH);
  return Array.isArray(r.body) ? r.body : [];
}
async function writeSubs(list) {
  const body = JSON.stringify(list);
  if (!CLOUD) {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(path.join(DATA, 'push-subs.json'), body);
    return;
  }
  const up = await stPutJson(SUBS_PATH, body);
  if (!up.ok) throw new Error('subs_save_failed');
}
// ===== إحصائيات الزيارات: أرقام مجهولة بس، في نفس مكان تخزين المحتوى =====
// مفيش أسماء ولا إيميلات ولا عناوين IP، ومفيش سجل تصفح لحد. اللي بيتحفظ:
// عدّاد لكل يوم، وبصمة مختصرة (هاش) لكل جهاز عشان نقدر نقول «أجهزة مختلفة».
// العدّادات في الذاكرة وبتتحفظ على التخزين كل شوية، والقراءة بكود الرفع بس.
const STATS_PATH = '_site/stats.json';
const LOCAL_STATS = path.join(DATA, 'stats.json');
const STATS_KEEP = 365;         // آخر 365 يوم وبس، والباقي بيتشال
const STATS_DEV_CAP = 6000;     // أقصى عدد بصمات أجهزة بنحفظها في اليوم الواحد
const STATS_TZ = 'Africa/Cairo';
const STATS_FLUSH_MS = Math.max(15000, parseInt(process.env.STATS_FLUSH_MS || '60000', 10));
const STATS_RETRY_MS = 60 * 1000;

let stats = null, statsLoad = null, statsDirty = false, statsTimer = null, statsBusy = false, statsNoWrite = false, statsRetryAt = 0;
const hitSeen = new Map();

/* يوم القاهرة مش يوم السيرفر: الحدود بتتغير مع التوقيت الصيفي، وIntl بيتعامل معاها */
function cairoDay(t) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: STATS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t == null ? Date.now() : t));
  const g = k => (p.find(x => x.type === k) || {}).value || '';
  return g('year') + '-' + g('month') + '-' + g('day');
}
const blankDay = () => ({ v: 0, d: [], s: {}, f: {} });
function cleanStats(o) {
  const src = o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  if (!src) return null;
  const out = {
    v: 1,
    salt: /^[a-f0-9]{16,64}$/i.test(String(src.salt || '')) ? String(src.salt) : crypto.randomBytes(12).toString('hex'),
    days: {}
  };
  const days = src.days && typeof src.days === 'object' && !Array.isArray(src.days) ? src.days : {};
  for (const k of Object.keys(days).slice(0, 400)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const x = days[k] && typeof days[k] === 'object' ? days[k] : {};
    const d = blankDay();
    d.v = Math.max(0, Math.min(1e9, Math.round(Number(x.v) || 0)));
    d.d = (Array.isArray(x.d) ? x.d : []).slice(0, STATS_DEV_CAP)
      .filter(h => /^[a-f0-9]{8,32}$/i.test(String(h))).map(h => String(h).toLowerCase());
    for (const s of Object.keys(x.s && typeof x.s === 'object' ? x.s : {}).slice(0, 200)) {
      const n = Math.round(Number(x.s[s]) || 0);
      if (n > 0 && SECTIONS.some(v => v.id === s)) d.s[s] = n;
    }
    for (const f of Object.keys(x.f && typeof x.f === 'object' ? x.f : {}).slice(0, 5000)) {
      const n = Math.round(Number(x.f[f]) || 0);
      if (n > 0 && /^[a-f0-9]{8,24}$/i.test(f)) d.f[f] = n;
    }
    out.days[k] = d;
  }
  return out;
}
async function readStatsFile() {
  if (!CLOUD) {
    try { return { ok: true, data: cleanStats(JSON.parse(fs.readFileSync(LOCAL_STATS, 'utf8'))) }; }
    catch (e) { return { ok: e.code === 'ENOENT', data: null }; }
  }
  const r = await stGetJson(STATS_PATH);
  if (r.ok && r.body && typeof r.body === 'object') return { ok: true, data: cleanStats(r.body) };
  const missing = r.status === 404 || !!(r.body && (r.body.error === 'not_found' || r.body.error === 'Not found'));
  return { ok: missing, data: null };
}
async function writeStatsFile(o) {
  const body = JSON.stringify(o);
  if (!CLOUD) { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(LOCAL_STATS, body); return; }
  const up = await stPutJson(STATS_PATH, body);
  if (!up.ok) throw new Error('stats_save_failed ' + JSON.stringify(up.body));
}
/* لو مقدرناش نقرا الأرقام القديمة من التخزين، بنوقف التسجيل في التشغيل ده
   بدل ما نكتب فوقها أصفار — الأرقام الحقيقية أهم من يوم ناقص. */
async function ensureStats() {
  if (stats) return stats;
  /* لو القراءة فشلت، منستنّاش دقيقة قبل ما نحاول تاني — قبل كده كان كل /api/hit
     (يعني كل فتح صفحة) بيعمل قراءة جديدة من التخزين لما القراءة تفشل. */
  if (Date.now() < statsRetryAt) return null;
  if (!statsLoad) statsLoad = (async () => {
    const r = await readStatsFile();
    if (!r.ok) {
      statsNoWrite = true; statsRetryAt = Date.now() + STATS_RETRY_MS;
      console.error('stats: تعذّرت قراءة الأرقام، التسجيل متوقف مؤقتًا');
      return null;
    }
    /* قراءة ناجحة: الأرقام القديمة بقت في الإيد، فالتسجيل يرجع شغال */
    statsNoWrite = false;
    stats = r.data || { v: 1, salt: crypto.randomBytes(12).toString('hex'), days: {} };
    return stats;
  })().finally(() => { statsLoad = null; });
  return statsLoad;
}
function trimStats(o) {
  const keys = Object.keys(o.days).sort();
  while (keys.length > STATS_KEEP) delete o.days[keys.shift()];
}
function scheduleStatsFlush() {
  if (statsTimer) return;
  statsTimer = setTimeout(() => { statsTimer = null; flushStats(); }, STATS_FLUSH_MS);
  if (statsTimer.unref) statsTimer.unref();
}
async function flushStats() {
  if (!stats || !statsDirty || statsNoWrite) return;
  if (statsBusy) { scheduleStatsFlush(); return; }
  statsBusy = true; statsDirty = false;
  try { trimStats(stats); await writeStatsFile(stats); }
  catch (e) { console.error('stats_save', e.message); statsDirty = true; scheduleStatsFlush(); }
  finally { statsBusy = false; }
}
/* بصمة الجهاز: الهاش بس اللي بيتحفظ، ومعاه ملح السيرفر، فمش بيرجع لأي جهاز بعينه */
function devHash(dev) {
  const s = String(dev || '').trim().slice(0, 80);
  if (!/^[A-Za-z0-9]{8,80}$/.test(s)) return '';
  return crypto.createHmac('sha256', String(stats.salt || 's84')).update(s).digest('hex').slice(0, 12);
}
/* v = زيارة (صفحة اتفتحت) · s = قسم اتفتح · f = ملف اتفتح أو اتحمّل */
function recordHit(kind, val, dev) {
  const st = stats;
  if (!st || statsNoWrite) return false;
  const h = devHash(dev);
  if (!h) return false;
  const now = Date.now();
  const gate = h + '|' + Math.floor(now / 60000);
  const n = (hitSeen.get(gate) || 0) + 1;
  if (n > 150) return false;                       /* سقف بسيط ضد التضخيم */
  hitSeen.set(gate, n);
  if (hitSeen.size > 30000) hitSeen.clear();
  const key = cairoDay(now);
  const d = st.days[key] || (st.days[key] = blankDay());
  if (kind === 'v') {
    d.v++;
    if (d.d.length < STATS_DEV_CAP && d.d.indexOf(h) < 0) d.d.push(h);
  } else if (kind === 's') {
    if (!SECTIONS.some(x => x.id === val)) return false;
    d.s[val] = (d.s[val] || 0) + 1;
  } else if (kind === 'f') {
    if (!/^[a-f0-9]{8,24}$/i.test(String(val || ''))) return false;
    const f = String(val).toLowerCase();
    d.f[f] = (d.f[f] || 0) + 1;
  } else return false;
  statsDirty = true;
  scheduleStatsFlush();
  return true;
}
/* آخر n يوم في القاهرة، الأحدث في الآخر */
function dayKeysBack(n, base) {
  const out = [];
  const t = base == null ? Date.now() : base;
  for (let i = n - 1; i >= 0; i--) {
    const k = cairoDay(t - i * 86400000);
    if (out.indexOf(k) < 0) out.push(k);
  }
  return out;
}
/* تاريخ يوم محدد → وقت ثابت نص النهار UTC، عشان dayKeysBack تحسب أيام القاهرة صح */
function dayStamp(k) {
  const t = Date.parse(k + 'T12:00:00Z');
  return isNaN(t) ? Date.now() : t;
}
function aggregate(days, keys) {
  const devs = new Set();
  const sec = {}, fil = {};
  let visits = 0, fileOpens = 0;
  for (const k of keys) {
    const d = days[k]; if (!d) continue;
    visits += d.v || 0;
    for (const h of d.d || []) devs.add(h);
    for (const s in d.s || {}) sec[s] = (sec[s] || 0) + d.s[s];
    for (const f in d.f || {}) { fil[f] = (fil[f] || 0) + d.f[f]; fileOpens += d.f[f]; }
  }
  const top = (o, max) => Object.keys(o).map(k => [k, o[k]]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, max);
  const all = Object.keys(days).sort();
  return {
    keys,
    visits, devices: devs.size, fileOpens,
    sections: top(sec, 5).map(x => ({ id: x[0], n: x[1] })),
    files: top(fil, 5).map(x => ({ id: x[0], n: x[1] })),
    firstDay: all.length ? all[0] : null
  };
}

function cleanSub(x) {
  if (!x || typeof x !== 'object') return null;
  const endpoint = String(x.endpoint || '').trim().slice(0, 700);
  const k = (x.keys && typeof x.keys === 'object') ? x.keys : {};
  const p256dh = String(k.p256dh || '').trim(), auth = String(k.auth || '').trim();
  if (!/^https:\/\//i.test(endpoint) || !p256dh || !auth) return null;
  return { endpoint, keys: { p256dh: p256dh.slice(0, 200), auth: auth.slice(0, 100) }, at: new Date().toISOString() };
}
// بكت خاص (public:false) بيتعمل أول مرة. اللي بيقراه هو السيرفر بمفتاح الخدمة بس.
async function ensurePrivateBucket() {
  const has = await sb('/storage/v1/bucket/' + PRIV_BUCKET);
  if (has.ok) return true;
  await sb('/storage/v1/bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: PRIV_BUCKET, name: PRIV_BUCKET, public: false }) });
  const again = await sb('/storage/v1/bucket/' + PRIV_BUCKET);
  return again.ok;
}
// مفاتيح VAPID: من متغيرات البيئة لو موجودة، وإلا بتتولّد مرة واحدة وتتحفظ في المكان الخاص
const VAPID_RETRY_MS = 5 * 60 * 1000;
async function getVapid() {
  if (vapidCache) return vapidCache;
  /* لو المحاولة فشلت، مبنحاولش مع كل فتح صفحة (/api/push/status بيتنده مع كل تحميل): استراحة ٥ دقايق */
  if (Date.now() < vapidRetryAt) throw new Error('vapid_backoff');
  try {
    if (VAPID_PUB && VAPID_PRIV) {
      vapidCache = { publicKey: VAPID_PUB, privateKey: VAPID_PRIV, subject: VAPID_SUBJECT };
      return vapidCache;
    }
    const wp = require('./push.js');
    if (!CLOUD) {
      try { const j = JSON.parse(fs.readFileSync(path.join(DATA, 'vapid.json'), 'utf8')); if (j && j.privateKey && j.publicKey) { vapidCache = j; return j; } } catch {}
      const k = wp.generateKeys();
      const obj = { publicKey: k.publicKey, privateKey: k.privateKey, subject: VAPID_SUBJECT, at: new Date().toISOString() };
      fs.mkdirSync(DATA, { recursive: true });
      fs.writeFileSync(path.join(DATA, 'vapid.json'), JSON.stringify(obj));
      vapidCache = obj;
      return obj;
    }
    const got = S3ON ? await stGetJson(PRIV_BUCKET + '/vapid.json')
                     : await sb('/storage/v1/object/' + PRIV_BUCKET + '/vapid.json?cb=' + Date.now());
    if (got.ok && got.body && typeof got.body === 'object' && got.body.privateKey && got.body.publicKey) { vapidCache = got.body; return got.body; }
    if (!S3ON && !(await ensurePrivateBucket())) throw new Error('vapid_bucket_failed');
    const k = wp.generateKeys();
    const obj = { publicKey: k.publicKey, privateKey: k.privateKey, subject: VAPID_SUBJECT, at: new Date().toISOString() };
    const up = S3ON ? await stPutJson(PRIV_BUCKET + '/vapid.json', JSON.stringify(obj))
                    : await sb('/storage/v1/object/' + PRIV_BUCKET + '/vapid.json', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'max-age=0, no-store' },
      body: JSON.stringify(obj) });
    if (!up.ok) throw new Error('vapid_save_failed ' + JSON.stringify(up.body));
    vapidCache = obj;
    return obj;
  } catch (e) {
    vapidRetryAt = Date.now() + VAPID_RETRY_MS;
    throw e;
  }
}

// بيتبعت بس للإعلانات والمواعيد. الملفات الجديدة مبتطلعش بره الموقع (بتتحسب في الجرس بس)
async function pushSend(msg) {
  let wp = null;
  try { wp = require('./push.js'); } catch (e) { console.error('push.js', e.message); return { ok: false, reason: 'sender_missing' }; }
  let keys = null;
  try { keys = await getVapid(); } catch (e) { console.error('vapid', e.message); return { ok: false, reason: 'vapid_failed' }; }
  if (!keys) return { ok: false, reason: 'vapid_missing' };
  const list = await readSubs();
  if (!list.length) return { ok: true, sent: 0, total: 0 };
  const payload = JSON.stringify(msg);
  const alive = [];
  let sent = 0;
  for (const sub of list) {
    try {
      const r = await wp.send(sub, payload, { publicKey: keys.publicKey, privateKey: keys.privateKey, subject: keys.subject || VAPID_SUBJECT });
      if (r.status === 404 || r.status === 410) continue;   /* الاشتراك اتشال من المتصفح */
      alive.push(sub);
      if (r.ok) sent++;
      else console.error('push', r.status, r.error);
    } catch (e) { console.error('push', e.message); alive.push(sub); }
  }
  if (alive.length !== list.length) { try { await writeSubs(alive); } catch (e) {} }
  return { ok: true, sent, total: list.length };
}

async function sb(p, opts = {}) {
  const r = await fetch(SB_URL + p, { ...opts, headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, ...(opts.headers || {}) } });
  const text = await r.text();
  let body = null; try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { ok: r.ok, status: r.status, body };
}

// ===== طبقة تخزين واحدة للكائنات (Tigris أو Supabase) =====
// نفس أسماء المفاتيح بالظبط في الحالتين، فمسارات الملفات ما بتتغيرش.
const stGetJson = async key => {
  if (!S3ON) return sb('/storage/v1/object/' + BUCKET + '/' + key + '?cb=' + Date.now());
  const r = await s3.get(key);
  if (!r.ok) return { ok: false, status: r.status, body: null };
  try { return { ok: true, status: 200, body: JSON.parse(r.buf.toString('utf8')) }; }
  catch (e) { return { ok: false, status: 200, body: null }; }
};
const stPutJson = async (key, body) => {
  if (!S3ON) return sb('/storage/v1/object/' + BUCKET + '/' + key, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'max-age=0, no-store' }, body });
  return s3.put(key, Buffer.from(body), 'application/json');
};
const stPutBuf = async (key, buf, type, upsert) => {
  if (!S3ON) return sb('/storage/v1/object/' + BUCKET + '/' + key, { method: 'POST', headers: { 'Content-Type': type, 'x-upsert': upsert ? 'true' : 'false', 'cache-control': 'public, max-age=31536000' }, body: buf });
  if (!upsert) { const h = await s3.head(key); if (h.ok) return { ok: false, status: 409, body: { error: 'exists' } }; }
  return s3.put(key, buf, type);
};
const stDel = async key => {
  if (!S3ON) return sb('/storage/v1/object/' + BUCKET + '/' + key, { method: 'DELETE' });
  return s3.del(key);
};
// مصدر بايتات الملف: Tigris بطلب موقّع من السيرفر، أو لينك Supabase العام
async function openFileStream(f) {
  if (S3ON) {
    const r = await s3.getStream(objPath(f));
    if (!r.ok) throw new Error('upstream ' + r.status);
    return { body: Readable.fromWeb(r.body), len: r.size || 0 };
  }
  const url = `${SB_URL}/storage/v1/object/public/${BUCKET}/${objPath(f)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok || !r.body) throw new Error('upstream ' + r.status);
  return { body: Readable.fromWeb(r.body), len: Number(r.headers.get('content-length') || 0) };
}

const objPath = f => `${f.section}/${f.subject}/${f.id}.pdf`;

// ===== تخزين مرفقات الإعلانات (نفس بكت الموقع، تحت _site/media) =====
const mediaObj = n => `${MEDIA_DIR}/${n}`;
const mediaName = u => { const m = /^\/m\/([A-Za-z0-9]+\.(?:jpg|png|mp3|m4a))$/.exec(String(u || '')); return m ? m[1] : ''; };
function siteMedia(data) {
  const set = new Set();
  for (const a of (data && data.announcements) || []) {
    for (const k of ['image', 'voice']) { const n = mediaName(a && a[k]); if (n) set.add(n); }
  }
  return set;
}
// النوع من أول بايتات الملف مش من الاسم
function sniffMedia(kind, buf) {
  if (!buf || !buf.length) return '';
  if (kind === 'image') {
    if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
    if (buf.length > 8 && buf.slice(0, 8).equals(PNG_MAGIC)) return 'image/png';
    return '';
  }
  if (buf.slice(0, 3).toString('latin1') === 'ID3') return 'audio/mpeg';
  if (buf.length > 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  if (buf.length > 12 && buf.slice(4, 8).toString('latin1') === 'ftyp') return 'audio/mp4';
  return '';
}
const EXT_OF = { 'image/jpeg': 'jpg', 'image/png': 'png', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a' }; 

async function putMedia(name, buf, mime) {
  if (!CLOUD) {
    fs.mkdirSync(LOCAL_UP, { recursive: true });
    fs.writeFileSync(path.join(LOCAL_UP, name), buf);
    return;
  }
  const up = await stPutBuf(mediaObj(name), buf, mime, true);
  if (!up.ok) throw new Error('media_save_failed ' + JSON.stringify(up.body));
}
async function delMedia(name) {
  if (!MEDIA_RE.test(String(name || ''))) return;
  if (!CLOUD) { try { fs.unlinkSync(path.join(LOCAL_UP, name)); } catch (e) {} return; }
  await stDel(mediaObj(name));
}

// ===== كاش قصير في الذاكرة =====
// الملفات ومحتوى الصفحة بيتغيّروا بس وقت الرفع/التعديل، فمش لازم نسأل Supabase في كل فتح صفحة.
// CACHE_TTL بالثواني (افتراضي 300 = ٥ دقايق). صفر = الكاش مقفول.
// كل قراءة من التخزين = اتصال خارجي جديد، فكل ما الكاش يطول الاتصالات الخارجية تقل.
// المحتوى بيتغيّر بس وقت الرفع/التعديل، وساعتها بنلغي الكاش على طول (invalidateSite/invalidateFiles).
const CACHE_TTL = Math.max(0, parseInt(process.env.CACHE_TTL || '300', 10)) * 1000;
const CACHE = { files: { at: 0, data: null }, site: { at: 0, data: null }, filesJson: { at: 0, data: null }, siteJson: { at: 0, data: null } };
const cacheGet = k => (CACHE_TTL && CACHE[k].data !== null && Date.now() - CACHE[k].at < CACHE_TTL) ? CACHE[k].data : null;
const cacheSet = (k, v) => { CACHE[k] = { at: Date.now(), data: v }; return v; };
const cacheClear = k => { CACHE[k] = { at: 0, data: null }; };
/* نسخة جاهزة من الرد نفسه: توفير تحويل JSON لكل طلب وقت الضغط */
/* gen بيتزوّد مع كل تعديل: قراءة كانت شغالة وقت التعديل ما تحفظش نتيجتها القديمة في الكاش */
let filesGen = 0, siteGen = 0;
const invalidateFiles = () => { filesGen++; cacheClear('files'); cacheClear('filesJson'); };
/* لو الشبكة وقعت مرة، منحاولش تاني لمدة دقيقة ونقرا من اللقطة على طول — الصفحة تفتح فورًا */
let netDownUntil = 0;
const netDown = () => Date.now() < netDownUntil;
const markNetDown = () => { netDownUntil = Date.now() + 60 * 1000; };
const markNetUp = () => { netDownUntil = 0; };
const invalidateSite = () => { siteGen++; cacheClear('site'); cacheClear('siteJson'); };

// ===== لقطة محلية: الموقع يفضل شغال لو الشبكة الخارجة وقعت =====
// قايمة الملفات ومحتوى الصفحة بيتحفظوا في لقطة جوه الكونتاينر (وفي الريبو نسخة ابتدائية).
// لو Supabase مش متاح، بنقرا من اللقطة بدل ما الصفحة تطلع فاضية أو ترجع خطأ.
const SNAP_SEED = path.join(__dirname, 'snapshot');
const SNAP_LIVE = path.join(DATA, 'snapshot');
const snapPath = n => path.join(SNAP_LIVE, n);
function readSnap(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } }
const snapLast = new Map();
function saveSnap(p, v) {
  try {
    const body = JSON.stringify(v);
    if (snapLast.get(p) === body) return;      /* مفيش تغيير: مش بنكتب على القرص */
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, body);
    snapLast.set(p, body);
  } catch (e) { console.error('snap_save', e.message); }
}
/* بكت Tigris خاص: مفيش لينك عام للملفات، كل التحميل بيمر على السيرفر الموقّع */
const publicUrl = f => S3ON ? '' : `${SB_URL}/storage/v1/object/public/${BUCKET}/${objPath(f)}`;
let snapFiles = (() => { const a = readSnap(snapPath('files.json')) || readSnap(path.join(SNAP_SEED, 'files.json')); return Array.isArray(a) ? a : null; })();
let snapSite = (() => { const x = readSnap(snapPath('site.json')) || readSnap(path.join(SNAP_SEED, 'site.json')); return x && typeof x === 'object' ? cleanSite(x) : null; })();
/* تحديث اللقطة كل 30 دقيقة وقت ما الشبكة شغالة (كانت 10 دقايق: ٣ أضعاف الاتصالات لنفس الفايدة) */
setInterval(() => { invalidateFiles(); invalidateSite(); listFiles().catch(() => {}); readSite().catch(() => {}); }, 30 * 60 * 1000).unref();

/* ===== قائمة الملفات بقت في Tigris جنب محتوى الصفحة =====
   قبل كده كانت بتتقرا من جدول Supabase مع كل فتح صفحة (egress من Supabase).
   دلوقتي المصدر الوحيد للقراءة هو _site/files.json في نفس بكت المحتوى،
   وجدول Supabase بيفضل زي ما هو: نسخة تاريخية بنسجّل فيها الرفع، ومصدر
   أول مرة بس لو الملف لسه مش موجود في Tigris. */
const FILES_PATH = '_site/files.json';
const FILES_CAP = 2000;
let filesWrite = Promise.resolve();
const withFiles = fn => { const p = filesWrite.then(fn, fn); filesWrite = p.catch(() => {}); return p; };

/* نفس شكل الصف اللي كان جاي من Supabase بالظبط: id · section · subject · type · title · size · date */
const cleanFileRow = x => {
  if (!x || typeof x !== 'object') return null;
  const id = String(x.id || '').toLowerCase();
  if (!/^[a-f0-9]{6,32}$/.test(id)) return null;
  const section = String(x.section || '').slice(0, 40);
  const subject = String(x.subject || '').slice(0, 80);
  if (!section || !subject) return null;
  return {
    id, section, subject,
    type: String(x.type || 'other').slice(0, 20),
    title: String(x.title || '').slice(0, 300),
    size: Math.max(0, Math.round(Number(x.size) || 0)),
    date: String(x.date || '').slice(0, 40)
  };
};
const cleanFileList = a => {
  if (!Array.isArray(a)) return null;
  const out = [], seen = new Set();
  for (const x of a.slice(0, FILES_CAP)) {
    const r = cleanFileRow(x);
    if (r && !seen.has(r.id)) { seen.add(r.id); out.push(r); }
  }
  return out;
};
const notThere = r => !r.ok && (r.status === 404 || !!(r.body && (r.body.error === 'not_found' || r.body.error === 'Not found')));
/* أول قراءة بعد التحويل: بناخد صفوف Supabase مرة واحدة ونكتبها في Tigris.
   بعد كده Supabase مش بيدخل مسار القراءة خالص. */
async function filesFromSupabase() {
  const r = await sb('/rest/v1/files?select=id,section,subject,type,title,size,created_at&order=created_at.desc&limit=' + FILES_CAP);
  if (!r.ok) throw new Error('list_failed');
  const list = cleanFileList(r.body.map(row => ({ id: row.id, section: row.section, subject: row.subject, type: row.type, title: row.title, size: row.size, date: row.created_at })));
  if (!list) throw new Error('list_bad');
  return list;
}
/* قراءة من غير الكاش: للتعديل، عشان مبنكتبش فوق قائمة قديمة */
async function readFilesFresh() {
  const r = await stGetJson(FILES_PATH);
  if (r.ok) {
    const list = cleanFileList(r.body);
    if (!list) throw new Error('list_corrupt');
    return list;
  }
  if (!notThere(r)) throw new Error('list_unreadable ' + r.status);
  const list = await filesFromSupabase();
  const w = await stPutJson(FILES_PATH, JSON.stringify(list));
  if (!w.ok) throw new Error('list_write_failed');
  return list;
}

let filesLoad = null;
async function listFiles() {
  if (!CLOUD) return localFiles;
  const hit = cacheGet('files');
  if (hit) return hit;
  if (netDown() && snapFiles) return snapFiles;
  if (filesLoad) return filesLoad;
  const gen = filesGen;
  filesLoad = (async () => {
    try {
      const list = await readFilesFresh();
      snapFiles = list; saveSnap(snapPath('files.json'), list);
      markNetUp();
      return gen === filesGen ? cacheSet('files', list) : list;
    } catch (e) {
      markNetDown();
      console.error('list_failed · بنقرا من اللقطة المحلية:', e.message);
      if (snapFiles) return snapFiles;
      throw e;
    }
  })().finally(() => { filesLoad = null; });
  return filesLoad;
}

async function getFile(id) {
  if (!CLOUD) return localFiles.find(f => f.id === id) || null;
  try {
    const f = (await listFiles() || []).find(x => x && x.id === id);
    if (f) return { id: f.id, section: f.section, subject: f.subject, type: f.type, title: f.title, size: f.size };
  } catch (e) { console.error('get_failed · بنقرا من اللقطة المحلية:', e.message); }
  const f = (snapFiles || cacheGet('files') || []).find(x => x && x.id === id);
  return f ? { id: f.id, section: f.section, subject: f.subject, type: f.type, title: f.title, size: f.size } : null;
}

async function putFile(f, buf) {
  if (!CLOUD) {
    fs.writeFileSync(path.join(LOCAL_UP, f.id + '.pdf'), buf);
    localFiles.unshift(f); saveLocal();
    return;
  }
  const up = await stPutBuf(objPath(f), buf, 'application/pdf', false);
  if (!up.ok) throw new Error('upload_failed ' + JSON.stringify(up.body));
  const entry = cleanFileRow({ id: f.id, section: f.section, subject: f.subject, type: f.type, title: f.title, size: f.size, date: new Date().toISOString() });
  if (!entry) { await stDel(objPath(f)); throw new Error('bad_meta'); }
  try {
    await withFiles(async () => {
      const cur = await readFilesFresh();
      const next = [entry, ...cur.filter(x => x.id !== entry.id)].slice(0, FILES_CAP);
      const w = await stPutJson(FILES_PATH, JSON.stringify(next));
      if (!w.ok) throw new Error('list_write_failed');
      snapFiles = next; saveSnap(snapPath('files.json'), next);
    });
  } catch (e) {
    await stDel(objPath(f));
    throw new Error('list_failed ' + e.message);
  }
  invalidateFiles();
  /* نسخة تاريخية في Supabase: لو فشلت مش بنوقف الرفع، المصدر بقى Tigris */
  try {
    await sb('/rest/v1/files', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify([{ id: entry.id, section: entry.section, subject: entry.subject, type: entry.type, title: entry.title, size: entry.size }]) });
  } catch (e) { console.error('sb_mirror', e.message); }
}

async function delFile(f) {
  if (!CLOUD) {
    try { fs.unlinkSync(path.join(LOCAL_UP, f.id + '.pdf')); } catch {}
    localFiles = localFiles.filter(x => x.id !== f.id); saveLocal();
    return;
  }
  await stDel(objPath(f));
  await withFiles(async () => {
    const cur = await readFilesFresh();
    const next = cur.filter(x => x.id !== f.id);
    const w = await stPutJson(FILES_PATH, JSON.stringify(next));
    if (!w.ok) throw new Error('list_write_failed');
    snapFiles = next; saveSnap(snapPath('files.json'), next);
  });
  invalidateFiles();
  /* نفس الجدول القديم في Supabase: بنشيل الصف كمان عشان الملف مايسيبش أثر في أي مكان.
     لو فشل مش بنوقف الحذف، المصدر بقى Tigris. */
  try {
    const r = await sb('/rest/v1/files?id=eq.' + encodeURIComponent(f.id), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    if (!r.ok) console.error('sb_mirror_del', r.status);
  } catch (e) { console.error('sb_mirror_del', e.message); }
}

/* تغيير اسم الملف: الاسم بس اللي بيتغير في فهرس الملفات، مش مفتاح الأوبجكت في التخزين.
   عشان كده اللينكات والتحميلات بتفضل زي ما هي، وأي مكان بيقرا الاسم من الفهرس
   (صف الملف، صفحة المادة، البحث، إحصائيات الملفات، واسم ملف التحميل) بيشوف الاسم الجديد. */
async function renameFile(id, title) {
  if (!CLOUD) {
    const f = localFiles.find(x => x && x.id === id);
    if (!f) throw new Error('not_found');
    f.title = title; saveLocal(); invalidateFiles();
    return { id: f.id, title: f.title };
  }
  let out = null;
  await withFiles(async () => {
    const cur = await readFilesFresh();
    const i = cur.findIndex(x => x && x.id === id);
    if (i < 0) throw new Error('not_found');
    const row = Object.assign({}, cur[i], { title });
    const next = cur.slice(); next[i] = row;
    const w = await stPutJson(FILES_PATH, JSON.stringify(next));
    if (!w.ok) throw new Error('list_write_failed');
    snapFiles = next; saveSnap(snapPath('files.json'), next);
    out = row;
  });
  invalidateFiles();
  /* النسخة التاريخية في Supabase: الاسم بس. لو فشلت مش بنوقف التغيير، المصدر بقى Tigris. */
  try {
    const r = await sb('/rest/v1/files?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ title }) });
    if (!r.ok) console.error('sb_mirror_rename', r.status);
  } catch (e) { console.error('sb_mirror_rename', e.message); }
  return { id: out.id, section: out.section, subject: out.subject, type: out.type, title: out.title, size: out.size, date: out.date };
}

/* ترتيب الملفات: تحريك ملف خطوة واحدة لفوق أو لتحت جوه قسمه ومادته.
   الترتيب هو ترتيب فهرس الملفات نفسه، فبنبدّل مكان الملف مع الملف اللي جنبه
   واللي جنبه بينزل مكانه، من غير أي رفع أو إعادة تخزين للـPDF.
   العميل بيبعت الملف اللي هيتبدّل معاه (with) عشان يبقى نفس الصف اللي شايفه
   حتى لو كان فيه فلتر نوع شغال، ولو مش بعته بنجيب أقرب ملف في نفس الاتجاه. */
async function moveFile(id, withId, dir) {
  const step = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  if (!step && !withId) throw new Error('bad_dir');
  const same = (a, b) => !!(a && b && a.section === b.section && a.subject === b.subject);
  const swapIn = list => {
    const i = list.findIndex(x => x && x.id === id);
    if (i < 0) throw new Error('not_found');
    const f = list[i];
    let j = -1;
    if (withId) {
      j = list.findIndex(x => x && x.id === withId);
      if (j < 0 || !same(f, list[j])) throw new Error('not_found');
    } else {
      for (let k = i + step; k >= 0 && k < list.length; k += step) {
        if (same(f, list[k])) { j = k; break; }
      }
    }
    if (j < 0 || j === i) throw new Error('edge');
    const next = list.slice();
    next[i] = list[j]; next[j] = list[i];
    return next;
  };
  if (!CLOUD) {
    localFiles = swapIn(localFiles);
    saveLocal(); invalidateFiles();
    return { ok: true, id };
  }
  let next = null;
  await withFiles(async () => {
    const cur = await readFilesFresh();
    next = swapIn(cur);
    const w = await stPutJson(FILES_PATH, JSON.stringify(next));
    if (!w.ok) throw new Error('list_write_failed');
    snapFiles = next; saveSnap(snapPath('files.json'), next);
  });
  invalidateFiles();
  return { ok: true, id };
}

// ===== كاش الملفات: بنقدّم الملف من الكونتاينر بدل ما نطلب نفس البايتات من Supabase كل مرة =====
// الهدف: تقليل الـegress من Supabase. أول تحميل لملف بييجي من Supabase ويتحفظ هنا،
// والتحميلات اللي بعده بتتقدم من الكونتاينر (صفر egress على Supabase).
// لو الشبكة الخارجة واقعة، بنحوّل الطالب على لينك Supabase العام على طول (المتصفح بيجيبها بنفسه).
const FCACHE_MB = Math.max(0, parseInt(process.env.FILE_CACHE_MB || '200', 10));
const FCACHE_DIR = path.join(DATA, 'fcache');
const FCACHE_MAX = FCACHE_MB * 1024 * 1024;
const FCACHE_FILE_MAX = Math.max(0, parseInt(process.env.FILE_CACHE_FILE_MAX_MB || '60', 10)) * 1024 * 1024;
const FCACHE_TTL = Math.max(0, parseInt(process.env.FILE_CACHE_TTL_H || '72', 10)) * 3600 * 1000;
const fcache = new Map();            /* id → { size, at } */
let fcacheBytes = 0;

function fcacheEvict(keepId) {
  if (fcacheBytes <= FCACHE_MAX) return;
  const list = [...fcache.entries()].filter(([id]) => id !== keepId).sort((a, b) => a[1].at - b[1].at);
  for (const [id, v] of list) {
    if (fcacheBytes <= FCACHE_MAX) break;
    try { fs.unlinkSync(path.join(FCACHE_DIR, id + '.pdf')); } catch {}
    fcache.delete(id); fcacheBytes -= v.size;
  }
}
function fcacheLoad() {
  if (!FCACHE_MB) return;
  try {
    fs.mkdirSync(FCACHE_DIR, { recursive: true });
    for (const n of fs.readdirSync(FCACHE_DIR)) {
      const p = path.join(FCACHE_DIR, n);
      if (!/^[a-f0-9]+\.pdf$/.test(n)) { try { fs.unlinkSync(p); } catch {} continue; }
      const st = fs.statSync(p);
      if (FCACHE_TTL && Date.now() - st.mtimeMs > FCACHE_TTL) { try { fs.unlinkSync(p); } catch {} continue; }
      fcache.set(n.slice(0, -4), { size: st.size, at: st.mtimeMs });
      fcacheBytes += st.size;
    }
    fcacheEvict();
  } catch (e) { console.error('fcache_load', e.message); }
}
if (CLOUD) fcacheLoad();

const fileHeaders = (f, download, size) => {
  const name = encodeURIComponent(f.title + '.pdf');
  const h = { 'Content-Type': 'application/pdf', 'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${name}`, 'Cache-Control': 'public, max-age=604800' };
  if (size) h['Content-Length'] = String(size);
  return h;
};
const redirectPublic = (res, f, download) => {
  const name = encodeURIComponent(f.title + '.pdf');
  const url = `${SB_URL}/storage/v1/object/public/${BUCKET}/${objPath(f)}` + (download ? `?download=${name}` : '');
  res.writeHead(302, { Location: url, 'Cache-Control': 'public, max-age=300' });
  res.end();
};
function fcacheSend(req, res, f, download) {
  const e = fcache.get(f.id);
  if (!e) return false;
  const p = path.join(FCACHE_DIR, f.id + '.pdf');
  if (!fs.existsSync(p)) { fcache.delete(f.id); fcacheBytes -= e.size; return false; }
  e.at = Date.now();
  try { fs.utimesSync(p, new Date(), new Date()); } catch {}
  res.writeHead(200, fileHeaders(f, download, e.size));
  fs.createReadStream(p).on('error', () => res.end()).pipe(res);
  return true;
}
async function fcacheFetch(res, f, download) {
  const src = await openFileStream(f);
  const len = src.len;
  const canCache = FCACHE_MB > 0 && (!len || (FCACHE_FILE_MAX && len <= FCACHE_FILE_MAX));
  res.writeHead(200, fileHeaders(f, download, len || 0));
  const body = src.body;
  let out = null, tmp = '';
  if (canCache) {
    try { fs.mkdirSync(FCACHE_DIR, { recursive: true }); tmp = path.join(FCACHE_DIR, f.id + '.tmp'); out = fs.createWriteStream(tmp); } catch { out = null; }
  }
  body.on('data', c => { if (out && !out.write(c)) { body.pause(); out.once('drain', () => body.resume()); } });
  body.on('end', () => {
    if (!out) return;
    out.end(() => {
      try {
        const st = fs.statSync(tmp);
        if (FCACHE_FILE_MAX && st.size > FCACHE_FILE_MAX) { fs.unlinkSync(tmp); return; }
        fs.renameSync(tmp, path.join(FCACHE_DIR, f.id + '.pdf'));
        const prev = fcache.get(f.id);
        if (prev) fcacheBytes -= prev.size;
        fcache.set(f.id, { size: st.size, at: Date.now() });
        fcacheBytes += st.size;
        fcacheEvict(f.id);
      } catch (e) { try { fs.unlinkSync(tmp); } catch {} }
    });
  });
  body.on('error', () => { if (out) out.destroy(); if (!res.writableEnded) res.end(); });
  body.pipe(res);
}

function sendFile(req, res, f, download) {
  if (S3ON) {
    /* المتصفح ينزّل الملف من Tigris مباشرة بلينك موقّع مؤقت: السيرفر ميشيلش أي ترافيك ملفات */
    try {
      const name = encodeURIComponent(f.title + '.pdf');
      const url = s3.presignGet(objPath(f), {
        expires: 300,
        disposition: `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${name}`,
      });
      res.writeHead(302, { Location: url, 'Cache-Control': 'private, max-age=240' });
      return res.end();
    } catch (e) { console.error('presign · فشل توليد اللينك الموقّع:', e.message); }
    if (fcacheSend(req, res, f, download)) return;                 /* احتياطي: من الكونتاينر */
    fcacheFetch(res, f, download).catch(e => {
      const netErr = e.name === 'TypeError' || /timeout|abort|fetch failed|ECONN|ENOTFOUND|EAI_AGAIN/i.test(String(e.message));
      if (netErr) markNetDown();
      console.error('file_fetch · فشل التحميل من Tigris:', e.message);
      if (!res.headersSent) { res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Retry-After': '30' }); res.end('الملف مش متاح دلوقتي، جرّب تاني بعد شوية'); }
      else if (!res.writableEnded) res.end();
    });
    return;
  }
  if (CLOUD) {
    if (fcacheSend(req, res, f, download)) return;                 /* من الكونتاينر: صفر egress */
    if (netDown()) return redirectPublic(res, f, download);        /* الشبكة واقعة: المتصفح يجيبها بنفسه */
    fcacheFetch(res, f, download).catch(e => {
      const netErr = e.name === 'TypeError' || /timeout|abort|fetch failed|ECONN|ENOTFOUND|EAI_AGAIN/i.test(String(e.message));
      if (netErr) markNetDown();
      console.error('file_fetch · تحويل للمتصفح:', e.message);
      if (!res.headersSent) redirectPublic(res, f, download); else if (!res.writableEnded) res.end();
    });
    return;
  }
  const name = encodeURIComponent(f.title + '.pdf');
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': f.size, 'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${name}` });
  fs.createReadStream(path.join(LOCAL_UP, f.id + '.pdf')).pipe(res);
}

// ===== رفع على أجزاء: السيرفر الوسيط بيرفض أي طلب أكبر من 1 ميجا، فالملفات الكبيرة بتتبعت قطع =====
const UPJOBS = new Map();
const MJOBS = new Map();
const CHUNK_MAX = 1024 * 1024;
const JOB_TTL = 30 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [k, j] of UPJOBS) if (now - j.at > JOB_TTL) UPJOBS.delete(k);
  for (const [k, j] of MJOBS) if (now - j.at > JOB_TTL) MJOBS.delete(k);
}, 60 * 1000).unref();

function readBody(req, limit) {
  return new Promise(resolve => {
    const chunks = []; let n = 0, over = false, done = false;
    const finish = () => { if (done) return; done = true; resolve(over ? null : Buffer.concat(chunks)); };
    req.on('data', c => { n += c.length; if (n > limit) { over = true; req.destroy(); } else chunks.push(c); });
    req.on('end', finish); req.on('aborted', finish); req.on('close', finish);
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);

  if (p === '/api/health') return json(res, 200, { ok: true, pid: process.pid, uptime: Math.round(process.uptime()) });

  if (p === '/api/config') return json(res, 200, { needsCode: !!CODE, storage: CLOUD ? 'cloud' : 'local', sections: SECTIONS, types: TYPES });

  if (p === '/api/push/status') {
    try {
      const k = await getVapid();
      /* المفتاح العام بس. المفتاح الخاص عمره ما بيطلع في أي رد. */
      return json(res, 200, { enabled: !!(k && k.publicKey), key: (k && k.publicKey) || null });
    } catch (e) { console.error('vapid', e.message); return json(res, 200, { enabled: false, key: null }); }
  }

  if (p === '/api/push/subscribe' && req.method === 'POST') {
    const buf = await readBody(req, 16384);
    if (!buf) return json(res, 413, { error: 'البيانات كبيرة' });
    let body = null;
    try { body = JSON.parse(buf.toString('utf8')); } catch { return json(res, 400, { error: 'البيانات غلط' }); }
    const sub = cleanSub(body);
    if (!sub) return json(res, 400, { error: 'الاشتراك غلط' });
    try {
      const list = await readSubs();
      const next = list.filter(x => x && x.endpoint !== sub.endpoint);
      next.push(sub);
      await writeSubs(next.slice(-3000));
    } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحفظ الاشتراك دلوقتي' }); }
    return json(res, 200, { ok: true });
  }

  /* تسجيل زيارة: بيتبعت من المتصفح من غير أي كود، وبيتحول لعدّاد مجهول على طول */
  if (p === '/api/hit' && req.method === 'POST') {
    const buf = await readBody(req, 4096);
    if (!buf) return json(res, 413, { error: 'البيانات كبيرة' });
    let body = null;
    try { body = JSON.parse(buf.toString('utf8')); } catch { return json(res, 400, { error: 'البيانات غلط' }); }
    try { await ensureStats(); } catch (e) { console.error('stats', e.message); }
    const ok = recordHit(String(body && body.k || ''), String(body && body.v || ''), req.headers['x-dev']);
    return json(res, 200, { ok: !!ok });
  }

  /* أرقام الزيارات: بكود إدارة المحتوى نفسه، ومفيش أي تفصيل عن أي زائر */
  if (p === '/api/stats' && req.method === 'GET') {
    if (!authed(req)) return json(res, 401, { error: 'الكود غلط' });
    const r = url.searchParams.get('range') || '7';
    const isDay = r === 'day';
    const allTime = r === 'all';   /* «الإجمالي»: كل الأيام المحفوظة، من غير أي مسح جديد للتخزين */
    const day = (url.searchParams.get('d') || '').trim();
    if (isDay && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return json(res, 400, { error: 'التاريخ غلط' });
    const n = r === 'today' ? 1 : r === '30' ? 30 : r === '90' ? 90 : 7;
    const week = dayKeysBack(7, isDay ? dayStamp(day) : null);
    try { await ensureStats(); } catch (e) { console.error('stats', e.message); }
    if (!stats) return json(res, 200, { range: r, day: isDay ? day : null, days: isDay ? 1 : allTime ? 0 : n, at: new Date().toISOString(), total: { visits: 0, devices: 0, files: 0 }, week: week.map(d => ({ d, n: 0 })), sections: [], files: [], firstDay: null, empty: true });
    /* الأيام المحفوظة كلها بتيجي من نفس الأوبجكت اللي في الذاكرة، فـ«الإجمالي» مفيش فيه أي قراءة زيادة */
    const keys = isDay ? [day] : allTime ? Object.keys(stats.days).sort() : dayKeysBack(n);
    const a = aggregate(stats.days, keys);
    let list = [];
    try { list = await listFiles(); } catch (e) {}
    const byId = new Map((list || []).map(f => [f.id, f]));
    return json(res, 200, {
      range: r,
      day: isDay ? day : null,
      days: isDay ? 1 : allTime ? keys.length : n,
      at: new Date().toISOString(),
      total: { visits: a.visits, devices: a.devices, files: a.fileOpens },
      week: week.map(d => ({ d, n: (stats.days[d] || {}).v || 0 })),
      sections: a.sections,
      files: a.files.map(x => {
        const f = byId.get(x.id);
        return { id: x.id, n: x.n, title: f ? f.title : 'ملف اتشال من الموقع', type: f ? f.type : 'other', section: f ? f.section : '' };
      }),
      firstDay: a.firstDay,
      empty: !a.visits && !a.fileOpens && !a.sections.length
    });
  }

  if (p === '/api/site' && req.method === 'GET') {
    try {
      let body = cacheGet('siteJson');
      if (!body) { body = JSON.stringify(withSections(await readSite())); cacheSet('siteJson', body); }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(body);
    } catch (e) { console.error(e); return json(res, 200, withSections(cleanSite(null))); }
  }

  /* فحص كود الرفع من غير ما نكتب أي حاجة (بيستخدمه محرر روابط المادة) */
  if (p === '/api/code' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'الكود غلط' });
    return json(res, 200, { ok: true });
  }

  if (p === '/api/site' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'الكود غلط' });
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > 300000) { req.destroy(); } else chunks.push(c); });
    await new Promise(done => req.on('end', done).on('aborted', done));
    let body = null;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return json(res, 400, { error: 'البيانات غلط' }); }
    /* لو العميل مش باعت subjects (نسخة قديمة من app.js في كاش المتصفح) منمسحهاش */
    let prev = null;
    try { prev = await readSite(); } catch (e) {}
    if (prev && body && typeof body === 'object' && !Array.isArray(body)) {
      for (const k of ['subjects', 'renames', 'hidden', 'secs', 'secmeta', 'cards', 'daily']) if (body[k] === undefined) body[k] = prev[k];
    }
    const data = cleanSite(body);
    try { await writeSite(data); } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحفظ دلوقتي' }); }
    /* المرفقات اللي اتشالت من الإعلانات بتتمسح من التخزين (المرفقات بس، مش أي حاجة تانية) */
    if (prev) {
      const keep = siteMedia(data);
      for (const n of siteMedia(prev)) if (!keep.has(n)) delMedia(n).catch(e => console.error('media_del', e.message));
    }
    /* إشعار خارجي للإعلان الجديد أو الميعاد الجديد بس */
    /* أول مرة (مفيش محتوى قديم) مش إشعارات، دي حالة أساس بنسجلها */
    if (prev && ((prev.announcements || []).length || (prev.exams || []).length)) {
      try {
        const oldA = new Set((prev.announcements || []).map(a => a.text));
        const oldE = new Set((prev.exams || []).map(e => e.title + '|' + e.at));
        const jobs = [];
        (data.announcements || []).forEach(a => { if (!oldA.has(a.text)) jobs.push({ title: 'إعلان جديد', body: a.text.slice(0, 160), url: '/', tag: 's84-ann', image: a.image || '' }); });
        (data.exams || []).forEach(e => {
          if (oldE.has(e.title + '|' + e.at)) return;
          const d = new Date(e.at);
          const when = isNaN(d) ? e.at : d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
          jobs.push({ title: 'ميعاد جديد: ' + e.title, body: when + (e.place ? ' · ' + e.place : ''), url: '/', tag: 's84-date' });
        });
        for (const j of jobs) await pushSend(j);
      } catch (e) { console.error('push', e.message); }
    }
    return json(res, 200, withSections(data));
  }

  /* ===== تاب المواد: قراءة مواد قسم في ترم، وإضافة/تعديل/حذف مادة (بكود الرفع) =====
     كل عملية بتتحفظ لوحدها على طول. مفيش حذف لمادة فيها ملفات: بيترفض وبيقول عدد الملفات. */
  if (p === '/api/subs' && req.method === 'GET') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const sem = url.searchParams.get('sem') === 's2' ? 's2' : 's1';
    const section = String(url.searchParams.get('section') || '');
    let data = null, list = [];
    try { data = await readSite(); } catch (e) { return json(res, 502, { error: 'مش قادر أقرا المحتوى دلوقتي' }); }
    const sec = findSec(section, data);
    if (!sec) return json(res, 400, { error: 'القسم غلط' });
    try { list = await listFiles(); } catch (e) { list = []; }
    return json(res, 200, subsView(data, sem, section, list));
  }

  if (p === '/api/subs' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const buf = await readBody(req, 20000);
    if (!buf) return json(res, 413, { error: 'البيانات كبيرة' });
    let body = null;
    try { body = JSON.parse(buf.toString('utf8')); } catch { return json(res, 400, { error: 'البيانات غلط' }); }
    const op = String((body && body.op) || '');
    const sem = body && body.sem === 's2' ? 's2' : 's1';
    const section = String((body && body.section) || '');
    let data = null, list = [];
    try { data = await readSite(); } catch (e) { return json(res, 502, { error: 'مش قادر أقرا المحتوى دلوقتي' }); }
    const sec = findSec(section, data);
    if (!sec) return json(res, 400, { error: 'القسم غلط' });
    try { list = await listFiles(); } catch (e) { return json(res, 502, { error: 'مش قادر أتأكد من ملفات المادة دلوقتي' }); }
    const id = subjId(body && body.id);
    const ar = cleanText(body && body.ar, 80);
    const filesOf = x => list.filter(f => f.section === section && f.subject === x).length;
    const subs = JSON.parse(JSON.stringify(data.subjects || blankMap()));
    const hidden = JSON.parse(JSON.stringify(data.hidden || blankMap()));
    const renames = Object.assign({}, data.renames || {});
    for (const k of SEMS) { subs[k] = subs[k] || {}; hidden[k] = hidden[k] || {}; }
    const mine = subs[sem][section] || (subs[sem][section] = []);
    const hid = hidden[sem][section] || (hidden[sem][section] = []);
    const isBase = sec.subs.some(x => x.id === id);
    const next = { subjects: subs, renames, hidden, exams: data.exams, announcements: data.announcements, links: data.links, subLinks: data.subLinks, cards: data.cards, daily: data.daily, secs: data.secs, secmeta: data.secmeta };
    let okMsg = '';

    if (op === 'add') {
      if (!ar) return json(res, 400, { error: 'اكتب اسم المادة' });
      if (!id) return json(res, 400, { error: 'الكود لازم حروف إنجليزي صغيرة وأرقام وشرطات، ٢ حروف على الأقل' });
      if (subsIn(section, data).some(x => x.id === id)) return json(res, 409, { error: 'الكود ده مستخدم في القسم، جرّب كود تاني' });
      mine.push({ id, ar });
      okMsg = 'اتضافت';
    } else if (op === 'edit') {
      if (!id) return json(res, 400, { error: 'المادة مش معروفة' });
      if (!ar) return json(res, 400, { error: 'اكتب اسم المادة' });
      const newId = subjId(body && body.newId) || id;
      const row = mine.find(x => x.id === id);
      if (isBase) {
        /* مادة أصلية: الاسم بس بيتغير، الكود ثابت عشان اللينكات القديمة */
        if (newId !== id) return json(res, 400, { error: 'كود المادة الأصلية مش بيتغير عشان اللينكات القديمة' });
        renames[section + '/' + id] = ar;
      } else if (row) {
        row.ar = ar;
        if (newId !== id) {
          if (filesOf(id) > 0) return json(res, 409, { error: 'المادة فيها ملفات، فكودها مش بيتغير عشان ملفاتها ولينكاتها' });
          if (subsIn(section, data).some(x => x.id === newId)) return json(res, 409, { error: 'الكود الجديد مستخدم في القسم' });
          if (data.subLinks && data.subLinks[section + '/' + id]) { next.subLinks[section + '/' + newId] = next.subLinks[section + '/' + id]; delete next.subLinks[section + '/' + id]; }
          row.id = newId;
        }
      } else return json(res, 404, { error: 'المادة مش موجودة' });
      okMsg = 'اتعدلت';
    } else if (op === 'del') {
      if (!id) return json(res, 400, { error: 'المادة مش معروفة' });
      const n = filesOf(id);
      if (n > 0) return json(res, 409, { error: 'المادة فيها ' + n + ' ملف. انقل الملفات أو امسحها الأول، وبعدها امسح المادة.', files: n });
      if (isBase) { if (hid.indexOf(id) < 0) hid.push(id); }
      else {
        const i = mine.findIndex(x => x.id === id);
        if (i < 0) return json(res, 404, { error: 'المادة مش موجودة' });
        mine.splice(i, 1);
      }
      if (next.subLinks && next.subLinks[section + '/' + id]) delete next.subLinks[section + '/' + id];
      okMsg = 'اتشالت';
    } else if (op === 'restore') {
      const i = hid.indexOf(id);
      if (i < 0) return json(res, 404, { error: 'المادة مش محذوفة' });
      hid.splice(i, 1);
      okMsg = 'رجعت';
    } else return json(res, 400, { error: 'العملية غلط' });

    for (const k of SEMS) for (const sid of Object.keys(subs[k])) if (!subs[k][sid].length) delete subs[k][sid];
    for (const k of SEMS) for (const sid of Object.keys(hidden[k])) if (!hidden[k][sid].length) delete hidden[k][sid];
    let saved = null;
    try { saved = cleanSite(next); await writeSite(saved); } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحفظ دلوقتي' }); }
    return json(res, 200, Object.assign({ ok: true, message: okMsg }, subsView(saved, sem, section, list)));
  }


  if (p === '/api/files' && req.method === 'GET') {
    let body = cacheGet('filesJson');
    if (!body) { body = JSON.stringify(await listFiles()); cacheSet('filesJson', body); }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(body);
  }

  if (p === '/api/upload/start' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const target = validTarget(req.headers['x-section'], req.headers['x-subject'], await siteOr());
    const type = req.headers['x-type'] || 'other';
    const title = decodeURIComponent(req.headers['x-title'] || '').trim().slice(0, 150);
    const size = Number(req.headers['x-size'] || 0);
    if (!target) return json(res, 400, { error: 'القسم أو المادة غلط' });
    if (!TYPES.includes(type)) return json(res, 400, { error: 'النوع غلط' });
    if (!title) return json(res, 400, { error: 'اسم الملف مطلوب' });
    if (!size || size > MAX) return json(res, 413, { error: 'الملف أكبر من 50 ميجا' });
    const id = crypto.randomBytes(8).toString('hex');
    UPJOBS.set(id, { id, section: target.section, subject: target.subject, type, title, size, got: 0, chunks: [], at: Date.now() });
    return json(res, 200, { id, chunk: CHUNK_MAX });
  }

  if (p === '/api/upload/chunk' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const job = UPJOBS.get(String(req.headers['x-id'] || ''));
    if (!job) return json(res, 404, { error: 'الرفع اتقطع، جرّب تاني' });
    const buf = await readBody(req, CHUNK_MAX + 65536);
    if (!buf) return json(res, 413, { error: 'الجزء كبير' });
    job.got += buf.length; job.at = Date.now();
    if (job.got > MAX) { UPJOBS.delete(job.id); return json(res, 413, { error: 'الملف أكبر من 50 ميجا' }); }
    job.chunks.push(buf);
    return json(res, 200, { got: job.got, size: job.size });
  }

  if (p === '/api/upload/finish' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const job = UPJOBS.get(String(req.headers['x-id'] || ''));
    if (!job) return json(res, 404, { error: 'الرفع اتقطع، جرّب تاني' });
    UPJOBS.delete(job.id);
    const buf = Buffer.concat(job.chunks);
    if (!buf.length) return json(res, 400, { error: 'مفيش ملف' });
    if (buf.slice(0, 4).toString() !== '%PDF') return json(res, 400, { error: 'لازم الملف يكون PDF' });
    const f = { id: job.id, section: job.section, subject: job.subject, type: job.type, title: job.title, size: buf.length, date: new Date().toISOString() };
    try { await putFile(f, buf); } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحفظ الملف دلوقتي' }); }
    return json(res, 201, f);
  }

  if (p === '/api/files' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const target = validTarget(req.headers['x-section'], req.headers['x-subject'], await siteOr());
    const type = req.headers['x-type'] || 'other';
    const title = decodeURIComponent(req.headers['x-title'] || '').trim().slice(0, 150);
    if (!target) return json(res, 400, { error: 'القسم أو المادة غلط' });
    if (!TYPES.includes(type)) return json(res, 400, { error: 'النوع غلط' });
    if (!title) return json(res, 400, { error: 'اسم الملف مطلوب' });

    const chunks = []; let n = 0, dead = false;
    req.on('data', c => { n += c.length; if (n > MAX) { dead = true; json(res, 413, { error: 'الملف أكبر من 50 ميجا' }); req.destroy(); } else chunks.push(c); });
    await new Promise(done => req.on('end', done).on('aborted', done));
    if (dead) return;
    const buf = Buffer.concat(chunks);
    if (buf.slice(0, 4).toString() !== '%PDF') return json(res, 400, { error: 'لازم الملف يكون PDF' });
    const f = { id: crypto.randomBytes(8).toString('hex'), section: target.section, subject: target.subject, type, title, size: buf.length, date: new Date().toISOString() };
    try { await putFile(f, buf); } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحفظ الملف دلوقتي' }); }
    return json(res, 201, f);
  }

  /* ===== مرفقات الإعلانات: رفع على أجزاء (نفس سبب الملفات: السيرفر الوسيط بيرفض أي طلب أكبر من 1 ميجا) ===== */
  if (p === '/api/media/start' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const kind = String(req.headers['x-kind'] || '');
    const spec = MEDIA[kind];
    if (!spec) return json(res, 400, { error: 'النوع غلط' });
    const size = Number(req.headers['x-size'] || 0);
    if (!size) return json(res, 400, { error: 'مفيش ملف' });
    if (size > spec.max) return json(res, 413, { error: spec.big });
    const dur = Math.max(0, Math.min(3600, Math.round(Number(req.headers['x-dur'] || 0) || 0)));
    const id = crypto.randomBytes(8).toString('hex');
    MJOBS.set(id, { id, kind, size, dur, got: 0, chunks: [], at: Date.now() });
    return json(res, 200, { id, chunk: CHUNK_MAX });
  }

  if (p === '/api/media/chunk' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const job = MJOBS.get(String(req.headers['x-id'] || ''));
    if (!job) return json(res, 404, { error: 'الرفع اتقطع، جرّب تاني' });
    const buf = await readBody(req, CHUNK_MAX + 65536);
    if (!buf) return json(res, 413, { error: 'الجزء كبير' });
    job.got += buf.length; job.at = Date.now();
    if (job.got > MEDIA[job.kind].max) { MJOBS.delete(job.id); return json(res, 413, { error: MEDIA[job.kind].big }); }
    job.chunks.push(buf);
    return json(res, 200, { got: job.got, size: job.size });
  }

  if (p === '/api/media/finish' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const job = MJOBS.get(String(req.headers['x-id'] || ''));
    if (!job) return json(res, 404, { error: 'الرفع اتقطع، جرّب تاني' });
    MJOBS.delete(job.id);
    const buf = Buffer.concat(job.chunks);
    if (!buf.length) return json(res, 400, { error: 'مفيش ملف' });
    if (buf.length > MEDIA[job.kind].max) return json(res, 413, { error: MEDIA[job.kind].big });
    const mime = sniffMedia(job.kind, buf);
    if (!mime) return json(res, 400, { error: job.kind === 'image' ? 'لازم الصورة تكون JPG أو PNG' : 'لازم التسجيل يكون MP3 أو M4A' });
    const name = job.id + '.' + EXT_OF[mime];
    try { await putMedia(name, buf, mime); } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحفظ المرفق دلوقتي' }); }
    return json(res, 201, { id: job.id, kind: job.kind, mime, size: buf.length, dur: job.dur, url: '/m/' + name });
  }

  /* المرفقات بتتقدّم من نفس السيرفر: في السحابة تحويل لمكان التخزين، ومحليًا من القرص */
  const mm = p.match(/^\/m\/([A-Za-z0-9]+\.(jpg|png|mp3|m4a))$/);
  if (mm) {
    if (S3ON) {
      /* نفس الفكرة: المرفق بيتحمّل من Tigris مباشرة */
      try {
        const url = s3.presignGet(mediaObj(mm[1]), { expires: 3600 });
        res.writeHead(302, { Location: url, 'Cache-Control': 'public, max-age=3000' });
        return res.end();
      } catch (e) { console.error('presign_media', e.message); }
      const type = { jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', m4a: 'audio/mp4' }[mm[2]] || 'application/octet-stream';
      try {
        const r = await s3.getStream(mediaObj(mm[1]));
        if (!r.ok) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=604800' });
        return Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
      } catch (e) { console.error('media_stream', e.message); res.writeHead(502); return res.end(); }
    }
    if (CLOUD) {
      res.writeHead(302, { Location: `${SB_URL}/storage/v1/object/public/${BUCKET}/${mediaObj(mm[1])}`, 'Cache-Control': 'public, max-age=604800' });
      return res.end();
    }
    const type = { jpg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', m4a: 'audio/mp4' }[mm[2]] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=604800' });
    return fs.createReadStream(path.join(LOCAL_UP, mm[1])).on('error', () => res.end()).pipe(res);
  }

  const sh = p.match(/^\/f\/([a-f0-9]+)$/);
  if (sh) {
    const f = await getFile(sh[1]);
    if (!f) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end('<!doctype html><meta charset="utf-8"><title>مش موجود</title><div style="font-family:Tahoma,sans-serif;direction:rtl;text-align:center;padding:48px;color:#0b3a4a"><h2>الملف مش موجود</h2><p><a href="/" style="color:#1f9d6b">ارجع للرئيسية</a></p></div>'); }
    return sendFile(req, res, f, false);
  }

  /* تغيير اسم ملف بعد الرفع: بكود الرفع زي باقي عمليات الإدارة. الاسم بس، من غير رفع أو نقل للأوبجكت. */
  const rn = p.match(/^\/api\/files\/([a-f0-9]+)\/rename$/);
  if (rn && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const buf = await readBody(req, 4096);
    if (!buf) return json(res, 413, { error: 'البيانات كبيرة' });
    let body = null;
    try { body = JSON.parse(buf.toString('utf8')); } catch { return json(res, 400, { error: 'البيانات غلط' }); }
    const title = String((body && body.title) || '').replace(/\s+/g, ' ').trim().slice(0, 150);
    if (!title) return json(res, 400, { error: 'اكتب اسم الملف' });
    try {
      const f = await renameFile(rn[1], title);
      return json(res, 200, f);
    } catch (e) {
      if (e.message === 'not_found') return json(res, 404, { error: 'الملف مش موجود' });
      console.error('rename · فشل تغيير الاسم:', e.message);
      return json(res, 502, { error: 'مش قادر أغيّر الاسم دلوقتي' });
    }
  }

  /* تحريك ملف خطوة واحدة في ترتيب مادته: بكود الرفع زي التغيير والحذف. */
  const mvp = p.match(/^\/api\/files\/([a-f0-9]+)\/move$/);
  if (mvp && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'كود الرفع غلط' });
    const buf = await readBody(req, 2048);
    if (!buf) return json(res, 413, { error: 'البيانات كبيرة' });
    let body = null;
    try { body = JSON.parse(buf.toString('utf8')); } catch { return json(res, 400, { error: 'البيانات غلط' }); }
    const withId = String((body && body.with) || '').slice(0, 40);
    const dir = body && body.dir === 'up' ? 'up' : body && body.dir === 'down' ? 'down' : '';
    try {
      return json(res, 200, await moveFile(mvp[1], withId, dir));
    } catch (e) {
      if (e.message === 'not_found') return json(res, 404, { error: 'الملف مش موجود' });
      if (e.message === 'edge') return json(res, 409, { error: 'مفيش ملف جنبه في الاتجاه ده' });
      if (e.message === 'bad_dir') return json(res, 400, { error: 'الاتجاه غلط' });
      console.error('move · فشل تحريك الملف:', e.message);
      return json(res, 502, { error: 'مش قادر أحرّك الملف دلوقتي' });
    }
  }

  const m = p.match(/^\/api\/files\/([a-f0-9]+)(\/download)?$/);
  if (m) {
    const f = await getFile(m[1]);
    if (!f) return json(res, 404, { error: 'مش موجود' });
    if (req.method === 'DELETE') {
      if (!authed(req)) return json(res, 401, { error: 'كود الحذف غلط' });
      try { await delFile(f); } catch (e) { console.error(e); return json(res, 502, { error: 'مش قادر أحذف دلوقتي' }); }
      return json(res, 200, { ok: true });
    }
    return sendFile(req, res, f, !!m[2]);
  }

  const WEB = ['index.html', 'style.css', 'app.js', 'snow.js', 'fireworks.js', 'logo.svg', 'manifest.webmanifest', 'sw.js'];
  const name = p === '/' ? 'index.html' : p.slice(1);
  if (ICONS[name]) {
    const buf = Buffer.from(ICONS[name], 'base64');
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length, 'Cache-Control': 'no-cache' });
    return res.end(buf);
  }
  if (!WEB.includes(name)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
  const file = path.join(__dirname, name);
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).on('error', () => { if (!res.headersSent) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); } res.end('404'); }).pipe(res);
}

/* قبل ما السيرفر يقف: الأرقام اللي في الذاكرة بتتحفظ */
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => { flushStats().finally(() => process.exit(0)); });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(e => { console.error(e); if (!res.headersSent) json(res, 500, { error: 'خطأ في السيرفر' }); });
});

/* على الاستضافة اللي بتشغّل دالة (Vercel) السيرفر مش بيسمع بورت، بنصدّر handle بس.
   محليًا أو على أي استضافة فيها عملية Node دائمة، بيشتغل عادي. */
if (require.main === module) {
  server.listen(PORT, () => console.log('شغال على http://localhost:' + PORT + (CLOUD ? ' · تخزين سحابي' : ' · تخزين محلي')));
}
module.exports = { handle, server };
