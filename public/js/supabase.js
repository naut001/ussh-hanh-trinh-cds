// Lớp nối với Supabase (không cần thư viện ngoài).
// Trang chiếu và trang quản trị lấy mọi dữ liệu qua đây, theo supabaseUrl và supabaseKey trong cauhinh.js.
// Chỉ có MỘT tài khoản quản trị, tạo trong Supabase; quyền ghi do hàm luu_phan và chính sách RLS trong CSDL kiểm tra.
(function () {
  'use strict';
  const CH = window.CDS_CAUHINH || {};
  const URL0 = String(CH.supabaseUrl || '').trim().replace(/\/+$/, '').replace(/\/(rest|auth|storage)\/v1$/i, '');
  const KEY = String(CH.supabaseKey || '').trim();
  const bat = /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(URL0) || /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(URL0);
  if (!bat || !KEY) { window.CDS_SB = { bat: false }; return; }
  if (/service_role|^sb_secret_/i.test(KEY) || /"role"\s*:\s*"service_role"/.test(atobSafe(KEY.split('.')[1]))) {
    window.CDS_SB = { bat: false, loi: 'cauhinh.js đang chứa khóa bí mật. Hãy thay bằng Publishable/anon key.' };
    console.error(window.CDS_SB.loi);
    return;
  }
  function atobSafe(s) { try { return atob(String(s || '').replace(/-/g, '+').replace(/_/g, '/')); } catch (_) { return ''; } }

  const BUCKET = 'anh';
  const ANH_PUBLIC = URL0 + '/storage/v1/object/public/' + BUCKET + '/';
  const NHAC_PUBLIC = URL0 + '/storage/v1/object/public/nhac/';
  const LOAI_NHAC = { 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'm4a', 'audio/ogg': 'ogg' };
  const SS = 'cds_sb_phien';
  const MIEN_MACDINH = 'hcmussh.edu.vn'; // tên đăng nhập không có @ thì hiểu là @hcmussh.edu.vn
  const RANH_TOIDA = 60 * 60 * 1000;     // không thao tác 60 phút: tự đăng xuất
  const PHIEN_TOIDA = 8 * 60 * 60 * 1000; // đăng nhập tối đa 8 giờ, dù vẫn thao tác

  function loi(msg, status) { const e = new Error(msg); e.status = status || 0; return e; }
  function readSession() { try { return JSON.parse(sessionStorage.getItem(SS) || 'null'); } catch (_) { return null; } }
  function saveSession(s) {
    if (!s) { try { sessionStorage.removeItem(SS); } catch (_) { /* bỏ qua */ } return null; }
    const cu = readSession();
    const v = {
      at: s.access_token, rt: s.refresh_token, het: Date.now() + (Number(s.expires_in) || 3600) * 1000,
      email: (s.user && s.user.email) || (cu && cu.email) || '',
      batdau: (cu && cu.batdau) || Date.now(), cuoi: Date.now()
    };
    try { sessionStorage.setItem(SS, JSON.stringify(v)); } catch (_) { /* bỏ qua */ }
    return v;
  }

  async function req(method, path, { body, raw, token, headers } = {}) {
    const h = Object.assign({ apikey: KEY }, headers || {});
    if (token) h.Authorization = 'Bearer ' + token;
    let b;
    if (raw) { b = raw; h['Content-Type'] = raw.type || 'application/octet-stream'; }
    else if (body !== undefined) { b = JSON.stringify(body); h['Content-Type'] = 'application/json'; }
    let r;
    try { r = await fetch(URL0 + path, { method, headers: h, body: b, credentials: 'omit', cache: 'no-store' }); }
    catch (_) { throw loi('Không kết nối được Supabase'); }
    let j = null;
    const txt = await r.text();
    try { j = txt ? JSON.parse(txt) : null; } catch (_) { j = null; }
    if (!r.ok) {
      const m = (j && (j.msg || j.message || j.error_description || j.error)) || ('Lỗi ' + r.status);
      throw loi(dichLoi(String(m), r.status), r.status);
    }
    return j;
  }
  function dichLoi(m, st) {
    if (/invalid login credentials|invalid_grant/i.test(m)) return 'Sai email hoặc mật khẩu';
    if (/email not confirmed/i.test(m)) return 'Tài khoản chưa được xác nhận email (vào Supabase bấm Confirm user)';
    if (/Không có quyền|permission denied|42501/i.test(m)) return 'Tài khoản này không có quyền quản trị';
    if (/rate limit|too many/i.test(m) || st === 429) return 'Thử quá nhiều lần, vui lòng đợi rồi thử lại';
    if (/jwt expired|invalid jwt|JWT/i.test(m) || st === 401) return 'Phiên đăng nhập đã hết, vui lòng đăng nhập lại';
    if (/payload too large|maximum allowed size|exceeded/i.test(m) || st === 413) return 'Ảnh quá lớn (tối đa 5 MB)';
    if (/mime type|invalid_mime/i.test(m)) return 'Chỉ nhận ảnh JPG, PNG, WEBP';
    if (/same.*password|should be different/i.test(m)) return 'Mật khẩu mới phải khác mật khẩu cũ';
    if (/reauthentication|nonce/i.test(m)) return 'Supabase đang bật "Secure password change": hãy đổi mật khẩu trong Supabase Dashboard';
    return m;
  }

  async function dangNhap(email, matkhau) {
    const s = await req('POST', '/auth/v1/token?grant_type=password', { body: { email, password: matkhau } });
    return saveSession(s);
  }
  // Lấy access token còn hạn; tự làm mới khi sắp hết.
  async function token() {
    let s = readSession();
    if (!s) throw loi('Chưa đăng nhập', 401);
    const now = Date.now();
    if (now - (s.cuoi || 0) > RANH_TOIDA || now - (s.batdau || 0) > PHIEN_TOIDA) {
      await dangXuat();
      throw loi('Phiên đăng nhập đã hết, vui lòng đăng nhập lại', 401);
    }
    s.cuoi = now;
    try { sessionStorage.setItem(SS, JSON.stringify(s)); } catch (_) { /* bỏ qua */ }
    if (now > s.het - 60000) {
      try { s = saveSession(await req('POST', '/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.rt } })); }
      catch (_) { saveSession(null); throw loi('Phiên đăng nhập đã hết, vui lòng đăng nhập lại', 401); }
    }
    return s.at;
  }
  async function toi() {
    const at = await token();
    const u = await req('GET', '/auth/v1/user', { token: at });
    const ok = await req('POST', '/rest/v1/rpc/la_quantri', { token: at, body: {} });
    if (ok !== true) { await dangXuat(); throw loi('Tài khoản này không có quyền quản trị', 403); }
    return { tendangnhap: u.email, hoten: (u.user_metadata && u.user_metadata.hoten) || u.email };
  }
  async function dangXuat() {
    const s = readSession();
    saveSession(null);
    if (s) { try { await req('POST', '/auth/v1/logout', { token: s.at }); } catch (_) { /* phiên đã hết thì thôi */ } }
  }
  function kiemMatKhau(moi, email) {
    if (moi.length < 10 || !/[a-zA-Z]/.test(moi) || !/\d/.test(moi)) return 'Mật khẩu mới cần ít nhất 10 ký tự, có cả chữ và số';
    const ten = String(email || '').split('@')[0].toLowerCase();
    if (ten.length >= 3 && moi.toLowerCase().includes(ten)) return 'Mật khẩu không được chứa tên đăng nhập';
    return '';
  }

  async function docNoiDung() {
    const rows = await req('GET', '/rest/v1/noidung?id=eq.1&select=data');
    if (!Array.isArray(rows) || !rows[0]) throw loi('Supabase chưa có dữ liệu (chạy file supabase.sql)');
    return rows[0].data;
  }
  async function dsAnh(at) {
    const ds = await req('POST', '/storage/v1/object/list/' + BUCKET, { token: at, body: { prefix: '', limit: 500, sortBy: { column: 'created_at', order: 'desc' } } });
    return (ds || []).filter(o => o && o.id && /\.(jpe?g|png|webp)$/i.test(o.name)).map(o => ANH_PUBLIC + encodeURIComponent(o.name));
  }
  async function taiAnh(at, f) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw loi('Chỉ nhận ảnh JPG, PNG, WEBP', 415);
    if (f.size > 5 * 1024 * 1024) throw loi('Ảnh quá lớn (tối đa 5 MB)', 413);
    const duoi = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[f.type];
    const ngau = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
    const ten = new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + ngau + '.' + duoi;
    await req('POST', '/storage/v1/object/' + BUCKET + '/' + ten, { token: at, raw: f, headers: { 'x-upsert': 'false', 'cache-control': '31536000' } });
    req('POST', '/rest/v1/rpc/ghi_nhatky', { token: at, body: { viec: 'Tải ảnh lên: ' + ten } }).catch(() => {});
    return ANH_PUBLIC + ten;
  }

  async function dsNhac(at) {
    const ds = await req('POST', '/storage/v1/object/list/nhac', { token: at, body: { prefix: '', limit: 200, sortBy: { column: 'created_at', order: 'desc' } } });
    return (ds || []).filter(o => o && o.id && /\.(mp3|m4a|ogg)$/i.test(o.name)).map(o => NHAC_PUBLIC + encodeURIComponent(o.name));
  }
  async function taiNhac(at, f) {
    const duoi = LOAI_NHAC[f.type] || ({ mp3: 'mp3', m4a: 'm4a', ogg: 'ogg' })[String(f.name || '').split('.').pop().toLowerCase()];
    if (!duoi) throw loi('Chỉ nhận nhạc MP3, M4A, OGG', 415);
    if (f.size > 15 * 1024 * 1024) throw loi('Tệp nhạc quá lớn (tối đa 15 MB)', 413);
    const loai = { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg' }[duoi];
    const ngau = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
    const ten = new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + ngau + '.' + duoi;
    await req('POST', '/storage/v1/object/nhac/' + ten, { token: at, raw: new Blob([f], { type: loai }), headers: { 'x-upsert': 'false', 'cache-control': '31536000' } });
    req('POST', '/rest/v1/rpc/ghi_nhatky', { token: at, body: { viec: 'Tải nhạc nền lên: ' + ten } }).catch(() => {});
    return NHAC_PUBLIC + ten;
  }

  // Trang quản trị gọi theo tên api/... (giữ từ bản cũ); hàm này chuyển từng lời gọi sang Supabase.
  async function call(method, url, body, raw) {
    const r = method + ' ' + url;
    if (r === 'POST api/dangnhap') {
      let email = String(body.tendangnhap || '').trim().toLowerCase();
      if (email && !email.includes('@')) email += '@' + MIEN_MACDINH; // gõ tên ngắn, ví dụ "usshcds"
      await dangNhap(email, String(body.matkhau || ''));
      return { toi: await toi() };
    }
    if (r === 'POST api/dangxuat') { await dangXuat(); return {}; }
    if (r === 'GET api/toi') return { toi: await toi() };
    if (r === 'GET api/noidung') return docNoiDung();
    const at = await token();
    if (r === 'POST api/toi/matkhau') {
      const s = readSession();
      const k = kiemMatKhau(String(body.moi || ''), s && s.email);
      if (k) throw loi(k, 400);
      try { await req('POST', '/auth/v1/token?grant_type=password', { body: { email: s.email, password: String(body.cu || '') } }).then(saveSession); }
      catch (_) { throw loi('Mật khẩu hiện tại không đúng', 400); }
      await req('PUT', '/auth/v1/user', { token: await token(), body: { password: String(body.moi) } });
      req('POST', '/rest/v1/rpc/ghi_nhatky', { token: at, body: { viec: 'Đổi mật khẩu' } }).catch(() => {});
      return {};
    }
    const m = /^PUT api\/noidung\/(caidat|chiso|trang)$/.exec(r);
    if (m) {
      const kq = await req('POST', '/rest/v1/rpc/luu_phan', { token: at, body: { phan: m[1], giatri: body[m[1]] } });
      return { [m[1]]: kq };
    }
    if (r === 'GET api/anh') return { anh: (await dsAnh(at)).concat(ANH_GOC) };
    if (r === 'POST api/anh') return { anh: await taiAnh(at, raw) };
    if (r === 'GET api/nhac') return { nhac: await dsNhac(at) };
    if (r === 'POST api/nhac') return { nhac: await taiNhac(at, raw) };
    if (r === 'GET api/nhatky') {
      const rows = await req('GET', '/rest/v1/nhatky?select=luc,nguoi,viec&order=id.desc&limit=300', { token: at });
      return { nhatky: (rows || []).map(x => ({ luc: x.luc, nguoi: x.nguoi, viec: x.viec })) };
    }
    throw loi('Không hỗ trợ: ' + r, 400);
  }
  const ANH_GOC = ['saigon', 'linhxuan', 'hoinghi', 'hoithao-cds', 'taphuan-ai', 'green', 'grad', 'reading', 'crowd', 'campus', 'laptop', 'future', 'flag'].map(n => 'assets/img/' + n + '.jpg');

  window.CDS_SB = { bat: true, url: URL0, anhPublic: ANH_PUBLIC, nhacPublic: NHAC_PUBLIC, call, docNoiDung };
})();
