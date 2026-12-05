const LOOK = {
  chemistry: { c: '#1f9d6b', icon: '<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>' },
  physics: { c: '#2f6fdb', icon: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>' },
  zoology: { c: '#d9822b', icon: '<ellipse cx="7" cy="10" rx="2" ry="2.7"/><ellipse cx="17" cy="10" rx="2" ry="2.7"/><ellipse cx="11" cy="5.5" rx="1.8" ry="2.4"/><ellipse cx="14" cy="5.5" rx="1.8" ry="2.4"/><path d="M12 12c-3 0-5.5 3-5.5 5.5 0 2 1.7 2.5 3.2 2 1.3-.4 2.3-.4 3.6 0 1.5.5 3.2 0 3.2-2C16.5 15 15 12 12 12z"/>' },
  botany: { c: '#5b9a1f', icon: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 4 4 4c0 5 3 8 8 8z"/><path d="M12 15c0-4 3-7 8-7 0 5-3 7-8 7z"/>' },
  environment: { c: '#0e8f9e', icon: '<path d="M12 21c4-2 7-6 7-11a7 7 0 1 0-14 0c0 5 3 9 7 11z"/><path d="M12 21V8"/><path d="M12 13l4-3M12 16l-4-3"/>' }
};
const TYPES = { lecture: 'محاضرة', section: 'سكشن', exam: 'امتحان', summary: 'ملخص', other: 'أخرى' };
const $ = s => document.querySelector(s), app = $('#app');
let files = [], meta = { sections: [], needsCode: false, storage: 'local' }, filter = 'all', query = '';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const size = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const date = d => new Date(d).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
const icon = k => `<svg viewBox="0 0 24 24">${(LOOK[k] || LOOK.chemistry).icon}</svg>`;
const color = k => (LOOK[k] || LOOK.chemistry).c;
const secById = id => meta.sections.find(s => s.id === id);
const subName = (sec, sub) => { const s = secById(sec); const x = s && s.subs.find(v => v.id === sub); return x ? x.ar : sub; };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2600); }

async function load() {
  try {
    const [f, c] = await Promise.all([fetch('/api/files').then(r => r.json()), fetch('/api/config').then(r => r.json())]);
    files = Array.isArray(f) ? f : []; meta = c;
  } catch { toast('مش قادر أحمّل الملفات'); }
  render();
}

function fileRow(f) {
  return `<div class="file"><div class="pdf">PDF</div><div class="info">
    <div class="t">${esc(f.title)}</div>
    <div class="m"><span class="tag">${TYPES[f.type] || f.type}</span>${esc(subName(f.section, f.subject))} · ${size(f.size)} · ${date(f.date)}</div>
  </div>
  <div class="acts"><a class="btn pri" target="_blank" rel="noopener" href="/api/files/${f.id}">فتح</a><a class="btn" href="/api/files/${f.id}/download">تحميل</a><button class="btn del" data-del="${f.id}">حذف</button></div></div>`;
}

function render() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); // ['s','chemistry','thermo']
  if (query) return searchView();
  if (parts[0] === 's' && secById(parts[1])) {
    if (parts[2]) return subjectView(parts[1], parts[2]);
    return sectionView(parts[1]);
  }
  homeView();
}

function bindCommon() {
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => del(b.dataset.del));
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; render(); });
}

function homeView() {
  app.style.setProperty('--c', '#0b3b4f');
  app.innerHTML = `<div class="hero"><h1>أهلاً بدفعة 84</h1><p>كل المحاضرات والسكاشن والامتحانات في مكان واحد. اختار قسمك، وبعدين المادة.</p></div>
  <div class="grid">${meta.sections.map(s => {
    const n = files.filter(f => f.section === s.id).length;
    return `<a class="sec" href="#/s/${s.id}" style="--c:${color(s.id)}"><div class="ic">${icon(s.id)}</div><h2>${esc(s.ar)}</h2><div class="en">${esc(s.en || '')}</div><div class="n">${n} ملف · ${s.subs.length} مادة</div></a>`;
  }).join('')}</div>
  <h3>آخر المرفوعات</h3><div class="list">${files.slice(0, 6).map(fileRow).join('') || '<div class="empty">لسه مفيش ملفات. افتح أي مادة وارفع أول ملف.</div>'}</div>`;
  bindCommon();
}

function sectionView(id) {
  const s = secById(id), c = color(id);
  app.style.setProperty('--c', c);
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> / ${esc(s.ar)}</div>
  <div class="head" style="--c:${c}"><div class="ic">${icon(id)}</div><div><h1>${esc(s.ar)}</h1><div class="sm">${esc(s.en || '')} · ${s.subs.length} مادة</div></div></div>
  <div class="grid subs">${s.subs.map(sub => {
    const n = files.filter(f => f.section === id && f.subject === sub.id).length;
    return `<a class="sec sub" href="#/s/${id}/${sub.id}" style="--c:${c}"><h2>${esc(sub.ar)}</h2><div class="n">${n} ملف</div></a>`;
  }).join('')}</div>`;
}

function subjectView(id, subId) {
  const s = secById(id), sub = s.subs.find(x => x.id === subId);
  if (!sub) return sectionView(id);
  const c = color(id), all = files.filter(f => f.section === id && f.subject === subId);
  const list = all.filter(f => filter === 'all' || f.type === filter);
  app.style.setProperty('--c', c);
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> / <a href="#/s/${id}">${esc(s.ar)}</a> / ${esc(sub.ar)}</div>
  <div class="head" style="--c:${c}"><div class="ic">${icon(id)}</div><div><h1>${esc(sub.ar)}</h1><div class="sm">${esc(s.ar)} · ${all.length} ملف</div></div></div>
  <div class="drop" id="drop" style="--c:${c}"><b>ارفع ملف PDF</b><small>اسحب الملف هنا أو اضغط للاختيار · حتى 50 ميجا</small><input id="pick" type="file" accept="application/pdf" multiple hidden></div>
  <div class="chips">${['all', ...Object.keys(TYPES)].map(t => `<button class="chip ${filter === t ? 'on' : ''}" data-f="${t}">${t === 'all' ? 'الكل' : TYPES[t]}</button>`).join('')}</div>
  <div class="list">${list.map(fileRow).join('') || '<div class="empty">مفيش ملفات في المادة دي لسه</div>'}</div>`;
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

function ask(fs, section, subject) {
  fs = fs.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!fs.length) return toast('PDF بس من فضلك');
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box"><h3>رفع ${fs.length} ملف</h3>
  <div class="sm" style="color:var(--muted)">${esc(subName(section, subject))}</div>
  ${fs.length === 1 ? `<label>اسم الملف</label><input id="mt" value="${esc(fs[0].name.replace(/\.pdf$/i, ''))}">` : '<div style="color:var(--muted);margin-top:8px">هتتسمى بأسماء ملفاتها</div>'}
  <label>النوع</label><select id="my">${Object.entries(TYPES).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
  ${meta.needsCode ? '<label>كود الرفع</label><input id="mc" type="password" autocomplete="off">' : ''}
  <div class="row"><button class="btn pri" id="ok">رفع</button><button class="btn" id="no">إلغاء</button></div></div>`;
  document.body.append(m);
  $('#no').onclick = () => m.remove();
  $('#ok').onclick = async () => {
    const type = $('#my').value, code = $('#mc') ? $('#mc').value : '';
    $('#ok').disabled = true; $('#ok').textContent = 'بيترفع...';
    let bad = '';
    for (const f of fs) {
      const title = fs.length === 1 ? ($('#mt').value.trim() || f.name) : f.name.replace(/\.pdf$/i, '');
      const r = await fetch('/api/files', { method: 'POST', headers: { 'x-section': section, 'x-subject': subject, 'x-type': type, 'x-title': encodeURIComponent(title), 'x-code': code }, body: f });
      if (!r.ok) { bad = (await r.json().catch(() => ({}))).error || 'فشل الرفع'; break; }
    }
    m.remove();
    if (bad) return toast(bad);
    await load(); toast('تم الرفع ✅');
  };
}

async function del(id) {
  if (!confirm('متأكد إنك عايز تحذف الملف ده؟')) return;
  const code = meta.needsCode ? prompt('كود الحذف') : '';
  const r = await fetch('/api/files/' + id, { method: 'DELETE', headers: { 'x-code': code || '' } });
  if (!r.ok) return toast((await r.json().catch(() => ({}))).error || 'مش قادر أحذف');
  await load(); toast('اتحذف');
}

$('#q').oninput = e => { query = e.target.value.trim().toLowerCase(); render(); };
addEventListener('hashchange', () => { filter = 'all'; render(); scrollTo(0, 0); });
load();
