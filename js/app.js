/* Hành trình chuyển đổi số USSH 2020–2030
 * - Máy tính, màn chiếu ngang: chế độ trình chiếu 1600x900, phóng to theo màn hình.
 * - Điện thoại, máy tính bảng dọc: các trang xếp dọc để cuộn.
 * - Chỉ số đọc từ data/chiso.json; sửa ở trang quản trị (#quan-tri) thì lưu trong trình duyệt.
 */
(function () {
  'use strict';

  // ---------- Bố cục ----------
  const stage = document.getElementById('stage');
  const slides = [...document.querySelectorAll('.slide')];
  let mob = false;

  function isMobile() {
    return innerWidth < 1000 || innerHeight > innerWidth * 1.05;
  }
  function fit() {
    const was = mob;
    mob = isMobile();
    document.body.classList.toggle('mob', mob);
    if (mob) {
      stage.style.transform = 'none';
    } else {
      const s = Math.min(innerWidth / 1600, innerHeight / 900);
      stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
    }
    if (was !== mob) setupMode();
  }

  // ---------- Thanh năm ----------
  const YEARS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'];
  const ryrs = document.getElementById('ryrs');
  const rfill = document.getElementById('rfill');
  YEARS.forEach(y => {
    const d = document.createElement('div');
    d.className = 'y' + (+y > 2025 ? ' fut' : '');
    d.textContent = y;
    d.onclick = () => {
      const i = slides.findIndex(s => s.dataset.y === y);
      if (i >= 0) go(i);
    };
    ryrs.appendChild(d);
  });

  // ---------- Điều hướng ----------
  let cur = 0;
  function restart(s) {
    s.querySelectorAll('.a,.bgph').forEach(el => {
      el.style.animation = 'none';
      void el.offsetHeight;
      el.style.animation = '';
    });
  }
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    cur = i;
    const s = slides[i];
    if (mob) {
      s.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    slides.forEach((x, k) => x.classList.toggle('on', k === i));
    restart(s);
    const y = s.dataset.y, idx = YEARS.indexOf(y);
    document.getElementById('rail').style.opacity = y ? 1 : 0;
    [...ryrs.children].forEach((d, k) => {
      d.classList.toggle('cur', k === idx);
      d.classList.toggle('done', idx >= 0 && k < idx);
    });
    rfill.style.width = idx < 0 ? '0' : (idx / (YEARS.length - 1) * 100) + '%';
    document.getElementById('pg').textContent = (i + 1) + ' / ' + slides.length;
    s.querySelectorAll('[data-count]').forEach(countUp);
    if (location.hash !== '#quan-tri') history.replaceState(null, '', '#' + (i + 1));
  }

  // Điện thoại: hiện hiệu ứng khi trang cuộn tới
  let io = null;
  function setupMode() {
    if (io) { io.disconnect(); io = null; }
    if (mob) {
      slides.forEach(s => s.classList.remove('on'));
      io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.isIntersecting && !e.target.classList.contains('on')) {
            e.target.classList.add('on');
            cur = slides.indexOf(e.target);
            e.target.querySelectorAll('[data-count]').forEach(countUp);
          }
        });
      }, { threshold: 0.25 });
      slides.forEach(s => io.observe(s));
    } else {
      go(cur);
    }
  }

  document.getElementById('bPrev').onclick = e => { e.stopPropagation(); go(cur - 1); };
  document.getElementById('bNext').onclick = e => { e.stopPropagation(); go(cur + 1); };
  document.getElementById('bFull').onclick = e => {
    e.stopPropagation();
    try {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    } catch (_) { /* trình duyệt không hỗ trợ */ }
  };
  document.getElementById('bAdmin').onclick = e => { e.stopPropagation(); location.hash = '#quan-tri'; };

  addEventListener('keydown', e => {
    if (admin.classList.contains('on') || mob) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(cur + 1); }
    if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(cur - 1); }
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(slides.length - 1);
    if (e.key === 'f' || e.key === 'F') document.getElementById('bFull').click();
  });
  stage.addEventListener('click', e => {
    if (mob || e.target.closest('button,#rail')) return;
    const r = stage.getBoundingClientRect();
    (e.clientX - r.left) > r.width * 0.3 ? go(cur + 1) : go(cur - 1);
  });
  // Vuốt trên màn cảm ứng ngang
  let sx = null;
  stage.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (mob || sx == null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });

  function countUp(el) {
    const raw = el.dataset.count, m = raw.match(/^([\d.,]+)(.*)$/);
    if (!m) { el.textContent = raw; return; }
    const n = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
    if (isNaN(n)) { el.textContent = raw; return; }
    const t0 = performance.now(), D = 1300, dec = m[1].includes(',');
    (function f(t) {
      const p = Math.min(1, (t - t0) / D), v = n * (1 - Math.pow(1 - p, 3));
      el.textContent = (dec ? v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString('vi-VN')) + m[2];
      if (p < 1) requestAnimationFrame(f); else el.textContent = raw;
    })(t0);
  }

  // ---------- Hệ thống đang vận hành ----------
  const SYS = [
    ['Đào tạo', '#2aa3e0', ['Tuyển sinh đại học', 'Quản lý đào tạo đại học', 'Tuyển sinh sau đại học', 'Quản lý đào tạo sau đại học', 'Tra cứu điểm, chứng chỉ', 'Đăng ký thi tiếng Anh 6 bậc']],
    ['Người học', '#2fbf71', ['Quản lý sinh viên', 'Quản lý sinh viên mới', 'Đăng ký lễ tốt nghiệp', 'Khảo sát trực tuyến']],
    ['Hành chính', '#f39c12', ['Công văn đi, đến', 'Quản lý phòng họp', 'Lịch công tác', 'Kết luận của Ban Giám hiệu', 'Điểm danh cuộc họp']],
    ['Tổ chức – Đảng – Đoàn', '#e5484d', ['Thông tin cán bộ', 'Đánh giá viên chức', 'Quản lý Đảng viên', 'Không gian văn hóa Hồ Chí Minh']],
    ['Tài chính', '#a970ff', ['Quản lý học phí', 'Thu học phí trung tâm', 'Lương, thuế, bảo hiểm', 'Thù lao giảng dạy', 'Giao nhận hồ sơ', 'Kế toán', 'Hóa đơn điện tử']],
    ['Dữ liệu và cơ sở vật chất', '#F5B800', ['Dữ liệu dùng chung, bảo đảm chất lượng', 'Quản lý cây xanh GreenUNI']]
  ];
  const gSys = document.getElementById('gSys');
  SYS.forEach(([n, c, items]) => {
    const d = document.createElement('div');
    d.className = 'grp';
    d.style.setProperty('--c', c);
    const h = document.createElement('h3');
    h.textContent = n;
    const sp = document.createElement('span');
    sp.textContent = items.length;
    h.appendChild(sp);
    d.appendChild(h);
    const ch = document.createElement('div');
    ch.className = 'chips';
    items.forEach(t => { const e = document.createElement('em'); e.textContent = t; ch.appendChild(e); });
    d.appendChild(ch);
    gSys.appendChild(d);
  });

  const SUBS = [['Cổng thông tin, kênh số', 12], ['Đào tạo đại học', 11], ['Sau đại học', 6], ['Công tác sinh viên', 12], ['Học trực tuyến, thư viện', 4], ['Khoa học, đối ngoại', 4], ['Hành chính, tổ chức', 8], ['Tài chính', 7], ['Bảo đảm chất lượng', 2], ['Dịch vụ nền, tích hợp', 16], ['Cơ sở dữ liệu', 30], ['Kho dữ liệu, sao lưu', 4], ['Quản trị dữ liệu, điều hành', 7], ['AI, chatbot', 9], ['Hạ tầng, an toàn thông tin', 4], ['Công nghệ thông minh', 6], ['Tiện ích', 1]];
  const gSubs = document.getElementById('gSubs');
  const lab = document.createElement('em');
  lab.style.cssText = 'border:0;background:none;font-weight:800;color:#F5B800';
  lab.textContent = '143 hạng mục, 17 phân hệ:';
  gSubs.appendChild(lab);
  SUBS.forEach(([n, k]) => {
    const e = document.createElement('em');
    e.textContent = n;
    const b = document.createElement('b');
    b.textContent = k;
    e.appendChild(b);
    gSubs.appendChild(e);
  });

  // ---------- Chỉ số ----------
  const LS_KEY = 'ussh-cds-chiso-v1';
  let BASE = [];   // số trong data/chiso.json
  let ROWS = [];   // số đang hiện

  function load() {
    let local = null;
    try { local = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (_) { local = null; }
    fetch('data/chiso.json', { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(j => { BASE = Array.isArray(j.chiso) ? j.chiso : []; })
      .catch(() => { BASE = []; if (!local) msg('Không đọc được data/chiso.json. Hãy mở trang qua máy chủ web (Live Server, npm start), không mở trực tiếp file.'); })
      .finally(() => { ROWS = Array.isArray(local) ? local : BASE.slice(); render(); });
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(ROWS)); return true; } catch (_) { return false; }
  }

  function cardsFor(list, el) {
    el.innerHTML = '';
    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'empty';
      p.textContent = 'Chưa có chỉ số. Nhập ở trang quản trị (nút ⚙).';
      el.appendChild(p);
      return;
    }
    list.slice(0, 8).forEach((r, k) => {
      const c = document.createElement('div');
      c.className = 'card a d' + Math.min(5, 1 + Math.floor(k / 2));
      const b = document.createElement('b');
      const v = document.createElement('span');
      v.style.cssText = 'display:inline;font-size:inherit;color:inherit;margin:0';
      v.dataset.count = String(r.giatri || '');
      v.textContent = String(r.giatri || '');
      b.appendChild(v);
      if (r.donvi) { const u = document.createElement('small'); u.textContent = String(r.donvi); b.appendChild(u); }
      const p = document.createElement('p');
      p.textContent = String(r.ten || '');
      c.append(b, p);
      if (r.ghichu) { const s = document.createElement('span'); s.textContent = String(r.ghichu); c.appendChild(s); }
      el.appendChild(c);
    });
    el.style.gridTemplateColumns = 'repeat(' + Math.min(4, Math.max(1, list.length)) + ',1fr)';
  }
  const sorted = n => ROWS.filter(r => r.nhom === n).sort((a, b) => (+a.thutu || 0) - (+b.thutu || 0));
  function render() {
    cardsFor(sorted('ketqua'), document.getElementById('gResult'));
    cardsFor(sorted('muctieu'), document.getElementById('gTarget'));
    renderAdmin();
  }

  // ---------- Trang quản trị ----------
  const admin = document.getElementById('admin');
  const aMsg = document.getElementById('aMsg');
  function msg(t) { aMsg.textContent = t; aMsg.classList.toggle('on', !!t); }
  function route() {
    admin.classList.toggle('on', location.hash === '#quan-tri');
    document.body.style.overflow = admin.classList.contains('on') ? 'hidden' : '';
    if (admin.classList.contains('on')) renderAdmin();
  }
  addEventListener('hashchange', route);
  document.getElementById('aBack').onclick = () => { location.hash = '#' + (cur + 1); };

  function rowEl(r, idx) {
    const tr = document.createElement('tr');
    const mk = (cls, key, ph) => {
      const td = document.createElement('td');
      const i = document.createElement('input');
      i.value = r[key] == null ? '' : String(r[key]);
      i.placeholder = ph || '';
      i.dataset.k = key;
      if (cls) td.className = cls;
      td.appendChild(i);
      return td;
    };
    tr.append(mk('w-ord', 'thutu', 'Thứ tự'), mk('w-val', 'giatri', 'Giá trị'), mk('w-unit', 'donvi', 'Đơn vị'), mk('', 'ten', 'Tên chỉ số'), mk('', 'ghichu', 'Nguồn, thời điểm'));
    const td = document.createElement('td');
    const sv = document.createElement('button'); sv.className = 'btn pri'; sv.textContent = 'Lưu';
    const dl = document.createElement('button'); dl.className = 'btn del'; dl.textContent = 'Xóa';
    const st = document.createElement('div'); st.className = 'st';
    td.append(sv, dl, st);
    tr.appendChild(td);
    sv.onclick = () => {
      const body = { nhom: r.nhom };
      tr.querySelectorAll('input').forEach(i => {
        body[i.dataset.k] = i.dataset.k === 'thutu' ? (parseFloat(i.value) || 0) : i.value.trim();
      });
      if (!body.ten || !body.giatri) { st.className = 'st err'; st.textContent = 'Cần có giá trị và tên'; return; }
      if (idx == null) ROWS.push(body); else ROWS[idx] = body;
      st.className = 'st ok';
      st.textContent = save() ? 'Đã lưu' : 'Đã cập nhật (trình duyệt không cho lưu lâu dài)';
      setTimeout(render, 400);
    };
    dl.onclick = () => {
      if (!confirm('Xóa chỉ số “' + (r.ten || '') + '”?')) return;
      if (idx != null) { ROWS.splice(idx, 1); save(); }
      render();
    };
    return tr;
  }
  function renderAdmin() {
    if (!admin.classList.contains('on')) return;
    const tR = document.getElementById('tResult'), tT = document.getElementById('tTarget');
    tR.innerHTML = ''; tT.innerHTML = '';
    ROWS.map((r, i) => [r, i])
      .sort((a, b) => (+a[0].thutu || 0) - (+b[0].thutu || 0))
      .forEach(([r, i]) => (r.nhom === 'muctieu' ? tT : tR).appendChild(rowEl(r, i)));
  }
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const nhom = b.dataset.add;
    const tr = rowEl({ nhom, thutu: ROWS.filter(r => r.nhom === nhom).length + 1, giatri: '', donvi: '', ten: '', ghichu: '' }, null);
    (nhom === 'muctieu' ? document.getElementById('tTarget') : document.getElementById('tResult')).appendChild(tr);
    tr.querySelector('input[data-k="giatri"]').focus();
  });
  document.getElementById('aExport').onclick = () => {
    const blob = new Blob([JSON.stringify({ capnhat: new Date().toISOString().slice(0, 10), chiso: ROWS }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chiso.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  document.getElementById('aImport').onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then(t => {
      const j = JSON.parse(t);
      if (!Array.isArray(j.chiso)) throw new Error('Thiếu mục chiso');
      ROWS = j.chiso; save(); render(); msg('Đã nạp ' + ROWS.length + ' chỉ số từ file.');
    }).catch(() => msg('File không đúng định dạng chiso.json.'));
    e.target.value = '';
  };
  document.getElementById('aReset').onclick = () => {
    if (!confirm('Bỏ các chỉnh sửa trên máy này và quay về số trong data/chiso.json?')) return;
    try { localStorage.removeItem(LS_KEY); } catch (_) { /* bỏ qua */ }
    ROWS = BASE.slice(); render(); msg('Đã quay về số trong file gốc.');
  };

  // ---------- Khởi động ----------
  addEventListener('resize', fit);
  mob = isMobile();
  document.body.classList.toggle('mob', mob);
  fit();
  const h = parseInt((location.hash || '').slice(1), 10);
  if (!isNaN(h)) cur = h - 1;
  setupMode();
  route();
  load();
  window.__go = go;
})();
