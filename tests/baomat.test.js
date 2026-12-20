/* Bộ kiểm thử bảo mật: npm test
 * Dựng máy chủ thử trên cổng ngẫu nhiên với thư mục dữ liệu tạm, không đụng dữ liệu thật.
 */
'use strict';

const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const results = [];
let failed = 0;
function check(name, cond, info) {
  results.push((cond ? '  ĐẠT  ' : '  LỖI  ') + name + (cond || info == null ? '' : '  → ' + info));
  if (!cond) failed++;
}

// ---------------------------------------------------------------- dựng máy chủ thử
function tmpData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ussh-cds-test-'));
  fs.copyFileSync(path.join(ROOT, 'data', 'noidung.json'), path.join(dir, 'noidung.json'));
  return dir;
}
async function makeAdmin(dir, name, pw) {
  const code = `process.env.DATA_DIR=${JSON.stringify(dir)};const a=require(${JSON.stringify(path.join(ROOT, 'lib', 'auth.js'))});a.createUser({tendangnhap:${JSON.stringify(name)},hoten:'Thử',vaitro:'quantri',matkhau:${JSON.stringify(pw)},doimk:false}).then(()=>process.exit(0))`;
  await new Promise((res, rej) => spawn(process.execPath, ['-e', code], { stdio: 'inherit' }).on('exit', c => (c ? rej(new Error('tạo admin lỗi')) : res())));
}
function start(dir, extraEnv) {
  return new Promise((resolve, reject) => {
    const port = 20000 + Math.floor(Math.random() * 20000);
    const p = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
      env: Object.assign({}, process.env, { PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dir, ALLOW_ROOT: '1' }, extraEnv || {}),
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '';
    p.stdout.on('data', d => { out += d; if (out.includes('Máy chủ chạy')) resolve({ p, base: 'http://127.0.0.1:' + port, port }); });
    p.stderr.on('data', d => { out += d; });
    p.on('exit', c => reject(new Error('máy chủ dừng: ' + c + '\n' + out)));
    setTimeout(() => reject(new Error('máy chủ không khởi động\n' + out)), 8000);
  });
}

// Gửi yêu cầu thô (không để thư viện chuẩn hóa đường dẫn)
function raw(port, method, pathStr, headers, body) {
  return new Promise(resolve => {
    const req = http.request({ host: '127.0.0.1', port, method, path: pathStr, headers: headers || {} }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(text); } catch (_) { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    req.on('error', e => resolve({ status: 0, error: e.message, headers: {} }));
    if (body) req.write(body);
    req.end();
  });
}
const J = { 'X-Requested-With': 'ussh-cds', 'Content-Type': 'application/json' };
const cookieOf = r => (r.headers['set-cookie'] || []).map(c => c.split(';')[0]).filter(c => !/=$/.test(c)).join('; ');

(async () => {
  const dir = tmpData();
  const ADMIN = 'quantrithu', APW = 'Kiem7Thu9Bao3Mat';
  await makeAdmin(dir, ADMIN, APW);
  const S = await start(dir);
  const port = S.port;
  const call = (m, p, body, cookie, extra) => raw(port, m, p, Object.assign({}, J, cookie ? { Cookie: cookie } : {}, extra || {}), body == null ? null : (typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)));

  try {
    // ------------------------------------------------ header
    const home = await raw(port, 'GET', '/');
    const csp = home.headers['content-security-policy'] || '';
    check('Trang chiếu mở được', home.status === 200, home.status);
    check('CSP không cho mã/kiểu nội tuyến', csp.includes("script-src 'self'") && !csp.includes('unsafe-inline') && csp.includes("object-src 'none'"), csp);
    check('Có nosniff, X-Frame-Options, Referrer-Policy', home.headers['x-content-type-options'] === 'nosniff' && home.headers['x-frame-options'] === 'SAMEORIGIN' && !!home.headers['referrer-policy']);
    check('Có Permissions-Policy, COOP, CORP', !!home.headers['permissions-policy'] && !!home.headers['cross-origin-opener-policy'] && !!home.headers['cross-origin-resource-policy']);
    check('Không lộ phiên bản máy chủ', !home.headers['x-powered-by'] && !home.headers.server);
    check('Nội dung công khai đọc được', (await raw(port, 'GET', '/api/noidung')).status === 200);
    check('Kiểm tra sức khỏe', (await raw(port, 'GET', '/api/suckhoe')).json?.ok === true);
    check('robots.txt chặn trang quản trị', (await raw(port, 'GET', '/robots.txt')).text.includes('/quantri.html'));

    // ------------------------------------------------ đường dẫn
    for (const p of ['/../data/taikhoan.json', '/%2e%2e/data/.secret', '/..%2fdata%2fnoidung.json', '/..%5c..%5cserver.js', '/uploads/.gitkeep', '/.env', '/index.html%00.png', '/%E0%A4%A']) {
      const r = await raw(port, 'GET', p);
      check('Chặn đường dẫn ' + p, [400, 404].includes(r.status), r.status);
    }
    check('Chặn đường dẫn quá dài', (await raw(port, 'GET', '/' + 'a'.repeat(3000))).status === 414);
    check('Không nhận POST vào trang tĩnh', (await raw(port, 'POST', '/index.html')).status === 405);

    // ------------------------------------------------ chống CSRF
    const login = { tendangnhap: ADMIN, matkhau: APW };
    check('Thiếu header riêng thì từ chối', (await raw(port, 'POST', '/api/dangnhap', { 'Content-Type': 'application/json' }, JSON.stringify(login))).status === 403);
    check('Origin lạ thì từ chối', (await call('POST', '/api/dangnhap', login, null, { Origin: 'https://evil.example' })).status === 403);
    check('Sec-Fetch-Site cross-site thì từ chối', (await call('POST', '/api/dangnhap', login, null, { 'Sec-Fetch-Site': 'cross-site' })).status === 403);
    check('Gửi dạng form thì từ chối', (await raw(port, 'POST', '/api/dangnhap', { 'X-Requested-With': 'ussh-cds', 'Content-Type': 'application/x-www-form-urlencoded' }, 'tendangnhap=a')).status === 415);

    // ------------------------------------------------ đăng nhập, phiên
    const lg = await call('POST', '/api/dangnhap', login);
    const setc = (lg.headers['set-cookie'] || []).join(' ');
    check('Quản trị đăng nhập được', lg.status === 200, lg.status);
    check('Cookie HttpOnly + SameSite=Strict', /HttpOnly/i.test(setc) && /SameSite=Strict/i.test(setc), setc);
    const A = cookieOf(lg);
    check('Xem thông tin của mình', (await call('GET', '/api/toi', null, A)).json?.toi?.vaitro === 'quantri');
    check('Không đăng nhập thì không sửa được', (await call('PUT', '/api/noidung/chiso', { chiso: [] })).status === 401);

    const [body, sig] = decodeURIComponent(A.split('=').slice(1).join('=')).split('.');
    const forged = JSON.parse(Buffer.from(body, 'base64url').toString());
    forged.u = 'ai-do';
    check('Cookie bị sửa nội dung thì từ chối', (await call('GET', '/api/toi', null, 'ussh_cds=' + Buffer.from(JSON.stringify(forged)).toString('base64url') + '.' + sig)).status === 401);
    check('Cookie rác thì từ chối', (await call('GET', '/api/toi', null, 'ussh_cds=abc.def.ghi')).status === 401);

    // Phiên quá thời gian không thao tác (ký bằng khóa thật để chỉ thử điều kiện thời gian)
    const secret = Buffer.from(fs.readFileSync(path.join(dir, '.secret'), 'utf8').trim(), 'hex');
    const old = Object.assign({}, JSON.parse(Buffer.from(body, 'base64url').toString()), { act: Date.now() - 3 * 3600e3 });
    const ob = Buffer.from(JSON.stringify(old)).toString('base64url');
    const os2 = crypto.createHmac('sha256', secret).update(ob).digest('base64url');
    check('Phiên để lâu không thao tác thì hết hạn', (await call('GET', '/api/toi', null, 'ussh_cds=' + ob + '.' + os2)).status === 401);

    // ------------------------------------------------ tài khoản, quyền
    check('Từ chối mật khẩu ngắn', (await call('POST', '/api/taikhoan', { tendangnhap: 'bt1', matkhau: 'Abc12345', vaitro: 'bientap' }, A)).status === 400);
    check('Từ chối mật khẩu chứa tên đăng nhập', (await call('POST', '/api/taikhoan', { tendangnhap: 'bientap1', matkhau: 'bientap1Xyz9', vaitro: 'bientap' }, A)).status === 400);
    check('Từ chối mật khẩu dễ đoán', (await call('POST', '/api/taikhoan', { tendangnhap: 'bientap1', matkhau: 'Admin2026xyz', vaitro: 'bientap' }, A)).status === 400);
    check('Từ chối tên đăng nhập lạ', (await call('POST', '/api/taikhoan', { tendangnhap: '../x', matkhau: 'Tam7Thoi9Cap3', vaitro: 'bientap' }, A)).status === 400);
    check('Tạo tài khoản biên tập', (await call('POST', '/api/taikhoan', { tendangnhap: 'bientap1', matkhau: 'Tam7Thoi9Cap3', vaitro: 'bientap' }, A)).json?.ok === true);

    let e1 = await call('POST', '/api/dangnhap', { tendangnhap: 'bientap1', matkhau: 'Tam7Thoi9Cap3' });
    let E = cookieOf(e1);
    check('Tài khoản mới bị yêu cầu đổi mật khẩu', e1.json?.toi?.phaidoimk === true);
    check('Chưa đổi mật khẩu thì không sửa được', (await call('PUT', '/api/noidung/chiso', { chiso: [] }, E)).status === 403);
    check('Mật khẩu mới phải khác cũ', (await call('POST', '/api/toi/matkhau', { cu: 'Tam7Thoi9Cap3', moi: 'Tam7Thoi9Cap3' }, E)).status === 400);
    const ch = await call('POST', '/api/toi/matkhau', { cu: 'Tam7Thoi9Cap3', moi: 'Rieng4Cua8Toi2' }, E);
    check('Đổi mật khẩu lần đầu', ch.status === 200, ch.status);
    const Eold = E;
    E = cookieOf(ch);
    check('Phiên cũ hết hiệu lực sau khi đổi mật khẩu', (await call('GET', '/api/toi', null, Eold)).status === 401);
    const nd = (await raw(port, 'GET', '/api/noidung')).json;
    check('Biên tập sửa chỉ số được', (await call('PUT', '/api/noidung/chiso', { chiso: nd.chiso }, E)).status === 200);
    check('Biên tập không xem được tài khoản', (await call('GET', '/api/taikhoan', null, E)).status === 403);
    check('Biên tập không xem được nhật ký', (await call('GET', '/api/nhatky', null, E)).status === 403);
    check('Biên tập không tạo được tài khoản', (await call('POST', '/api/taikhoan', { tendangnhap: 'x123', matkhau: 'Rieng4Cua8Toi2', vaitro: 'quantri' }, E)).status === 403);

    // ------------------------------------------------ dữ liệu gửi lên
    check('Chặn mã QR dẫn tới javascript:', (await call('PUT', '/api/noidung/caidat', { caidat: Object.assign({}, nd.caidat, { qr: { bat: true, url: 'javascript:alert(1)' } }) }, A)).status === 400);
    const tr = await call('PUT', '/api/noidung/trang', { trang: [{ kieu: 'bia', tieude1: '<script>alert(1)</script>', nen: { kieu: 'anh', anh: 'https://evil.example/a.jpg' } }, { kieu: 'khonghople' }] }, A);
    check('Bỏ ảnh từ trang ngoài, bỏ kiểu trang lạ', tr.status === 200 && tr.json.trang.length === 1 && tr.json.trang[0].nen.anh === '', JSON.stringify(tr.json?.trang?.[0]?.nen));
    check('Mã HTML giữ nguyên dạng chữ (trang chiếu hiển thị bằng textContent)', tr.json.trang[0].tieude1 === '<script>alert(1)</script>');
    await call('PUT', '/api/noidung/trang', { trang: nd.trang }, A);
    { const before = fs.readFileSync(path.join(dir, 'noidung.json'), 'utf8');
      const r = await call('PUT', '/api/noidung/trang', '{"trang":"' + 'x'.repeat(1100 * 1024) + '"}', A);
      check('Chặn JSON quá lớn (413 hoặc cắt kết nối), không lưu gì', (r.status === 413 || /ECONNRESET|EPIPE/.test(r.error || '')) && fs.readFileSync(path.join(dir, 'noidung.json'), 'utf8') === before, r.status + ' ' + (r.error || '')); }
    check('Chặn JSON hỏng', (await call('PUT', '/api/noidung/trang', '{trang:', A)).status === 400);

    // ------------------------------------------------ tải ảnh
    const up = (buf, type) => raw(port, 'POST', '/api/anh', { 'X-Requested-With': 'ussh-cds', 'Content-Type': type, Cookie: A }, buf);
    check('Chặn tải lên HTML', (await up(Buffer.from('<script>alert(1)</script>'), 'text/html')).status === 415);
    check('Chặn file giả ảnh PNG', (await up(Buffer.from('<svg onload=alert(1)>'), 'image/png')).status === 400);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    const okUp = await up(png, 'image/png');
    check('Nhận ảnh PNG thật', okUp.status === 200 && /^uploads\/[\w-]+\.png$/.test(okUp.json?.anh || ''), okUp.status);
    if (okUp.json?.anh) {
      const g = await raw(port, 'GET', '/' + okUp.json.anh);
      check('Ảnh tải lên phục vụ đúng kiểu, có nosniff', g.headers['content-type'] === 'image/png' && g.headers['x-content-type-options'] === 'nosniff');
      fs.unlinkSync(path.join(ROOT, 'public', okUp.json.anh));
    }
    { const n0 = fs.readdirSync(path.join(ROOT, 'public', 'uploads')).length;
      const r = await up(Buffer.concat([png, Buffer.alloc(6 * 1024 * 1024)]), 'image/png');
      check('Chặn ảnh quá dung lượng, không lưu file', (r.status === 413 || /ECONNRESET|EPIPE/.test(r.error || '')) && fs.readdirSync(path.join(ROOT, 'public', 'uploads')).length === n0, r.status + ' ' + (r.error || '')); }

    // ------------------------------------------------ khóa, đăng xuất
    check('Không tự khóa mình', (await call('PUT', '/api/taikhoan/' + ADMIN, { khoa: true }, A)).status === 400);
    check('Không hạ quyền quản trị cuối cùng', (await call('PUT', '/api/taikhoan/' + ADMIN, { vaitro: 'bientap' }, A)).status === 400);
    check('Không xóa chính mình', (await call('DELETE', '/api/taikhoan/' + ADMIN, null, A)).status === 400);
    await call('PUT', '/api/taikhoan/bientap1', { khoa: true }, A);
    check('Khóa tài khoản thì phiên của người đó mất hiệu lực', (await call('GET', '/api/toi', null, E)).status === 401);
    check('Tài khoản khóa không đăng nhập được', (await call('POST', '/api/dangnhap', { tendangnhap: 'bientap1', matkhau: 'Rieng4Cua8Toi2' })).status === 401);
    await call('POST', '/api/dangxuat', null, A);
    check('Đăng xuất rồi thì cookie cũ không dùng lại được', (await call('GET', '/api/toi', null, A)).status === 401);

    // ------------------------------------------------ lưu trữ
    const users = fs.readFileSync(path.join(dir, 'taikhoan.json'), 'utf8');
    check('File tài khoản không chứa mật khẩu gốc', !users.includes(APW) && !users.includes('Rieng4Cua8Toi2'));
    const log = JSON.parse(fs.readFileSync(path.join(dir, 'nhatky.json'), 'utf8'));
    check('Nhật ký ghi cả IP', log.length > 5 && log.every(r => 'ip' in r));
    check('Có bản sao lưu nội dung', fs.readdirSync(path.join(dir, 'saoluu')).length > 0);

    // ------------------------------------------------ dò mật khẩu (để cuối vì khóa theo IP)
    let last = 0;
    for (let i = 0; i < 6; i++) last = (await call('POST', '/api/dangnhap', { tendangnhap: ADMIN, matkhau: 'Sai' + i + 'xxxxxxx' })).status;
    check('Sai 5 lần thì tạm khóa', last === 429, last);
    check('Đang khóa thì mật khẩu đúng cũng bị chặn', (await call('POST', '/api/dangnhap', login)).status === 429);
  } finally {
    S.p.kill();
  }

  // ------------------------------------------------ giới hạn mạng
  const S2 = await start(dir, { ADMIN_ALLOW: '10.0.0.0/8', VIEW_ALLOW: '' });
  try {
    check('ADMIN_ALLOW: trang chiếu vẫn mở', (await raw(S2.port, 'GET', '/')).status === 200);
    check('ADMIN_ALLOW: chặn trang quản trị từ mạng khác', (await raw(S2.port, 'GET', '/quantri.html')).status === 403);
    check('ADMIN_ALLOW: chặn API đăng nhập từ mạng khác', (await raw(S2.port, 'POST', '/api/dangnhap', J, '{}')).status === 403);
  } finally { S2.p.kill(); }
  const S3 = await start(dir, { VIEW_ALLOW: '10.0.0.0/8' });
  try {
    check('VIEW_ALLOW: chặn cả trang chiếu từ mạng ngoài', (await raw(S3.port, 'GET', '/')).status === 403);
    check('Giả X-Forwarded-For không vượt được (TRUST_PROXY tắt)', (await raw(S3.port, 'GET', '/', { 'X-Forwarded-For': '10.1.2.3' })).status === 403);
  } finally { S3.p.kill(); }
  const S4 = await start(dir, { VIEW_ALLOW: '10.0.0.0/8', TRUST_PROXY: '1' });
  try {
    check('Sau proxy: lấy IP do proxy thêm vào cuối', (await raw(S4.port, 'GET', '/', { 'X-Forwarded-For': '8.8.8.8, 10.1.2.3' })).status === 200);
    check('Sau proxy: client tự khai IP đầu danh sách không có tác dụng', (await raw(S4.port, 'GET', '/', { 'X-Forwarded-For': '10.1.2.3, 8.8.8.8' })).status === 403);
    const h = await raw(S4.port, 'GET', '/', { 'X-Forwarded-For': '10.1.2.3', 'X-Forwarded-Proto': 'https' });
    check('Sau proxy HTTPS: có HSTS', /max-age=\d+/.test(h.headers['strict-transport-security'] || ''));
  } finally { S4.p.kill(); }

  fs.rmSync(dir, { recursive: true, force: true });
  console.log('\nKiểm thử bảo mật\n' + results.join('\n'));
  console.log('\n' + (results.length - failed) + '/' + results.length + ' đạt' + (failed ? ', ' + failed + ' lỗi' : ''));
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
