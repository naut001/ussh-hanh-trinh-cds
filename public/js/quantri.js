/* Trang quản trị: đăng nhập, sửa trang chiếu theo cấu hình, chỉ số, cài đặt chung, nhật ký. */
(function () {
  'use strict';

  // Chống clickjacking: không cho trang khác nhúng trang quản trị vào khung (GitHub Pages không đặt được frame-ancestors)
  if (window.top !== window.self) { document.documentElement.replaceChildren(); return; }

  const $ = s => document.querySelector(s);
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v == null ? '' : String(v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(String(c))));
    return e;
  };
  const clone = o => JSON.parse(JSON.stringify(o));

  const KIND = {
    bia: 'Bìa', nam: 'Một năm', chiso: 'Chỉ số', hethong: 'Hệ thống', sukien: 'Hội thảo, tọa đàm', kehoach: 'Kế hoạch',
    truocsau: 'Trước và sau', tiengnoi: 'Tiếng nói người dùng', camon: 'Cảm ơn', ket: 'Kết thúc'
  };
  const NEN0 = { kieu: 'gradient', anh: '', mau1: '#0b5c93', mau2: '#021a33', dotoi: 85, vitri: 'giua', chuyendong: true };
  const NEW = {
    bia: { ten: 'Bìa mới', sukien: '', tieude1: 'Tiêu đề', tieude2: 'dòng nhấn', phude: '', hienlogo: true, nen: Object.assign({}, NEN0, { kieu: 'anh', anh: 'assets/img/saigon.jpg', dotoi: 80 }) },
    nam: { ten: 'Năm mới', nam: '', nhan: '', tieude: '', sohangmuc: '', nhansohangmuc: 'hạng mục triển khai', bocuc: 'trai', cacmoc: [{ nhan: '', noidung: '' }], nen: Object.assign({}, NEN0, { kieu: 'anh', anh: 'assets/img/linhxuan.jpg' }) },
    chiso: { ten: 'Chỉ số', nhan: 'Kết quả', tieude: 'Kết quả *nổi bật*', nhom: 'ketqua', toida: 8, hienphanhe: false },
    hethong: { ten: 'Hệ thống', nhan: 'Hệ sinh thái ứng dụng', tieude: 'Các hệ thống', chuthich: '', nhomht: [{ ten: 'Nhóm mới', mau: '#3898d4', ds: [] }] },
    sukien: { ten: 'Hội thảo, tọa đàm', nhan: 'Hội thảo, tọa đàm và tập huấn', tieude: 'Diễn đàn học thuật và *lan tỏa chuyển đổi số*', ds: [{ thoigian: '', ten: '', donvi: '' }], nen: Object.assign({}, NEN0, { kieu: 'anh', anh: 'assets/img/hoithao-cds.jpg', dotoi: 90 }) },
    kehoach: { ten: 'Kế hoạch', nhan: 'Kế hoạch', tieude: 'Kế hoạch', mota: '', cot: [{ nam: '', uutien: '', ten: '', muc: [] }] },
    truocsau: { ten: 'Trước và sau', nhan: 'Thay đổi', tieude: 'Trước và *sau*', dong: [{ viec: '', truoc: '', sau: '' }] },
    tiengnoi: { ten: 'Tiếng nói', nhan: 'Tiếng nói người dùng', tieude: '', trich: [{ noidung: '', nguoi: '' }], nen: Object.assign({}, NEN0, { kieu: 'anh', anh: 'assets/img/crowd.jpg', dotoi: 90 }) },
    camon: { ten: 'Cảm ơn', nhan: 'Ghi nhận', tieude: 'Cảm ơn', ds: [] },
    ket: { ten: 'Kết thúc', tieude1: 'Cảm ơn', tieude2: '', phude: '', hienlogo70: true, hienqr: true, nen: Object.assign({}, NEN0, { kieu: 'anh', anh: 'assets/img/flag.jpg', dotoi: 80 }) }
  };
  const TIP = 'Đặt chữ trong *dấu sao* để tô màu nhấn.';
  // Trường nội dung theo từng kiểu trang: [khóa, nhãn, loại, tùy chọn]
  const FIELDS = {
    bia: [['sukien', 'Dòng nhãn trên tiêu đề', 'text'], ['tieude1', 'Tiêu đề dòng 1', 'text'], ['tieude2', 'Tiêu đề dòng 2 (màu nhấn)', 'text'], ['phude', 'Phụ đề (Enter để xuống dòng)', 'area'], ['hienlogo', 'Hiện logo Trường', 'check']],
    nam: [['nam', 'Năm', 'text'], ['nhan', 'Nhãn dưới năm', 'text'], ['tieude', 'Câu chủ đề', 'text', { full: 1 }], ['sohangmuc', 'Số nổi bật (để trống thì ẩn)', 'text'], ['nhansohangmuc', 'Chữ sau số', 'text'],
      ['bocuc', 'Bố cục', 'seg', { trai: 'Năm bên trái', phai: 'Năm bên phải', giua: 'Năm ở trên' }],
      ['cacmoc', 'Các mốc trong năm', 'rows', { max: 10, cls: 'c2', fields: [['nhan', 'Nhãn (vd 10/2020)'], ['noidung', 'Nội dung']], blank: { nhan: '', noidung: '' } }]],
    chiso: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }], ['nhom', 'Lấy chỉ số nhóm', 'seg', { ketqua: 'Kết quả 2020–2025', muctieu: 'Mục tiêu 2030' }], ['toida', 'Số thẻ tối đa', 'number', { min: 1, max: 12 }], ['hienphanhe', 'Hiện 144 hạng mục (23 nhóm) của Đề án', 'check']],
    hethong: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }], ['chuthich', 'Chú thích cuối trang', 'text', { full: 1 }],
      ['nhomht', 'Nhóm hệ thống (mỗi dòng một hệ thống)', 'rows', { max: 9, fields: [['ten', 'Tên nhóm'], ['mau', 'Màu', 'color'], ['ds', 'Các hệ thống', 'lines']], blank: { ten: '', mau: '#3898d4', ds: [] } }]],
    sukien: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }],
      ['ds', 'Danh sách hội thảo, tọa đàm (tối đa 8)', 'rows', { max: 8, cls: 'c3', fields: [['thoigian', 'Thời gian (vd 21/08/2026)'], ['ten', 'Tên hội thảo, tọa đàm'], ['donvi', 'Đơn vị tổ chức, quy mô']], blank: { thoigian: '', ten: '', donvi: '' } }]],
    kehoach: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }], ['mota', 'Mô tả', 'area', { full: 1 }],
      ['cot', 'Các cột (mỗi dòng một ý)', 'rows', { max: 6, cls: 'c3', fields: [['nam', 'Năm'], ['uutien', 'Dòng nhỏ'], ['ten', 'Tên giai đoạn'], ['muc', 'Nội dung chính', 'lines']], blank: { nam: '', uutien: '', ten: '', muc: [] } }]],
    truocsau: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }],
      ['dong', 'Các dòng so sánh', 'rows', { max: 6, cls: 'c3', fields: [['viec', 'Công việc'], ['truoc', 'Trước đây'], ['sau', 'Hiện nay']], blank: { viec: '', truoc: '', sau: '' } }]],
    tiengnoi: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }],
      ['trich', 'Câu trích (tối đa 4)', 'rows', { max: 4, fields: [['noidung', 'Câu trích', 'area'], ['nguoi', 'Người nói (vd Sinh viên K48)']], blank: { noidung: '', nguoi: '' } }]],
    camon: [['nhan', 'Nhãn nhỏ', 'text'], ['tieude', 'Tiêu đề', 'text', { tip: TIP }], ['ds', 'Danh sách (mỗi dòng một đơn vị)', 'lines', { full: 1 }]],
    ket: [['tieude1', 'Tiêu đề dòng 1', 'text'], ['tieude2', 'Tiêu đề dòng 2 (màu nhấn)', 'text'], ['phude', 'Phụ đề', 'area', { full: 1 }], ['hienlogo70', 'Hiện logo 70 năm', 'check'], ['hienqr', 'Hiện mã QR (cần bật ở Cài đặt chung)', 'check']]
  };

  // ---------------------------------------------------------------- API
  // Mọi dữ liệu nằm trên Supabase; supabase.js ánh xạ các lời gọi api/... sang Supabase.
  const SB = window.CDS_SB && window.CDS_SB.bat ? window.CDS_SB : null;
  async function call(method, url, body, raw) {
    if (!SB) throw new Error((window.CDS_SB && window.CDS_SB.loi) || 'Chưa cấu hình Supabase trong js/cauhinh.js');
    try { return await SB.call(method, url, body, raw); }
    catch (err) {
      if (err.status === 401 && url !== 'api/dangnhap' && url !== 'api/toi') { showLogin(); }
      throw err;
    }
  }
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'on' + (bad ? ' bad' : '');
    clearTimeout(t._h);
    t._h = setTimeout(() => { t.className = ''; }, 3000);
  }

  // ---------------------------------------------------------------- trạng thái
  let me = null, D = null, images = [], nhacDs = null, sel = 0;
  const dirty = { trang: false, caidat: false, chiso: false };
  const anyDirty = () => Object.values(dirty).some(Boolean);
  function touch(part) {
    dirty[part] = true;
    const b = $('#bSave');
    b.disabled = false; b.textContent = 'Lưu thay đổi'; b.classList.add('dirty');
    schedulePreview();
    if (part === 'trang') drawList();
    // Đang nghe thử nhạc: áp dụng ngay âm lượng / nguồn vừa đổi
    if (part === 'caidat' && window.CDS_NHAC && window.CDS_NHAC.dangPhat()) window.CDS_NHAC.caiDat(Object.assign({}, D.caidat.nhac, { bat: true, tudong: false }));
  }
  function cleanAll() {
    Object.keys(dirty).forEach(k => { dirty[k] = false; });
    const b = $('#bSave');
    b.disabled = true; b.textContent = 'Đã lưu'; b.classList.remove('dirty');
  }
  addEventListener('beforeunload', e => { if (anyDirty()) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------- đăng nhập
  if (!SB) setTimeout(() => { $('#loginErr').textContent = (window.CDS_SB && window.CDS_SB.loi) || 'Chưa cấu hình Supabase trong js/cauhinh.js'; }, 0);
  function showLogin() {
    me = null;
    $('#vApp').hidden = true;
    $('#vLogin').hidden = false;
    setTimeout(() => $('#fLogin [name=tendangnhap]').focus(), 50);
  }
  $('#fLogin').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, btn = f.querySelector('button');
    $('#loginErr').textContent = '';
    btn.disabled = true;
    try {
      const j = await call('POST', 'api/dangnhap', { tendangnhap: f.tendangnhap.value, matkhau: f.matkhau.value });
      f.matkhau.value = '';
      me = j.toi;
      await startApp();
    } catch (err) { $('#loginErr').textContent = err.message; }
    btn.disabled = false;
  });
  $('#bOut').onclick = async () => {
    if (anyDirty() && !confirm('Còn thay đổi chưa lưu. Vẫn đăng xuất?')) return;
    await call('POST', 'api/dangxuat').catch(() => {});
    cleanAll();
    showLogin();
  };

  async function startApp() {
    $('#vLogin').hidden = true;
    $('#vApp').hidden = false;
    $('#meName').textContent = me.hoten || me.tendangnhap;
    const [d, a] = await Promise.all([call('GET', 'api/noidung'), call('GET', 'api/anh')]);
    D = d;
    D.trang = D.trang || []; D.chiso = D.chiso || []; D.caidat = D.caidat || {};
    images = a.anh || [];
    sel = Math.min(sel, Math.max(0, D.trang.length - 1));
    cleanAll();
    drawList(); drawForm(); drawChiso(); drawSettings();
    openTab('tr');
    schedulePreview();
  }

  // ---------------------------------------------------------------- thẻ
  function openTab(t) {
    document.querySelectorAll('.tabs button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + t));
    if (t === 'nk') loadLog();
    if (t === 'tr' || t === 'cd') schedulePreview();
  }
  document.querySelectorAll('.tabs button[data-tab]').forEach(b => { b.onclick = () => openTab(b.dataset.tab); });

  // ---------------------------------------------------------------- lưu
  $('#bSave').onclick = async () => {
    const b = $('#bSave');
    b.disabled = true; b.textContent = 'Đang lưu…';
    try {
      for (const part of ['caidat', 'chiso', 'trang']) {
        if (!dirty[part]) continue;
        const j = await call('PUT', 'api/noidung/' + part, { [part]: D[part] });
        D[part] = j[part];
        dirty[part] = false;
      }
      cleanAll();
      drawList(); drawForm(); drawChiso(); drawSettings();
      toast('Đã lưu. Trang chiếu hiện nội dung mới khi tải lại.');
    } catch (err) {
      toast(err.message, true);
      b.disabled = false; b.textContent = 'Lưu thay đổi';
    }
  };
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (anyDirty()) $('#bSave').click(); } });

  // ---------------------------------------------------------------- xem trước
  let pvReady = { pvf: false, pvf2: false }, pvTimer = null;
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.kieu !== 'xemtruoc-sansang') return;
    if (e.source === $('#pvf').contentWindow) pvReady.pvf = true;
    if (e.source === $('#pvf2').contentWindow) pvReady.pvf2 = true;
    schedulePreview();
  });
  // Khung xem trước báo "sẵn sàng" một lần; nếu trang này chưa kịp nghe thì hỏi lại đến khi được trả lời.
  const hoiKhung = setInterval(() => {
    for (const id of ['pvf', 'pvf2']) if (!pvReady[id]) { const w = $('#' + id).contentWindow; if (w) w.postMessage({ kieu: 'xemtruoc-hoi' }, location.origin); }
    if (pvReady.pvf && pvReady.pvf2) clearInterval(hoiKhung);
  }, 400);
  function schedulePreview() { clearTimeout(pvTimer); pvTimer = setTimeout(sendPreview, 250); }
  function sendPreview() {
    if (!D) return;
    const data = clone(D);
    const t = data.trang[sel];
    let idx = 0;
    if (t) {
      t.bat = true; // trang đang tắt vẫn xem trước được
      idx = data.trang.filter(x => x.bat !== false).indexOf(t);
    }
    $('#pvNote').textContent = D.trang[sel] && D.trang[sel].bat === false ? 'Trang này đang tắt: chỉ hiện ở đây, không hiện khi trình chiếu.' : '';
    for (const id of ['pvf', 'pvf2']) {
      if (pvReady[id]) $('#' + id).contentWindow.postMessage({ kieu: 'xemtruoc', noidung: data, trang: Math.max(0, idx) }, location.origin);
    }
  }

  // ---------------------------------------------------------------- danh sách trang
  const kindSel = $('#addKind');
  Object.entries(KIND).forEach(([k, v]) => kindSel.append(el('option', { value: k, text: v })));
  kindSel.value = 'nam';
  let dragFrom = null;
  function drawList() {
    const ol = $('#slist');
    ol.innerHTML = '';
    const on = D.trang.filter(t => t.bat !== false).length;
    $('#cnt').textContent = on + '/' + D.trang.length + ' trang bật';
    D.trang.forEach((t, i) => {
      const sw = el('label', { class: 'sw', title: t.bat === false ? 'Bật trang' : 'Tắt trang', onclick: e => e.stopPropagation() },
        el('input', { type: 'checkbox', checked: t.bat !== false, onchange: e => { t.bat = e.target.checked; touch('trang'); if (i === sel) drawForm(); } }), el('span'));
      const li = el('li', { class: (i === sel ? 'sel' : '') + (t.bat === false ? ' off' : ''), draggable: 'true',
        onclick: () => { sel = i; drawList(); drawForm(); schedulePreview(); },
        ondragstart: () => { dragFrom = i; li.classList.add('drag'); },
        ondragend: () => li.classList.remove('drag'),
        ondragover: e => e.preventDefault(),
        ondrop: e => { e.preventDefault(); if (dragFrom != null && dragFrom !== i) move(dragFrom, i); dragFrom = null; } },
        sw,
        el('div', { class: 'nm' }, t.ten || KIND[t.kieu], el('span', { class: 'kd', text: KIND[t.kieu] + (t.moc ? ' · ' + t.moc : '') })),
        el('div', { class: 'mv' },
          el('button', { type: 'button', title: 'Lên', text: '▲', onclick: e => { e.stopPropagation(); move(i, i - 1); } }),
          el('button', { type: 'button', title: 'Xuống', text: '▼', onclick: e => { e.stopPropagation(); move(i, i + 1); } })));
      ol.append(li);
    });
  }
  function move(from, to) {
    if (to < 0 || to >= D.trang.length) return;
    const [t] = D.trang.splice(from, 1);
    D.trang.splice(to, 0, t);
    if (sel === from) sel = to; else if (from < sel && to >= sel) sel--; else if (from > sel && to <= sel) sel++;
    touch('trang');
  }
  $('#bAdd').onclick = () => {
    const k = kindSel.value;
    const t = Object.assign({ id: 't' + Math.random().toString(16).slice(2, 8), kieu: k, bat: true, moc: '', giay: 0, ghichu: '', nen: clone(NEN0) }, clone(NEW[k]));
    D.trang.splice(sel + 1, 0, t);
    sel = sel + 1;
    touch('trang'); drawForm();
  };

  // ---------------------------------------------------------------- trình sửa 1 trang
  function field(obj, key, label, type, opt, part) {
    opt = opt || {};
    part = part || 'trang';
    const upd = v => { obj[key] = v; touch(part); };
    let input;
    if (type === 'check') {
      input = el('input', { type: 'checkbox', checked: key === 'bat' ? obj[key] !== false : !!obj[key], onchange: e => upd(e.target.checked) });
      return el('label', { class: 'chk' + (opt.full ? ' full' : '') }, input, label);
    }
    if (type === 'seg') {
      const seg = el('div', { class: 'seg' });
      Object.entries(opt).filter(([k]) => k !== 'full' && k !== 'tip').forEach(([k, v]) => seg.append(el('button', { type: 'button', class: obj[key] === k ? 'on' : '', text: v,
        onclick: () => { upd(k); seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === v)); } })));
      return el('label', { class: 'full' }, label, seg);
    }
    if (type === 'area') input = el('textarea', { rows: opt.rows || 3 });
    else if (type === 'lines') input = el('textarea', { rows: opt.rows || 5 });
    else if (type === 'number') input = el('input', { type: 'number', min: opt.min, max: opt.max });
    else if (type === 'color') input = el('input', { type: 'color' });
    else if (type === 'range') input = el('input', { type: 'range', min: opt.min || 0, max: opt.max || 100 });
    else input = el('input', { type: 'text' });
    input.value = type === 'lines' ? (obj[key] || []).join('\n') : (obj[key] == null ? '' : obj[key]);
    input.addEventListener('input', () => {
      if (type === 'lines') upd(input.value.split('\n').map(s => s.trim()).filter(Boolean));
      else if (type === 'number' || type === 'range') upd(Number(input.value));
      else upd(input.value);
    });
    return el('label', { class: opt.full || type === 'lines' || type === 'area' ? 'full' : '' }, label, input, opt.tip ? el('div', { class: 'hint', text: opt.tip }) : null);
  }

  function rowsEditor(obj, key, opt) {
    obj[key] = obj[key] || [];
    const wrap = el('div', { class: 'rows' });
    const draw = () => {
      wrap.innerHTML = '';
      obj[key].forEach((row, i) => {
        const f = el('div', { class: 'rf ' + (opt.cls || '') });
        opt.fields.forEach(([k, lab, ty]) => f.append(field(row, k, lab, ty || 'text', { rows: 3 })));
        wrap.append(el('div', { class: 'rw' }, f, el('div', { class: 'ops' },
          el('button', { type: 'button', title: 'Lên', text: '↑', onclick: () => { if (i > 0) { [obj[key][i - 1], obj[key][i]] = [obj[key][i], obj[key][i - 1]]; touch('trang'); draw(); } } }),
          el('button', { type: 'button', title: 'Xuống', text: '↓', onclick: () => { if (i < obj[key].length - 1) { [obj[key][i + 1], obj[key][i]] = [obj[key][i], obj[key][i + 1]]; touch('trang'); draw(); } } }),
          el('button', { type: 'button', title: 'Xóa', text: '✕', onclick: () => { obj[key].splice(i, 1); touch('trang'); draw(); } }))));
      });
      if (obj[key].length < opt.max) wrap.append(el('button', { type: 'button', class: 'btn sec', text: '+ Thêm dòng', onclick: () => { obj[key].push(clone(opt.blank)); touch('trang'); draw(); } }));
    };
    draw();
    return wrap;
  }

  function nenEditor(t) {
    t.nen = Object.assign(clone(NEN0), t.nen || {});
    const n = t.nen;
    const box = el('div');
    const draw = () => {
      box.innerHTML = '';
      const seg = el('div', { class: 'seg' });
      [['anh', 'Ảnh'], ['gradient', 'Chuyển màu'], ['mau', 'Một màu']].forEach(([k, v]) => seg.append(el('button', { type: 'button', class: n.kieu === k ? 'on' : '', text: v, onclick: () => { n.kieu = k; touch('trang'); draw(); } })));
      box.append(seg);
      if (n.kieu === 'anh') {
        const ph = el('div', { class: 'ph' });
        const setPh = () => { ph.style.backgroundImage = n.anh ? 'url("' + String(n.anh).replace(/["\\]/g, '') + '")' : 'none'; };
        setPh();
        const s = el('select');
        const fill = () => { s.innerHTML = ''; (images.includes(n.anh) || !n.anh ? images : [n.anh].concat(images)).forEach(src => s.append(el('option', { value: src, text: src.replace(/^.*\//, ''), selected: src === n.anh }))); };
        fill();
        if (!n.anh && images[0]) { n.anh = images[0]; setPh(); }
        s.onchange = () => { n.anh = s.value; setPh(); touch('trang'); };
        const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true });
        file.onchange = async () => {
          const f = file.files[0];
          if (!f) return;
          if (f.size > 5 * 1024 * 1024) { toast('Ảnh quá 5 MB', true); return; }
          try {
            const j = await call('POST', 'api/anh', undefined, f);
            images.push(j.anh); n.anh = j.anh; fill(); setPh(); touch('trang');
            toast('Đã tải ảnh lên');
          } catch (err) { toast(err.message, true); }
          file.value = '';
        };
        const pos = el('div', { class: 'seg' });
        [['tren', 'Trên'], ['giua', 'Giữa'], ['duoi', 'Dưới']].forEach(([k, v]) => pos.append(el('button', { type: 'button', class: n.vitri === k ? 'on' : '', text: v, onclick: () => { n.vitri = k; touch('trang'); draw(); } })));
        box.append(el('div', { class: 'nen' },
          el('div', { class: 'nenL' }, ph, el('button', { type: 'button', class: 'btn sec', text: 'Tải ảnh mới', onclick: () => file.click() }), file),
          el('div', { class: 'form' },
            el('label', {}, 'Chọn ảnh', s),
            el('label', {}, 'Phần ảnh được giữ', pos),
            field(n, 'dotoi', 'Độ tối lớp phủ (để chữ dễ đọc): kéo sang phải là tối hơn', 'range', { full: 1 }),
            field(n, 'chuyendong', 'Ảnh nền trôi nhẹ (chuyển động chậm)', 'check'))));
      } else {
        box.append(el('div', { class: 'g2 mt10' },
          field(n, 'mau1', n.kieu === 'mau' ? 'Màu nền' : 'Màu sáng (góc trên phải)', 'color'),
          n.kieu === 'gradient' ? field(n, 'mau2', 'Màu tối (góc dưới)', 'color') : null));
      }
    };
    draw();
    return box;
  }

  function drawForm() {
    const f = $('#sform');
    f.innerHTML = '';
    const t = D.trang[sel];
    if (!t) { f.append(el('div', { class: 'card' }, el('p', { class: 'muted', text: 'Chưa có trang nào. Thêm trang ở cột bên trái.' }))); return; }
    // chung
    f.append(el('div', { class: 'card' },
      el('h2', {}, el('span', { text: KIND[t.kieu] }), el('span', {},
        el('button', { type: 'button', class: 'btn sec', text: 'Nhân bản', onclick: () => { const c = clone(t); c.id = 't' + Math.random().toString(16).slice(2, 8); c.ten = (c.ten || '') + ' (bản sao)'; D.trang.splice(sel + 1, 0, c); sel++; touch('trang'); drawForm(); } }), ' ',
        el('button', { type: 'button', class: 'btn del', text: 'Xóa trang', onclick: () => { if (!confirm('Xóa trang “' + (t.ten || KIND[t.kieu]) + '”?')) return; D.trang.splice(sel, 1); sel = Math.max(0, sel - 1); touch('trang'); drawForm(); } }))),
      el('div', { class: 'g3' },
        field(t, 'ten', 'Tên trong danh sách', 'text'),
        field(t, 'moc', 'Năm trên thanh năm', 'text', { tip: 'Để trống: ẩn thanh năm ở trang này' }),
        field(t, 'giay', 'Giây khi tự chạy', 'number', { min: 0, max: 120, tip: '0 = theo cài đặt chung' })),
      field(t, 'bat', 'Hiện trang này khi trình chiếu', 'check')));
    // nội dung
    const content = el('div', { class: 'g2' });
    (FIELDS[t.kieu] || []).forEach(([k, lab, ty, opt]) => {
      if (ty === 'rows') content.append(el('div', { class: 'full' }, el('label', {}, lab), rowsEditor(t, k, opt)));
      else content.append(field(t, k, lab, ty, opt));
    });
    if (t.kieu === 'chiso') content.append(el('p', { class: 'hint full', text: 'Sửa các con số ở thẻ “Chỉ số”.' }));
    f.append(el('div', { class: 'card' }, el('h2', { text: 'Nội dung' }), content));
    // nền
    f.append(el('div', { class: 'card' }, el('h2', { text: 'Nền' }), nenEditor(t)));
    // ghi chú
    f.append(el('div', { class: 'card' }, el('h2', { text: 'Ghi chú người nói' }),
      field(t, 'ghichu', 'Chỉ người trình bày thấy (phím N hoặc cửa sổ người trình bày)', 'area', { rows: 4, full: 1 })));
  }

  // ---------------------------------------------------------------- cài đặt chung
  function drawSettings() {
    const c = D.caidat;
    c.thanhnam = c.thanhnam || {}; c.tuchay = c.tuchay || {}; c.ghichu = c.ghichu || {}; c.qr = c.qr || {};
    c.nhac = Object.assign({ bat: false, nguon: 'tao', tep: '', amluong: 40, tudong: false }, c.nhac || {});
    const f = $('#cform');
    f.innerHTML = '';
    const F = (o, k, l, ty, opt) => field(o, k, l, ty, opt, 'caidat');
    f.append(
      el('div', { class: 'card' }, el('h2', { text: 'Giao diện' }),
        el('div', { class: 'g2' },
          F(c, 'tieudetab', 'Tiêu đề trên tab trình duyệt', 'text', { full: 1 }),
          el('div', { class: 'g3 full' }, F(c, 'mauchinh', 'Màu chính', 'color'), F(c, 'maunhan', 'Màu nhấn (chữ vàng, nhãn)', 'color'), F(c, 'maunen', 'Màu nền tối', 'color')),
          F(c, 'hieuung', 'Hiệu ứng chuyển động, đếm số', 'check'),
          F(c, 'sotrang', 'Hiện số trang (vd 3 / 15)', 'check'),
          F(c, 'nutquantri', 'Hiện nút ⚙ vào trang quản trị', 'check'))),
      el('div', { class: 'card' }, el('h2', { text: 'Thanh năm' }),
        el('div', { class: 'g2' }, F(c.thanhnam, 'bat', 'Hiện thanh năm ở cuối trang', 'check', { full: 1 }),
          el('div', { class: 'g3 full' }, F(c.thanhnam, 'tu', 'Từ năm', 'number'), F(c.thanhnam, 'den', 'Đến năm', 'number'), F(c.thanhnam, 'hientai', 'Năm hiện tại', 'number', { tip: 'Các năm sau đó hiện nét đứt' })))),
      el('div', { class: 'card' }, el('h2', { text: 'Tự chạy' }),
        el('div', { class: 'g2' }, F(c.tuchay, 'bat', 'Cho phép tự chạy (nút ▶, phím A)', 'check'), F(c.tuchay, 'tudong', 'Tự chạy ngay khi mở trang', 'check'),
          F(c.tuchay, 'giay', 'Số giây mỗi trang', 'number', { min: 3, max: 120 }), F(c.tuchay, 'lap', 'Hết trang cuối thì quay lại từ đầu', 'check'))),
      el('div', { class: 'card' }, el('h2', { text: 'Ghi chú người nói' }),
        F(c.ghichu, 'bat', 'Bật ghi chú (nút ✎, phím N, cửa sổ người trình bày riêng)', 'check')),
      el('div', { class: 'card' }, el('h2', { text: 'Nhạc nền' }),
        el('div', { class: 'g2' },
          F(c.nhac, 'bat', 'Bật nhạc nền (nút ♪, phím M khi trình chiếu)', 'check'),
          F(c.nhac, 'tudong', 'Tự phát ở lần bấm / chạm đầu tiên', 'check', { tip: 'Trình duyệt không cho phát nhạc trước khi người xem thao tác' }),
          F(c.nhac, 'nguon', 'Nguồn nhạc', 'seg', { tao: 'Nhạc dịu tự tạo (không cần tệp)', tep: 'Tệp nhạc tải lên' }),
          nhacTep(c.nhac),
          F(c.nhac, 'amluong', 'Âm lượng', 'range', { full: 1 }),
          el('div', { class: 'full' }, el('button', { type: 'button', class: 'btn sec', 'data-nhac': true, text: '♪ Nghe thử / dừng', onclick: () => {
            if (!window.CDS_NHAC) return;
            window.CDS_NHAC.caiDat(Object.assign({}, c.nhac, { bat: true, tudong: false }));
            window.CDS_NHAC.dao();
            if (c.nhac.nguon === 'tep' && !window.CDS_NHAC.urlAnToan(c.nhac.tep)) toast('Chưa chọn tệp nhạc', true);
          } })))),
      el('div', { class: 'card' }, el('h2', { text: 'Mã QR' }),
        el('div', { class: 'g2' }, F(c.qr, 'bat', 'Hiện mã QR ở trang Kết thúc', 'check', { full: 1 }),
          F(c.qr, 'url', 'Địa chỉ mã QR dẫn tới', 'text', { full: 1, tip: 'Để trống: dùng địa chỉ trang trình chiếu hiện tại' }),
          F(c.qr, 'chuthich', 'Chú thích dưới mã', 'text', { full: 1 }))));
  }

  // Chọn hoặc tải tệp nhạc nền (Supabase, kho "nhac")
  function nhacTep(n) {
    const s = el('select');
    const ten = u => decodeURIComponent(String(u).replace(/^.*\//, ''));
    const fill = () => {
      s.innerHTML = '';
      s.append(el('option', { value: '', text: nhacDs === null ? 'Đang tải danh sách…' : '(chưa chọn)' }));
      const ds = (nhacDs || []).slice();
      if (n.tep && !ds.includes(n.tep)) ds.unshift(n.tep);
      ds.forEach(u => s.append(el('option', { value: u, text: ten(u), selected: u === n.tep })));
    };
    fill();
    if (nhacDs === null) call('GET', 'api/nhac').then(j => { nhacDs = j.nhac || []; fill(); }).catch(() => { nhacDs = []; fill(); });
    s.onchange = () => { n.tep = s.value; touch('caidat'); };
    const file = el('input', { type: 'file', accept: 'audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,.mp3,.m4a,.ogg', hidden: true });
    file.onchange = async () => {
      const f = file.files[0];
      if (!f) return;
      if (f.size > 15 * 1024 * 1024) { toast('Tệp nhạc quá 15 MB', true); file.value = ''; return; }
      try {
        toast('Đang tải nhạc lên…');
        const j = await call('POST', 'api/nhac', undefined, f);
        nhacDs = [j.nhac].concat(nhacDs || []); n.tep = j.nhac; n.nguon = 'tep';
        touch('caidat'); drawSettings();
        toast('Đã tải nhạc lên');
      } catch (err) { toast(err.message, true); }
      file.value = '';
    };
    return el('label', { class: 'full' }, 'Tệp nhạc (dùng khi chọn “Tệp nhạc tải lên”)',
      el('div', { class: 'g2' }, s, el('button', { type: 'button', class: 'btn sec', text: 'Tải nhạc lên (MP3, M4A, OGG ≤ 15 MB)', onclick: () => file.click() })), file,
      el('div', { class: 'hint', text: 'Chỉ dùng bản nhạc Trường có quyền sử dụng. Nhạc tự tạo thì không lo bản quyền.' }));
  }

  // ---------------------------------------------------------------- chỉ số
  function drawChiso() {
    const tb = $('#csTbl tbody');
    tb.innerHTML = '';
    D.chiso.sort((a, b) => (a.nhom === b.nhom ? (+a.thutu || 0) - (+b.thutu || 0) : a.nhom === 'ketqua' ? -1 : 1));
    D.chiso.forEach((c, ci) => {
      const nh = el('select', {}, el('option', { value: 'ketqua', text: 'Kết quả 2020–2025' }), el('option', { value: 'muctieu', text: 'Mục tiêu 2030' }));
      nh.value = c.nhom;
      nh.onchange = () => { c.nhom = nh.value; touch('chiso'); };
      const inp = (k, max, type) => {
        const i = el('input', { maxlength: max, type: type || 'text' });
        i.value = c[k] == null ? '' : c[k];
        i.oninput = () => { c[k] = type === 'number' ? Number(i.value) || 0 : i.value; touch('chiso'); };
        return i;
      };
      tb.append(el('tr', {}, el('td', {}, nh), el('td', {}, inp('thutu', 4, 'number')), el('td', {}, inp('giatri', 16)), el('td', {}, inp('donvi', 10)),
        el('td', {}, inp('ten', 90)), el('td', {}, inp('ghichu', 90)),
        el('td', {}, el('button', { type: 'button', class: 'btn del', text: 'Xóa', onclick: () => { D.chiso.splice(ci, 1); touch('chiso'); drawChiso(); } }))));
    });
  }
  $('#addCs').onclick = () => {
    D.chiso.push({ nhom: 'ketqua', thutu: D.chiso.filter(c => c.nhom === 'ketqua').length + 1, giatri: '', donvi: '', ten: '', ghichu: '' });
    touch('chiso'); drawChiso();
  };

  // ---------------------------------------------------------------- hộp thoại
  function dialog(title, fields, okText) {
    return new Promise(resolve => {
      const d = $('#dlg');
      $('#dlgTitle').textContent = title;
      $('#dlgOk').textContent = okText || 'Lưu';
      const body = $('#dlgBody');
      body.innerHTML = '';
      const inputs = fields.map(f => {
        const i = el('input', { type: f.type || 'text', name: f.name, autocomplete: f.ac || 'off' });
        body.append(el('label', {}, f.label, i));
        return i;
      });
      d.onclose = () => resolve(d.returnValue === 'ok' ? Object.fromEntries(inputs.map(i => [i.name, i.value])) : null);
      d.returnValue = '';
      d.showModal();
      if (inputs[0]) inputs[0].focus();
    });
  }
  $('#bPw').onclick = async () => {
    const v = await dialog('Đổi mật khẩu của tôi', [
      { name: 'cu', label: 'Mật khẩu hiện tại', type: 'password', ac: 'current-password' },
      { name: 'moi', label: 'Mật khẩu mới (ít nhất 10 ký tự, có chữ và số)', type: 'password', ac: 'new-password' },
      { name: 'lai', label: 'Nhập lại mật khẩu mới', type: 'password', ac: 'new-password' }]);
    if (!v) return;
    if (v.moi !== v.lai) { toast('Hai lần nhập mật khẩu mới không khớp', true); return; }
    try { await call('POST', 'api/toi/matkhau', { cu: v.cu, moi: v.moi }); toast('Đã đổi mật khẩu'); } catch (err) { toast(err.message, true); }
  };

  // ---------------------------------------------------------------- nhật ký
  async function loadLog() {
    const tb = $('#nkTbl tbody');
    tb.innerHTML = '';
    try {
      (await call('GET', 'api/nhatky')).nhatky.forEach(r => tb.append(el('tr', {},
        el('td', { text: new Date(r.luc).toLocaleString('vi-VN') }), el('td', { text: r.nguoi }), el('td', { text: r.viec }))));
    } catch (err) { toast(err.message, true); }
  }

  // ---------------------------------------------------------------- khởi động
  call('GET', 'api/toi').then(j => { me = j.toi; return startApp(); }).catch(() => showLogin());
})();
