/* Tài khoản và phiên đăng nhập.
 * - Mật khẩu băm bằng scrypt (có sẵn trong Node.js), không lưu mật khẩu gốc.
 * - Phiên đăng nhập là chuỗi ký HMAC; đổi mật khẩu, khóa hoặc đổi quyền thì phiên cũ hết hiệu lực.
 * - Dữ liệu: data/taikhoan.json và khóa bí mật data/.secret (không đưa lên GitHub).
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA = path.join(__dirname, '..', 'data');
const USERS_FILE = path.join(DATA, 'taikhoan.json');
const SECRET_FILE = path.join(DATA, '.secret');
const SCRYPT = { N: 16384, r: 8, p: 1 };

fs.mkdirSync(DATA, { recursive: true });

let SECRET;
try {
  SECRET = Buffer.from(fs.readFileSync(SECRET_FILE, 'utf8').trim(), 'hex');
  if (SECRET.length < 32) throw new Error('short');
} catch (_) {
  SECRET = crypto.randomBytes(32);
  fs.writeFileSync(SECRET_FILE, SECRET.toString('hex'), { mode: 0o600 });
}

let users = [];
let mtime = 0;
// Đọc lại file khi có thay đổi từ bên ngoài (ví dụ chạy tools/tao-admin.js lúc máy chủ đang chạy)
function load() {
  let st = null;
  try { st = fs.statSync(USERS_FILE); } catch (_) { users = []; mtime = 0; return; }
  if (st.mtimeMs === mtime) return;
  try { users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')); mtime = st.mtimeMs; } catch (_) { /* giữ bản đang có */ }
}
load();

function save() {
  const tmp = USERS_FILE + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, USERS_FILE);
  mtime = fs.statSync(USERS_FILE).mtimeMs;
}

function hash(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, SCRYPT, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

const DUMMY_SALT = crypto.randomBytes(16).toString('hex');

module.exports = {
  listUsers: () => { load(); return users.slice(); },
  findUser: name => { load(); return users.find(u => u.tendangnhap === String(name || '').toLowerCase()) || null; },

  passwordProblem(pw) {
    if (pw.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự';
    if (pw.length > 128) return 'Mật khẩu quá dài';
    if (!/[A-Za-zÀ-ỹ]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu cần có cả chữ và số';
    return null;
  },

  async checkPassword(user, pw) {
    // Vẫn băm khi không có tài khoản để thời gian trả lời như nhau
    const salt = user ? user.salt : DUMMY_SALT;
    const key = await hash(pw, salt);
    if (!user) return false;
    const stored = Buffer.from(user.hash, 'hex');
    return stored.length === key.length && crypto.timingSafeEqual(stored, key);
  },

  async createUser({ tendangnhap, hoten, vaitro, matkhau }) {
    const salt = crypto.randomBytes(16).toString('hex');
    const key = await hash(matkhau, salt);
    users.push({
      tendangnhap: tendangnhap.toLowerCase(), hoten: hoten || '', vaitro,
      salt, hash: key.toString('hex'), pv: 1, khoa: false, taoluc: new Date().toISOString()
    });
    save();
  },

  async setPassword(name, pw) {
    const u = module.exports.findUser(name);
    u.salt = crypto.randomBytes(16).toString('hex');
    u.hash = (await hash(pw, u.salt)).toString('hex');
    u.pv = (u.pv || 1) + 1;
    u.doimatkhauluc = new Date().toISOString();
    save();
    return u;
  },

  updateUser(name, patch) {
    const u = module.exports.findUser(name);
    if (!u) return null;
    for (const k of ['hoten', 'vaitro', 'khoa', 'dangnhapcuoi']) if (k in patch) u[k] = patch[k];
    save();
    return u;
  },

  // Buộc đăng nhập lại (khi đổi quyền, khóa tài khoản)
  bumpSession(name) {
    const u = module.exports.findUser(name);
    if (u) { u.pv = (u.pv || 1) + 1; save(); }
  },

  async deleteUser(name) {
    users = users.filter(u => u.tendangnhap !== name);
    save();
  },

  signToken(payload) {
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
    return body + '.' + sig;
  },

  verifyToken(tok) {
    const [body, sig] = String(tok).split('.');
    if (!body || !sig) return null;
    const want = crypto.createHmac('sha256', SECRET).update(body).digest();
    let got;
    try { got = Buffer.from(sig, 'base64url'); } catch (_) { return null; }
    if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
    let p;
    try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (_) { return null; }
    return p && p.exp > Date.now() ? p : null;
  }
};
