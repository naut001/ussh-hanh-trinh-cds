/* Tạo (hoặc đặt lại) tài khoản quản trị cao nhất.
 *   npm run tao-admin
 *   node tools/tao-admin.js minhtuan
 * Mật khẩu được gõ ẩn, không hiện trên màn hình và không lưu ở dạng gốc.
 */
'use strict';
const readline = require('readline');
const auth = require('../lib/auth');

// Khi nhập qua ống dẫn (không phải bàn phím), đọc sẵn mọi dòng
let piped = null;
async function nextLine(q) {
  if (piped === null) {
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    piped = Buffer.concat(chunks).toString('utf8').split(/\r?\n/);
  }
  process.stdout.write(q + '\n');
  return (piped.shift() || '').trim();
}
function ask(q) {
  if (!process.stdin.isTTY) return nextLine(q);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(r => rl.question(q, a => { rl.close(); r(a.trim()); }));
}
function askHidden(q) {
  return new Promise(resolve => {
    const stdin = process.stdin;
    if (!stdin.isTTY) { nextLine(q).then(resolve); return; }
    process.stdout.write(q);
    let s = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const on = ch => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); process.stdout.write('\n'); resolve(s); }
      else if (ch === '\u0003') { process.stdout.write('\n'); process.exit(1); }
      else if (ch === '\u007f' || ch === '\b') { if (s) { s = s.slice(0, -1); process.stdout.write('\b \b'); } }
      else { s += ch; process.stdout.write('*'.repeat([...ch].length)); }
    };
    stdin.on('data', on);
  });
}

(async () => {
  console.log('Tạo tài khoản QUẢN TRỊ CAO NHẤT cho trang Hành trình chuyển đổi số\n');
  let name = (process.argv[2] || await ask('Tên đăng nhập: ')).toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(name)) { console.error('Tên đăng nhập 3–40 ký tự: chữ không dấu, số, dấu chấm, gạch.'); process.exit(1); }
  const existing = auth.findUser(name);
  const hoten = existing ? existing.hoten : await ask('Họ tên: ');
  const pw = await askHidden('Mật khẩu: ');
  const err = auth.passwordProblem(pw, name);
  if (err) { console.error(err); process.exit(1); }
  if (await askHidden('Nhập lại mật khẩu: ') !== pw) { console.error('Hai lần nhập không khớp.'); process.exit(1); }
  if (existing) {
    auth.updateUser(name, { vaitro: 'quantri', khoa: false });
    await auth.setPassword(name, pw, false);
    console.log('\nĐã đặt lại mật khẩu và quyền quản trị cao nhất cho "' + name + '".');
  } else {
    await auth.createUser({ tendangnhap: name, hoten, vaitro: 'quantri', matkhau: pw, doimk: false });
    console.log('\nĐã tạo tài khoản quản trị cao nhất "' + name + '".');
  }
  console.log('Đăng nhập tại /quantri.html');
})();
