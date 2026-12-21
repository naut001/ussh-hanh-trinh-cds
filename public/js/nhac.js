/* Nhạc nền cho trang chiếu.
 *   nguon 'tao': nhạc dịu do trình duyệt tự tạo (Web Audio): vòng hợp âm pad ấm, tiếng chuông nhẹ, có vang.
 *                Không cần tệp, không lo bản quyền.
 *   nguon 'tep': tệp nhạc tải lên Supabase (bucket "nhac") hoặc đặt trong assets/audio/.
 * Trình duyệt chặn tự phát nhạc khi chưa có thao tác: nếu "tudong" bật, nhạc bắt đầu ở lần bấm / chạm / gõ phím đầu tiên.
 * window.CDS_NHAC = { caiDat(cfg), dao(), bat(), tat(), dangPhat() }
 */
(function () {
  'use strict';
  const SB = window.CDS_SB && window.CDS_SB.bat ? window.CDS_SB : null;
  let cfg = { bat: false }, phat = false, nghe = [];

  function urlAnToan(u) {
    u = String(u || '');
    if (/^assets\/audio\/[\w\-.]+\.(mp3|m4a|ogg)$/i.test(u)) return u;
    if (SB && SB.nhacPublic && u.startsWith(SB.nhacPublic) && /^[\w\-.%]+\.(mp3|m4a|ogg)$/i.test(u.slice(SB.nhacPublic.length))) return u;
    return '';
  }
  const amLuong = () => Math.max(0, Math.min(100, Number(cfg.amluong == null ? 40 : cfg.amluong))) / 100;

  // ---------------------------------------------------------------- tệp nhạc
  let audio = null, mo = 0;
  function moDan(dich, ms, xong) {
    cancelAnimationFrame(mo);
    const tu = audio.volume, t0 = performance.now();
    (function f(t) {
      const k = Math.min(1, (t - t0) / ms);
      audio.volume = tu + (dich - tu) * k;
      if (k < 1) mo = requestAnimationFrame(f); else if (xong) xong();
    })(t0);
  }
  function batTep() {
    const u = urlAnToan(cfg.tep);
    if (!u) return false;
    if (!audio || audio.dataset.u !== u) {
      if (audio) audio.pause();
      audio = new Audio(u);
      audio.dataset.u = u;
      audio.loop = true;
      audio.preload = 'auto';
    }
    audio.volume = 0;
    audio.play().then(() => moDan(amLuong(), 1500)).catch(() => { phat = false; capNhatNut(); });
    return true;
  }
  function tatTep() { if (audio) moDan(0, 700, () => audio.pause()); }

  // ---------------------------------------------------------------- nhạc tự tạo
  let ctx = null, tong = null, vang = null, tre = null, hen = 0, keTiep = 0, nhip = 0;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  // Cmaj9 – Am9 – Fmaj9 – G6sus: êm, sáng, không buồn
  const HOP_AM = [
    { goc: 36, not: [48, 52, 55, 59, 62] },
    { goc: 33, not: [45, 48, 52, 55, 59] },
    { goc: 29, not: [41, 45, 48, 52, 55] },
    { goc: 31, not: [43, 47, 50, 52, 57] }
  ];
  const CHUONG = [72, 74, 76, 79, 81, 84];   // ngũ cung C: không bao giờ chỏi với hợp âm
  const O_NHIP = 60 / 66, NHIP_O = 8;        // 66 nhịp/phút, mỗi hợp âm 8 nhịp

  function taoVang(c) {
    const dai = c.sampleRate * 3.2, b = c.createBuffer(2, dai, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < dai; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dai, 2.6); }
    const v = c.createConvolver(); v.buffer = b; return v;
  }
  function khoiTao() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    tong = ctx.createGain(); tong.gain.value = 0;
    const nen = ctx.createDynamicsCompressor();
    tong.connect(nen).connect(ctx.destination);
    vang = taoVang(ctx);
    const uot = ctx.createGain(); uot.gain.value = 0.42;
    vang.connect(uot).connect(tong);
    tre = ctx.createDelay(1); tre.delayTime.value = O_NHIP / 2;
    const hoi = ctx.createGain(); hoi.gain.value = 0.32;
    tre.connect(hoi).connect(tre); tre.connect(vang); tre.connect(tong);
  }
  function noi(nut, kho) { nut.connect(tong); nut.connect(vang); if (kho) nut.connect(tre); }

  function pad(t, m, dai) {
    const g = ctx.createGain(), loc = ctx.createBiquadFilter();
    loc.type = 'lowpass'; loc.frequency.value = 900; loc.Q.value = 0.5;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.032, t + 2.4);
    g.gain.setValueAtTime(0.032, t + dai - 0.2);
    g.gain.linearRampToValueAtTime(0, t + dai + 2.6);
    loc.connect(g); noi(g);
    [-7, 7].forEach(d => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = d;
      o.connect(loc); o.start(t); o.stop(t + dai + 2.8);
    });
  }
  function tram(t, m, dai) {
    const g = ctx.createGain(), o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.8);
    g.gain.setValueAtTime(0.11, t + dai - 0.3); g.gain.linearRampToValueAtTime(0, t + dai + 1.5);
    o.connect(g); noi(g); o.start(t); o.stop(t + dai + 1.6);
  }
  function chuong(t, m) {
    const g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = hz(m);
    o2.type = 'sine'; o2.frequency.value = hz(m) * 2.01;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 2.2);
    o.connect(g); o2.connect(g2).connect(g); noi(g, true);
    o.start(t); o2.start(t); o.stop(t + 2.3); o2.stop(t + 2.3);
  }
  function lapLich() {
    while (keTiep < ctx.currentTime + 2.5) {
      const ha = HOP_AM[Math.floor(nhip / NHIP_O) % HOP_AM.length], vt = nhip % NHIP_O;
      if (vt === 0) {
        const dai = O_NHIP * NHIP_O;
        ha.not.forEach(m => pad(keTiep, m, dai));
        tram(keTiep, ha.goc, dai);
      }
      // Chuông: thưa ở nhịp mạnh, ngẫu nhiên nhẹ ở nhịp khác
      if (vt === 0 || vt === 3 || (vt % 2 === 0 && Math.random() < 0.45) || Math.random() < 0.12) {
        chuong(keTiep + (Math.random() < 0.3 ? O_NHIP / 2 : 0), CHUONG[Math.floor(Math.random() * CHUONG.length)]);
      }
      keTiep += O_NHIP; nhip++;
    }
  }
  function batTao() {
    khoiTao();
    ctx.resume();
    if (!hen) { keTiep = ctx.currentTime + 0.1; nhip = 0; lapLich(); hen = setInterval(lapLich, 400); }
    const t = ctx.currentTime;
    tong.gain.cancelScheduledValues(t); tong.gain.setValueAtTime(tong.gain.value, t);
    tong.gain.linearRampToValueAtTime(0.9 * amLuong(), t + 2);
    return true;
  }
  function tatTao() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tong.gain.cancelScheduledValues(t); tong.gain.setValueAtTime(tong.gain.value, t);
    tong.gain.linearRampToValueAtTime(0, t + 0.8);
    setTimeout(() => { if (!phat) { clearInterval(hen); hen = 0; ctx.suspend(); } }, 900);
  }

  // ---------------------------------------------------------------- điều khiển
  function capNhatNut() {
    document.querySelectorAll('[data-nhac]').forEach(b => {
      b.classList.toggle('act', phat);
      b.setAttribute('aria-pressed', phat ? 'true' : 'false');
      b.title = phat ? 'Tắt nhạc nền (M)' : 'Bật nhạc nền (M)';
    });
  }
  function bat() {
    if (!cfg.bat) return;
    phat = cfg.nguon === 'tep' ? batTep() : batTao();
    capNhatNut();
  }
  function tat() {
    phat = false;
    tatTep(); tatTao();
    capNhatNut();
  }
  function choThaoTacDau() {
    nghe.forEach(([ev, f]) => removeEventListener(ev, f, true)); nghe = [];
    if (!cfg.bat || !cfg.tudong) return;
    const f = () => { nghe.forEach(([ev, g]) => removeEventListener(ev, g, true)); nghe = []; if (!phat) bat(); };
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => { addEventListener(ev, f, true); nghe.push([ev, f]); });
  }
  function caiDat(c) {
    const cu = cfg;
    cfg = Object.assign({ bat: false, nguon: 'tao', tep: '', amluong: 40, tudong: false }, c || {});
    if (!cfg.bat) { if (phat) tat(); choThaoTacDau(); return; }
    if (phat && (cu.nguon !== cfg.nguon || cu.tep !== cfg.tep)) { tat(); bat(); }
    else if (phat) { if (cfg.nguon === 'tep' && audio) audio.volume = amLuong(); else if (ctx) tong.gain.value = 0.9 * amLuong(); }
    choThaoTacDau();
  }
  window.CDS_NHAC = { caiDat, bat, tat, dao: () => (phat ? tat() : bat()), dangPhat: () => phat, urlAnToan };
})();
