/* Máy chủ cho trang Hành trình chuyển đổi số USSH.
 * Không cần thư viện ngoài: chỉ cần Node.js 18 trở lên.
 *
 *   node server.js                 chạy ở cổng 3000 (đổi bằng biến PORT)
 *   node tools/tao-admin.js        tạo tài khoản quản trị cao nhất lần đầu
 *
 * Hai quyền:
 *   quantri  Quản trị cao nhất: sửa nội dung, quản lý tài khoản, xem nhật ký
 *   bientap  Biên tập: sửa nội dung, chỉ số, tải ảnh lên
 */
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const auth = require('./lib/auth');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(PUBLIC, 'uploads');
const CONTENT_FILE = path.join(DATA, 'noidung.json');
const LOG_FILE = path.join(DATA, 'nhatky.json');
const BACKUP_DIR = path.join(DATA, 'saoluu');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const SESSION_HOURS = 8;
const COOKIE = 'ussh_cds';

for (const d of [DATA, UPLOADS, BACKUP_DIR]) fs.mkdirSync(d, { recursive: true });

// ---------------------------------------------------------------- tiện ích
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
};

function send(res, code, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  const data = isObj ? JSON.stringify(body) : body;
  res.writeHead(code, Object.assign({}, SECURITY_HEADERS, isObj ? { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' } : {}, headers));
  res.end(data);
}
const fail = (res, code, msg) => send(res, code, { loi: msg });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('Dữ liệu gửi lên quá lớn'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const buf = await readBody(req, 1024 * 1024);
  try { return JSON.parse(buf.toString('utf8') || '{}'); } catch (_) { throw Object.assign(new Error('Dữ liệu không đúng định dạng JSON'), { status: 400 }); }
}
async function writeAtomic(file, obj) {
  const tmp = file + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2), 'utf8');
  await fsp.rename(tmp, file);
}
function clientIp(req) {
  // Chỉ tin X-Forwarded-For khi chạy sau proxy (nginx, IIS) và bật TRUST_PROXY=1
  if (process.env.TRUST_PROXY === '1') return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
  return req.socket.remoteAddress || '';
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function isHttps(req) {
  return process.env.COOKIE_SECURE === '1' || req.headers['x-forwarded-proto'] === 'https';
}

// ---------------------------------------------------------------- nội dung
let writing = Promise.resolve();
const serial = fn => (writing = writing.then(fn, fn));

async function readContent() {
  return JSON.parse(await fsp.readFile(CONTENT_FILE, 'utf8'));
}
async function saveContent(next, who, what) {
  return serial(async () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    try { await fsp.copyFile(CONTENT_FILE, path.join(BACKUP_DIR, 'noidung-' + stamp + '.json')); } catch (_) { /* lần đầu chưa có */ }
    const list = (await fsp.readdir(BACKUP_DIR)).filter(f => f.startsWith('noidung-')).sort();
    for (const f of list.slice(0, Math.max(0, list.length - 50))) await fsp.unlink(path.join(BACKUP_DIR, f)).catch(() => {});
    next.capnhat = new Date().toISOString().slice(0, 10);
    await writeAtomic(CONTENT_FILE, next);
    await addLog(who, what);
  });
}
async function addLog(who, what) {
  let log = [];
  try { log = JSON.parse(await fsp.readFile(LOG_FILE, 'utf8')); } catch (_) { log = []; }
  log.unshift({ luc: new Date().toISOString(), nguoi: who, viec: what });
  await writeAtomic(LOG_FILE, log.slice(0, 1000));
}

// Kiểm tra dữ liệu gửi lên: chỉ giữ các trường đã biết, cắt độ dài
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
function cleanYears(arr) {
  if (!Array.isArray(arr) || arr.length > 20) throw Object.assign(new Error('Danh sách năm không hợp lệ'), { status: 400 });
  return arr.map(y => ({
    nam: str(y.nam, 9),
    nhan: str(y.nhan, 60),
    tieude: str(y.tieude, 160),
    sohangmuc: str(y.sohangmuc, 12),
    anh: cleanImg(y.anh),
    moc: (Array.isArray(y.moc) ? y.moc : []).slice(0, 8).map(m => ({ nhan: str(m.nhan, 30), noidung: str(m.noidung, 220) })).filter(m => m.noidung)
  })).filter(y => /^\d{4}$/.test(y.nam));
}
function cleanPlan(arr) {
  if (!Array.isArray(arr) || arr.length > 10) throw Object.assign(new Error('Kế hoạch không hợp lệ'), { status: 400 });
  return arr.map(p => ({
    nam: str(p.nam, 9), uutien: str(p.uutien, 40), ten: str(p.ten, 60),
    muc: (Array.isArray(p.muc) ? p.muc : []).slice(0, 8).map(m => str(m, 120)).filter(Boolean)
  })).filter(p => p.nam);
}
function cleanChiso(arr) {
  if (!Array.isArray(arr) || arr.length > 60) throw Object.assign(new Error('Danh sách chỉ số không hợp lệ'), { status: 400 });
  return arr.map(c => ({
    nhom: c.nhom === 'muctieu' ? 'muctieu' : 'ketqua',
    thutu: Number(c.thutu) || 0,
    giatri: str(c.giatri, 16), donvi: str(c.donvi, 10), ten: str(c.ten, 90), ghichu: str(c.ghichu, 90)
  })).filter(c => c.giatri && c.ten);
}
function cleanImg(v) {
  v = str(v, 200);
  return /^(assets\/img|uploads)\/[\w\-.]+\.(jpe?g|png|webp)$/i.test(v) ? v : 'assets/img/campus.jpg';
}

// ---------------------------------------------------------------- ảnh tải lên
const SIGS = [
  { ext: '.jpg', test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: '.png', test: b => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: '.webp', test: b => b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP' }
];
async function listImages() {
  const out = [];
  for (const [dir, prefix] of [[path.join(PUBLIC, 'assets', 'img'), 'assets/img/'], [UPLOADS, 'uploads/']]) {
    let files = [];
    try { files = await fsp.readdir(dir); } catch (_) { files = []; }
    files.filter(f => /\.(jpe?g|png|webp)$/i.test(f) && !/^(logo|y70)\./.test(f)).forEach(f => out.push(prefix + f));
  }
  return out;
}

// ---------------------------------------------------------------- phiên đăng nhập
function currentUser(req) {
  const tok = parseCookies(req)[COOKIE];
  if (!tok) return null;
  const payload = auth.verifyToken(tok);
  if (!payload) return null;
  const u = auth.findUser(payload.u);
  if (!u || u.khoa || u.pv !== payload.pv) return null;
  return u;
}
function setSession(res, req, user) {
  const tok = auth.signToken({ u: user.tendangnhap, pv: user.pv, exp: Date.now() + SESSION_HOURS * 3600e3 });
  return COOKIE + '=' + encodeURIComponent(tok) + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + SESSION_HOURS * 3600 + (isHttps(req) ? '; Secure' : '');
}
const clearSession = req => COOKIE + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' + (isHttps(req) ? '; Secure' : '');
const publicUser = u => ({ tendangnhap: u.tendangnhap, hoten: u.hoten, vaitro: u.vaitro, khoa: !!u.khoa, taoluc: u.taoluc, dangnhapcuoi: u.dangnhapcuoi || null });

// Chặn đoán mật khẩu: 5 lần sai trong 15 phút thì khóa 15 phút (theo IP và theo tên)
const attempts = new Map();
function tooMany(key) {
  const a = attempts.get(key);
  return a && a.until > Date.now();
}
function noteFail(key) {
  const now = Date.now();
  const a = attempts.get(key) || { n: 0, first: now, until: 0 };
  if (now - a.first > 15 * 60e3) { a.n = 0; a.first = now; }
  a.n += 1;
  if (a.n >= 5) a.until = now + 15 * 60e3;
  attempts.set(key, a);
}

// ---------------------------------------------------------------- API
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;

  // Yêu cầu thay đổi dữ liệu phải đến từ chính trang (chống CSRF)
  if (m !== 'GET' && m !== 'HEAD') {
    if (req.headers['x-requested-with'] !== 'ussh-cds') return fail(res, 403, 'Yêu cầu không hợp lệ');
    const origin = req.headers.origin;
    let sameHost = true;
    if (origin) { try { sameHost = new URL(origin).host === req.headers.host; } catch (_) { sameHost = false; } }
    if (!sameHost) return fail(res, 403, 'Yêu cầu không hợp lệ');
  }

  if (p === '/api/noidung' && m === 'GET') return send(res, 200, await readContent());

  if (p === '/api/dangnhap' && m === 'POST') {
    const b = await readJson(req);
    const name = str(b.tendangnhap, 40).toLowerCase();
    const ip = clientIp(req);
    if (tooMany('ip:' + ip) || tooMany('u:' + name)) return fail(res, 429, 'Sai quá nhiều lần. Vui lòng thử lại sau 15 phút.');
    const u = auth.findUser(name);
    const ok = await auth.checkPassword(u, String(b.matkhau || ''));
    if (!ok || u.khoa) {
      noteFail('ip:' + ip); noteFail('u:' + name);
      return fail(res, 401, u && u.khoa && ok ? 'Tài khoản đang bị khóa' : 'Sai tên đăng nhập hoặc mật khẩu');
    }
    attempts.delete('u:' + name);
    auth.updateUser(name, { dangnhapcuoi: new Date().toISOString() });
    await addLog(name, 'Đăng nhập');
    return send(res, 200, { toi: publicUser(u) }, { 'Set-Cookie': setSession(res, req, u) });
  }

  if (p === '/api/dangxuat' && m === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': clearSession(req) });

  // Từ đây trở xuống cần đăng nhập
  const me = currentUser(req);
  if (!me) return fail(res, 401, 'Cần đăng nhập');
  const isAdmin = me.vaitro === 'quantri';

  if (p === '/api/toi' && m === 'GET') return send(res, 200, { toi: publicUser(me) });

  if (p === '/api/toi/matkhau' && m === 'POST') {
    const b = await readJson(req);
    if (!(await auth.checkPassword(me, String(b.cu || '')))) return fail(res, 400, 'Mật khẩu hiện tại không đúng');
    const err = auth.passwordProblem(String(b.moi || ''));
    if (err) return fail(res, 400, err);
    const u = await auth.setPassword(me.tendangnhap, String(b.moi));
    await addLog(me.tendangnhap, 'Đổi mật khẩu của mình');
    return send(res, 200, { ok: true }, { 'Set-Cookie': setSession(res, req, u) });
  }

  // Sửa nội dung: quyền biên tập trở lên
  const parts = { '/api/noidung/namhoc': ['namhoc', cleanYears, 'Sửa hành trình theo năm'], '/api/noidung/kehoach': ['kehoach', cleanPlan, 'Sửa kế hoạch 2026–2030'], '/api/noidung/chiso': ['chiso', cleanChiso, 'Sửa chỉ số'] };
  if (parts[p] && m === 'PUT') {
    const [key, clean, what] = parts[p];
    const b = await readJson(req);
    const content = await readContent();
    content[key] = clean(b[key]);
    await saveContent(content, me.tendangnhap, what);
    return send(res, 200, { ok: true, [key]: content[key] });
  }

  if (p === '/api/anh' && m === 'GET') return send(res, 200, { anh: await listImages() });
  if (p === '/api/anh' && m === 'POST') {
    const buf = await readBody(req, 5 * 1024 * 1024);
    const sig = SIGS.find(s => s.test(buf));
    if (!sig) return fail(res, 400, 'Chỉ nhận ảnh JPG, PNG hoặc WEBP');
    const name = new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(5).toString('hex') + sig.ext;
    await fsp.writeFile(path.join(UPLOADS, name), buf);
    await addLog(me.tendangnhap, 'Tải ảnh lên: ' + name);
    return send(res, 200, { anh: 'uploads/' + name });
  }

  // Từ đây: chỉ quản trị cao nhất
  if (!isAdmin) return fail(res, 403, 'Chỉ quản trị cao nhất được làm việc này');

  if (p === '/api/nhatky' && m === 'GET') {
    let log = [];
    try { log = JSON.parse(await fsp.readFile(LOG_FILE, 'utf8')); } catch (_) { log = []; }
    return send(res, 200, { nhatky: log.slice(0, 300) });
  }
  if (p === '/api/taikhoan' && m === 'GET') return send(res, 200, { taikhoan: auth.listUsers().map(publicUser) });
  if (p === '/api/taikhoan' && m === 'POST') {
    const b = await readJson(req);
    const name = str(b.tendangnhap, 40).toLowerCase();
    if (!/^[a-z0-9._-]{3,40}$/.test(name)) return fail(res, 400, 'Tên đăng nhập 3–40 ký tự: chữ không dấu, số, dấu chấm, gạch');
    if (auth.findUser(name)) return fail(res, 400, 'Tên đăng nhập đã có');
    const err = auth.passwordProblem(String(b.matkhau || ''));
    if (err) return fail(res, 400, err);
    const vaitro = b.vaitro === 'quantri' ? 'quantri' : 'bientap';
    await auth.createUser({ tendangnhap: name, hoten: str(b.hoten, 80), vaitro, matkhau: String(b.matkhau) });
    await addLog(me.tendangnhap, 'Tạo tài khoản ' + name + ' (' + vaitro + ')');
    return send(res, 200, { ok: true });
  }
  const mu = p.match(/^\/api\/taikhoan\/([a-z0-9._-]{3,40})$/);
  if (mu) {
    const name = mu[1];
    const target = auth.findUser(name);
    if (!target) return fail(res, 404, 'Không có tài khoản này');
    const admins = auth.listUsers().filter(u => u.vaitro === 'quantri' && !u.khoa);
    const lastAdmin = target.vaitro === 'quantri' && !target.khoa && admins.length <= 1;
    if (m === 'PUT') {
      const b = await readJson(req);
      const patch = {};
      const notes = [];
      if (b.hoten != null) patch.hoten = str(b.hoten, 80);
      if (b.vaitro === 'quantri' || b.vaitro === 'bientap') {
        if (b.vaitro !== target.vaitro && lastAdmin) return fail(res, 400, 'Phải còn ít nhất một quản trị cao nhất');
        patch.vaitro = b.vaitro; if (b.vaitro !== target.vaitro) notes.push('đổi quyền thành ' + b.vaitro);
      }
      if (typeof b.khoa === 'boolean') {
        if (b.khoa && name === me.tendangnhap) return fail(res, 400, 'Không tự khóa tài khoản của mình');
        if (b.khoa && lastAdmin) return fail(res, 400, 'Phải còn ít nhất một quản trị cao nhất');
        patch.khoa = b.khoa; if (b.khoa !== !!target.khoa) notes.push(b.khoa ? 'khóa' : 'mở khóa');
      }
      auth.updateUser(name, patch);
      if (b.matkhau) {
        const err = auth.passwordProblem(String(b.matkhau));
        if (err) return fail(res, 400, err);
        await auth.setPassword(name, String(b.matkhau));
        notes.push('đặt lại mật khẩu');
      }
      if (patch.vaitro || patch.khoa != null) auth.bumpSession(name);
      await addLog(me.tendangnhap, 'Sửa tài khoản ' + name + (notes.length ? ': ' + notes.join(', ') : ''));
      return send(res, 200, { ok: true });
    }
    if (m === 'DELETE') {
      if (name === me.tendangnhap) return fail(res, 400, 'Không tự xóa tài khoản của mình');
      if (lastAdmin) return fail(res, 400, 'Phải còn ít nhất một quản trị cao nhất');
      await auth.deleteUser(name);
      await addLog(me.tendangnhap, 'Xóa tài khoản ' + name);
      return send(res, 200, { ok: true });
    }
  }
  return fail(res, 404, 'Không tìm thấy');
}

// ---------------------------------------------------------------- trang tĩnh
async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  if (rel.split('/').some(seg => seg.startsWith('.'))) return fail(res, 404, 'Không tìm thấy');
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return fail(res, 404, 'Không tìm thấy');
  try {
    const st = await fsp.stat(file);
    if (!st.isFile()) throw new Error('not file');
    const ext = path.extname(file).toLowerCase();
    const headers = Object.assign({}, SECURITY_HEADERS, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': /\.(jpe?g|png|webp)$/.test(ext) ? 'public, max-age=86400' : 'no-cache'
    });
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  } catch (_) {
    fail(res, 404, 'Không tìm thấy');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Không hỗ trợ');
    return await serveStatic(req, res, url);
  } catch (e) {
    if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Lỗi máy chủ');
    if (!e.status) console.error(e);
  }
});

server.listen(PORT, HOST, () => {
  console.log('Trang trình chiếu:  http://localhost:' + PORT + '/');
  console.log('Trang quản trị:     http://localhost:' + PORT + '/quantri.html');
  if (!auth.listUsers().length) console.log('\nChưa có tài khoản nào. Chạy: npm run tao-admin');
});
