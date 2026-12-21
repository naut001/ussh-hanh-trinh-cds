'use strict';
// Kiểm thử: chạy tools/xem-thu.js (web tĩnh + Supabase giả lập), rồi cho public/js/supabase.js
// đăng nhập, đọc, lưu như trình duyệt thật. Chạy: npm test
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const WEB = 3190 + Math.floor(Math.random() * 50), SBP = 54390 + Math.floor(Math.random() * 50);
const GOC = path.join(__dirname, '..');
let dat = 0, hong = 0;
async function thu(ten, fn) {
  try { await fn(); dat++; console.log('  ✓ ' + ten); } catch (e) { hong++; console.log('  ✗ ' + ten + '\n    ' + e.message); }
}

// Nạp supabase.js trong một "trình duyệt" giả với cauhinh cho trước
function napSB(cauhinh) {
  const kho = new Map();
  const win = { CDS_CAUHINH: cauhinh };
  const ctx = {
    window: win, fetch, atob, Blob, crypto: globalThis.crypto || require('crypto').webcrypto, console, Uint8Array, Date, JSON, Error, Array, String, Number, Object, URL,
    sessionStorage: { getItem: k => (kho.has(k) ? kho.get(k) : null), setItem: (k, v) => kho.set(k, String(v)), removeItem: k => kho.delete(k) }
  };
  vm.runInNewContext(fs.readFileSync(path.join(GOC, 'public/js/supabase.js'), 'utf8'), ctx);
  return win.CDS_SB;
}

(async () => {
  const p = spawn(process.execPath, [path.join(GOC, 'tools/xem-thu.js')], { env: Object.assign({}, process.env, { PORT: WEB, SB_PORT: SBP }) });
  let out = '';
  p.stderr.on('data', d => { out += d; });
  const matkhau = await new Promise((ok, loi) => {
    const t = setTimeout(() => loi(new Error('xem-thu.js không khởi động được:\n' + out)), 8000);
    p.stdout.on('data', d => {
      out += d;
      const m = /Mật khẩu thử: (\S+)/.exec(out);
      if (m && /Trang chiếu:/.test(out)) { clearTimeout(t); ok(m[1]); }
    });
  });
  const web = 'http://127.0.0.1:' + WEB;
  const ch = { supabaseUrl: 'http://127.0.0.1:' + SBP, supabaseKey: 'gia-lap' };

  console.log('Dữ liệu ban đầu');
  await thu('khối $noidung$ trong supabase.sql là JSON hợp lệ, có trang và chỉ số', async () => {
    const m = /\$noidung\$([\s\S]*?)\$noidung\$/.exec(fs.readFileSync(path.join(GOC, 'supabase.sql'), 'utf8'));
    assert.ok(m, 'không thấy khối $noidung$');
    const d = JSON.parse(m[1]);
    assert.ok(Array.isArray(d.trang) && d.trang.length > 0 && Array.isArray(d.chiso));
  });
  await thu('cauhinh.js trong repo để trống (khóa chỉ nằm trong GitHub Secrets / .env)', async () => {
    const s = fs.readFileSync(path.join(GOC, 'public/js/cauhinh.js'), 'utf8');
    assert.match(s, /supabaseUrl: ''/); assert.match(s, /supabaseKey: ''/);
  });

  console.log('Máy chủ web tĩnh');
  await thu('phục vụ index.html và quantri.html', async () => {
    for (const f of ['/', '/quantri.html']) assert.strictEqual((await fetch(web + f)).status, 200, f);
  });
  await thu('cauhinh.js được thay bằng Supabase giả lập', async () => {
    assert.match(await (await fetch(web + '/js/cauhinh.js')).text(), /gia-lap/);
  });
  await thu('không lộ file ngoài public/', async () => {
    for (const f of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/tools/xem-thu.js']) assert.notStrictEqual((await fetch(web + f)).status, 200, f);
  });

  console.log('Lớp nối supabase.js');
  await thu('từ chối secret key / service_role', async () => {
    assert.strictEqual(napSB({ supabaseUrl: 'https://abc.supabase.co', supabaseKey: 'sb_secret_xyz' }).bat, false);
    assert.strictEqual(napSB({ supabaseUrl: 'https://abc.supabase.co', supabaseKey: 'service_role' }).bat, false);
  });
  await thu('để trống cấu hình thì tắt', async () => {
    assert.strictEqual(napSB({ supabaseUrl: '', supabaseKey: '' }).bat, false);
  });
  await thu('từ chối địa chỉ không phải Supabase', async () => {
    assert.strictEqual(napSB({ supabaseUrl: 'https://evil.example.com', supabaseKey: 'x' }).bat, false);
  });
  const SB = napSB(ch);
  await thu('ai cũng đọc được nội dung (không cần đăng nhập)', async () => {
    const d = await SB.docNoiDung();
    assert.ok(Array.isArray(d.trang) && d.trang.length > 0);
  });
  await thu('chưa đăng nhập thì không lưu được', async () => {
    await assert.rejects(SB.call('PUT', 'api/noidung/chiso', { chiso: [] }), e => e.status === 401);
  });
  await thu('sai mật khẩu báo lỗi tiếng Việt', async () => {
    await assert.rejects(SB.call('POST', 'api/dangnhap', { tendangnhap: 'minhtuan@hcmussh.edu.vn', matkhau: 'sai' }), /Sai email hoặc mật khẩu/);
  });
  await thu('đăng nhập đúng, lưu chỉ số, đọc lại thấy giá trị mới', async () => {
    const j = await SB.call('POST', 'api/dangnhap', { tendangnhap: 'MinhTuan@hcmussh.edu.vn ', matkhau });
    assert.strictEqual(j.toi.tendangnhap, 'minhtuan@hcmussh.edu.vn');
    const d = await SB.call('GET', 'api/noidung');
    d.chiso[0].giatri = 'KT-123';
    await SB.call('PUT', 'api/noidung/chiso', { chiso: d.chiso });
    assert.strictEqual((await SB.docNoiDung()).chiso[0].giatri, 'KT-123');
    assert.ok((await SB.call('GET', 'api/nhatky')).nhatky.length > 0);
  });
  await thu('đăng nhập bằng tên ngắn (không gõ @hcmussh.edu.vn)', async () => {
    await SB.call('POST', 'api/dangxuat');
    const j = await SB.call('POST', 'api/dangnhap', { tendangnhap: 'MinhTuan', matkhau });
    assert.strictEqual(j.toi.tendangnhap, 'minhtuan@hcmussh.edu.vn');
  });
  await thu('nhạc nền: tải MP3 lên, có trong danh sách, phát được qua đường dẫn công khai', async () => {
    const f = new Blob([Buffer.from('ID3 thu nhac')], { type: 'audio/mpeg' });
    const u = (await SB.call('POST', 'api/nhac', undefined, f)).nhac;
    assert.ok(u.startsWith(SB.nhacPublic) && /\.mp3$/.test(u), u);
    assert.ok((await SB.call('GET', 'api/nhac')).nhac.includes(u));
    const r = await fetch(u);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.headers.get('content-type'), 'audio/mpeg');
  });
  await thu('nhạc nền: từ chối tệp không phải nhạc, tệp quá 15 MB', async () => {
    await assert.rejects(SB.call('POST', 'api/nhac', undefined, new Blob(['<html>'], { type: 'text/html' })), /Chỉ nhận nhạc/);
    const to = { type: 'audio/mpeg', name: 'a.mp3', size: 16 * 1024 * 1024 };
    await assert.rejects(SB.call('POST', 'api/nhac', undefined, to), /quá lớn/);
  });
  await thu('nhạc nền chỉ phát tệp của Trường (assets/audio hoặc kho nhac của Supabase đã cấu hình)', async () => {
    const win = { CDS_SB: { bat: true, nhacPublic: 'https://abc.supabase.co/storage/v1/object/public/nhac/' } };
    vm.runInNewContext(fs.readFileSync(path.join(GOC, 'public/js/nhac.js'), 'utf8'), { window: win, document: {}, addEventListener() {}, removeEventListener() {} });
    const u = win.CDS_NHAC.urlAnToan;
    assert.ok(u('assets/audio/nen.mp3'));
    assert.ok(u('https://abc.supabase.co/storage/v1/object/public/nhac/20261221-0123456789ab.mp3'));
    for (const x of ['https://evil.com/a.mp3', 'javascript:alert(1)', 'assets/audio/../../x.mp3', 'https://abc.supabase.co/storage/v1/object/public/anh/a.mp3', 'assets/audio/a.html'])
      assert.strictEqual(u(x), '', x);
  });
  await thu('không còn quản lý nhiều tài khoản', async () => {
    await assert.rejects(SB.call('GET', 'api/taikhoan'), /Không hỗ trợ/);
  });
  await thu('đăng xuất xong thì không lưu được nữa', async () => {
    await SB.call('POST', 'api/dangxuat');
    await assert.rejects(SB.call('PUT', 'api/noidung/chiso', { chiso: [] }), e => e.status === 401);
  });

  p.kill();
  console.log('\n' + dat + ' đạt, ' + hong + ' hỏng');
  process.exit(hong ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
