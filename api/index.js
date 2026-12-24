// نقطة الدخول على Vercel: بنحوّل الطلب لـhandle بتاع server.js مع المسار الأصلي.
const app = require('../server.js');

module.exports = (req, res) => {
  const q = Object.assign({}, req.query || {});
  const orig = q.__p;
  delete q.__p;
  if (orig) {
    const qs = new URLSearchParams(q).toString();
    req.url = orig + (qs ? '?' + qs : '');
  }
  Promise.resolve(app.handle(req, res)).catch(e => {
    console.error(e);
    if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }); }
    res.end('{"error":"server"}');
  });
};
