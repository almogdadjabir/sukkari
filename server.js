// سكّري الصغير: سيرفر بلا مكتبات خارجية. Node 22.13 أو أحدث.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib'; import { promisify } from 'node:util'; import { DatabaseSync } from 'node:sqlite'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(ROOT, 'public'), DATA = process.env.DATA_DIR || path.join(ROOT, 'data'), UP = path.join(DATA, 'uploads'), PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '0.0.0.0', INSECURE = process.env.INSECURE_HTTP === '1', DAYS = 180;
fs.mkdirSync(UP, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(path.join(DATA, 'sukkari.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS docs(path TEXT PRIMARY KEY, coll TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, updated INTEGER NOT NULL) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS docs_coll ON docs(coll, id);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY, type TEXT NOT NULL, size INTEGER NOT NULL, user TEXT NOT NULL, created INTEGER NOT NULL);`);
const scrypt = promisify(crypto.scrypt), sha = s => crypto.createHash('sha256').update(s).digest('hex'), PARAM = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const hashPw = async (pw, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: (await scrypt(pw, salt, 64, PARAM)).toString('hex') });
const Q = { user: db.prepare('SELECT * FROM users WHERE name=?'), sess: db.prepare('SELECT s.expires, u.id, u.name FROM sessions s JOIN users u ON u.id=s.user WHERE s.token=? AND s.expires>?'), renew: db.prepare('UPDATE sessions SET expires=? WHERE token=?'), addSess: db.prepare('INSERT INTO sessions VALUES(?,?,?)'), delSess: db.prepare('DELETE FROM sessions WHERE token=?'), purge: db.prepare('DELETE FROM sessions WHERE expires<?'), get: db.prepare('SELECT body FROM docs WHERE path=?'), put: db.prepare('INSERT INTO docs VALUES(?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET body=excluded.body, updated=excluded.updated'), list: db.prepare('SELECT id, body FROM docs WHERE coll=? AND updated>? ORDER BY id'), last: db.prepare('SELECT MAX(updated) m FROM docs'), asset: db.prepare('SELECT * FROM assets WHERE id=?'), addAsset: db.prepare('INSERT INTO assets VALUES(?,?,?,?,?)') };

// ---------- المستندات ----------
class Bad extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x), RISK = new Set(['__proto__', 'constructor', 'prototype']);
export function merge(a, b) { const o = { ...(isObj(a) ? a : {}) }; for (const k of Object.keys(b)) { if (RISK.has(k)) continue; o[k] = isObj(b[k]) ? merge(o[k], b[k]) : b[k]; } return o; }
const segs = (p, even) => { if (typeof p !== 'string' || p.length > 1000) throw new Bad('invalid_argument'); const s = p.split('/'); if (s.length > 16 || (s.length % 2 === 0) !== even || s.some(x => !/^[\w.~:@+-]{1,200}$/.test(x) || x === '.' || x === '..')) throw new Bad('invalid_argument'); return s; };
const read = p => { const r = Q.get.get(p); return r ? JSON.parse(r.body) : null; };
const streams = new Set(), leases = new Map();
// ساعة لا ترجع إلى الوراء: يطلب الجهاز ما تغيّر بعد آخر قراءة له فقط
let clock = Q.last.get().m || 0; const tick = () => clock = Math.max(Date.now(), clock + 1);
function write(p, data) { const s = segs(p, true), body = JSON.stringify(data); if (body.length > 2_000_000) throw new Bad('invalid_argument'); Q.put.run(p, s.slice(0, -1).join('/'), s.at(-1), body, tick()); const m = `data: ${JSON.stringify({ path: p, data })}\n\n`; for (const r of streams) r.write(m); }
const OPS = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b };
// كل عملية تتم في خطوة واحدة متزامنة، فلا تتداخل كتابتان
function docOp({ op, path: p, data, where = [], limit = 1000, since, holder, ttlMs }) {
  if (op === 'list') { segs(p, false); if (!Array.isArray(where) || where.some(w => !Array.isArray(w) || !Object.hasOwn(OPS, w[1]))) throw new Bad('invalid_argument'); const full = !(Number.isFinite(since) && since <= clock); return { now: clock, full, docs: Q.list.all(p, full ? -1 : since).map(r => ({ id: r.id, data: JSON.parse(r.body) })).filter(d => where.every(([f, o, v]) => d.data[f] !== undefined && OPS[o](d.data[f], v))).slice(0, Math.min(+limit || 1000, 1000)) }; }
  segs(p, true); if (op === 'get') return { data: read(p) }; if (!isObj(data)) throw new Bad('invalid_argument');
  if (op === 'set') { write(p, merge({}, data)); return {}; }
  if (op === 'update') { const cur = read(p); if (!cur) throw new Bad('invalid_argument'); write(p, merge(cur, data)); return {}; }
  if (op === 'acquire') { const now = Date.now(), l = leases.get(p); if (l && l.exp > now && l.holder !== holder) return { acquired: false }; leases.set(p, { holder, exp: now + Math.min(600000, Math.max(1000, +ttlMs || 30000)) }); write(p, merge(read(p), data)); return { acquired: true }; }
  throw new Bad('invalid_argument');
}

// ---------- الدخول ----------
const fails = new Map(), WIN = 15 * 60000, count = k => { const f = fails.get(k); return f && Date.now() - f.t < WIN ? f.n : 0; }, fail = k => fails.set(k, { n: count(k) + 1, t: count(k) ? fails.get(k).t : Date.now() });
const NAME = INSECURE ? 'sk' : '__Host-sk', cookie = (v, age) => `${NAME}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${INSECURE ? '' : '; Secure'}`;
const token = req => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NAME + '='))?.slice(NAME.length + 1), auth = req => { const t = token(req); return t ? Q.sess.get(sha(t), Date.now()) : null; };
// من يستخدم التطبيق يبقى مسجّل الدخول: تتجدد المدة مرة في اليوم على الأكثر
const renew = (req, res, me) => { const end = Date.now() + DAYS * 864e5; if (end - me.expires < 864e5) return; const t = token(req); Q.renew.run(end, sha(t)); res.setHeader('Set-Cookie', cookie(t, DAYS * 86400)); };
const DUMMY = await hashPw('dummy');
async function login(req, res, b) {
  const ip = 'ip:' + (req.headers['x-real-ip'] || req.socket.remoteAddress), name = String(b.username || '').toLowerCase().slice(0, 60), un = 'u:' + name; if (count(ip) >= 10 || count(un) >= 10) throw new Bad('rate_limited', 429);
  fail(ip); fail(un); // تُحتسب المحاولة قبل الفحص حتى لا تتجاوزها طلبات متزامنة
  const u = Q.user.get(name), h = await hashPw(String(b.password || '').slice(0, 200), (u || DUMMY).salt), good = crypto.timingSafeEqual(Buffer.from(h.hash), Buffer.from((u || DUMMY).hash)) && !!u;
  if (!good) { console.log(new Date().toISOString(), 'login failed', ip); throw new Bad('unauthorized', 401); } fails.delete(ip); fails.delete(un);
  const t = crypto.randomBytes(32).toString('base64url'); Q.purge.run(Date.now()); Q.addSess.run(sha(t), u.id, Date.now() + DAYS * 864e5); res.setHeader('Set-Cookie', cookie(t, DAYS * 86400)); json(res, 200, {});
}

// ---------- HTTP ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }, UPLOAD = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
const json = (res, s, o) => { res.writeHead(s, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = (req, max) => new Promise((ok, no) => { const a = []; let n = 0; req.on('data', c => { n += c.length; if (n > max) { no(new Bad('too_large', 413)); req.destroy(); } else a.push(c); }); req.on('end', () => ok(Buffer.concat(a))); req.on('error', no); });
const parse = async (req, max) => { try { return JSON.parse(await body(req, max)); } catch (e) { throw e instanceof Bad ? e : new Bad('invalid_argument'); } };
// رقم البناء داخل مسار الملفات: لا يسأل الهاتف عنها مرة أخرى، ولا يختلط كود قديم بجديد بعد التحديث
const BUILD = (() => { const h = crypto.createHash('sha256'), walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (TYPES[path.extname(f)]) h.update(path.relative(PUB, f)).update(fs.readFileSync(f)); } }; walk(PUB); return h.digest('hex').slice(0, 12); })();
const stamp = html => html.replace(/(href|src)="\/(js|css|fonts)\//g, `$1="/v-${BUILD}/$2/`);
// ضغط الردود: ستة أشهر من قراءات الحساس تصبح جزءًا صغيرًا من حجمها
const gzip = promisify(zlib.gzip), brotli = promisify(zlib.brotliCompress), zipped = new Map(), accepts = req => { const a = String(req.headers['accept-encoding'] || ''); return /\bbr\b/.test(a) ? 'br' : /\bgzip\b/.test(a) ? 'gzip' : ''; };
const squeeze = async (f, tag, enc) => { const k = `${f}|${enc}`, hit = zipped.get(k); if (hit?.tag === tag) return hit.z; const raw = await fs.promises.readFile(f), b = f.endsWith('.html') ? Buffer.from(stamp(raw.toString())) : raw, z = enc === 'br' ? await brotli(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) : await gzip(b, { level: 9 }); zipped.set(k, { tag, z }); return z; };
const packed = async (req, res, o) => { const b = Buffer.from(JSON.stringify(o)); if (b.length < 1400 || !/\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) return json(res, 200, o); const z = await gzip(b, { level: 5 }); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Encoding': 'gzip', 'Vary': 'Accept-Encoding', 'Content-Length': z.length }); res.end(z); };
async function handle(req, res) {
  const url = new URL(req.url, 'http://x'), p = url.pathname, H = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'", ...(INSECURE ? {} : { 'Strict-Transport-Security': 'max-age=31536000' }) }; for (const k in H) res.setHeader(k, H[k]);
  if (p === '/healthz') { db.prepare('SELECT 1').get(); return json(res, 200, { ok: true }); }
  if (req.method === 'POST' && req.headers['x-sukkari'] !== '1') throw new Bad('forbidden', 403);
  if (p === '/api/login' && req.method === 'POST') return login(req, res, await parse(req, 5000));
  if (p.startsWith('/api/') || p.startsWith('/_blob/')) {
    const me = auth(req); if (!me) throw new Bad('unauthorized', 401); renew(req, res, me);
    if (p === '/api/me') return json(res, 200, { id: me.id, name: me.name });
    if (p === '/api/logout' && req.method === 'POST') { Q.delSess.run(sha(token(req))); res.setHeader('Set-Cookie', cookie('', 0)); return json(res, 200, {}); }
    if (p === '/api/db' && req.method === 'POST') { const b = await parse(req, 5_000_000); if (!isObj(b)) throw new Bad('invalid_argument'); return packed(req, res, docOp(b)); }
    if (p === '/api/events') { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }); res.write('retry: 3000\n\n'); streams.add(res); const t = setInterval(() => auth(req) ? res.write(': ping\n\n') : res.end(), 25000); res.on('close', () => { clearInterval(t); streams.delete(res); }); return; }
    if (p === '/api/assets' && req.method === 'POST') { const type = String(req.headers['content-type'] || '').split(';')[0]; if (!UPLOAD.includes(type)) throw new Bad('unsupported_type', 415); const b = await body(req, 32 * 1024 * 1024); if (!b.length) throw new Bad('invalid_argument'); const id = crypto.randomBytes(18).toString('hex'); await fs.promises.writeFile(path.join(UP, id), b, { mode: 0o600 }); Q.addAsset.run(id, type, b.length, me.id, Date.now()); return json(res, 200, { id, url: '/_blob/' + id, sizeBytes: b.length, contentType: type }); }
    const a = p.startsWith('/_blob/') && Q.asset.get(p.slice(7)); if (a) { res.writeHead(200, { 'Content-Type': a.type, 'Content-Length': a.size, 'Cache-Control': 'private, max-age=86400' }); return fs.createReadStream(path.join(UP, a.id)).on('error', () => res.destroy()).pipe(res); }
    throw new Bad('not_found', 404);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('not_found', 404);
  if (p === '/' || p === '/login.html') { const me = auth(req); if (me) renew(req, res, me); if (me && p !== '/') { res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' }); return res.end(); } } // المسجَّل لا يُسأل مرة أخرى
  if (p === '/' && !auth(req)) { res.writeHead(302, { Location: '/login.html', 'Cache-Control': 'no-store' }); return res.end(); }
  const V = /^\/v-([0-9a-f]{12})(\/(?:js|css|fonts)\/.+)$/.exec(p); if (V && V[1] !== BUILD) throw new Bad('not_found', 404);
  let rel; try { rel = decodeURIComponent(p === '/' ? '/index.html' : V ? V[2] : p); } catch { throw new Bad('not_found', 404); } const f = path.join(PUB, path.normalize(rel)), type = TYPES[path.extname(f)]; if (!f.startsWith(PUB + path.sep) || !type) throw new Bad('not_found', 404);
  let st; try { st = await fs.promises.stat(f); } catch { throw new Bad('not_found', 404); } const tag = `"${BUILD}-${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`; res.setHeader('ETag', tag); res.setHeader('Cache-Control', V ? 'public, max-age=31536000, immutable' : 'no-cache'); if (req.headers['if-none-match'] === tag) { res.writeHead(304); return res.end(); }
  if (/text|javascript|json|svg|manifest/.test(type) && st.size > 900) { const enc = accepts(req); if (enc) { const z = await squeeze(f, tag, enc); res.writeHead(200, { 'Content-Type': type, 'Content-Encoding': enc, 'Vary': 'Accept-Encoding', 'Content-Length': z.length }); return res.end(req.method === 'HEAD' ? undefined : z); } }
  if (f.endsWith('.html')) { const h = Buffer.from(stamp(await fs.promises.readFile(f, 'utf8'))); res.writeHead(200, { 'Content-Type': type, 'Content-Length': h.length }); return res.end(req.method === 'HEAD' ? undefined : h); }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size }); req.method === 'HEAD' ? res.end() : fs.createReadStream(f).pipe(res);
}

// ---------- أوامر الإدارة ----------
const [cmd, arg] = process.argv.slice(2), ask = q => new Promise(ok => { const i = process.stdin; let s = ''; process.stdout.write(q); if (i.isTTY) i.setRawMode(true); i.setEncoding('utf8'); i.resume(); const f = c => { for (const x of c) { if (x === '\r' || x === '\n') { if (i.isTTY) i.setRawMode(false); i.off('data', f); i.pause(); process.stdout.write('\n'); return ok(s); } if (x === '\u0003') process.exit(1); s = x === '\u007f' ? s.slice(0, -1) : s + x; } }; i.on('data', f); });
const CLI = {
  async adduser() { const n = String(arg || '').toLowerCase(); if (!/^[a-z0-9._-]{2,40}$/.test(n)) throw 'Usage: node server.js adduser <name>   (letters a-z, digits, . _ -)'; const pw = await ask(`Password for ${n} (12+ characters): `); if (pw.length < 12) throw 'Too short: use 12 characters or more.'; const h = await hashPw(pw), u = Q.user.get(n); if (u) { db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?').run(h.salt, h.hash, u.id); db.prepare('DELETE FROM sessions WHERE user=?').run(u.id); console.log(`Password changed for ${n}. All devices were signed out.`); } else { db.prepare('INSERT INTO users VALUES(?,?,?,?,?)').run('u' + crypto.randomBytes(8).toString('hex'), n, h.salt, h.hash, Date.now()); console.log(`User ${n} created.`); } },
  users() { console.table(db.prepare('SELECT name, datetime(created/1000,\'unixepoch\') AS created FROM users').all()); },
  deluser() { const u = Q.user.get(String(arg || '').toLowerCase()); if (!u) throw 'No such user.'; db.prepare('DELETE FROM sessions WHERE user=?').run(u.id); db.prepare('DELETE FROM users WHERE id=?').run(u.id); console.log('Deleted. The children\'s records are untouched.'); },
  resetpin() { const s = read('app/settings'); if (s?.pin) { write('app/settings', { ...s, pin: null }); console.log('App PIN removed. Reopen the app.'); } else console.log('No PIN is set.'); },
  backup() { const d = path.join(DATA, 'backups', new Date().toISOString().replace(/[:.]/g, '-')); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); db.prepare('VACUUM INTO ?').run(path.join(d, 'sukkari.db')); fs.cpSync(UP, path.join(d, 'uploads'), { recursive: true }); const all = fs.readdirSync(path.dirname(d)).sort(); for (const o of all.slice(0, -14)) fs.rmSync(path.join(path.dirname(d), o), { recursive: true }); console.log(d); },
};
if (cmd) { if (!CLI[cmd]) { console.error('Commands: ' + Object.keys(CLI).join(', ')); process.exit(1); } try { await CLI[cmd](); process.exit(0); } catch (e) { console.error(e?.message || e); process.exit(1); } }
const srv = http.createServer((q, s) => handle(q, s).catch(e => { if (!(e instanceof Bad)) console.error(e); if (s.headersSent) return s.destroy(); const full = e?.errcode === 13; json(s, full ? 507 : e.status || 500, { code: full ? 'quota_exceeded' : e instanceof Bad ? e.code : 'unavailable' }); }));
srv.listen(PORT, HOST, () => { console.log(`sukkari listening on ${HOST}:${PORT}`); if (!db.prepare('SELECT 1 FROM users').get()) console.log('No users yet. Run: node server.js adduser <name>'); });
for (const x of ['SIGTERM', 'SIGINT']) process.on(x, () => { streams.forEach(r => r.end()); srv.close(() => { db.close(); process.exit(0); }); srv.closeAllConnections?.(); setTimeout(() => process.exit(0), 3000).unref(); });
