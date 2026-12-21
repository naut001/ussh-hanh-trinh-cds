# Hành trình chuyển đổi số USSH 2020–2030

Trang trình chiếu cho Hội nghị viên chức, người lao động của Trường ĐH KHXH&NV, ĐHQG-HCM.

- `index.html`: **trang chiếu**. Chạy trên máy chiếu, laptop và điện thoại.
- `quantri.html`: **trang quản trị**. Sau khi đăng nhập, sửa được từng trang chiếu, chỉ số và cài đặt, có khung xem trước.

---

## 1. Dữ liệu lưu ở đâu

Chọn **một** trong hai cách, bằng file `public/js/cauhinh.js`:

| | **Supabase** (khuyên dùng) | **Máy chủ của Trường** |
|---|---|---|
| Bật bằng | Điền `supabaseUrl`, `supabaseKey` | Để trống |
| Tài khoản | **Một** tài khoản duy nhất, dùng chung mọi máy | Tạo bằng `npm run tao-admin` |
| Nơi lưu | Supabase (bảng `noidung`, ảnh trong Storage) | Thư mục `data/` và `public/uploads/` |
| Chạy trên GitHub Pages | Có, kể cả trang quản trị | Chỉ bản xem |

---

## 2. Cài Supabase (một lần, khoảng 10 phút)

1. **Tạo dự án:** vào [supabase.com](https://supabase.com), bấm **New project**, chọn Region **Singapore**.
2. **Chạy SQL:** mở file `supabase.sql` và sửa email ở dòng `insert into public.quantri` cho đúng email bạn sẽ đăng nhập. Sau đó vào **SQL Editor → New query**, dán cả file và bấm **Run**.
3. **Tắt tự đăng ký:** vào **Authentication → Sign In / Providers**, tắt **Allow new users to sign up**.
4. **Tạo tài khoản duy nhất:** vào **Authentication → Users → Add user**. Nhập đúng email ở bước 2 và mật khẩu (≥ 10 ký tự, có chữ và số), tích **Auto Confirm User**.
5. **Lấy khóa:** vào **Project Settings → API Keys**, chép **Project URL** và **Publishable key**, rồi điền vào `public/js/cauhinh.js`:
   ```js
   window.CDS_CAUHINH = {
     supabaseUrl: 'https://xxxx.supabase.co',
     supabaseKey: 'sb_publishable_...'
   };
   ```
   > ⚠️ Không bao giờ dùng **Secret key / service_role**. Nếu lỡ dán, trang sẽ từ chối chạy.

**Bảo mật:** ai cũng xem được trang chiếu. Chỉ email có trong bảng `quantri` mới sửa được, và chỉ qua hàm `luu_phan` có kiểm tra dữ liệu. Mỗi lần lưu, hệ thống tự giữ 50 bản cũ (bảng `noidung_lichsu`) và ghi nhật ký (bảng `nhatky`).

**Khi cần:**
- **Quên mật khẩu:** vào Supabase, **Authentication → Users**, chọn tài khoản rồi đặt lại.
- **Khôi phục bản cũ:** chạy lệnh SQL sau.
  ```sql
  select id, luc, nguoisua from noidung_lichsu order by id desc;
  update noidung set data = (select data from noidung_lichsu where id = <số>) where id = 1;
  ```
- **Gói miễn phí tự tạm dừng** sau khoảng 1 tuần không có truy cập. Vài ngày trước hội nghị, hãy mở trang một lần.

---

## 3. GitHub Pages

Mỗi lần đẩy code lên nhánh `main`, trang tự đăng lên Pages.

- **Bật lần đầu:** vào **Settings → Pages → Source**, chọn **GitHub Actions**.
- **Repo riêng tư** cần gói GitHub trả phí mới dùng được Pages.
- **Trang Pages công khai** với ai có đường link.

---

## 4. Chạy trên máy

Cần **Node.js 18+**, không phải cài thêm thư viện. Trong VS Code bấm **F5**.

```bash
npm start                  # http://127.0.0.1:3000
npm test                   # 72 kiểm thử bảo mật
npm run tao-admin          # chỉ khi KHÔNG dùng Supabase: tạo tài khoản quản trị
npm run gia-lap-supabase   # Supabase giả lập để thử khi chưa có dự án thật
```

---

## 5. Máy chủ của Trường (khi không dùng Supabase)

Mô hình: người dùng → HTTPS (nginx hoặc IIS) → Node chỉ nghe ở `127.0.0.1:3000`. Không mở cổng 3000 ra ngoài. Các file cấu hình mẫu nằm trong `deploy/`.

**Linux (nginx + systemd):**
```bash
sudo useradd --system --home /opt/ussh-cds --shell /usr/sbin/nologin usshcds
sudo git clone <repo> /opt/ussh-cds && cd /opt/ussh-cds
sudo chown -R root:usshcds . && sudo chown -R usshcds data public/uploads
sudo cp deploy/ussh-cds.env.example /etc/ussh-cds.env       # sửa ADMIN_ALLOW theo IP nội bộ
sudo -u usshcds node tools/tao-admin.js <ten-dang-nhap>
sudo cp deploy/ussh-cds.service /etc/systemd/system/ && sudo systemctl enable --now ussh-cds
sudo cp deploy/ussh-cds-proxy.conf /etc/nginx/ && sudo cp deploy/nginx-ussh-cds.conf /etc/nginx/conf.d/
sudo nginx -t && sudo systemctl reload nginx                 # nhớ sửa server_name, chứng chỉ
echo "15 2 * * * /opt/ussh-cds/deploy/saoluu.sh" | sudo crontab -   # sao lưu hằng đêm
```

**Windows (IIS):**
1. Cài Node.js LTS, cùng URL Rewrite và ARR cho IIS.
2. Chạy `server.js` như một dịch vụ bằng NSSM, dưới một user Windows thường. User này chỉ được ghi vào `data/` và `public/uploads/`.
3. Chép `deploy/web.config` vào thư mục site.

**Biến môi trường chính:**

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT`, `HOST` | 3000, 127.0.0.1 | Cổng, địa chỉ lắng nghe |
| `TRUST_PROXY`, `COOKIE_SECURE` | 0 | Đặt 1 khi chạy sau nginx/IIS có HTTPS |
| `ADMIN_ALLOW` | trống | Dải IP được vào trang quản trị, ví dụ `10.0.0.0/8` |
| `VIEW_ALLOW` | trống | Dải IP được xem trang chiếu (để trống là công khai) |

**Bảo mật đã có:**
- **Mật khẩu:** băm scrypt; sai 5 lần thì khóa tạm.
- **Phiên đăng nhập:** cookie HttpOnly, SameSite=Strict, tự hết hạn khi không thao tác.
- **Chống tấn công:** chống CSRF; CSP chặt; kiểm tra từng trường dữ liệu; kiểm tra nội dung ảnh tải lên; giới hạn tần suất và giới hạn IP.
- **Vận hành:** có nhật ký kèm IP; không chạy bằng root.

---

## 6. Trình chiếu

| Phím | Việc |
|---|---|
| → ← / bấm chuột / vuốt | Trang sau, trang trước |
| F | Toàn màn hình |
| A | Tự chạy |
| N | Ghi chú người nói (có cửa sổ riêng cho người trình bày) |

Trang **Trước và sau** và **Tiếng nói người dùng** đang tắt sẵn. Cần thay nội dung mẫu bằng thông tin thật trước khi bật.

---

## Cấu trúc

```
public/          Trang chiếu, trang quản trị, ảnh, mã giao diện
  js/cauhinh.js  ← chọn Supabase hay máy chủ Trường
data/noidung.json  Nội dung gốc (trang chiếu, chỉ số, cài đặt)
supabase.sql     Cài đặt Supabase: bảng, phân quyền, kho ảnh, dữ liệu ban đầu
server.js, lib/  Máy chủ Node (khi không dùng Supabase)
deploy/          Cấu hình nginx, IIS, systemd, sao lưu
tests/           Kiểm thử bảo mật, Supabase giả lập
```
