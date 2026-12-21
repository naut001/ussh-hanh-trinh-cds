'use strict';
// Xem thử trên máy, không cần mạng và không đụng tới Supabase thật.
//   node tools/xem-thu.js            → trang ở http://127.0.0.1:3000, dùng Supabase GIẢ LẬP (in ra email + mật khẩu thử)
//   node tools/xem-thu.js --that     → trang ở http://127.0.0.1:3000, dùng Supabase THẬT
//        lấy SUPABASE_URL và SUPABASE_KEY từ file .env ở thư mục gốc (file này không đưa lên GitHub) hoặc biến môi trường.
// Cả hai chế độ đều tự tạo js/cauhinh.js khi phục vụ, nên KHÔNG cần sửa file cauhinh.js.
// Chỉ để thử trên máy. Khi triển khai, máy chủ chỉ cần phục vụ thư mục public/ như file tĩnh.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const THAT = process.argv.includes('--that');
function docEnv() {
  const env = Object.assign({}, process.env);
  try {
    for (const dong of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*([A-Z_]+)\s*=\s*['"]?([^'"#\s]*)/.exec(dong);
      if (m && !env[m[1]]) env[m[1]] = m[2];
    }
  } catch (_) { /* không có .env */ }
  return env;
}
let CAUHINH_THAT = '';
if (THAT) {
  const env = docEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    console.error('Thiếu SUPABASE_URL, SUPABASE_KEY. Tạo file .env ở thư mục gốc:\n  SUPABASE_URL=https://xxxx.supabase.co\n  SUPABASE_KEY=sb_publishable_...');
    process.exit(1);
  }
  CAUHINH_THAT = 'window.CDS_CAUHINH = ' + JSON.stringify({ supabaseUrl: env.SUPABASE_URL, supabaseKey: env.SUPABASE_KEY }) + ';\n';
}
const WEB_PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, '..', 'public');
const LOAI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

const PORT = Number(process.env.SB_PORT || 54321);
const EMAIL = (process.env.SB_EMAIL || 'minhtuan@hcmussh.edu.vn').toLowerCase();
let matkhau = process.env.SB_MATKHAU || ('Thu' + crypto.randomBytes(5).toString('hex') + '9');
const QUANTRI = new Set([EMAIL]);
// Dữ liệu giả lập: lấy đúng khối dữ liệu ban đầu trong supabase.sql (một nguồn duy nhất)
const SQL = fs.readFileSync(path.join(__dirname, '..', 'supabase.sql'), 'utf8');
let noidung = JSON.parse(/\$noidung\$([\s\S]*?)\$noidung\$/.exec(SQL)[1]);
const nhatky = [];
const anh = new Map();
const phien = new Map(); // token -> email

function cap(email) { const at = crypto.randomBytes(16).toString('hex'); phien.set(at, email); return { access_token: at, refresh_token: 'r' + at, expires_in: 3600, user: { email } }; }
function ai(req) { const m = /^Bearer (.+)$/.exec(req.headers.authorization || ''); return m ? phien.get(m[1]) : undefined; }

const sb = http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-upsert, cache-control', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' };
  const send = (st, obj, type) => { res.writeHead(st, Object.assign({ 'Content-Type': type || 'application/json' }, cors)); res.end(type ? obj : JSON.stringify(obj)); };
  if (req.method === 'OPTIONS') return send(204, '', 'text/plain');
  if (!req.headers.apikey && !req.url.startsWith('/storage/v1/object/public/')) return send(401, { message: 'No API key found in request' });
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    const buf = Buffer.concat(chunks);
    let body = {};
    try { body = buf.length && /json/.test(req.headers['content-type'] || '') ? JSON.parse(buf) : {}; } catch (_) { /* bỏ qua */ }
    const u = new URL(req.url, 'http://x');
    const p = u.pathname, m = req.method, who = ai(req);
    if (p === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
      if (String(body.email).toLowerCase() === EMAIL && body.password === matkhau) return send(200, cap(EMAIL));
      return send(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    }
    if (p === '/auth/v1/token') { const at = String(body.refresh_token || '').slice(1); return phien.has(at) ? send(200, cap(phien.get(at))) : send(400, { error: 'invalid_grant' }); }
    if (p === '/auth/v1/user' && m === 'GET') return who ? send(200, { email: who, user_metadata: {} }) : send(401, { message: 'invalid JWT' });
    if (p === '/auth/v1/user' && m === 'PUT') { if (!who) return send(401, { message: 'invalid JWT' }); matkhau = String(body.password); return send(200, { email: who }); }
    if (p === '/auth/v1/logout') { const t = (req.headers.authorization || '').slice(7); phien.delete(t); return send(204, '', 'text/plain'); }
    if (p === '/rest/v1/noidung' && m === 'GET') return send(200, [{ data: noidung }]);
    if (p === '/rest/v1/rpc/la_quantri') return send(200, !!who && QUANTRI.has(who));
    if (p === '/rest/v1/rpc/luu_phan') {
      if (!who || !QUANTRI.has(who)) return send(403, { code: '42501', message: 'Không có quyền' });
      if (!['caidat', 'chiso', 'trang'].includes(body.phan)) return send(400, { message: 'Phần dữ liệu không hợp lệ' });
      noidung[body.phan] = body.giatri; noidung.capnhat = new Date().toISOString();
      nhatky.unshift({ luc: new Date().toISOString(), nguoi: who, viec: 'Lưu ' + body.phan });
      return send(200, body.giatri);
    }
    if (p === '/rest/v1/rpc/ghi_nhatky') { if (!who) return send(401, {}); nhatky.unshift({ luc: new Date().toISOString(), nguoi: who, viec: body.viec }); return send(204, '', 'text/plain'); }
    if (p === '/rest/v1/nhatky') return who && QUANTRI.has(who) ? send(200, nhatky) : send(200, []);
    // Kho tệp: anh (ảnh ≤ 5 MB), nhac (nhạc ≤ 15 MB). Khóa trong Map: "kho/tên"
    let mm = /^\/storage\/v1\/object\/list\/(anh|nhac)$/.exec(p);
    if (mm) return who ? send(200, [...anh.keys()].filter(k => k.startsWith(mm[1] + '/')).map(k => ({ id: k, name: k.slice(mm[1].length + 1) }))) : send(400, { message: 'unauthorized' });
    mm = /^\/storage\/v1\/object\/(anh|nhac)\/([\w\-.]+)$/.exec(p);
    if (mm && m === 'POST') {
      if (!who || !QUANTRI.has(who)) return send(403, { message: 'new row violates row-level security policy' });
      const hop = mm[1] === 'anh' ? /^image\/(jpeg|png|webp)$/ : /^audio\/(mpeg|mp4|x-m4a|aac|ogg)$/;
      if (!hop.test(req.headers['content-type'] || '')) return send(400, { message: 'invalid_mime_type' });
      if (buf.length > (mm[1] === 'anh' ? 5 : 15) * 1024 * 1024) return send(413, { message: 'Payload too large' });
      anh.set(mm[1] + '/' + mm[2], { type: req.headers['content-type'], buf }); return send(200, { Key: mm[1] + '/' + mm[2] });
    }
    mm = /^\/storage\/v1\/object\/public\/(anh|nhac)\/([\w\-.]+)$/.exec(p);
    if (mm && anh.has(mm[1] + '/' + mm[2])) { const a = anh.get(mm[1] + '/' + mm[2]); res.writeHead(200, Object.assign({ 'Content-Type': a.type }, cors)); return res.end(a.buf); }
    send(404, { message: 'not found ' + m + ' ' + p });
  });
});
if (!THAT) {
  sb.listen(PORT, '127.0.0.1', () => {
    console.log('Supabase giả lập: http://127.0.0.1:' + PORT);
    console.log('Email: ' + EMAIL + '   Mật khẩu thử: ' + matkhau);
  });
}

// Phục vụ file tĩnh trong public/ (giống nginx/IIS/GitHub Pages khi triển khai)
http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (_) { p = '/'; }
  if (p.endsWith('/')) p += 'index.html';
  if (p === '/js/cauhinh.js') {
    res.writeHead(200, { 'Content-Type': LOAI['.js'], 'Cache-Control': 'no-store' });
    return res.end(THAT ? CAUHINH_THAT : "window.CDS_CAUHINH = { supabaseUrl: 'http://127.0.0.1:" + PORT + "', supabaseKey: 'gia-lap' };\n");
  }
  const f = path.normalize(path.join(PUBLIC, p));
  if (!f.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Không có ' + p); }
    res.writeHead(200, { 'Content-Type': LOAI[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}).listen(WEB_PORT, '127.0.0.1', () => {
  console.log('Trang chiếu:  http://127.0.0.1:' + WEB_PORT + '/');
  console.log('Quản trị:     http://127.0.0.1:' + WEB_PORT + '/quantri.html');
  console.log(THAT ? 'Đang dùng Supabase THẬT theo file .env' : 'Đang dùng Supabase GIẢ LẬP (dữ liệu mất khi tắt)');
});
