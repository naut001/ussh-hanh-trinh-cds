'use strict';
// Supabase GIẢ LẬP để thử trang quản trị khi chưa có dự án thật (không dùng khi triển khai).
// Chạy: node tests/supabase-gia-lap.js  → in ra địa chỉ, email và mật khẩu thử.
// Rồi tạm điền supabaseUrl = 'http://127.0.0.1:54321', supabaseKey = 'gia-lap' vào public/js/cauhinh.js.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 54321);
const EMAIL = (process.env.SB_EMAIL || 'minhtuan@hcmussh.edu.vn').toLowerCase();
let matkhau = process.env.SB_MATKHAU || ('Thu' + crypto.randomBytes(5).toString('hex') + '9');
const QUANTRI = new Set([EMAIL]);
let noidung = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'noidung.json'), 'utf8'));
const nhatky = [];
const anh = new Map();
const phien = new Map(); // token -> email

function cap(email) { const at = crypto.randomBytes(16).toString('hex'); phien.set(at, email); return { access_token: at, refresh_token: 'r' + at, expires_in: 3600, user: { email } }; }
function ai(req) { const m = /^Bearer (.+)$/.exec(req.headers.authorization || ''); return m ? phien.get(m[1]) : undefined; }

http.createServer((req, res) => {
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
    if (p === '/storage/v1/object/list/anh') return who ? send(200, [...anh.keys()].map(name => ({ id: name, name }))) : send(400, { message: 'unauthorized' });
    let mm = /^\/storage\/v1\/object\/anh\/([\w\-.]+)$/.exec(p);
    if (mm && m === 'POST') {
      if (!who || !QUANTRI.has(who)) return send(403, { message: 'new row violates row-level security policy' });
      if (buf.length > 5 * 1024 * 1024) return send(413, { message: 'Payload too large' });
      anh.set(mm[1], { type: req.headers['content-type'], buf }); return send(200, { Key: 'anh/' + mm[1] });
    }
    mm = /^\/storage\/v1\/object\/public\/anh\/([\w\-.]+)$/.exec(p);
    if (mm && anh.has(mm[1])) { const a = anh.get(mm[1]); res.writeHead(200, Object.assign({ 'Content-Type': a.type }, cors)); return res.end(a.buf); }
    send(404, { message: 'not found ' + m + ' ' + p });
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log('Supabase giả lập: http://127.0.0.1:' + PORT);
  console.log('Email: ' + EMAIL + '   Mật khẩu thử: ' + matkhau);
});
