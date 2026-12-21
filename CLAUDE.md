# Bối cảnh dự án (cho Claude trong VS Code)

Đọc file này trước khi làm gì. Trả lời người dùng bằng **tiếng Việt**.

## Người dùng và mục đích
- **Người dùng:** Nguyễn Minh Tuấn (GitHub `naut001`), Tổ CNTT&DL, Trung tâm Tin học, Trường ĐH KHXH&NV (USSH), ĐHQG-HCM.
- **Mục đích:** trang trình chiếu **"Hành trình chuyển đổi số 2020–2030"**. Ban Giám hiệu chiếu trang này tại **Hội nghị viên chức, người lao động** cuối năm 2026.
- **Yêu cầu:** cần trang quản trị để nhập chỉ số và sửa nội dung. Chỉ có **một tài khoản quản trị**, dùng chung mọi máy; người dùng giữ quyền cao nhất.
- **Phong cách làm việc:** người dùng thích repo **gọn**, ít file. Đừng thêm file `.md` mới; hướng dẫn cho người dùng ghi vào `README.md`, ghi chú cho Claude ghi vào file này.

## Quy tắc nội dung (bắt buộc)
- **Không** đưa số tiền, vốn, dự toán lên trang trình chiếu.
- **Không** hiện %, không gắn nhãn đánh giá tốt/chưa tốt cho hạng mục. Chỉ dùng lời tích cực, ví dụ "đang hoàn thiện", "tiếp tục cải thiện trong kế hoạch mới".
- Số liệu còn phải kiểm tra lại:
  - Bảng T9/2025 ghi **32 hệ thống**, ghi chú cũ ghi 34.
  - "ATTT cấp độ 3" là số tự báo cáo.
  - "18 quy trình số hóa" chưa xác minh.
  - "45.300+" là số cộng dồn.
- Trang **Trước và sau** và **Tiếng nói người dùng** đang tắt, vì nội dung là mẫu. Phải có thông tin thật, được các đơn vị xác nhận, rồi mới bật.
- Tài liệu nội bộ của Trường không đưa lên trang công khai nếu người dùng chưa đồng ý. Repo phải giữ **Private**.

## Kiến trúc
- **Trang tĩnh:** `public/index.html` (trình chiếu) và `public/quantri.html` (quản trị). Viết bằng JS thuần, không có bước build, không dùng thư viện ngoài (trừ `vendor/qrcode.js`).
- **Nội dung:** nằm trong một JSON `{phienban:3, capnhat, caidat, trang[], chiso[]}`. Bản gốc ở `data/noidung.json`.
- **Nguồn dữ liệu:** do `public/js/cauhinh.js` quyết định.
  - **Có `supabaseUrl` và `supabaseKey`:** dùng **Supabase**. Lớp nối nằm ở `public/js/supabase.js`, gọi thẳng REST (`auth/v1`, `rest/v1`, `storage/v1`), không dùng supabase-js. Nó ánh xạ các lời gọi `api/...` cũ sang Supabase, nên `quantri.js` chỉ có một hàm `call()`.
  - **Để trống:** dùng **`server.js`** (Node ≥ 18, không phụ thuộc thư viện): scrypt, phiên ký HMAC, chống CSRF, CSP chặt, giới hạn tần suất, giới hạn IP; dữ liệu trong `data/`.
- **`supabase.sql`:** cài đặt toàn bộ Supabase, chạy lại được nhiều lần.
  - Các bảng: `quantri` (email được quyền), `noidung` (đúng 1 dòng), `noidung_lichsu` (50 bản), `nhatky`.
  - Hàm `la_quantri()`, `luu_phan(phan, giatri)`, `ghi_nhatky(viec)`.
  - Bucket `anh` (công khai, ≤ 5 MB, JPG/PNG/WEBP).
  - Quyền: `anon` chỉ đọc được bảng `noidung`; mọi thao tác ghi đều phải qua `luu_phan` (security definer, có kiểm tra email trong `quantri`).
- **Bảo mật phía trình duyệt:**
  - Ảnh chỉ nhận `assets/img/`, `uploads/` hoặc đúng thư mục ảnh công khai của Supabase (hàm `safeImg` trong `app.js`).
  - Mọi nội dung hiển thị bằng `textContent`.
  - `supabase.js` từ chối chạy nếu khóa là secret/service_role.
- **CSP:**
  - `lib/security.js` tự đọc địa chỉ Supabase trong `cauhinh.js` để thêm vào `connect-src` và `img-src`.
  - Trên GitHub Pages, workflow chèn thẻ `<meta>` CSP vào HTML.
- **GitHub Actions:**
  - `kiem-thu.yml`: chạy `npm test` trên Node 18, 20 và 22.
  - `pages.yml`: dựng bản cho Pages. Có Supabase thì gồm cả trang quản trị; không có thì là bản chỉ xem.

## Lệnh
```bash
npm start                 # http://127.0.0.1:3000 (server từ chối chạy bằng root, trừ khi đặt ALLOW_ROOT=1)
npm test                  # 72 kiểm thử bảo mật của server.js, phải đạt hết
npm run gia-lap-supabase  # Supabase giả lập ở 127.0.0.1:54321 (in ra email + mật khẩu thử)
psql -d <db_trống> -f tests/supabase-quyen.sql   # kiểm tra phân quyền của supabase.sql trên PostgreSQL thật
```
- **Thử giao diện với Supabase giả lập:** tạm điền `supabaseUrl: 'http://127.0.0.1:54321', supabaseKey: 'gia-lap'` vào `cauhinh.js`. Nhớ **trả về như cũ trước khi commit**.
- **Người viết commit:** `Nguyen Minh Tuan <minhtuan@hcmussh.edu.vn>`. Thông điệp commit viết bằng tiếng Việt.

## Trạng thái (21/12/2026)
**Đã xong:**
- Repo riêng tư https://github.com/naut001/ussh-hanh-trinh-cds, nhánh `main`.
- Có 15 trang chiếu cấu hình được: nền, bố cục, bật/tắt từng trang; QR, tự chạy, ghi chú người nói, cửa sổ người trình bày.
- Trang quản trị có xem trước trực tiếp.
- Hỗ trợ Supabase.
- Hướng dẫn gộp hết vào `README.md`.

**Đang chờ người dùng:**
1. **Tạo dự án Supabase.** Người dùng làm theo `README.md` mục 2, rồi gửi **Project URL** và **Publishable key**. Có hai giá trị này thì điền vào `public/js/cauhinh.js`, commit và push.
   - Đừng bao giờ yêu cầu hay nhận mật khẩu, secret key hoặc service_role.
   - Email quản trị mặc định trong `supabase.sql` là `minhtuan@hcmussh.edu.vn`.
2. **Bật GitHub Pages:** Settings → Pages → Source: GitHub Actions.
   - Repo riêng tư cần gói GitHub trả phí; gói miễn phí thì phải chuyển repo sang công khai.
   - Đã cảnh báo người dùng: nội dung là tài liệu nội bộ, nên xin ý kiến trước khi công khai.
3. Đã hỏi người dùng có muốn **bỏ hẳn chế độ `server.js`** (cùng `lib/`, `deploy/`, `tools/`, `tests/baomat.test.js`) để chỉ dùng Supabase không. Chưa có trả lời.
4. Tag `v4.0.0` chưa đẩy được, vì proxy của phiên trước chặn đẩy tag.

**Có thể làm tiếp:**
- Thêm ảnh thật của Trường.
- Kiểm tra lại các số liệu nêu ở trên.
- Thêm trang tra cứu theo phân hệ cho kế hoạch 2026–2030: 143 hạng mục HTTT trong 17 phân hệ, 42 dự án.

## Tài liệu liên quan (riêng tư, trên claude.ai)
- Doc "Chuyển đổi số USSH: đã làm 2020–2025 và kế hoạch 2026–2030": https://claude.ai/artifact/LhNLbkqZwaJXPfF5WAEDJk
- Ghi chú nội bộ về CĐS của Trường: https://claude.ai/artifact/XTHMRTJimHQBWucHP1txtc
- Các bản trình bày khác:
  - Wrapped dạng thẻ: https://claude.ai/artifact/UfQucEsFZPV4gCLM3BwxdQ
  - Bản đồ hệ thống kiểu metro: https://claude.ai/artifact/RV8kbUDFr7YUgDH6k5c77e
  - Bản thử của trang này: https://claude.ai/artifact/1ryCocTAH8PG5c962Ktfeu

## Ranh giới
- Trên hệ thống của Trường (hcmussh.edu.vn…): **chỉ đọc**, không nhập, sửa, xóa hay gửi gì. Không tự gõ mật khẩu.
- Trong `D:\DB` (máy `pc-00`):
  - Không mở thư mục cá nhân, bảng điểm, danh sách sinh viên/cán bộ, file mật khẩu, dữ liệu chấm công.
  - Không sửa, không xóa file.
- Không commit `data/taikhoan.json`, `data/.secret`, `data/nhatky.json`, `data/saoluu/`, ảnh trong `public/uploads/` hay file `.env`. `.gitignore` đã chặn các file này.
