const SECS = {
  chemistry: { ar: 'قسم الكيمياء', en: 'Chemistry', c: '#1f9d6b', icon: '<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>' },
  physics: { ar: 'قسم الفيزياء', en: 'Physics', c: '#2f6fdb', icon: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>' },
  botany: { ar: 'قسم علم النبات', en: 'Botany', c: '#5b9a1f', icon: '<path d="M12 21v-9"/><path d="M12 12C12 7 8 4 4 4c0 5 3 8 8 8z"/><path d="M12 15c0-4 3-7 8-7 0 5-3 7-8 7z"/>' },
  zoology: { ar: 'قسم علم الحيوان', en: 'Zoology', c: '#d9822b', icon: '<ellipse cx="7" cy="10" rx="2" ry="2.7"/><ellipse cx="17" cy="10" rx="2" ry="2.7"/><ellipse cx="11" cy="5.5" rx="1.8" ry="2.4"/><ellipse cx="14" cy="5.5" rx="1.8" ry="2.4" transform="translate(-1 0)"/><path d="M12 12c-3 0-5.5 3-5.5 5.5 0 2 1.7 2.5 3.2 2 1.3-.4 2.3-.4 3.6 0 1.5.5 3.2 0 3.2-2C16.5 15 15 12 12 12z"/>' }
};
const TYPES = { lecture: 'محاضرة', section: 'سكشن', exam: 'امتحان', summary: 'ملخص', other: 'أخرى' };
const $ = s => document.querySelector(s), app = $('#app');
let files = [], cfg = { needsCode: false }, filter = 'all', query = '';
const icon = k => `<svg viewBox="0 0 24 24">${SECS[k].icon}</svg>`;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const size = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
const date = d => new Date(d).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2600); }
async function load() { try { files = await (await fetch('/api/files')).json(); cfg = await (await fetch('/api/config')).json(); } catch { toast('مش قادر أحمّل الملفات'); } render(); }
function fileRow(f) {
  const s = SECS[f.section];
  return `<div class="file"><div class="pdf">PDF</div><div class="info"><div class="t">${esc(f.title)}</div><div class="m"><span class="tag">${TYPES[f.type]}</span>${query ? s.ar + ' · ' : ''}${size(f.size)} · ${date(f.date)}</div></div>
  <div class="acts"><a class="btn pri" target="_blank" href="/api/files/${f.id}">فتح</a><a class="btn" href="/api/files/${f.id}/download">تحميل</a><button class="btn del" data-del="${f.id}">حذف</button></div></div>`;
}
function render() {
  const sec = (location.hash.match(/^#\/(\w+)/) || [])[1];
  if (query) {
    const r = files.filter(f => f.title.toLowerCase().includes(query));
    app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> / نتائج البحث</div><div class="list">${r.map(fileRow).join('') || '<div class="empty">مفيش نتائج</div>'}</div>`;
  } else if (SECS[sec]) section(sec);
  else home();
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => del(b.dataset.del));
}
function home() {
  app.innerHTML = `<div class="hero"><h1>أهلاً بدفعة 84</h1><p>كل المحاضرات والسكاشن والامتحانات في مكان واحد. اختار قسمك وابدأ.</p></div>
  <div class="grid">${Object.entries(SECS).map(([k, s]) => `<a class="sec" href="#/${k}" style="--c:${s.c}"><div class="ic">${icon(k)}</div><h2>${s.ar}</h2><div class="en">${s.en}</div><div class="n">${files.filter(f => f.section === k).length} ملف</div></a>`).join('')}</div>
  <h3>آخر المرفوعات</h3><div class="list">${files.slice(0, 6).map(fileRow).join('') || '<div class="empty">لسه مفيش ملفات. افتح أي قسم وارفع أول ملف.</div>'}</div>`;
}
function section(k) {
  const s = SECS[k], all = files.filter(f => f.section === k), list = all.filter(f => filter === 'all' || f.type === filter);
  app.style.setProperty('--c', s.c);
  app.innerHTML = `<div class="crumb"><a href="#/">الرئيسية</a> / ${s.ar}</div>
  <div class="head" style="--c:${s.c}"><div class="ic">${icon(k)}</div><div><h1>${s.ar}</h1><div class="m" style="color:var(--muted)">${all.length} ملف</div></div></div>
  <div class="drop" id="drop" style="--c:${s.c}"><b>ارفع ملف PDF</b><small>اسحب الملف هنا أو اضغط للاختيار · حتى 50 ميجا</small><input id="pick" type="file" accept="application/pdf" multiple hidden></div>
  <div class="chips">${['all', ...Object.keys(TYPES)].map(t => `<button class="chip ${filter === t ? 'on' : ''}" data-f="${t}">${t === 'all' ? 'الكل' : TYPES[t]}</button>`).join('')}</div>
  <div class="list">${list.map(fileRow).join('') || '<div class="empty">مفيش ملفات هنا لسه</div>'}</div>`;
  const d = $('#drop'), p = $('#pick');
  d.onclick = () => p.click(); p.onchange = () => ask([...p.files], k);
  d.ondragover = e => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
  d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); ask([...e.dataTransfer.files], k); };
  document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; render(); });
}
function ask(fs, k) {
  fs = fs.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!fs.length) return toast('PDF بس من فضلك');
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box"><h3>رفع ${fs.length} ملف</h3>
  ${fs.length === 1 ? `<label>اسم الملف</label><input id="mt" value="${esc(fs[0].name.replace(/\.pdf$/i, ''))}">` : '<div style="color:var(--muted)">هتتسمى بأسماء ملفاتها</div>'}
  <label>النوع</label><select id="my">${Object.entries(TYPES).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
  ${cfg.needsCode ? '<label>كود الرفع</label><input id="mc" type="password">' : ''}
  <div class="row"><button class="btn pri" id="ok">رفع</button><button class="btn" id="no">إلغاء</button></div></div>`;
  document.body.append(m); $('#no').onclick = () => m.remove();
  $('#ok').onclick = async () => {
    const type = $('#my').value, code = $('#mc') ? $('#mc').value : ''; $('#ok').disabled = true; $('#ok').textContent = 'بيترفع...';
    for (const f of fs) {
      const title = fs.length === 1 ? $('#mt').value.trim() || f.name : f.name.replace(/\.pdf$/i, '');
      const r = await fetch('/api/files', { method: 'POST', headers: { 'x-section': k, 'x-type': type, 'x-title': encodeURIComponent(title), 'x-code': code }, body: f });
      if (!r.ok) { toast((await r.json()).error); break; }
    }
    m.remove(); await load(); toast('تم الرفع ✅');
  };
}
async function del(id) {
  if (!confirm('متأكد إنك عايز تحذف الملف ده؟')) return;
  const code = cfg.needsCode ? prompt('كود الحذف') : '';
  const r = await fetch('/api/files/' + id, { method: 'DELETE', headers: { 'x-code': code || '' } });
  if (!r.ok) return toast((await r.json()).error);
  await load(); toast('اتحذف');
}
$('#q').oninput = e => { query = e.target.value.trim().toLowerCase(); render(); };
addEventListener('hashchange', () => { filter = 'all'; render(); scrollTo(0, 0); });
load();
