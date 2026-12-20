/* Kiểm tra và làm sạch dữ liệu nội dung gửi lên từ trang quản trị. */
'use strict';

const crypto = require('crypto');

// Kiểm tra dữ liệu gửi lên: chỉ giữ các trường đã biết, cắt độ dài
const bad = msg => Object.assign(new Error(msg), { status: 400 });
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max);
const txt = (v, max) => String(v == null ? '' : v).replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max);
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d; };
const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);
const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
function cleanImg(v) {
  v = str(v, 200);
  return /^(assets\/img|uploads)\/[\w\-.]+\.(jpe?g|png|webp)$/i.test(v) ? v : '';
}
function cleanNen(n) {
  n = n || {};
  return {
    kieu: pick(n.kieu, ['anh', 'mau', 'gradient'], 'gradient'),
    anh: cleanImg(n.anh), mau1: color(n.mau1, '#0b5c93'), mau2: color(n.mau2, '#021a33'),
    dotoi: num(n.dotoi, 0, 100, 85), vitri: pick(n.vitri, ['giua', 'tren', 'duoi'], 'giua'),
    chuyendong: bool(n.chuyendong, true)
  };
}
const KIEU = {
  bia: t => ({ sukien: str(t.sukien, 80), tieude1: str(t.tieude1, 60), tieude2: str(t.tieude2, 60), phude: txt(t.phude, 300), hienlogo: bool(t.hienlogo, true) }),
  nam: t => ({
    nam: str(t.nam, 9), nhan: str(t.nhan, 60), tieude: str(t.tieude, 160), sohangmuc: str(t.sohangmuc, 12),
    nhansohangmuc: str(t.nhansohangmuc, 40), bocuc: pick(t.bocuc, ['trai', 'phai', 'giua'], 'trai'),
    cacmoc: arr(t.cacmoc, 10).map(m => ({ nhan: str(m && m.nhan, 30), noidung: str(m && m.noidung, 220) })).filter(m => m.noidung)
  }),
  chiso: t => ({ nhan: str(t.nhan, 60), tieude: str(t.tieude, 120), nhom: pick(t.nhom, ['ketqua', 'muctieu'], 'ketqua'), toida: num(t.toida, 1, 12, 8), hienphanhe: bool(t.hienphanhe, false) }),
  hethong: t => ({
    nhan: str(t.nhan, 60), tieude: str(t.tieude, 120), chuthich: str(t.chuthich, 200),
    nhomht: arr(t.nhomht, 9).map(n => ({ ten: str(n && n.ten, 50), mau: color(n && n.mau, '#F5B800'), ds: arr(n && n.ds, 15).map(x => str(x, 60)).filter(Boolean) })).filter(n => n.ten)
  }),
  kehoach: t => ({
    nhan: str(t.nhan, 60), tieude: str(t.tieude, 120), mota: str(t.mota, 300),
    cot: arr(t.cot, 6).map(p => ({ nam: str(p && p.nam, 9), uutien: str(p && p.uutien, 40), ten: str(p && p.ten, 60), muc: arr(p && p.muc, 8).map(m => str(m, 120)).filter(Boolean) })).filter(p => p.nam || p.ten)
  }),
  truocsau: t => ({ nhan: str(t.nhan, 60), tieude: str(t.tieude, 120), dong: arr(t.dong, 6).map(r => ({ viec: str(r && r.viec, 70), truoc: str(r && r.truoc, 90), sau: str(r && r.sau, 90) })).filter(r => r.viec) }),
  tiengnoi: t => ({ nhan: str(t.nhan, 60), tieude: str(t.tieude, 120), trich: arr(t.trich, 4).map(q => ({ noidung: str(q && q.noidung, 260), nguoi: str(q && q.nguoi, 60) })).filter(q => q.noidung) }),
  camon: t => ({ nhan: str(t.nhan, 60), tieude: str(t.tieude, 120), ds: arr(t.ds, 12).map(x => str(x, 80)).filter(Boolean) }),
  ket: t => ({ tieude1: str(t.tieude1, 60), tieude2: str(t.tieude2, 60), phude: txt(t.phude, 300), hienlogo70: bool(t.hienlogo70, true), hienqr: bool(t.hienqr, true) })
};
function cleanTrang(list) {
  if (!Array.isArray(list) || list.length > 60) throw bad('Danh sách trang không hợp lệ');
  const seen = new Set();
  return list.filter(t => t && KIEU[t.kieu]).map(t => {
    let id = /^[a-z0-9]{3,16}$/i.test(t.id) && !seen.has(t.id) ? t.id : 't' + crypto.randomBytes(3).toString('hex');
    seen.add(id);
    return Object.assign({
      id, kieu: t.kieu, bat: bool(t.bat, true), ten: str(t.ten, 60), moc: /^\d{4}$/.test(String(t.moc || '')) ? String(t.moc) : '',
      giay: num(t.giay, 0, 120, 0), nen: cleanNen(t.nen), ghichu: txt(t.ghichu, 2000)
    }, KIEU[t.kieu](t));
  });
}
function cleanCaidat(c) {
  c = c || {};
  const tn = c.thanhnam || {}, tc = c.tuchay || {}, qr = c.qr || {}, gc = c.ghichu || {};
  let qurl = str(qr.url, 300);
  if (qurl && !/^https?:\/\//i.test(qurl)) throw bad('Địa chỉ cho mã QR phải bắt đầu bằng http:// hoặc https://');
  const tu = num(tn.tu, 1990, 2100, 2020);
  return {
    tieudetab: str(c.tieudetab, 100), mauchinh: color(c.mauchinh, '#00689D'), maunhan: color(c.maunhan, '#F5B800'), maunen: color(c.maunen, '#04223f'),
    hieuung: bool(c.hieuung, true), sotrang: bool(c.sotrang, true), nutquantri: bool(c.nutquantri, true),
    thanhnam: { bat: bool(tn.bat, true), tu, den: num(tn.den, tu, tu + 25, 2030), hientai: num(tn.hientai, 1990, 2100, 2025) },
    tuchay: { bat: bool(tc.bat, false), tudong: bool(tc.tudong, false), giay: num(tc.giay, 3, 120, 10), lap: bool(tc.lap, true) },
    ghichu: { bat: bool(gc.bat, true) },
    qr: { bat: bool(qr.bat, false), url: qurl, chuthich: str(qr.chuthich, 80) }
  };
}
function cleanChiso(list) {
  if (!Array.isArray(list) || list.length > 60) throw bad('Danh sách chỉ số không hợp lệ');
  return list.map(c => ({
    nhom: c && c.nhom === 'muctieu' ? 'muctieu' : 'ketqua', thutu: Number(c && c.thutu) || 0,
    giatri: str(c && c.giatri, 16), donvi: str(c && c.donvi, 10), ten: str(c && c.ten, 90), ghichu: str(c && c.ghichu, 90)
  })).filter(c => c.giatri && c.ten);
}

module.exports = { cleanTrang, cleanCaidat, cleanChiso, str };
