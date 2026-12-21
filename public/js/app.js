/* Hành trình chuyển đổi số USSH: trang trình chiếu dựng hoàn toàn từ cấu hình.
 *
 * Nguồn dữ liệu: chỉ Supabase (bảng noidung), cấu hình trong js/cauhinh.js.
 * Chế độ đặc biệt:
 *   ?xemtruoc=1   khung xem trước trong trang quản trị (nhận dữ liệu qua postMessage)
 *   ?nguoinoi=1   cửa sổ người trình bày (ghi chú, giờ, trang sau), đồng bộ qua BroadcastChannel
 * Phím: ← → chuyển trang · F toàn màn hình · A tự chạy · N ghi chú người nói · M nhạc nền · Home/End
 */
(function () {
  'use strict';

  const Q = new URLSearchParams(location.search);
  const PREVIEW = Q.get('xemtruoc') === '1';
  const PRESENTER = Q.get('nguoinoi') === '1';
  const stage = document.getElementById('stage');
  const box = document.getElementById('slides');
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('ussh-cds') : null;

  let D = null;          // toàn bộ cấu hình
  let C = {};            // cài đặt chung
  let slides = [];       // phần tử <section> đang hiện
  let cfgs = [];         // cấu hình tương ứng
  let cur = 0, mob = false, io = null;

  // ---------------------------------------------------------------- tiện ích
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  };
  // "Những con số của *5 năm*" → phần trong dấu * được tô màu nhấn
  function rich(tag, cls, text) {
    const e = el(tag, cls);
    String(text || '').split('*').forEach((part, i) => {
      if (!part) return;
      if (i % 2) e.appendChild(el('em', null, part)); else e.appendChild(document.createTextNode(part));
    });
    return e;
  }
  const lines = (tag, cls, text) => {
    const e = el(tag, cls);
    String(text || '').split('\n').forEach((l, i) => { if (i) e.appendChild(document.createElement('br')); e.appendChild(document.createTextNode(l)); });
    return e;
  };
  const SB = window.CDS_SB && window.CDS_SB.bat ? window.CDS_SB : null;
  const safeImg = u => {
    u = String(u || '');
    if (/^assets\/img\/[\w\-.]+\.(jpe?g|png|webp)$/i.test(u)) return u;
    // Ảnh trong Supabase Storage: chỉ nhận đúng thư mục ảnh công khai của dự án đã cấu hình.
    if (SB && u.startsWith(SB.anhPublic) && /^[\w\-.%]+\.(jpe?g|png|webp)$/i.test(u.slice(SB.anhPublic.length))) return u;
    return '';
  };
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d;
  const rgba = (h, a) => {
    const n = parseInt(h.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  const delay = k => ' a d' + Math.max(1, Math.min(5, k));

  // ---------------------------------------------------------------- nền
  function background(s, n) {
    n = n || {};
    const navy = hex(C.maunen, '#04223f');
    const a = Math.max(0, Math.min(100, Number(n.dotoi == null ? 85 : n.dotoi))) / 100;
    const shade = el('div', 'shade');
    if (n.kieu === 'anh' && safeImg(n.anh)) {
      const bg = el('div', 'bgph' + (n.chuyendong === false ? ' tinh' : ''));
      bg.style.backgroundImage = 'url("' + safeImg(n.anh) + '")';
      bg.style.backgroundPosition = { tren: 'center top', duoi: 'center bottom' }[n.vitri] || 'center';
      s.appendChild(bg);
      shade.style.background = 'linear-gradient(90deg,' + rgba(navy, a) + ' 0%,' + rgba(navy, a * 0.88) + ' 45%,' + rgba(navy, a * 0.4) + ' 100%)';
    } else if (n.kieu === 'mau') {
      shade.style.background = hex(n.mau1, navy);
    } else {
      shade.style.background = 'radial-gradient(1200px 700px at 80% 10%,' + hex(n.mau1, '#0b5c93') + ' 0%,' + navy + ' 55%,' + hex(n.mau2, '#021a33') + ' 100%)';
    }
    s.appendChild(shade);
  }

  // ---------------------------------------------------------------- các kiểu trang
  const R = {};

  R.bia = (t, pad) => {
    if (t.hienlogo !== false) { const lg = el('img', 'logo a'); lg.src = 'assets/img/logo.png'; lg.alt = 'USSH'; pad.appendChild(lg); }
    const k = el('div', 'cover-gap'); k.style.marginTop = '110px';
    if (t.sukien) k.appendChild(el('span', 'kick' + delay(1), t.sukien));
    pad.appendChild(k);
    const h = el('h1', delay(2).trim());
    h.appendChild(document.createTextNode(t.tieude1 || ''));
    if (t.tieude2) { h.appendChild(document.createElement('br')); h.appendChild(el('em', null, t.tieude2)); }
    pad.append(h, lines('p', 'lead' + delay(3), t.phude));
  };

  R.nam = (t, pad) => {
    pad.className = 'pad yr ' + (t.bocuc || 'trai');
    const left = el('div');
    const big = el('div', 'bigyear a', t.nam);
    big.appendChild(el('small', null, t.nhan));
    left.append(big, el('p', 'theme' + delay(1), t.tieude));
    if (t.sohangmuc) {
      const c = el('div', 'count' + delay(2));
      c.append(el('b', null, t.sohangmuc), el('span', null, t.nhansohangmuc || 'hạng mục triển khai'));
      left.appendChild(c);
    }
    const ul = el('ul', 'ms' + ((t.cacmoc || []).length > 2 && t.bocuc === 'giua' ? ' cot2' : ''));
    (t.cacmoc || []).forEach((m, k) => {
      const li = el('li', delay(k + 2).trim());
      if (m.nhan) li.appendChild(el('i', null, m.nhan));
      li.appendChild(document.createTextNode(String(m.noidung || '')));
      ul.appendChild(li);
    });
    pad.append(left, ul);
  };

  function head(t, pad) {
    if (t.nhan) pad.appendChild(el('span', 'kick a', t.nhan));
    if (t.tieude) pad.appendChild(rich('h2', 'a d1', t.tieude));
  }
  function nguon(pad, chiTiet) {
    const f = el('div', 'nguon a d4');
    f.append(
      el('span', null, chiTiet || 'Nguồn: Đề án Chuyển đổi số 2021–2025 & 2026–2030'),
      el('span', null, '© Trường ĐH KHXH&NV, ĐHQG-HCM')
    );
    pad.appendChild(f);
  }

  R.chiso = (t, pad) => {
    head(t, pad);
    const g = el('div', 'grid');
    const list = (D.chiso || []).filter(r => r.nhom === t.nhom).sort((a, b) => (+a.thutu || 0) - (+b.thutu || 0)).slice(0, t.toida || 8);
    if (!list.length) g.appendChild(el('p', 'empty', 'Chưa có chỉ số. Nhập ở trang quản trị (nút ⚙).'));
    list.forEach((r, k) => {
      const c = el('div', 'card' + delay(1 + Math.floor(k / 2)));
      const b = el('b');
      const v = el('span', null, r.giatri);
      v.style.cssText = 'display:inline;font-size:inherit;color:inherit;margin:0';
      v.dataset.count = String(r.giatri || '');
      b.appendChild(v);
      if (r.donvi) b.appendChild(el('small', null, r.donvi));
      c.append(b, el('p', null, r.ten));
      if (r.ghichu) c.appendChild(el('span', null, r.ghichu));
      g.appendChild(c);
    });
    g.style.setProperty('--cot', Math.min(4, Math.max(1, list.length))); // CSS quyết định, điện thoại tự xếp lại
    pad.appendChild(g);
    if (t.hienphanhe) {
      // Đề án CĐS 2026–2030 (QĐ 1094 ngày 03/06/2026, mục 1.3.4): 144 hạng mục HTTT (HTTT-001..144), 4 lớp kiến trúc, 23 nhóm
      const SUBS = [
        ['Cổng thông tin, trải nghiệm số', 15], ['Đào tạo đại học', 8], ['Đào tạo sau đại học', 7],
        ['Sinh viên – học viên', 10], ['Phòng, ban chức năng', 11], ['Hành chính – văn phòng', 3],
        ['Tổ chức – cán bộ', 3], ['Kế hoạch – tài chính', 6], ['Phục vụ VC/NLĐ, người học', 13],
        ['Điều hành, AI, hệ sinh thái số', 9], ['Nền tảng tích hợp dữ liệu', 1], ['Định danh, xác thực, phân quyền', 4],
        ['Dịch vụ giao dịch, truyền thông', 6], ['Quản trị, vận hành dịch vụ CNTT', 4], ['CSDL đào tạo, người học', 19],
        ['CSDL tổ chức – hành chính', 2], ['CSDL nghiên cứu, thư viện', 3], ['CSDL sức khỏe, phúc lợi', 2],
        ['Dữ liệu dùng chung, quản trị DL', 9], ['Dữ liệu sao lưu, phục hồi', 4], ['Giám sát vận hành', 1],
        ['An toàn, an ninh mạng', 2], ['Tính toán và lưu trữ', 2]
      ];
      const s = el('div', 'subs a d4');
      const lab = el('em', null, '144 hạng mục · 4 lớp kiến trúc · 23 nhóm:');
      lab.style.cssText = 'border:0;background:none;font-weight:800;color:var(--gold)';
      s.appendChild(lab);
      SUBS.forEach(([n, k]) => { const e = el('em', null, n); e.appendChild(el('b', null, k)); s.appendChild(e); });
      pad.appendChild(s);
    }
    nguon(pad, t.nhom === 'muctieu'
      ? 'Nguồn: Quyết định 1094/QĐ-XHNV-TCCB-PC (03/06/2026) · Đề án CĐS 2026–2030'
      : 'Nguồn: Tổ CNTT&DL, Đề án CĐS 2021–2025 & Khảo sát Đề án 2026–2030');
  };

  R.hethong = (t, pad) => {
    head(t, pad);
    const g = el('div', 'sys a d2');
    (t.nhomht || []).forEach(n => {
      const d = el('div', 'grp');
      d.style.setProperty('--c', hex(n.mau, '#F5B800'));
      const h = el('h3', null, n.ten);
      h.appendChild(el('span', null, (n.ds || []).length));
      const ch = el('div', 'chips');
      (n.ds || []).forEach(x => ch.appendChild(el('em', null, x)));
      d.append(h, ch);
      g.appendChild(d);
    });
    pad.appendChild(g);
    if (t.chuthich) pad.appendChild(el('p', 'note a d3', t.chuthich));
    nguon(pad, 'Nguồn: Tổng hợp danh mục hệ thống vận hành · Tổ CNTT&DL');
  };

  R.sukien = (t, pad) => {
    head(t, pad);
    const g = el('div', 'ev');
    (t.ds || []).forEach((x, k) => {
      const c = el('div', 'evc' + delay(1 + Math.floor(k / 2)));
      if (x.thoigian) c.appendChild(el('div', 'tg', x.thoigian));
      c.appendChild(el('div', 'td', x.ten));
      if (x.donvi) c.appendChild(el('div', 'dv', x.donvi));
      g.appendChild(c);
    });
    pad.appendChild(g);
    nguon(pad, 'Nguồn: Cổng thông tin điện tử hcmussh.edu.vn');
  };

  R.kehoach = (t, pad) => {
    head(t, pad);
    if (t.mota) { const p = el('p', 'lead a d2', t.mota); p.style.marginTop = '12px'; pad.appendChild(p); }
    const g = el('div', 'plan');
    (t.cot || []).forEach((p, k) => {
      const c = el('div', 'pc' + delay(k + 2) + (k === 0 ? ' first' : ''));
      c.append(el('div', 'n', p.nam), el('div', 't', p.uutien), el('div', 'h', p.ten));
      const ul = el('ul');
      (p.muc || []).forEach(m => ul.appendChild(el('li', null, m)));
      c.appendChild(ul);
      g.appendChild(c);
    });
    g.style.setProperty('--cot', Math.max(1, Math.min(5, (t.cot || []).length)));
    pad.appendChild(g);
    nguon(pad, 'Nguồn: Quyết định 1094/QĐ-XHNV-TCCB-PC (03/06/2026) · Lộ trình Đề án CĐS 2026–2030');
  };

  R.truocsau = (t, pad) => {
    head(t, pad);
    const g = el('div', 'ba');
    const hd = el('div', 'r hd');
    hd.append(el('div', null, 'Công việc'), el('div', null, 'Trước đây'), el('div'), el('div', null, 'Hiện nay'));
    g.appendChild(hd);
    (t.dong || []).forEach((r, k) => {
      const row = el('div', 'r' + delay(k + 2));
      row.append(el('div', 'v', r.viec), el('div', 't', r.truoc), el('div', 'ar', '→'), el('div', 's', r.sau));
      g.appendChild(row);
    });
    pad.appendChild(g);
    nguon(pad, 'Nguồn: Tổ CNTT&DL · Tổng hợp chuyển đổi quy trình');
  };

  R.tiengnoi = (t, pad) => {
    head(t, pad);
    const g = el('div', 'qs');
    (t.trich || []).forEach((q, k) => {
      const c = el('div', 'q' + delay(k + 2));
      c.append(el('p', null, q.noidung), el('span', null, q.nguoi ? '— ' + q.nguoi : ''));
      g.appendChild(c);
    });
    g.style.setProperty('--cot', Math.min(2, Math.max(1, (t.trich || []).length)));
    pad.appendChild(g);
  };

  R.camon = (t, pad) => {
    head(t, pad);
    const ul = el('ul', 'ty');
    (t.ds || []).forEach((x, k) => ul.appendChild(el('li', delay(k + 2).trim(), x)));
    pad.appendChild(ul);
  };

  R.ket = (t, pad, s) => {
    const lg = el('img', 'logo a'); lg.src = 'assets/img/logo.png'; lg.alt = 'USSH';
    const h = el('h1', 'a d1 cover-gap');
    h.style.marginTop = '120px';
    h.appendChild(document.createTextNode(t.tieude1 || ''));
    if (t.tieude2) { h.appendChild(document.createElement('br')); h.appendChild(el('em', null, t.tieude2)); }
    pad.append(lg, h, lines('p', 'lead a d2', t.phude));
    if (t.hienlogo70 !== false) { const y = el('img', 'y70 a d3'); y.src = 'assets/img/y70.png'; y.alt = '70 năm'; pad.appendChild(y); }
    if (t.hienqr !== false && C.qr && C.qr.bat) pad.appendChild(qrBox());
  };

  // Thư viện QR (56 KB) chỉ tải khi thật sự có mã QR cần hiện
  let qrTai = null;
  const taiQr = () => qrTai || (qrTai = new Promise((ok, loi) => {
    if (window.qrcode) return ok();
    const sc = document.createElement('script');
    sc.src = 'vendor/qrcode.js'; sc.onload = ok; sc.onerror = loi;
    document.head.appendChild(sc);
  }));
  function qrBox() {
    const b = el('div', 'qrbox a d4');
    let url = String(C.qr.url || '').trim();
    if (!/^https?:\/\//i.test(url)) url = location.origin + location.pathname.replace(/(index|quantri)\.html$/, '');
    const img = el('img');
    img.alt = 'Mã QR: ' + url;
    img.width = img.height = 198;
    b.appendChild(img);
    taiQr().then(() => {
      const q = qrcode(0, 'M');
      q.addData(url);
      q.make();
      img.src = q.createDataURL(6, 0);
    }).catch(() => img.replaceWith(el('p', null, url)));
    if (C.qr.chuthich) b.appendChild(el('p', null, C.qr.chuthich));
    return b;
  }

  // ---------------------------------------------------------------- dựng cả bộ
  function applySettings() {
    const r = document.documentElement.style;
    r.setProperty('--gold', hex(C.maunhan, '#F5B800'));
    r.setProperty('--blue', hex(C.mauchinh, '#00689D'));
    r.setProperty('--navy', hex(C.maunen, '#04223f'));
    stage.style.background = hex(C.maunen, '#04223f');
    if (C.tieudetab && !PREVIEW) document.title = C.tieudetab;
    document.body.classList.toggle('noanim', C.hieuung === false);
    document.getElementById('pg').classList.toggle('an', C.sotrang === false);
    document.getElementById('bAdmin').hidden = C.nutquantri === false || PREVIEW;
    document.getElementById('bPlay').hidden = !(C.tuchay && C.tuchay.bat);
    document.getElementById('bNotes').hidden = !(C.ghichu && C.ghichu.bat);
    const nhac = C.nhac || {};
    document.getElementById('bMusic').hidden = !nhac.bat || PREVIEW;
    if (window.CDS_NHAC && !PREVIEW) window.CDS_NHAC.caiDat(nhac);
  }

  function build(data, keepIndex) {
    D = data || {};
    C = D.caidat || {};
    applySettings();
    box.innerHTML = '';
    cfgs = (D.trang || []).filter(t => t.bat !== false && R[t.kieu]);
    slides = cfgs.map((t, i) => {
      const s = el('section', 'slide');
      s.dataset.y = String(t.moc || '');
      s.dataset.i = i;
      background(s, t.nen);
      const pad = el('div', 'pad');
      s.appendChild(pad);
      try { R[t.kieu](t, pad, s); } catch (e) { pad.appendChild(el('p', 'empty', 'Lỗi dựng trang: ' + e.message)); }
      box.appendChild(s);
      return s;
    });
    buildRail();
    cur = keepIndex != null ? Math.max(0, Math.min(slides.length - 1, keepIndex)) : cur;
    setupMode();
  }

  // ---------------------------------------------------------------- thanh năm
  const ryrs = document.getElementById('ryrs');
  const rfill = document.getElementById('rfill');
  let years = [];
  function buildRail() {
    const tn = C.thanhnam || {};
    const rail = document.getElementById('rail');
    rail.classList.toggle('an', tn.bat === false);
    ryrs.innerHTML = '';
    const tu = Number(tn.tu) || 2020, den = Number(tn.den) || 2030, now = Number(tn.hientai) || 2025;
    years = [];
    for (let y = tu; y <= den && years.length < 30; y++) years.push(String(y));
    years.forEach(y => {
      const d = el('div', 'y' + (+y > now ? ' fut' : ''), y);
      d.onclick = e => { e.stopPropagation(); const i = cfgs.findIndex(t => String(t.moc) === y); if (i >= 0) go(i); };
      ryrs.appendChild(d);
    });
  }

  // ---------------------------------------------------------------- bố cục, điều hướng
  const isMobile = () => !PREVIEW && (innerWidth < 1000 || innerHeight > innerWidth * 1.05);
  const cuaSo = () => innerWidth + 'x' + innerHeight + '@' + (devicePixelRatio || 1);
  let daCanh = '';
  function fit() {
    daCanh = cuaSo();
    const was = mob;
    mob = isMobile();
    document.body.classList.toggle('mob', mob);
    const st = stage.style;
    if (mob) {
      st.transform = 'none'; st.left = st.top = st.transformOrigin = '';
    } else {
      // Khung trang đặt đúng điểm ảnh nguyên (rộng chia hết 16 → cao 9/16 cũng nguyên),
      // để viền trang không nhấp nháy khi ảnh nền chuyển động.
      const r = devicePixelRatio || 1;
      const w = Math.max(16, Math.floor(Math.min(innerWidth / 1600, innerHeight / 900) * 1600 * r / 16) * 16) / r;
      const k = w / 1600;
      // Độ lệch để trong transform (số thực), vì left/top bị làm tròn theo 1/64 px.
      const x = Math.round((innerWidth - w) / 2 * r) / r, y = Math.round((innerHeight - 900 * k) / 2 * r) / r;
      st.transformOrigin = '0 0';
      st.left = st.top = '0px';
      st.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
    }
    if (was !== mob && slides.length) setupMode();
  }
  function restart(s) {
    s.querySelectorAll('.a').forEach(x => { x.style.animation = 'none'; void x.offsetHeight; x.style.animation = ''; });
  }
  function go(i) {
    if (!slides.length) return;
    i = Math.max(0, Math.min(slides.length - 1, i));
    cur = i;
    const s = slides[i];
    if (mob) { s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    slides.forEach((x, k) => x.classList.toggle('on', k === i));
    restart(s);
    const idx = years.indexOf(s.dataset.y);
    document.getElementById('rail').style.opacity = s.dataset.y ? 1 : 0;
    [...ryrs.children].forEach((d, k) => { d.classList.toggle('cur', k === idx); d.classList.toggle('done', idx >= 0 && k < idx); });
    rfill.style.width = idx < 0 ? '0' : (idx / Math.max(1, years.length - 1) * 100) + '%';
    soTrang();
    s.querySelectorAll('[data-count]').forEach(countUp);
    if (!PREVIEW) history.replaceState(null, '', location.search + '#' + (i + 1));
    if (!t0) t0 = Date.now();
    updateNotes();
    if (playing) schedule();
  }
  function soTrang() {
    const t = (cur + 1) + ' / ' + slides.length;
    document.getElementById('pg').textContent = t;
    document.getElementById('pgm').textContent = t;
  }
  function setupMode() {
    if (io) { io.disconnect(); io = null; }
    if (mob) {
      slides.forEach(s => s.classList.remove('on'));
      io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting && !e.target.classList.contains('on')) {
          e.target.classList.add('on');
          e.target.querySelectorAll('[data-count]').forEach(countUp);
        }
      }), { threshold: 0.25 });
      slides.forEach(s => io.observe(s));
      soTrang();
    } else {
      go(cur);
    }
  }
  function countUp(x) {
    const raw = x.dataset.count, m = raw.match(/^([\d.,]+)(.*)$/);
    if (!m || C.hieuung === false) { x.textContent = raw; return; }
    const n = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
    if (isNaN(n)) { x.textContent = raw; return; }
    const st = performance.now(), dur = 1300, dec = m[1].includes(',');
    (function f(t) {
      const p = Math.min(1, (t - st) / dur), v = n * (1 - Math.pow(1 - p, 3));
      x.textContent = (dec ? v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString('vi-VN')) + m[2];
      if (p < 1) requestAnimationFrame(f); else x.textContent = raw;
    })(st);
  }

  // ---------------------------------------------------------------- tự chạy
  let playing = false, timer = null;
  const autobar = document.getElementById('autobar');
  function schedule() {
    clearTimeout(timer);
    const sec = Math.max(3, Math.min(120, Number(cfgs[cur] && cfgs[cur].giay) || Number(C.tuchay && C.tuchay.giay) || 10));
    const bar = autobar.firstElementChild;
    bar.style.transition = 'none'; bar.style.width = '0';
    void bar.offsetWidth;
    bar.style.transition = 'width ' + sec + 's linear'; bar.style.width = '100%';
    timer = setTimeout(() => {
      if (cur < slides.length - 1) go(cur + 1);
      else if (C.tuchay && C.tuchay.lap !== false) go(0);
      else setPlay(false);
    }, sec * 1000);
  }
  function setPlay(on) {
    if (!(C.tuchay && C.tuchay.bat) || mob) on = false;
    playing = on;
    document.getElementById('bPlay').classList.toggle('act', on);
    document.getElementById('bPlay').textContent = on ? '❚❚' : '▶';
    autobar.classList.toggle('on', on);
    if (on) schedule(); else clearTimeout(timer);
  }

  // ---------------------------------------------------------------- ghi chú người nói
  let t0 = 0;
  const notes = document.getElementById('notes');
  const fmt = ms => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  function state() {
    const t = cfgs[cur] || {}, n = cfgs[cur + 1];
    return { kieu: 'trangthai', i: cur, tong: slides.length, ten: t.ten || '', ghichu: t.ghichu || '', sau: n ? (n.ten || '') : '(hết)', t0 };
  }
  function showState(st) {
    document.getElementById('nText').textContent = (st.ten ? '[' + (st.i + 1) + '/' + st.tong + '] ' + st.ten + '\n' : '') + (st.ghichu || '(Trang này chưa có ghi chú)');
    document.getElementById('nNext').textContent = st.sau;
    t0 = st.t0 || t0;
  }
  function updateNotes() {
    if (PREVIEW) return;
    const st = state();
    showState(st);
    if (chan) chan.postMessage(st);
  }
  setInterval(() => { document.getElementById('nTimer').textContent = t0 ? fmt(Date.now() - t0) : '00:00'; }, 500);
  function toggleNotes(v) {
    if (!(C.ghichu && C.ghichu.bat)) v = false;
    notes.hidden = !(v == null ? notes.hidden : v);
    document.getElementById('bNotes').classList.toggle('act', !notes.hidden);
  }
  document.getElementById('nClose').onclick = () => toggleNotes(false);
  document.getElementById('nPop').onclick = () => {
    window.open(location.pathname + '?nguoinoi=1', 'ussh-nguoinoi', 'width=720,height=520');
    toggleNotes(false);
  };
  if (chan) chan.onmessage = e => {
    const m = e.data || {};
    if (PRESENTER && m.kieu === 'trangthai') showState(m);
    if (!PRESENTER && m.kieu === 'dieukhien') { if (m.d === 'hoi') updateNotes(); else go(cur + (m.d > 0 ? 1 : -1)); }
  };

  // ---------------------------------------------------------------- phím, chuột
  document.getElementById('bPrev').onclick = e => { e.stopPropagation(); go(cur - 1); };
  document.getElementById('bNext').onclick = e => { e.stopPropagation(); go(cur + 1); };
  document.getElementById('bPlay').onclick = e => { e.stopPropagation(); setPlay(!playing); };
  document.getElementById('bNotes').onclick = e => { e.stopPropagation(); toggleNotes(); };
  document.getElementById('bMusic').onclick = e => { e.stopPropagation(); if (window.CDS_NHAC) window.CDS_NHAC.dao(); };
  document.getElementById('bFull').onclick = e => {
    e.stopPropagation();
    try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (_) { /* không hỗ trợ */ }
  };
  addEventListener('keydown', e => {
    if (mob || PREVIEW || e.target.closest('input,textarea')) return;
    const k = e.key;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(cur + 1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(cur - 1); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(slides.length - 1);
    else if (k === 'f' || k === 'F') document.getElementById('bFull').click();
    else if (k === 'a' || k === 'A') setPlay(!playing);
    else if (k === 'n' || k === 'N') toggleNotes();
    else if ((k === 'm' || k === 'M') && window.CDS_NHAC && C.nhac && C.nhac.bat) window.CDS_NHAC.dao();
  });
  stage.addEventListener('click', e => {
    if (mob || PREVIEW || e.target.closest('button,a,#rail')) return;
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
  document.addEventListener('fullscreenchange', fit);
  // Đổi tỉ lệ hiển thị Windows / kéo cửa sổ sang màn hình khác: devicePixelRatio đổi mà có khi không có sự kiện nào.
  setInterval(() => { if (cuaSo() !== daCanh) fit(); }, 500);
  // Điện thoại: trang hiện tại = trang có mép trên vừa qua 40% chiều cao màn hình (trang dài vẫn tính đúng)
  let cuon = 0;
  addEventListener('scroll', () => {
    if (!mob || cuon) return;
    cuon = requestAnimationFrame(() => {
      cuon = 0;
      const y = innerHeight * 0.4;
      let k = 0;
      slides.forEach((s, i) => { if (s.getBoundingClientRect().top <= y) k = i; });
      if (k !== cur) { cur = k; soTrang(); }
    });
  }, { passive: true });

  // ---------------------------------------------------------------- khởi động
  // Dữ liệu chỉ lấy từ Supabase. Không đọc được thì báo rõ lý do trên màn hình.
  async function loadContent() {
    if (!SB) throw new Error((window.CDS_SB && window.CDS_SB.loi) || 'Chưa cấu hình Supabase trong js/cauhinh.js');
    return SB.docNoiDung();
  }
  function showError(err) {
    console.error(err);
    const s = el('section', 'slide on loi');
    const b = el('div', 'loibox');
    b.append(el('h1', '', 'Chưa tải được nội dung'), el('p', '', err && err.message ? err.message : String(err)),
      el('p', 'goiy', 'Kiểm tra kết nối mạng rồi tải lại trang (F5). Nếu dự án Supabase đang tạm dừng, vào supabase.com bấm Restore.'));
    const r = el('button', 'thulai', 'Tải lại');
    r.onclick = () => location.reload();
    b.append(r);
    s.append(b);
    box.replaceChildren(s);
    document.getElementById('nav').hidden = true;
    document.getElementById('rail').hidden = true;
  }

  if (PRESENTER) {
    document.body.classList.add('presenter');
    notes.hidden = false;
    document.getElementById('nPop').textContent = '← Trước';
    document.getElementById('nPop').onclick = () => chan && chan.postMessage({ kieu: 'dieukhien', d: -1 });
    document.getElementById('nClose').textContent = 'Sau →';
    document.getElementById('nClose').onclick = () => chan && chan.postMessage({ kieu: 'dieukhien', d: 1 });
    addEventListener('keydown', e => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) chan && chan.postMessage({ kieu: 'dieukhien', d: 1 });
      if (['ArrowLeft', 'PageUp'].includes(e.key)) chan && chan.postMessage({ kieu: 'dieukhien', d: -1 });
    });
    if (chan) chan.postMessage({ kieu: 'dieukhien', d: 'hoi' });
    return;
  }

  mob = isMobile();
  fit();
  if (PREVIEW) {
    // Trang quản trị gửi dữ liệu chưa lưu để xem trước
    addEventListener('message', e => {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.kieu === 'xemtruoc-hoi') return void parent.postMessage({ kieu: 'xemtruoc-sansang' }, location.origin);
      if (e.data.kieu !== 'xemtruoc') return;
      build(e.data.noidung, e.data.trang);
    });
    parent.postMessage({ kieu: 'xemtruoc-sansang' }, location.origin);
    return;
  }
  // Máy yếu / không tăng tốc đồ họa: đo tốc độ khung hình vài giây đầu; dưới ~30 hình/giây thì cho ảnh nền đứng yên.
  function giamSatMuot() {
    if (mob || document.body.classList.contains('noanim')) return;
    setTimeout(() => {
      const dt = []; let truoc = 0;
      const buoc = () => {
        if (document.visibilityState !== 'visible') return;       // tab ẩn: bỏ đo, không kết luận
        const t = performance.now();                              // mốc của rAF bám nhịp màn hình, không phản ánh độ trễ thật
        if (truoc) dt.push(t - truoc);
        truoc = t;
        if (dt.length < 60) return requestAnimationFrame(buoc);
        const giua = dt.slice().sort((a, b) => a - b)[dt.length >> 1];
        if (giua > 36) document.body.classList.add('bgtinh');
      };
      requestAnimationFrame(buoc);
    }, 2000);
  }
  loadContent().then(d => {
    const h = parseInt((location.hash || '').slice(1), 10);
    cur = isNaN(h) ? 0 : h - 1;
    build(d, cur);
    if (C.tuchay && C.tuchay.bat && C.tuchay.tudong) setPlay(true);
    window.__go = go;
    giamSatMuot();
  }, showError);
})();
