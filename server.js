/* Máy chủ cho trang Hành trình chuyển đổi số USSH.
 * Không cần thư viện ngoài: chỉ cần Node.js 18 trở lên.
 *
 *   npm run tao-admin     tạo tài khoản quản trị cao nhất lần đầu
 *   npm start             chạy máy chủ (cấu hình bằng biến môi trường, xem deploy/ussh-cds.env.example)
 *   npm test              chạy bộ kiểm thử bảo mật
 *
 * Quyền: quantri (Quản trị cao nhất) · bientap (Biên tập)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const auth = require('./lib/auth');
const sec = require('./lib/security');
const { cleanTrang, cleanCaidat, cleanChiso, str } = require('./lib/validate');

const CFG = sec.config;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const UPLOADS = path.join(PUBLIC, 'uploads');
const CONTENT_FILE = path.join(DATA, 'noidung.json');
const LOG_FILE = path.join(DATA, 'nhatky.json');
const BACKUP_DIR = path.join(DATA, 'saoluu');
const COOKIE_PLAIN = 'ussh_cds';
const COOKIE_SECURE = '__Host-ussh_cds';

for (const d of [DATA, UPLOADS, BACKUP_DIR]) fs.mkdirSync(d, { recursive: true });

// Không chạy bằng quyền root: nếu bị khai thác, thiệt hại giới hạn trong user của ứng dụng
if (typeof process.getuid === 'function' && process.getuid() === 0 && !CFG.allowRoot) {
  console.error('Không chạy máy chủ bằng tài khoản root. Hãy tạo user riêng (xem README.md, mục Máy chủ của Trường).');
  process.exit(1);
}

// ---------------------------------------------------------------- tiện ích
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
const err = (status, msg) => Object.assign(new Error(msg), { status });

function send(req, res, code, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  const data = isObj ? JSON.stringify(body) : body;
  res.writeHead(code, Object.assign({}, sec.securityHeaders(req),
    isObj ? { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' } : {}, headers));
  res.end(data);
}
const fail = (req, res, code, msg, headers) => send(req, res, code, { loi: msg }, headers);

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const len = Number(req.headers['content-length'] || 0);
    if (len > limit) { reject(err(413, 'Dữ liệu gửi lên quá lớn')); req.resume(); return; }
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(err(413, 'Dữ liệu gửi lên quá lớn')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw err(415, 'Cần gửi dữ liệu dạng JSON');
  const buf = await readBody(req, 1024 * 1024);
  try {
    const v = JSON.parse(buf.toString('utf8') || '{}');
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v;
  } catch (_) { throw err(400, 'Dữ liệu không đúng định dạng JSON'); }
}
async function writeAtomic(file, obj) {
  const tmp = file + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2), { encoding: 'utf8', mode: 0o640 });
  await fsp.rename(tmp, file);
}
function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) { try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch (_) { /* bỏ cookie hỏng */ } }
  });
  return out;
}

// ---------------------------------------------------------------- nội dung, nhật ký, sao lưu
let writing = Promise.resolve();
const serial = fn => (writing = writing.then(fn, fn));

async function readContent() { return JSON.parse(await fsp.readFile(CONTENT_FILE, 'utf8')); }
async function saveContent(next, who, ip, what) {
  return serial(async () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    try { await fsp.copyFile(CONTENT_FILE, path.join(BACKUP_DIR, 'noidung-' + stamp + '.json')); } catch (_) { /* lần đầu chưa có */ }
    const list = (await fsp.readdir(BACKUP_DIR)).filter(f => f.startsWith('noidung-')).sort();
    for (const f of list.slice(0, Math.max(0, list.length - 50))) await fsp.unlink(path.join(BACKUP_DIR, f)).catch(() => {});
    next.capnhat = new Date().toISOString().slice(0, 10);
    await writeAtomic(CONTENT_FILE, next);
    await addLog(who, ip, what);
  });
}
async function addLog(who, ip, what) {
  return serialLog(async () => {
    let log = [];
    try { log = JSON.parse(await fsp.readFile(LOG_FILE, 'utf8')); } catch (_) { log = []; }
    log.unshift({ luc: new Date().toISOString(), nguoi: who, ip, viec: what });
    await writeAtomic(LOG_FILE, log.slice(0, 2000));
  });
}
let logging = Promise.resolve();
const serialLog = fn => (logging = logging.then(fn, fn));

// ---------------------------------------------------------------- ảnh tải lên
const SIGS = [
  { ext: '.jpg', test: b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: '.png', test: b => b.length > 8 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: '.webp', test: b => b.length > 12 && b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP' }
];
async function dirSize(dir) {
  let total = 0;
  for (const f of await fsp.readdir(dir)) { try { total += (await fsp.stat(path.join(dir, f))).size; } catch (_) { /* bỏ qua */ } }
  return total;
}
async function listImages() {
  const out = [];
  for (const [dir, prefix] of [[path.join(PUBLIC, 'assets', 'img'), 'assets/img/'], [UPLOADS, 'uploads/']]) {
    let files = [];
    try { files = await fsp.readdir(dir); } catch (_) { files = []; }
    files.filter(f => /^[\w\-.]+\.(jpe?g|png|webp)$/i.test(f) && !/^(logo|y70)\./.test(f)).forEach(f => out.push(prefix + f));
  }
  return out;
}

// ---------------------------------------------------------------- phiên đăng nhập
// Cookie: phiên tối đa SESSION_HOURS giờ, tự hết khi không thao tác IDLE_MINUTES phút.
function readSession(req) {
  const c = parseCookies(req);
  const tok = c[COOKIE_SECURE] || c[COOKIE_PLAIN];
  if (!tok) return null;
  const p = auth.verifyToken(tok);
  if (!p) return null;
  if (Date.now() - (p.act || 0) > CFG.idleMinutes * 60e3) return null;
  const u = auth.findUser(p.u);
  if (!u || u.khoa || u.pv !== p.pv) return null;
  return { user: u, tok: p };
}
function sessionCookie(req, payload) {
  const secure = sec.isHttps(req);
  const name = secure ? COOKIE_SECURE : COOKIE_PLAIN;
  const maxAge = Math.max(0, Math.floor((payload.exp - Date.now()) / 1000));
  return name + '=' + encodeURIComponent(auth.signToken(payload)) + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + maxAge + (secure ? '; Secure' : '');
}
function newSession(req, user) {
  const now = Date.now();
  return sessionCookie(req, { u: user.tendangnhap, pv: user.pv, sid: auth.newSid(), iat: now, act: now, exp: now + CFG.sessionHours * 3600e3 });
}
function clearCookies(req) {
  return [COOKIE_PLAIN + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0', COOKIE_SECURE + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure'];
}
const publicUser = u => ({ tendangnhap: u.tendangnhap, hoten: u.hoten, vaitro: u.vaitro, khoa: !!u.khoa, phaidoimk: !!u.doimk, taoluc: u.taoluc, dangnhapcuoi: u.dangnhapcuoi || null });

// Chống dò mật khẩu và gửi dồn dập
const loginGuard = new sec.LoginGuard(5, 15 * 60e3, 15 * 60e3);
const apiLimit = new sec.RateLimiter(240, 60e3);       // 240 yêu cầu API mỗi phút mỗi IP
const writeLimit = new sec.RateLimiter(60, 60e3);      // 60 lần ghi mỗi phút mỗi IP
const uploadLimit = new sec.RateLimiter(30, 3600e3);   // 30 ảnh mỗi giờ mỗi người
setInterval(() => { loginGuard.prune(); apiLimit.prune(); writeLimit.prune(); uploadLimit.prune(); auth.pruneRevoked(); }, 10 * 60e3).unref();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------- API
async function api(req, res, url, ip) {
  const p = url.pathname;
  const m = req.method;
  const extra = {};

  if (!apiLimit.hit(ip)) return fail(req, res, 429, 'Quá nhiều yêu cầu, vui lòng thử lại sau', { 'Retry-After': '60' });

  if (p === '/api/suckhoe' && m === 'GET') return send(req, res, 200, { ok: true });
  if (p === '/api/noidung' && m === 'GET') return send(req, res, 200, await readContent());

  // Mọi thứ còn lại thuộc khu quản trị
  if (!sec.ipAllowed(ip, CFG.adminAllow)) return fail(req, res, 403, 'Không được truy cập khu quản trị từ mạng này');

  // Yêu cầu thay đổi dữ liệu phải đến từ chính trang quản trị (chống CSRF)
  if (m !== 'GET' && m !== 'HEAD') {
    if (req.headers['x-requested-with'] !== 'ussh-cds') return fail(req, res, 403, 'Yêu cầu không hợp lệ');
    const origin = req.headers.origin;
    if (origin) {
      let ok = false;
      try { ok = new URL(origin).host === req.headers.host; } catch (_) { ok = false; }
      if (!ok) return fail(req, res, 403, 'Yêu cầu không hợp lệ');
    }
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && site !== 'none') return fail(req, res, 403, 'Yêu cầu không hợp lệ');
    if (!writeLimit.hit(ip)) return fail(req, res, 429, 'Thao tác quá nhanh, vui lòng thử lại sau', { 'Retry-After': '60' });
  }

  if (p === '/api/dangnhap' && m === 'POST') {
    const b = await readJson(req);
    const name = str(b.tendangnhap, 40).toLowerCase();
    if (loginGuard.locked('ip:' + ip) || loginGuard.locked('u:' + name)) return fail(req, res, 429, 'Sai quá nhiều lần. Vui lòng thử lại sau 15 phút.', { 'Retry-After': '900' });
    const u = auth.findUser(name);
    const ok = await auth.checkPassword(u, String(b.matkhau || '').slice(0, 256));
    if (!ok || u.khoa) {
      loginGuard.fail('ip:' + ip); loginGuard.fail('u:' + name);
      await addLog(name || '(trống)', ip, ok ? 'Đăng nhập bị từ chối: tài khoản khóa' : 'Đăng nhập sai');
      await sleep(400 + Math.floor(Math.random() * 400));
      return fail(req, res, 401, u && u.khoa && ok ? 'Tài khoản đang bị khóa' : 'Sai tên đăng nhập hoặc mật khẩu');
    }
    loginGuard.clear('u:' + name);
    auth.updateUser(name, { dangnhapcuoi: new Date().toISOString() });
    await addLog(name, ip, 'Đăng nhập');
    return send(req, res, 200, { toi: publicUser(u) }, { 'Set-Cookie': newSession(req, u) });
  }

  const s = readSession(req);
  if (p === '/api/dangxuat' && m === 'POST') {
    if (s) { auth.revoke(s.tok.sid, s.tok.exp); await addLog(s.user.tendangnhap, ip, 'Đăng xuất'); }
    return send(req, res, 200, { ok: true }, { 'Set-Cookie': clearCookies(req) });
  }

  // Từ đây trở xuống cần đăng nhập
  if (!s) return fail(req, res, 401, 'Cần đăng nhập', { 'Set-Cookie': clearCookies(req) });
  const me = s.user;
  // Gia hạn thời gian không thao tác
  extra['Set-Cookie'] = sessionCookie(req, Object.assign({}, s.tok, { act: Date.now() }));
  const ok = (body) => send(req, res, 200, body, extra);

  if (p === '/api/toi' && m === 'GET') return ok({ toi: publicUser(me) });

  if (p === '/api/toi/matkhau' && m === 'POST') {
    const b = await readJson(req);
    if (!(await auth.checkPassword(me, String(b.cu || '').slice(0, 256)))) {
      loginGuard.fail('u:' + me.tendangnhap);
      return fail(req, res, 400, 'Mật khẩu hiện tại không đúng');
    }
    const moi = String(b.moi || '');
    if (moi === String(b.cu)) return fail(req, res, 400, 'Mật khẩu mới phải khác mật khẩu cũ');
    const e = auth.passwordProblem(moi, me.tendangnhap);
    if (e) return fail(req, res, 400, e);
    const u = await auth.setPassword(me.tendangnhap, moi, false);
    auth.revoke(s.tok.sid, s.tok.exp);
    await addLog(me.tendangnhap, ip, 'Đổi mật khẩu của mình');
    return send(req, res, 200, { ok: true, toi: publicUser(u) }, { 'Set-Cookie': newSession(req, u) });
  }

  // Tài khoản mới hoặc vừa được đặt lại mật khẩu: phải đổi mật khẩu trước khi làm việc khác
  if (me.doimk) return fail(req, res, 403, 'Cần đổi mật khẩu trước khi tiếp tục', extra);

  const parts = {
    '/api/noidung/trang': ['trang', cleanTrang, 'Sửa các trang chiếu'],
    '/api/noidung/caidat': ['caidat', cleanCaidat, 'Sửa cài đặt chung'],
    '/api/noidung/chiso': ['chiso', cleanChiso, 'Sửa chỉ số']
  };
  if (parts[p] && m === 'PUT') {
    const [key, clean, what] = parts[p];
    const b = await readJson(req);
    const content = await readContent();
    content[key] = clean(b[key]);
    await saveContent(content, me.tendangnhap, ip, what);
    return ok({ ok: true, [key]: content[key] });
  }

  if (p === '/api/anh' && m === 'GET') return ok({ anh: await listImages() });
  if (p === '/api/anh' && m === 'POST') {
    if (!/^image\/(jpeg|png|webp)$/i.test(req.headers['content-type'] || '')) return fail(req, res, 415, 'Chỉ nhận ảnh JPG, PNG hoặc WEBP', extra);
    if (!uploadLimit.hit('u:' + me.tendangnhap)) return fail(req, res, 429, 'Tải lên quá nhiều ảnh, thử lại sau', extra);
    const buf = await readBody(req, CFG.uploadMaxMb * 1024 * 1024);
    const sig = SIGS.find(x => x.test(buf));
    if (!sig) return fail(req, res, 400, 'Chỉ nhận ảnh JPG, PNG hoặc WEBP', extra);
    if ((await dirSize(UPLOADS)) + buf.length > CFG.uploadQuotaMb * 1024 * 1024) return fail(req, res, 507, 'Thư mục ảnh đã đầy, cần xóa bớt ảnh cũ trên máy chủ', extra);
    const name = new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(6).toString('hex') + sig.ext;
    await fsp.writeFile(path.join(UPLOADS, name), buf, { mode: 0o644 });
    await addLog(me.tendangnhap, ip, 'Tải ảnh lên: ' + name);
    return ok({ anh: 'uploads/' + name });
  }

  // Từ đây: chỉ quản trị cao nhất
  if (me.vaitro !== 'quantri') return fail(req, res, 403, 'Chỉ quản trị cao nhất được làm việc này', extra);

  if (p === '/api/nhatky' && m === 'GET') {
    let log = [];
    try { log = JSON.parse(await fsp.readFile(LOG_FILE, 'utf8')); } catch (_) { log = []; }
    return ok({ nhatky: log.slice(0, 500) });
  }
  if (p === '/api/taikhoan' && m === 'GET') return ok({ taikhoan: auth.listUsers().map(publicUser) });
  if (p === '/api/taikhoan' && m === 'POST') {
    const b = await readJson(req);
    const name = str(b.tendangnhap, 40).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(name)) return fail(req, res, 400, 'Tên đăng nhập 3–40 ký tự: chữ không dấu, số, dấu chấm, gạch', extra);
    if (auth.findUser(name)) return fail(req, res, 400, 'Tên đăng nhập đã có', extra);
    const e = auth.passwordProblem(String(b.matkhau || ''), name);
    if (e) return fail(req, res, 400, e, extra);
    const vaitro = b.vaitro === 'quantri' ? 'quantri' : 'bientap';
    await auth.createUser({ tendangnhap: name, hoten: str(b.hoten, 80), vaitro, matkhau: String(b.matkhau), doimk: true });
    await addLog(me.tendangnhap, ip, 'Tạo tài khoản ' + name + ' (' + vaitro + ')');
    return ok({ ok: true });
  }
  const mu = p.match(/^\/api\/taikhoan\/([a-z0-9._-]{3,40})$/);
  if (mu) {
    const name = mu[1];
    const target = auth.findUser(name);
    if (!target) return fail(req, res, 404, 'Không có tài khoản này', extra);
    const admins = auth.listUsers().filter(u => u.vaitro === 'quantri' && !u.khoa);
    const lastAdmin = target.vaitro === 'quantri' && !target.khoa && admins.length <= 1;
    if (m === 'PUT') {
      const b = await readJson(req);
      const patch = {};
      const notes = [];
      if (b.hoten != null) patch.hoten = str(b.hoten, 80);
      if (b.vaitro === 'quantri' || b.vaitro === 'bientap') {
        if (b.vaitro !== target.vaitro && lastAdmin) return fail(req, res, 400, 'Phải còn ít nhất một quản trị cao nhất', extra);
        if (b.vaitro !== target.vaitro) { patch.vaitro = b.vaitro; notes.push('đổi quyền thành ' + b.vaitro); }
      }
      if (typeof b.khoa === 'boolean' && b.khoa !== !!target.khoa) {
        if (b.khoa && name === me.tendangnhap) return fail(req, res, 400, 'Không tự khóa tài khoản của mình', extra);
        if (b.khoa && lastAdmin) return fail(req, res, 400, 'Phải còn ít nhất một quản trị cao nhất', extra);
        patch.khoa = b.khoa; notes.push(b.khoa ? 'khóa' : 'mở khóa');
      }
      if (b.matkhau) {
        const e = auth.passwordProblem(String(b.matkhau), name);
        if (e) return fail(req, res, 400, e, extra);
      }
      auth.updateUser(name, patch);
      if (b.matkhau) { await auth.setPassword(name, String(b.matkhau), name !== me.tendangnhap); notes.push('đặt lại mật khẩu'); }
      if (patch.vaitro || patch.khoa != null) auth.bumpSession(name);
      await addLog(me.tendangnhap, ip, 'Sửa tài khoản ' + name + (notes.length ? ': ' + notes.join(', ') : ''));
      return ok({ ok: true });
    }
    if (m === 'DELETE') {
      if (name === me.tendangnhap) return fail(req, res, 400, 'Không tự xóa tài khoản của mình', extra);
      if (lastAdmin) return fail(req, res, 400, 'Phải còn ít nhất một quản trị cao nhất', extra);
      await auth.deleteUser(name);
      await addLog(me.tendangnhap, ip, 'Xóa tài khoản ' + name);
      return ok({ ok: true });
    }
  }
  return fail(req, res, 404, 'Không tìm thấy', extra);
}

// ---------------------------------------------------------------- trang tĩnh
const ADMIN_PAGES = new Set(['/quantri.html', '/js/quantri.js', '/css/quantri.css']);
async function serveStatic(req, res, url, ip) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch (_) { return fail(req, res, 400, 'Đường dẫn không hợp lệ'); }
  if (rel.includes('\0') || rel.includes('\\')) return fail(req, res, 400, 'Đường dẫn không hợp lệ');
  if (rel.endsWith('/')) rel += 'index.html';
  if (rel.split('/').some(seg => seg.startsWith('.'))) return fail(req, res, 404, 'Không tìm thấy');
  if (ADMIN_PAGES.has(rel) && !sec.ipAllowed(ip, CFG.adminAllow)) return fail(req, res, 403, 'Không được truy cập khu quản trị từ mạng này');
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return fail(req, res, 404, 'Không tìm thấy');
  try {
    const st = await fsp.lstat(file);
    if (!st.isFile()) throw new Error('not file'); // không đi theo liên kết tượng trưng
    const ext = path.extname(file).toLowerCase();
    if (!MIME[ext]) throw new Error('type');
    const isImg = /\.(jpe?g|png|webp|ico)$/.test(ext);
    const headers = Object.assign({}, sec.securityHeaders(req), {
      'Content-Type': MIME[ext],
      'Content-Length': st.size,
      'Cache-Control': ADMIN_PAGES.has(rel) ? 'no-store' : isImg ? 'public, max-age=86400' : 'no-cache'
    });
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (_) {
    fail(req, res, 404, 'Không tìm thấy');
  }
}

// ---------------------------------------------------------------- máy chủ
const server = http.createServer(async (req, res) => {
  const ip = sec.clientIp(req);
  try {
    if (String(req.url || '').length > 2048) return fail(req, res, 414, 'Đường dẫn quá dài');
    if (!sec.ipAllowed(ip, CFG.viewAllow)) return fail(req, res, 403, 'Trang chỉ mở trong mạng nội bộ của Trường');
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url, ip);
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(req, res, 405, 'Không hỗ trợ', { Allow: 'GET, HEAD' });
    return await serveStatic(req, res, url, ip);
  } catch (e) {
    if (!res.headersSent) fail(req, res, e.status || 500, e.status ? e.message : 'Lỗi máy chủ', e.status === 413 ? { Connection: 'close' } : undefined);
    if (!e.status) console.error(new Date().toISOString(), req.method, req.url, e);
  }
});
// Chống giữ kết nối treo (slowloris), giới hạn header
server.headersTimeout = 15000;
server.requestTimeout = 60000;
server.keepAliveTimeout = 5000;
server.maxHeadersCount = 60;
server.maxRequestsPerSocket = 200;

server.listen(CFG.port, CFG.host, () => {
  console.log('Máy chủ chạy tại http://' + CFG.host + ':' + CFG.port + '/  (trang quản trị: /quantri.html)');
  if (CFG.host === '0.0.0.0' && !CFG.trustProxy) console.log('Lưu ý: đang mở cho mọi máy trong mạng, chưa qua HTTPS. Khi đưa lên máy chủ thật, chạy sau nginx/IIS với HTTPS.');
  if (CFG.adminAllow.length) console.log('Khu quản trị chỉ mở cho: ' + CFG.adminAllow.join(', '));
  if (CFG.viewAllow.length) console.log('Trang chiếu chỉ mở cho: ' + CFG.viewAllow.join(', '));
  if (!auth.listUsers().length) console.log('\nChưa có tài khoản nào. Chạy: npm run tao-admin');
});

function shutdown() { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref(); }
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.on('unhandledRejection', e => console.error('unhandledRejection', e));
