// S3 client (SigV4) بسيط من غير أي مكتبات خارجية — متوافق مع Tigris وAWS S3.
// بيستخدم fetch المدمج في Node 18+.
const crypto = require('crypto');

const sha256hex = b => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();

// ترميز كل جزء من المسار لوحده (S3 canonical URI)
const encPath = p => p.split('/').map(seg => encodeURIComponent(seg).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())).join('/');
// قيمة في الـquery: لازم ترميز كامل، و'/' كمان بتتحول %2F (مهم في X-Amz-Credential)
const encVal = v => encodeURIComponent(String(v)).replace(/[!'()*\/]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

function amzDate(d = new Date()) {
  const iso = d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); // 20261215T013800Z
  return { amz: iso, day: iso.slice(0, 8) };
}

function makeClient(opts) {
  const endpoint = String(opts.endpoint || 'https://t3.storage.dev').replace(/\/+$/, '');
  const region = opts.region || 'auto';
  const bucket = opts.bucket;
  const keyId = opts.keyId;
  const secret = opts.secret;
  const style = opts.style || 'virtual'; // virtual | path
  const base = new URL(endpoint);
  const host = style === 'virtual' ? `${bucket}.${base.host}` : base.host;

  function sign(method, key, query, body, extraHeaders) {
    const { amz, day } = amzDate();
    const canonicalUri = style === 'virtual'
      ? '/' + encPath(key || '')
      : '/' + bucket + (key ? '/' + encPath(key) : '');
    const q = Object.keys(query || {}).sort().map(k => encPath(k) + '=' + encPath(String(query[k]))).join('&');
    const payloadHash = sha256hex(body || '');
    const headers = Object.assign({ host }, extraHeaders || {});
    headers['x-amz-content-sha256'] = payloadHash;
    headers['x-amz-date'] = amz;
    const signedHeaders = Object.keys(headers).map(h => h.toLowerCase()).sort().join(';');
    const canonicalHeaders = Object.keys(headers).map(h => h.toLowerCase()).sort()
      .map(h => h + ':' + String(headers[h]).trim() + '\n').join('');
    const canonicalRequest = [method, canonicalUri, q, canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const scope = `${day}/${region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amz, scope, sha256hex(canonicalRequest)].join('\n');
    let k = hmac('AWS4' + secret, day);
    k = hmac(k, region); k = hmac(k, 's3'); k = hmac(k, 'aws4_request');
    const signature = crypto.createHmac('sha256', k).update(stringToSign).digest('hex');
    headers.authorization = `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    return { url: `${base.protocol}//${host}${canonicalUri}${q ? '?' + q : ''}`, headers };
  }

  async function req(method, key, { query, body, headers } = {}) {
    const s = sign(method, key, query, body, headers);
    const r = await fetch(s.url, { method, headers: s.headers, body: body || undefined });
    return r;
  }

  // لينك مؤقت موقّع (SigV4 في الـquery) — المتصفح ينزّل من Tigris مباشرة، السيرفر ميشيلش الترافيك
  function presignGet(key, { expires = 300, disposition = '' } = {}) {
    const { amz, day } = amzDate();
    const canonicalUri = style === 'virtual'
      ? '/' + encPath(key || '')
      : '/' + bucket + (key ? '/' + encPath(key) : '');
    const scope = `${day}/${region}/s3/aws4_request`;
    const q = {
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${keyId}/${scope}`,
      'X-Amz-Date': amz,
      'X-Amz-Expires': String(Math.max(1, Math.min(604800, expires))),
      'X-Amz-Content-Sha256': 'UNSIGNED-PAYLOAD',
      'X-Amz-SignedHeaders': 'host',
    };
    if (disposition) q['response-content-disposition'] = disposition;
    const canonicalQuery = Object.keys(q).sort().map(k => encVal(k) + '=' + encVal(q[k])).join('&');
    const canonicalRequest = ['GET', canonicalUri, canonicalQuery, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
    const stringToSign = ['AWS4-HMAC-SHA256', amz, scope, sha256hex(canonicalRequest)].join('\n');
    let k = hmac('AWS4' + secret, day);
    k = hmac(k, region); k = hmac(k, 's3'); k = hmac(k, 'aws4_request');
    const signature = crypto.createHmac('sha256', k).update(stringToSign).digest('hex');
    return `${base.protocol}//${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  }

  return {
    bucket, endpoint, region,
    presignGet,
    async head(key) {
      const r = await req('HEAD', key);
      return { ok: r.ok, status: r.status, size: Number(r.headers.get('content-length') || 0), type: r.headers.get('content-type') };
    },
    async get(key) {
      const r = await req('GET', key);
      if (!r.ok) return { ok: false, status: r.status };
      const buf = Buffer.from(await r.arrayBuffer());
      return { ok: true, status: r.status, buf, type: r.headers.get('content-type') };
    },
    async getStream(key) {
      const r = await req('GET', key);
      return { ok: r.ok, status: r.status, body: r.body, size: Number(r.headers.get('content-length') || 0), type: r.headers.get('content-type') };
    },
    async put(key, buf, type = 'application/octet-stream') {
      const r = await req('PUT', key, { body: buf, headers: { 'content-type': type } });
      return { ok: r.ok, status: r.status, body: r.ok ? null : await r.text() };
    },
    async del(key) {
      const r = await req('DELETE', key);
      return { ok: r.ok || r.status === 404, status: r.status };
    },
    async list(prefix = '', token) {
      const query = { 'list-type': '2', 'max-keys': '1000' };
      if (prefix) query.prefix = prefix;
      if (token) query['continuation-token'] = token;
      const r = await req('GET', '', { query });
      const text = await r.text();
      if (!r.ok) return { ok: false, status: r.status, body: text };
      const keys = [...text.matchAll(/<Key>([^<]*)<\/Key>/g)].map(m => m[1]);
      const sizes = [...text.matchAll(/<Size>(\d+)<\/Size>/g)].map(m => Number(m[1]));
      const truncated = /<IsTruncated>true<\/IsTruncated>/.test(text);
      const next = (/<NextContinuationToken>([^<]*)<\/NextContinuationToken>/.exec(text) || [])[1];
      return { ok: true, status: r.status, keys, sizes, truncated, next };
    },
  };
}

module.exports = { makeClient };
