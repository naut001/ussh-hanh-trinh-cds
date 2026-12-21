/* Các lớp bảo vệ dùng chung: header, danh sách IP được phép, giới hạn tần suất. */
'use strict';

const net = require('net');

// ---------------------------------------------------------------- cấu hình từ biến môi trường
const env = (k, d) => (process.env[k] == null || process.env[k] === '' ? d : process.env[k]);
const config = {
  port: Number(env('PORT', 3000)),
  host: env('HOST', '127.0.0.1'),
  trustProxy: env('TRUST_PROXY', '0') === '1',
  cookieSecure: env('COOKIE_SECURE', '0') === '1',
  sessionHours: Math.max(1, Math.min(24, Number(env('SESSION_HOURS', 8)))),
  idleMinutes: Math.max(5, Math.min(480, Number(env('IDLE_MINUTES', 60)))),
  uploadMaxMb: Math.max(1, Math.min(20, Number(env('UPLOAD_MAX_MB', 5)))),
  uploadQuotaMb: Math.max(10, Number(env('UPLOAD_QUOTA_MB', 300))),
  adminAllow: parseList(env('ADMIN_ALLOW', '')),
  viewAllow: parseList(env('VIEW_ALLOW', '')),
  allowRoot: env('ALLOW_ROOT', '0') === '1'
};

function parseList(s) {
  return String(s).split(/[,\s]+/).map(x => x.trim()).filter(Boolean);
}

// ---------------------------------------------------------------- IP
function normalizeIp(ip) {
  ip = String(ip || '').trim();
  if (ip.startsWith('::ffff:') && net.isIPv4(ip.slice(7))) ip = ip.slice(7);
  if (ip === '::1') return '127.0.0.1';
  return ip;
}
function ipv4ToInt(ip) {
  return ip.split('.').reduce((a, b) => (a << 8) + (Number(b) & 255), 0) >>> 0;
}
// Hỗ trợ: 10.0.0.0/8, 192.168.1.15, 127.0.0.1, ::1, địa chỉ IPv6 chính xác
function ipAllowed(ip, list) {
  if (!list.length) return true;
  ip = normalizeIp(ip);
  for (const rule of list) {
    const [base, bitsStr] = rule.split('/');
    const b = normalizeIp(base);
    if (net.isIPv4(ip) && net.isIPv4(b)) {
      const bits = bitsStr == null ? 32 : Number(bitsStr);
      if (!(bits >= 0 && bits <= 32)) continue;
      const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
      if ((ipv4ToInt(ip) & mask) === (ipv4ToInt(b) & mask)) return true;
    } else if (ip === b) {
      return true;
    }
  }
  return false;
}
function clientIp(req) {
  if (config.trustProxy) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    // Lấy địa chỉ gần proxy nhất (phần tử cuối do proxy của mình thêm vào)
    if (xff.length) return normalizeIp(xff[xff.length - 1]);
  }
  return normalizeIp(req.socket.remoteAddress);
}
function isHttps(req) {
  return config.cookieSecure || (config.trustProxy && req.headers['x-forwarded-proto'] === 'https');
}

// ---------------------------------------------------------------- header bảo mật
// Nếu public/js/cauhinh.js khai báo Supabase, cho phép trình duyệt gọi và tải ảnh từ đúng địa chỉ đó.
function supabaseOrigin() {
  try {
    const txt = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'js', 'cauhinh.js'), 'utf8');
    const m = /supabaseUrl\s*:\s*['"](https:\/\/[a-z0-9-]+\.supabase\.(?:co|in)|http:\/\/(?:127\.0\.0\.1|localhost):\d+)\/?['"]/i.exec(txt);
    return m ? m[1] : '';
  } catch (_) { return ''; }
}
const SB = supabaseOrigin();
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:" + (SB ? ' ' + SB : ''),
  "font-src 'self'",
  "connect-src 'self'" + (SB ? ' ' + SB : ''),
  "frame-src 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'"
].join('; ');

function securityHeaders(req) {
  const h = {
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin'
  };
  if (isHttps(req)) h['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  return h;
}

// ---------------------------------------------------------------- giới hạn tần suất
// Cửa sổ trượt đơn giản trong bộ nhớ: key → mảng thời điểm
class RateLimiter {
  constructor(max, windowMs) { this.max = max; this.windowMs = windowMs; this.hits = new Map(); }
  hit(key) {
    const now = Date.now();
    const arr = (this.hits.get(key) || []).filter(t => now - t < this.windowMs);
    arr.push(now);
    this.hits.set(key, arr);
    return arr.length <= this.max;
  }
  prune() {
    const now = Date.now();
    for (const [k, arr] of this.hits) {
      const keep = arr.filter(t => now - t < this.windowMs);
      if (keep.length) this.hits.set(k, keep); else this.hits.delete(k);
    }
  }
}

// Khóa tạm sau nhiều lần đăng nhập sai
class LoginGuard {
  constructor(maxFails, windowMs, lockMs) { this.maxFails = maxFails; this.windowMs = windowMs; this.lockMs = lockMs; this.map = new Map(); }
  locked(key) { const a = this.map.get(key); return !!(a && a.until > Date.now()); }
  fail(key) {
    const now = Date.now();
    const a = this.map.get(key) || { n: 0, first: now, until: 0 };
    if (now - a.first > this.windowMs) { a.n = 0; a.first = now; }
    a.n += 1;
    if (a.n >= this.maxFails) a.until = now + this.lockMs;
    this.map.set(key, a);
  }
  clear(key) { this.map.delete(key); }
  prune() {
    const now = Date.now();
    for (const [k, a] of this.map) if (a.until < now && now - a.first > this.windowMs) this.map.delete(k);
  }
}

module.exports = { config, ipAllowed, clientIp, isHttps, securityHeaders, RateLimiter, LoginGuard, normalizeIp };
