// خادم بدون أي مكتبات خارجية. تشغيل: node server.js
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const CODE = process.env.UPLOAD_CODE || ''; // لو اتحدد: الرفع والحذف يحتاجوا الكود ده
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const UP = path.join(DATA, 'uploads'), DB = path.join(DATA, 'files.json');
const MAX = 50 * 1024 * 1024;
const SECTIONS = ['chemistry', 'physics', 'botany', 'zoology'];
const TYPES = ['lecture', 'section', 'exam', 'summary', 'other'];
fs.mkdirSync(UP, { recursive: true });
let files = []; try { files = JSON.parse(fs.readFileSync(DB, 'utf8')); } catch {}
const save = () => fs.writeFileSync(DB, JSON.stringify(files, null, 1));
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
const authed = req => !CODE || req.headers['x-code'] === CODE;
const pub = f => ({ id: f.id, section: f.section, type: f.type, title: f.title, size: f.size, date: f.date });

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'); const p = decodeURIComponent(url.pathname);
  if (p === '/api/config') return json(res, 200, { needsCode: !!CODE });
  if (p === '/api/files' && req.method === 'GET') return json(res, 200, files.map(pub));
  if (p === '/api/files' && req.method === 'POST') {
    if (!authed(req)) return json(res, 401, { error: 'الكود غلط' });
    const section = req.headers['x-section'], type = req.headers['x-type'] || 'other';
    const title = decodeURIComponent(req.headers['x-title'] || '').trim().slice(0, 150);
    if (!SECTIONS.includes(section) || !TYPES.includes(type) || !title) return json(res, 400, { error: 'بيانات ناقصة' });
    const chunks = []; let n = 0, dead = false;
    req.on('data', c => { n += c.length; if (n > MAX) { dead = true; json(res, 413, { error: 'الملف أكبر من 50 ميجا' }); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (dead) return; const buf = Buffer.concat(chunks);
      if (buf.slice(0, 4).toString() !== '%PDF') return json(res, 400, { error: 'لازم الملف يكون PDF' });
      const id = crypto.randomBytes(8).toString('hex');
      fs.writeFileSync(path.join(UP, id + '.pdf'), buf);
      const f = { id, section, type, title, size: buf.length, date: new Date().toISOString() };
      files.unshift(f); save(); json(res, 201, pub(f));
    });
    return;
  }
  let m = p.match(/^\/api\/files\/([a-f0-9]+)(\/download)?$/);
  if (m) {
    const f = files.find(x => x.id === m[1]); if (!f) return json(res, 404, { error: 'مش موجود' });
    if (req.method === 'DELETE') {
      if (!authed(req)) return json(res, 401, { error: 'الكود غلط' });
      try { fs.unlinkSync(path.join(UP, f.id + '.pdf')); } catch {}
      files = files.filter(x => x !== f); save(); return json(res, 200, { ok: true });
    }
    const name = encodeURIComponent(f.title + '.pdf');
    res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': f.size, 'Content-Disposition': `${m[2] ? 'attachment' : 'inline'}; filename*=UTF-8''${name}` });
    return fs.createReadStream(path.join(UP, f.id + '.pdf')).pipe(res);
  }
  const WEB = ['index.html', 'style.css', 'app.js', 'logo.svg'];
  const name = p === '/' ? 'index.html' : p.slice(1);
  if (!WEB.includes(name)) { res.writeHead(404); return res.end('404'); }
  const file = path.join(__dirname, name);
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log('شغال على http://localhost:' + PORT));
