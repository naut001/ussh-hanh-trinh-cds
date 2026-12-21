# Hành trình chuyển đổi số USSH 2020–2030

Trang trình chiếu cho Hội nghị viên chức, người lao động của Trường ĐH KHXH&NV, ĐHQG-HCM.

- `index.html`: **trang chiếu**. Chạy trên máy chiếu, laptop và điện thoại.
- `quantri.html`: **trang quản trị**. Sau khi đăng nhập, sửa được từng trang chiếu, chỉ số và cài đặt, có khung xem trước.

---

## 1. Mô hình

```
Người xem / người sửa ──► Máy chủ web (chỉ file tĩnh trong public/, gắn tên miền, HTTPS)
          │
          └────────────► Supabase: nội dung, ảnh tải lên, tài khoản quản trị, lịch sử, nhật ký
```

- **Mọi dữ liệu nằm trên Supabase.** Trình duyệt đọc, ghi thẳng vào Supabase theo `public/js/cauhinh.js`.
- **Máy chủ web chỉ chứa trang.** Không chạy Node, không có cơ sở dữ liệu, không cần sao lưu. Chép thư mục `public/` lên là chạy.
- **Một tài khoản quản trị duy nhất**, tạo trong Supabase, dùng chung mọi máy.
- Không dùng framework, không có bước build: HTML, CSS, JavaScript thuần.
- Supabase không truy cập được (mất mạng, dự án đang tạm dừng): trang chiếu hiện thông báo lỗi và nút **Tải lại**.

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

## 3. Đưa trang lên

Cùng một thư mục `public/` có thể đặt ở **GitHub Pages**, **máy chủ của Trường**, hoặc cả hai. Cả hai nơi đọc chung một Supabase, nên sửa ở đâu thì cả hai nơi đều thấy.

### GitHub Pages
Mỗi lần đẩy code lên nhánh `main`, trang tự đăng lên Pages. Workflow tự chèn CSP cho đúng địa chỉ Supabase.
- **Bật lần đầu:** vào **Settings → Pages → Source**, chọn **GitHub Actions**.
- **Repo riêng tư** cần gói GitHub trả phí mới dùng được Pages.
- **Trang Pages công khai** với ai có đường link.

### Máy chủ của Trường (nginx hoặc IIS)
1. Chép **toàn bộ thư mục `public/`** lên máy chủ. Mỗi lần sửa code thì chép lại. Sửa nội dung thì **không** cần chép, vì nội dung nằm trên Supabase.
2. Lấy file mẫu trong `deploy/` và thay `TEN-MIEN`, `XXXX.supabase.co`, đường dẫn chứng chỉ:
   - **nginx:** `deploy/nginx-ussh-cds.conf` → `/etc/nginx/conf.d/`, rồi `sudo nginx -t && sudo systemctl reload nginx`.
     ```bash
     sudo rsync -a --delete public/ /var/www/ussh-cds/
     ```
   - **IIS:** chép `public/` vào thư mục site, chép `deploy/web.config` vào cùng chỗ, rồi gắn tên miền và chứng chỉ trong **Bindings**.

### Tên miền
| Muốn | Việc cần làm |
|---|---|
| Tên miền trỏ về **máy chủ Trường** (ví dụ `cds.hcmussh.edu.vn`) | Nhờ phòng quản trị mạng tạo bản ghi **A** trỏ về IP máy chủ, rồi điền tên miền vào `server_name` (nginx) hoặc **Bindings** (IIS). |
| Tên miền trỏ về **GitHub Pages** | Tạo bản ghi **CNAME** trỏ về `naut001.github.io`, rồi vào **Settings → Pages → Custom domain** điền tên miền và tích **Enforce HTTPS**. |
| **Cả hai** | Mỗi nơi cần một tên miền riêng (ví dụ `cds.hcmussh.edu.vn` cho máy chủ Trường, `cds-du-phong.hcmussh.edu.vn` cho Pages). Một tên miền chỉ trỏ được về một nơi. |

Đổi hoặc thêm tên miền **không** cần sửa gì trên Supabase, vì trang gọi Supabase trực tiếp từ trình duyệt.

---

## 4. Xem thử trên máy

Cần **Node.js 18+** (chỉ để xem thử; máy chủ thật không cần Node). Trong VS Code bấm **F5**.

```bash
npm start          # http://127.0.0.1:3000 với Supabase GIẢ LẬP (in ra email + mật khẩu thử), không cần sửa cauhinh.js
npm run xem-that   # http://127.0.0.1:3000 với Supabase THẬT theo cauhinh.js
npm test           # thử đăng nhập, đọc, lưu qua Supabase giả lập
```

Kiểm tra phân quyền của `supabase.sql` trên PostgreSQL thật: `psql -d <db_trống> -f tests/supabase-quyen.sql`.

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
public/            Toàn bộ trang web (chép thư mục này lên máy chủ)
  js/cauhinh.js    ← địa chỉ Supabase và Publishable key
  js/supabase.js   Lớp nối với Supabase
data/noidung.json  Nội dung mẫu, dùng cho Supabase giả lập
supabase.sql       Cài đặt Supabase: bảng, phân quyền, kho ảnh, dữ liệu ban đầu
deploy/            Cấu hình nginx, IIS (chỉ file tĩnh)
tools/xem-thu.js   Xem thử trên máy, kèm Supabase giả lập
tests/             Kiểm thử
```
