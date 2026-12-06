// إرسال إشعارات Web Push من غير أي مكتبة خارجية.
// aes128gcm (RFC 8291) + VAPID (RFC 8292) على crypto المدمجة في Node.
const crypto = require('crypto');

const P256_SPKI = Buffer.from('3059301306072a8648ce3d020106082a8648ce3d030107034200', 'hex');
const b64u = b => Buffer.from(b).toString('base64url');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

function hkdf(salt, ikm, info, len) {
  const prk = crypto.createHmac('sha256', salt).update(ikm).digest();
  let t = Buffer.alloc(0), out = Buffer.alloc(0), i = 1;
  while (out.length < len) {
    t = crypto.createHmac('sha256', prk).update(Buffer.concat([t, Buffer.from(info), Buffer.from([i])])).digest();
    out = Buffer.concat([out, t]); i++;
  }
  return out.slice(0, len);
}

// مفتاح VAPID الخاص: PEM أو base64url لـ 32 بايت
function vapidKey(priv) {
  const s = String(priv || '').trim();
  if (s.indexOf('BEGIN') >= 0) return crypto.createPrivateKey({ key: s, format: 'pem', type: 'pkcs8' });
  const raw = unb64u(s);
  if (raw.length !== 32) throw new Error('VAPID_PRIVATE_KEY لازم يكون 32 بايت (base64url) أو PEM');
  return crypto.createPrivateKey({
    key: Buffer.concat([Buffer.from('3041020100301306072a8648ce3d020106082a8648ce3d030107042730250201010420', 'hex'), raw]),
    format: 'der', type: 'pkcs8'
  });
}

function vapidJwt(audience, cfg) {
  const key = vapidKey(cfg.privateKey);
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64u(JSON.stringify({
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: cfg.subject || 'mailto:noreply@example.com'
  }));
  const data = Buffer.from(head + '.' + body);
  const sig = crypto.sign('sha256', data, { key, dsaEncoding: 'ieee-p1363' });
  return head + '.' + body + '.' + b64u(sig);
}

// تشفير الحمولة لمشترك واحد
function encrypt(payload, uaPub, authSecret) {
  const as = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const asPub = as.publicKey.export({ type: 'spki', format: 'der' }).slice(-65);
  const uaKey = crypto.createPublicKey({ key: Buffer.concat([P256_SPKI, uaPub]), format: 'der', type: 'spki' });
  const ecdh = crypto.diffieHellman({ privateKey: as.privateKey, publicKey: uaKey });
  const ikm = hkdf(authSecret, ecdh, Buffer.concat([Buffer.from('WebPush: info\x00'), uaPub, asPub]), 32);
  const salt = crypto.randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\x00'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\x00'), 12);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096, 0);
  const head = Buffer.concat([salt, rs, Buffer.from([65]), asPub]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  cipher.setAAD(head);
  const plain = Buffer.concat([Buffer.from(String(payload), 'utf8'), Buffer.from([2])]);
  const ct = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  return Buffer.concat([head, ct]);
}

async function send(sub, payload, cfg) {
  if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) throw new Error('اشتراك ناقص');
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  if (uaPub.length !== 65) throw new Error('p256dh غلط');
  const body = encrypt(payload, uaPub, auth);
  const jwt = vapidJwt(new URL(sub.endpoint).origin, cfg);
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: 'vapid t=' + jwt + ', k=' + cfg.publicKey,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'normal'
    },
    body
  });
  const text = r.ok ? '' : (await r.text().catch(() => '')).slice(0, 300);
  return { ok: r.ok, status: r.status, error: text };
}

// توليد زوج مفاتيح VAPID (بيتستخدم مرة واحدة وقت التجهيز)
function generateKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  return { publicKey: b64u(publicKey.slice(-65)), privateKey };
}

module.exports = { send, generateKeys, encrypt, vapidJwt };
