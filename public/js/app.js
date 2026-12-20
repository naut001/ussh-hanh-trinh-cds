/* Hành trình chuyển đổi số USSH 2020–2030: trang trình chiếu
 * Nội dung (mốc từng năm, kế hoạch, chỉ số) lấy từ máy chủ: GET /api/noidung.
 * Khi mở không có máy chủ (Live Server), đọc thẳng data/noidung.json, chỉ để xem.
 * - Màn ngang từ 1000px: trình chiếu 1600x900 phóng theo màn hình.
 * - Điện thoại, máy tính bảng dọc: các trang xếp dọc để cuộn.
 */
(function () {
  'use strict';

  const stage = document.getElementById('stage');
  const YEARS = ['2020', '2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'];
  let slides = [];
  let cur = 0;
  let mob = false;
  let io = null;

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  };
  // Đường dẫn ảnh chỉ nhận ảnh nội bộ (assets/, uploads/) hoặc https
  const safeImg = u => {
    u = String(u || '');
    return /^(assets|uploads)\/[\w\-./]+\.(jpe?g|png|webp)$/i.test(u) || /^https:\/\//i.test(u) ? u : 'assets/img/campus.jpg';
  };

  // ---------- Nạp nội dung ----------
  async function loadContent() {
    for (const url of ['api/noidung', '../data/noidung.json', 'data/noidung.json']) {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        if (r.ok) return await r.json();
      } catch (_) { /* thử nguồn tiếp theo */ }
    }
    return { namhoc: [], kehoach: [], chiso: [] };
  }

  // ---------- Dựng các trang theo năm ----------
  function renderYears(list) {
    const slot = document.getElementById('yearSlot');
    list.forEach(y => {
      const s = el('section', 'slide');
      s.dataset.y = String(y.nam || '');
      const bg = el('div', 'bgph');
      bg.style.backgroundImage = 'url("' + safeImg(y.anh).replace(/"/g, '') + '")';
      s.append(bg, el('div', 'shade'));
      const pad = el('div', 'pad yr');
      const left = el('div');
      const big = el('div', 'bigyear a', y.nam);
      big.appendChild(el('small', null, y.nhan));
      left.append(big, el('p', 'theme a d1', y.tieude));
      if (y.sohangmuc) {
        const c = el('div', 'count a d2');
        c.append(el('b', null, y.sohangmuc), el('span', null, 'hạng mục triển khai'));
        left.appendChild(c);
      }
      const ul = el('ul', 'ms');
      (y.moc || []).forEach((m, k) => {
        const li = el('li', 'a d' + Math.min(5, k + 2));
        li.appendChild(el('i', null, m.nhan));
        li.appendChild(document.createTextNode(String(m.noidung || '')));
        ul.appendChild(li);
      });
      pad.append(left, ul);
      s.appendChild(pad);
      slot.parentNode.insertBefore(s, slot);
    });
  }

  function renderPlan(list) {
    const g = document.getElementById('gPlan');
    g.innerHTML = '';
    list.forEach((p, k) => {
      const c = el('div', 'pc a d' + Math.min(5, k + 2) + (k === 0 ? ' first' : ''));
      c.append(el('div', 'n', p.nam), el('div', 't', p.uutien), el('div', 'h', p.ten));
      const ul = el('ul');
      (p.muc || []).forEach(m => ul.appendChild(el('li', null, m)));
      c.appendChild(ul);
      g.appendChild(c);
    });
    g.style.gridTemplateColumns = 'repeat(' + Math.max(1, Math.min(5, list.length)) + ',1fr)';
  }

  function cardsFor(list, box) {
    box.innerHTML = '';
    if (!list.length) {
      box.appendChild(el('p', 'empty', 'Chưa có chỉ số. Nhập ở trang quản trị (nút ⚙).'));
      return;
    }
    list.slice(0, 8).forEach((r, k) => {
      const c = el('div', 'card a d' + Math.min(5, 1 + Math.floor(k / 2)));
      const b = el('b');
      const v = el('span', null, r.giatri);
      v.style.cssText = 'display:inline;font-size:inherit;color:inherit;margin:0';
      v.dataset.count = String(r.giatri || '');
      b.appendChild(v);
      if (r.donvi) b.appendChild(el('small', null, r.donvi));
      c.append(b, el('p', null, r.ten));
      if (r.ghichu) c.appendChild(el('span', null, r.ghichu));
      box.appendChild(c);
    });
    box.style.gridTemplateColumns = 'repeat(' + Math.min(4, Math.max(1, list.length)) + ',1fr)';
  }
  function renderChiso(rows) {
    const by = n => rows.filter(r => r.nhom === n).sort((a, b) => (+a.thutu || 0) - (+b.thutu || 0));
    cardsFor(by('ketqua'), document.getElementById('gResult'));
    cardsFor(by('muctieu'), document.getElementById('gTarget'));
  }

  // ---------- Hệ thống đang vận hành, 17 phân hệ (cố định) ----------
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
    const d = el('div', 'grp');
    d.style.setProperty('--c', c);
    const h = el('h3', null, n);
    h.appendChild(el('span', null, items.length));
    const ch = el('div', 'chips');
    items.forEach(t => ch.appendChild(el('em', null, t)));
    d.append(h, ch);
    gSys.appendChild(d);
  });
  const SUBS = [['Cổng thông tin, kênh số', 12], ['Đào tạo đại học', 11], ['Sau đại học', 6], ['Công tác sinh viên', 12], ['Học trực tuyến, thư viện', 4], ['Khoa học, đối ngoại', 4], ['Hành chính, tổ chức', 8], ['Tài chính', 7], ['Bảo đảm chất lượng', 2], ['Dịch vụ nền, tích hợp', 16], ['Cơ sở dữ liệu', 30], ['Kho dữ liệu, sao lưu', 4], ['Quản trị dữ liệu, điều hành', 7], ['AI, chatbot', 9], ['Hạ tầng, an toàn thông tin', 4], ['Công nghệ thông minh', 6], ['Tiện ích', 1]];
  const gSubs = document.getElementById('gSubs');
  const lab = el('em', null, '143 hạng mục, 17 phân hệ:');
  lab.style.cssText = 'border:0;background:none;font-weight:800;color:#F5B800';
  gSubs.appendChild(lab);
  SUBS.forEach(([n, k]) => { const e = el('em', null, n); e.appendChild(el('b', null, k)); gSubs.appendChild(e); });

  // ---------- Bố cục, điều hướng ----------
  const ryrs = document.getElementById('ryrs');
  const rfill = document.getElementById('rfill');
  YEARS.forEach(y => {
    const d = el('div', 'y' + (+y > 2025 ? ' fut' : ''), y);
    d.onclick = () => { const i = slides.findIndex(s => s.dataset.y === y); if (i >= 0) go(i); };
    ryrs.appendChild(d);
  });

  const isMobile = () => innerWidth < 1000 || innerHeight > innerWidth * 1.05;
  function fit() {
    const was = mob;
    mob = isMobile();
    document.body.classList.toggle('mob', mob);
    stage.style.transform = mob ? 'none' : 'translate(-50%,-50%) scale(' + Math.min(innerWidth / 1600, innerHeight / 900) + ')';
    if (was !== mob && slides.length) setupMode();
  }
  function restart(s) {
    s.querySelectorAll('.a,.bgph').forEach(x => { x.style.animation = 'none'; void x.offsetHeight; x.style.animation = ''; });
  }
  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    cur = i;
    const s = slides[i];
    if (mob) { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    slides.forEach((x, k) => x.classList.toggle('on', k === i));
    restart(s);
    const idx = YEARS.indexOf(s.dataset.y);
    document.getElementById('rail').style.opacity = s.dataset.y ? 1 : 0;
    [...ryrs.children].forEach((d, k) => { d.classList.toggle('cur', k === idx); d.classList.toggle('done', idx >= 0 && k < idx); });
    rfill.style.width = idx < 0 ? '0' : (idx / (YEARS.length - 1) * 100) + '%';
    document.getElementById('pg').textContent = (i + 1) + ' / ' + slides.length;
    s.querySelectorAll('[data-count]').forEach(countUp);
    history.replaceState(null, '', '#' + (i + 1));
  }
  function setupMode() {
    if (io) { io.disconnect(); io = null; }
    if (mob) {
      slides.forEach(s => s.classList.remove('on'));
      io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting && !e.target.classList.contains('on')) {
          e.target.classList.add('on');
          cur = slides.indexOf(e.target);
          e.target.querySelectorAll('[data-count]').forEach(countUp);
        }
      }), { threshold: 0.25 });
      slides.forEach(s => io.observe(s));
    } else {
      go(cur);
    }
  }
  function countUp(x) {
    const raw = x.dataset.count, m = raw.match(/^([\d.,]+)(.*)$/);
    if (!m) { x.textContent = raw; return; }
    const n = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
    if (isNaN(n)) { x.textContent = raw; return; }
    const t0 = performance.now(), D = 1300, dec = m[1].includes(',');
    (function f(t) {
      const p = Math.min(1, (t - t0) / D), v = n * (1 - Math.pow(1 - p, 3));
      x.textContent = (dec ? v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString('vi-VN')) + m[2];
      if (p < 1) requestAnimationFrame(f); else x.textContent = raw;
    })(t0);
  }

  document.getElementById('bPrev').onclick = e => { e.stopPropagation(); go(cur - 1); };
  document.getElementById('bNext').onclick = e => { e.stopPropagation(); go(cur + 1); };
  document.getElementById('bFull').onclick = e => {
    e.stopPropagation();
    try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (_) { /* không hỗ trợ */ }
  };
  addEventListener('keydown', e => {
    if (mob) return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(cur + 1); }
    if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(cur - 1); }
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(slides.length - 1);
    if (e.key === 'f' || e.key === 'F') document.getElementById('bFull').click();
  });
  stage.addEventListener('click', e => {
    if (mob || e.target.closest('button,a,#rail')) return;
    const r = stage.getBoundingClientRect();
    (e.clientX - r.left) > r.width * 0.3 ? go(cur + 1) : go(cur - 1);
  });
  let sx = null;
  stage.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (mob || sx == null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });
  addEventListener('resize', fit);

  // ---------- Khởi động ----------
  mob = isMobile();
  fit();
  loadContent().then(d => {
    renderYears(Array.isArray(d.namhoc) ? d.namhoc : []);
    renderPlan(Array.isArray(d.kehoach) ? d.kehoach : []);
    renderChiso(Array.isArray(d.chiso) ? d.chiso : []);
    slides = [...document.querySelectorAll('.slide')];
    const h = parseInt((location.hash || '').slice(1), 10);
    cur = isNaN(h) ? 0 : Math.max(0, Math.min(slides.length - 1, h - 1));
    setupMode();
    window.__go = go;
  });
})();
