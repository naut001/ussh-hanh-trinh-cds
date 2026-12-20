/* Trang quản trị: đăng nhập, sửa nội dung trang chiếu, quản lý tài khoản. */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v == null ? '' : String(v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && e.append(c.nodeType ? c : document.createTextNode(String(c))));
    return e;
  };
  const ROLE = { quantri: 'Quản trị cao nhất', bientap: 'Biên tập' };

  // ---------- gọi API ----------
  async function call(method, url, body, raw) {
    const opt = { method, credentials: 'same-origin', headers: { 'X-Requested-With': 'ussh-cds' } };
    if (raw) { opt.body = raw; opt.headers['Content-Type'] = raw.type || 'application/octet-stream'; }
    else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers['Content-Type'] = 'application/json'; }
    let r;
    try { r = await fetch(url, opt); } catch (_) { throw new Error('Không kết nối được máy chủ'); }
    let j = {};
    try { j = await r.json(); } catch (_) { j = {}; }
    if (r.status === 401 && url !== 'api/dangnhap') { showLogin(); throw new Error('Phiên đăng nhập đã hết, vui lòng đăng nhập lại'); }
    if (!r.ok) throw new Error(j.loi || 'Có lỗi xảy ra (' + r.status + ')');
    return j;
  }
  function toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'on' + (bad ? ' bad' : '');
    clearTimeout(t._h);
    t._h = setTimeout(() => { t.className = ''; }, 2800);
  }

  // ---------- đăng nhập ----------
  let me = null, data = null, images = [];
  const dirty = { namhoc: false, kehoach: false, chiso: false };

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
    } catch (err) {
      $('#loginErr').textContent = err.message;
    } finally { btn.disabled = false; }
  });
  $('#bOut').onclick = async () => {
    if (Object.values(dirty).some(Boolean) && !confirm('Còn thay đổi chưa lưu. Vẫn đăng xuất?')) return;
    await call('POST', 'api/dangxuat').catch(() => {});
    Object.keys(dirty).forEach(k => { dirty[k] = false; });
    showLogin();
  };
  addEventListener('beforeunload', e => { if (Object.values(dirty).some(Boolean)) { e.preventDefault(); e.returnValue = ''; } });

  async function startApp() {
    $('#vLogin').hidden = true;
    $('#vApp').hidden = false;
    $('#meName').textContent = me.hoten || me.tendangnhap;
    $('#meRole').textContent = ROLE[me.vaitro];
    $('#meRole').className = 'badge' + (me.vaitro === 'quantri' ? '' : ' b2');
    document.querySelectorAll('.tabs .adm').forEach(b => { b.hidden = me.vaitro !== 'quantri'; });
    const [d, a] = await Promise.all([call('GET', 'api/noidung'), call('GET', 'api/anh')]);
    data = d;
    images = a.anh || [];
    renderYears(); renderPlans(); renderChiso();
    openTab('nam');
  }

  // ---------- thẻ ----------
  function openTab(t) {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + t));
    if (t === 'tk') loadUsers();
    if (t === 'nk') loadLog();
  }
  document.querySelectorAll('.tabs button').forEach(b => { b.onclick = () => openTab(b.dataset.tab); });

  function markDirty(key) {
    dirty[key] = true;
    document.querySelectorAll('[data-save="' + key + '"]').forEach(b => { b.classList.add('dirty'); b.textContent = b.textContent.replace(/ \*$/, '') + ' *'; });
  }
  function markClean(key) {
    dirty[key] = false;
    document.querySelectorAll('[data-save="' + key + '"]').forEach(b => { b.classList.remove('dirty'); b.textContent = b.textContent.replace(/ \*$/, ''); });
  }
  const bind = (input, obj, key, part) => {
    input.value = obj[key] == null ? '' : obj[key];
    input.addEventListener('input', () => { obj[key] = input.value; markDirty(part); });
    return input;
  };

  // ---------- hành trình theo năm ----------
  function imgOptions(sel, cur) {
    sel.innerHTML = '';
    const list = images.includes(cur) || !cur ? images : [cur].concat(images);
    list.forEach(src => sel.append(el('option', { value: src, text: src.replace(/^.*\//, ''), selected: src === cur })));
  }
  function renderYears() {
    const box = $('#years');
    box.innerHTML = '';
    data.namhoc.forEach((y, yi) => {
      y.moc = y.moc || [];
      const ph = el('div', { class: 'ph' });
      const setPh = () => { ph.style.backgroundImage = 'url("' + String(y.anh || '').replace(/["\\]/g, '') + '")'; };
      setPh();
      const sel = el('select');
      imgOptions(sel, y.anh);
      sel.onchange = () => { y.anh = sel.value; setPh(); markDirty('namhoc'); };
      const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true });
      file.onchange = async () => {
        const f = file.files[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) { toast('Ảnh quá 5 MB', true); return; }
        try {
          const j = await call('POST', 'api/anh', undefined, f);
          images.push(j.anh);
          y.anh = j.anh;
          imgOptions(sel, y.anh); setPh(); markDirty('namhoc');
          toast('Đã tải ảnh lên. Nhớ bấm “Lưu hành trình”.');
        } catch (err) { toast(err.message, true); }
        file.value = '';
      };
      const ms = el('div', { class: 'ms' });
      const drawMs = () => {
        ms.innerHTML = '';
        y.moc.forEach((m, mi) => {
          ms.append(el('div', { class: 'r' },
            bind(el('input', { placeholder: 'Nhãn (vd 10/2020)', maxlength: 30 }), m, 'nhan', 'namhoc'),
            bind(el('input', { placeholder: 'Nội dung mốc', maxlength: 220 }), m, 'noidung', 'namhoc'),
            el('div', { class: 'ops' },
              el('button', { type: 'button', title: 'Lên', text: '↑', onclick: () => { if (mi > 0) { [y.moc[mi - 1], y.moc[mi]] = [y.moc[mi], y.moc[mi - 1]]; markDirty('namhoc'); drawMs(); } } }),
              el('button', { type: 'button', title: 'Xuống', text: '↓', onclick: () => { if (mi < y.moc.length - 1) { [y.moc[mi + 1], y.moc[mi]] = [y.moc[mi], y.moc[mi + 1]]; markDirty('namhoc'); drawMs(); } } }),
              el('button', { type: 'button', title: 'Xóa mốc', text: '✕', onclick: () => { y.moc.splice(mi, 1); markDirty('namhoc'); drawMs(); } }))));
        });
        if (y.moc.length < 8) ms.append(el('button', { type: 'button', class: 'btn sec', text: '+ Thêm mốc', onclick: () => { y.moc.push({ nhan: '', noidung: '' }); markDirty('namhoc'); drawMs(); } }));
      };
      drawMs();
      box.append(el('div', { class: 'card' },
        el('div', { class: 'yhead' }, el('b', { text: 'Năm ' + (y.nam || '…') }),
          el('button', { type: 'button', class: 'btn del', text: 'Xóa năm này', onclick: () => { if (confirm('Xóa cả trang năm ' + y.nam + '?')) { data.namhoc.splice(yi, 1); markDirty('namhoc'); renderYears(); } } })),
        el('div', { class: 'yc' },
          el('div', { class: 'side' }, ph, sel, el('button', { type: 'button', class: 'btn sec', text: 'Tải ảnh mới lên', onclick: () => file.click() }), file),
          el('div', {},
            el('div', { class: 'fields' },
              el('label', {}, 'Năm', bind(el('input', { maxlength: 4, inputmode: 'numeric' }), y, 'nam', 'namhoc')),
              el('label', {}, 'Nhãn dưới năm', bind(el('input', { maxlength: 60 }), y, 'nhan', 'namhoc')),
              el('label', {}, 'Số hạng mục (để trống nếu không có)', bind(el('input', { maxlength: 12 }), y, 'sohangmuc', 'namhoc')),
              el('span'),
              el('label', { class: 'full' }, 'Câu chủ đề', bind(el('input', { maxlength: 160 }), y, 'tieude', 'namhoc'))),
            el('h3', { text: 'Các mốc (tối đa 8)' }), ms))));
    });
  }
  $('#addYear').onclick = () => {
    const last = data.namhoc[data.namhoc.length - 1];
    data.namhoc.push({ nam: last ? String(+last.nam + 1) : '2020', nhan: '', tieude: '', sohangmuc: '', anh: images[0] || 'assets/img/campus.jpg', moc: [{ nhan: '', noidung: '' }] });
    markDirty('namhoc'); renderYears();
    $('#years').lastElementChild.scrollIntoView({ behavior: 'smooth' });
  };

  // ---------- kế hoạch ----------
  function renderPlans() {
    const box = $('#plans');
    box.innerHTML = '';
    data.kehoach.forEach((p, pi) => {
      const ta = el('textarea', { rows: 6 });
      ta.value = (p.muc || []).join('\n');
      ta.addEventListener('input', () => { p.muc = ta.value.split('\n').map(s => s.trim()).filter(Boolean); markDirty('kehoach'); });
      box.append(el('div', { class: 'card' },
        el('label', {}, 'Năm', bind(el('input', { maxlength: 9 }), p, 'nam', 'kehoach')),
        el('label', {}, 'Dòng nhỏ', bind(el('input', { maxlength: 40 }), p, 'uutien', 'kehoach')),
        el('label', {}, 'Tên giai đoạn', bind(el('input', { maxlength: 60 }), p, 'ten', 'kehoach')),
        el('label', {}, 'Nội dung chính (mỗi dòng một ý)', ta),
        el('button', { type: 'button', class: 'btn del', text: 'Xóa cột này', onclick: () => { if (confirm('Xóa cột ' + p.nam + '?')) { data.kehoach.splice(pi, 1); markDirty('kehoach'); renderPlans(); } } })));
    });
  }
  $('#addPlan').onclick = () => { data.kehoach.push({ nam: '', uutien: '', ten: '', muc: [] }); markDirty('kehoach'); renderPlans(); };

  // ---------- chỉ số ----------
  function renderChiso() {
    const tb = $('#csTbl tbody');
    tb.innerHTML = '';
    data.chiso.sort((a, b) => (a.nhom === b.nhom ? (+a.thutu || 0) - (+b.thutu || 0) : a.nhom === 'ketqua' ? -1 : 1));
    data.chiso.forEach((c, ci) => {
      const nh = el('select', {}, el('option', { value: 'ketqua', text: 'Kết quả 2020–2025' }), el('option', { value: 'muctieu', text: 'Mục tiêu 2030' }));
      nh.value = c.nhom;
      nh.onchange = () => { c.nhom = nh.value; markDirty('chiso'); };
      const ord = el('input', { type: 'number', step: 1 });
      ord.value = c.thutu;
      ord.oninput = () => { c.thutu = Number(ord.value) || 0; markDirty('chiso'); };
      tb.append(el('tr', {},
        el('td', {}, nh), el('td', {}, ord),
        el('td', {}, bind(el('input', { maxlength: 16 }), c, 'giatri', 'chiso')),
        el('td', {}, bind(el('input', { maxlength: 10 }), c, 'donvi', 'chiso')),
        el('td', {}, bind(el('input', { maxlength: 90 }), c, 'ten', 'chiso')),
        el('td', {}, bind(el('input', { maxlength: 90 }), c, 'ghichu', 'chiso')),
        el('td', {}, el('button', { type: 'button', class: 'btn del', text: 'Xóa', onclick: () => { data.chiso.splice(ci, 1); markDirty('chiso'); renderChiso(); } }))));
    });
  }
  $('#addCs').onclick = () => {
    data.chiso.push({ nhom: 'ketqua', thutu: data.chiso.filter(c => c.nhom === 'ketqua').length + 1, giatri: '', donvi: '', ten: '', ghichu: '' });
    markDirty('chiso'); renderChiso();
    const rows = $('#csTbl tbody').querySelectorAll('tr');
    const r = [...rows].find(tr => !tr.querySelector('td:nth-child(5) input').value);
    if (r) r.querySelector('td:nth-child(3) input').focus();
  };

  // ---------- lưu ----------
  document.querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const key = b.dataset.save;
    const path = { namhoc: 'api/noidung/namhoc', kehoach: 'api/noidung/kehoach', chiso: 'api/noidung/chiso' }[key];
    b.disabled = true;
    try {
      const j = await call('PUT', path, { [key]: data[key] });
      data[key] = j[key];
      markClean(key);
      if (key === 'namhoc') renderYears(); else if (key === 'kehoach') renderPlans(); else renderChiso();
      toast('Đã lưu. Trang chiếu sẽ hiện nội dung mới khi tải lại.');
    } catch (err) { toast(err.message, true); }
    b.disabled = false;
  });

  // ---------- hộp thoại ----------
  function dialog(title, fields, okText) {
    return new Promise(resolve => {
      const d = $('#dlg');
      $('#dlgTitle').textContent = title;
      $('#dlgErr').textContent = '';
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
      { name: 'moi', label: 'Mật khẩu mới (ít nhất 8 ký tự, có chữ và số)', type: 'password', ac: 'new-password' },
      { name: 'lai', label: 'Nhập lại mật khẩu mới', type: 'password', ac: 'new-password' }]);
    if (!v) return;
    if (v.moi !== v.lai) { toast('Hai lần nhập mật khẩu mới không khớp', true); return; }
    try { await call('POST', 'api/toi/matkhau', { cu: v.cu, moi: v.moi }); toast('Đã đổi mật khẩu'); } catch (err) { toast(err.message, true); }
  };

  // ---------- tài khoản (quản trị cao nhất) ----------
  async function loadUsers() {
    const tb = $('#tkTbl tbody');
    tb.innerHTML = '';
    let list = [];
    try { list = (await call('GET', 'api/taikhoan')).taikhoan; } catch (err) { toast(err.message, true); return; }
    list.forEach(u => {
      const self = u.tendangnhap === me.tendangnhap;
      const role = el('select', { disabled: self }, el('option', { value: 'bientap', text: ROLE.bientap }), el('option', { value: 'quantri', text: ROLE.quantri }));
      role.value = u.vaitro;
      role.onchange = () => update(u.tendangnhap, { vaitro: role.value }, 'Đã đổi quyền');
      const hoten = el('input', { value: u.hoten || '', maxlength: 80 });
      hoten.onchange = () => update(u.tendangnhap, { hoten: hoten.value }, 'Đã lưu họ tên');
      tb.append(el('tr', { class: u.khoa ? 'off' : '' },
        el('td', {}, el('b', { text: u.tendangnhap }), self ? ' (tôi)' : ''),
        el('td', {}, hoten),
        el('td', {}, role),
        el('td', { text: u.khoa ? 'Đang khóa' : 'Hoạt động' }),
        el('td', { text: u.dangnhapcuoi ? new Date(u.dangnhapcuoi).toLocaleString('vi-VN') : '—' }),
        el('td', {},
          el('button', { type: 'button', class: 'btn sec', text: 'Đặt lại mật khẩu', onclick: async () => {
            const v = await dialog('Đặt lại mật khẩu cho ' + u.tendangnhap, [{ name: 'mk', label: 'Mật khẩu mới', type: 'password', ac: 'new-password' }]);
            if (v) update(u.tendangnhap, { matkhau: v.mk }, 'Đã đặt lại mật khẩu');
          } }), ' ',
          self ? null : el('button', { type: 'button', class: 'btn sec', text: u.khoa ? 'Mở khóa' : 'Khóa', onclick: () => update(u.tendangnhap, { khoa: !u.khoa }, u.khoa ? 'Đã mở khóa' : 'Đã khóa') }), ' ',
          self ? null : el('button', { type: 'button', class: 'btn del', text: 'Xóa', onclick: async () => {
            if (!confirm('Xóa hẳn tài khoản ' + u.tendangnhap + '? Không khôi phục được.')) return;
            try { await call('DELETE', 'api/taikhoan/' + encodeURIComponent(u.tendangnhap)); toast('Đã xóa tài khoản'); loadUsers(); } catch (err) { toast(err.message, true); }
          } }))));
    });
  }
  async function update(name, patch, ok) {
    try { await call('PUT', 'api/taikhoan/' + encodeURIComponent(name), patch); toast(ok); } catch (err) { toast(err.message, true); }
    loadUsers();
  }
  $('#fNew').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    try {
      await call('POST', 'api/taikhoan', { tendangnhap: f.tendangnhap.value.trim().toLowerCase(), hoten: f.hoten.value, matkhau: f.matkhau.value, vaitro: f.vaitro.value });
      f.reset();
      toast('Đã tạo tài khoản');
      loadUsers();
    } catch (err) { toast(err.message, true); }
  });

  async function loadLog() {
    const tb = $('#nkTbl tbody');
    tb.innerHTML = '';
    try {
      (await call('GET', 'api/nhatky')).nhatky.forEach(r => tb.append(el('tr', {},
        el('td', { text: new Date(r.luc).toLocaleString('vi-VN') }), el('td', { text: r.nguoi }), el('td', { text: r.viec }))));
    } catch (err) { toast(err.message, true); }
  }

  // ---------- khởi động ----------
  call('GET', 'api/toi').then(j => { me = j.toi; return startApp(); }).catch(() => showLogin());
})();
