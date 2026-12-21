# Bối cảnh dự án (cho Claude trong VS Code)

Đọc file này trước khi làm gì. Trả lời người dùng bằng **tiếng Việt**.

## Người dùng và mục đích
- **Người dùng:** Nguyễn Minh Tuấn (GitHub `naut001`), Tổ CNTT&DL, Trung tâm Tin học, Trường ĐH KHXH&NV (USSH), ĐHQG-HCM.
- **Mục đích:** trang trình chiếu **"Hành trình chuyển đổi số 2020–2030"**. Ban Giám hiệu chiếu trang này tại **Hội nghị viên chức, người lao động** cuối năm 2026.
- **Yêu cầu:** cần trang quản trị để nhập chỉ số và sửa nội dung. Có **hai tài khoản quản trị** (cùng quyền): `minhtuan@hcmussh.edu.vn` (người dùng) và `usshcds@hcmussh.edu.vn` (dùng chung, cấp cho người được nhờ sửa; thêm 21/12/2026). Đăng nhập gõ tên ngắn được (`usshcds`), tự thêm `@hcmussh.edu.vn`. Không ghi mật khẩu vào bất kỳ file nào.
- **Phong cách làm việc:** người dùng thích repo **gọn**, ít file. Đừng thêm file `.md` mới. **`README.md` chỉ để giới thiệu dự án, không viết hướng dẫn** (người dùng yêu cầu 21/12/2026). Hướng dẫn thao tác thì nói trực tiếp với người dùng; ghi chú vận hành cho Claude ghi vào file này (mục Vận hành).

## Quy tắc nội dung (bắt buộc)
- **Không** đưa số tiền, vốn, dự toán lên trang trình chiếu.
- **Không** hiện %, không gắn nhãn đánh giá tốt/chưa tốt cho hạng mục. Chỉ dùng lời tích cực, ví dụ "đang hoàn thiện", "tiếp tục cải thiện trong kế hoạch mới".
- Số liệu đã xác minh và còn cần kiểm tra thêm (đối chiếu 21/12/2026 với QĐ 1094 ngày 03/06/2026 & dự toán 2022–2025):
  - **Đã xác minh:** "18 quy trình nghiệp vụ cốt lõi" (Đề án 2026–2030, tr. 37); "45.000+ văn bằng" (dự toán 2024: >45.885 bằng gồm cử nhân, thạc sĩ, tiến sĩ, cao đẳng; 2025 số hóa thêm 11.250 bằng); "610 người góp ý" (429 SV, 181 GV/NCV, tr. 18); "70 website" (dự toán 2024); "120+ hạng mục" (126 mục riêng biệt 2022–2025); "144 hạng mục HTTT, 4 lớp kiến trúc, 23 nhóm, 42 dự án" (QĐ 1094, mục 1.3.4 & 4.2).
  - **"ATTT cấp độ 3"**: Đề án tr. 38 ghi đã xây dựng và trình hồ sơ phê duyệt lên ĐHQG-HCM trong năm 2025 (chưa ghi đã phê duyệt; không đưa lên slide).
  - **Còn cần kiểm tra nội bộ:** Bảng T9/2025 ghi **32 hệ thống** (ghi chú cũ 34); 2 số liệu LMS (`11.768` môn, `40.274` lượt SV đến 9/2024); mốc tháng `09/2021` và `11/2021`.
- Trang **Trước và sau** và **Tiếng nói người dùng** đang tắt, vì nội dung là mẫu. Phải có thông tin thật, được các đơn vị xác nhận, rồi mới bật.
- Tài liệu nội bộ của Trường không đưa lên trang công khai nếu người dùng chưa đồng ý. Repo phải giữ **Private**.

## Kiến trúc
- **Trang tĩnh:** `public/index.html` (trình chiếu) và `public/quantri.html` (quản trị). Viết bằng JS thuần, không có bước build, không dùng thư viện ngoài (trừ `vendor/qrcode.js`).
- **Nội dung:** nằm trong một JSON `{phienban:3, capnhat, caidat, trang[], chiso[]}`, lưu ở bảng `noidung` trên Supabase. Bản ban đầu nằm trong khối `$noidung$...$noidung$` của `supabase.sql` (nguồn duy nhất; `tools/xem-thu.js` cũng đọc khối này).
- **Chỉ dùng Supabase (từ v6.0.0, 21/12/2026):** người dùng đã quyết định **bỏ hẳn máy chủ Node** (`server.js`, `lib/`, `tools/tao-admin.js`, `tests/baomat.test.js`, systemd/proxy/sao lưu). Đừng thêm lại máy chủ hay API riêng. Máy chủ web chỉ phục vụ file tĩnh trong `public/` và gắn tên miền.
  - `public/js/cauhinh.js`: `supabaseUrl` + `supabaseKey`, để trống trong repo; được điền lúc triển khai. Trống thì trang báo "Chưa cấu hình Supabase".
  - Phiên quản trị: không thao tác 60 phút hoặc quá 8 giờ thì tự đăng xuất (`supabase.js`). `quantri.js` tự ẩn nếu bị nhúng trong khung của trang khác.
  - Người xem chỉ đọc được cột `id, data, capnhat` của `noidung` (không thấy `nguoisua`).
  - `public/js/supabase.js`: gọi thẳng REST (`auth/v1`, `rest/v1`, `storage/v1`), không dùng supabase-js. Nó ánh xạ các lời gọi `api/...` sang Supabase, nên `quantri.js` chỉ có một hàm `call()`.
  - **Nhạc nền** (`public/js/nhac.js`, `caidat.nhac = {bat, nguon: 'tao'|'tep', tep, amluong, tudong}`): 'tao' = nhạc dịu tạo bằng Web Audio (không tệp, không bản quyền); 'tep' = tệp trong kho Supabase `nhac` (≤ 15 MB, MP3/M4A/OGG) hoặc `assets/audio/`. Nút ♪ / phím M. Trình duyệt chặn tự phát: "tudong" = phát ở lần bấm đầu tiên. CSP cần `media-src 'self' <supabase>`.
  - **Điện thoại** (`body.mob`): các trang xếp dọc để cuộn; thanh điều hướng nổi ở đáy (nút 48 px, số trang `#pgm`). Số cột lưới đặt bằng biến CSS `--cot` (KHÔNG đặt `grid-template-columns` inline, vì sẽ đè CSS điện thoại). Trang quản trị: nút Lưu nổi góc dưới khi ≤ 760 px.
  - `vendor/qrcode.js` chỉ tải khi có mã QR cần hiện.
  - **Chống nhấp nháy viền** (máy tính): ảnh nền `.bgph` phủ dư 5% mỗi cạnh (`inset:-5%`) và chỉ TRƯỢT chậm bằng `translate3d` (≤ ~2%, keyframes `troi`), KHÔNG đổi kích thước. Zoom/scale liên tục trong khung đã thu phóng từng làm mép ảnh chớp trên một số máy (21/12/2026), nên đừng thêm lại `scale` cho `.bgph`. Tự tắt chuyển động (`body.bgtinh`) nếu trung vị khung hình > 36 ms trong `giamSatMuot()`; tắt luôn trên điện thoại; trang quản trị có ô "Ảnh nền trôi nhẹ" cho từng trang (`chuyendong`). Cố ý KHÔNG theo prefers-reduced-motion cho chuyển động này (Windows hay tắt hiệu ứng). `fit()` đặt khung 1600×900 đúng điểm ảnh nguyên (độ lệch nằm trong `transform`) và kiểm tra lại cỡ/tỉ lệ mỗi 0,5 s.
  - Trang chiếu không có dữ liệu dự phòng: Supabase lỗi thì hiện màn "Chưa tải được nội dung" và nút Tải lại.
  - Trang quản trị: không có thẻ Tài khoản, không có quyền Biên tập. Danh sách người được sửa = bảng `quantri` trong `supabase.sql`; tài khoản tạo ở Supabase → Authentication → Users.
- **`supabase.sql`:** cài đặt toàn bộ Supabase, chạy lại được nhiều lần.
  - Các bảng: `quantri` (email được quyền), `noidung` (đúng 1 dòng), `noidung_lichsu` (50 bản), `nhatky`.
  - Hàm `la_quantri()`, `luu_phan(phan, giatri)`, `ghi_nhatky(viec)`.
  - Bucket `anh` (công khai, ≤ 5 MB, JPG/PNG/WEBP).
  - Quyền: `anon` chỉ đọc được bảng `noidung`; mọi thao tác ghi đều phải qua `luu_phan` (security definer, có kiểm tra email trong `quantri`).
- **Bảo mật phía trình duyệt:**
  - Ảnh chỉ nhận `assets/img/` hoặc đúng thư mục ảnh công khai của Supabase (hàm `safeImg` trong `app.js`).
  - Mọi nội dung hiển thị bằng `textContent`.
  - `supabase.js` từ chối chạy nếu khóa là secret/service_role.
- **CSP:**
  - GitHub Pages: workflow `pages.yml` đọc địa chỉ Supabase trong `cauhinh.js` rồi chèn thẻ `<meta>` CSP vào HTML.
  - Máy chủ Trường: `deploy/nginx-ussh-cds.conf` hoặc `deploy/web.config` (IIS) đặt header CSP; người dùng thay `TEN-MIEN` và `XXXX.supabase.co`.
- **GitHub Actions:**
  - `kiem-thu.yml`: kiểm tra cú pháp JS, JSON mẫu, chặn lộ secret key, chạy `npm test`.
  - `pages.yml`: đưa `public/` lên Pages.

## Lệnh
```bash
npm start          # http://127.0.0.1:3000 + Supabase GIẢ LẬP ở 127.0.0.1:54321 (in email + mật khẩu thử); tự thay cauhinh.js khi phục vụ, KHÔNG cần sửa file
npm run xem-that   # http://127.0.0.1:3000 dùng Supabase thật, đọc SUPABASE_URL/SUPABASE_KEY từ .env
npm test           # tests/kiem-thu.js: web tĩnh + supabase.js với Supabase giả lập (18 kiểm thử)
psql -d <db_trống> -f tests/supabase-quyen.sql   # kiểm tra phân quyền của supabase.sql trên PostgreSQL thật
```
- **Người viết commit:** `Nguyen Minh Tuan <minhtuan@hcmussh.edu.vn>`. Thông điệp commit viết bằng tiếng Việt.

## Trạng thái (21/12/2026)
**Đã xong:**
- Repo https://github.com/naut001/ussh-hanh-trinh-cds, nhánh `main`. **Người dùng đã chuyển repo sang công khai (21/12/2026)** để dùng Pages miễn phí.
- **Đang chạy trên GitHub Pages:** https://naut001.github.io/ussh-hanh-trinh-cds/ (quản trị: `/quantri.html`), đọc dữ liệu từ Supabase thật.
- Có 15 trang chiếu cấu hình được: nền, bố cục, bật/tắt từng trang; QR, tự chạy, ghi chú người nói, cửa sổ người trình bày.
- Trang quản trị có xem trước trực tiếp.
- Chỉ dùng Supabase; đã bỏ máy chủ Node (v6.0.0).
- `README.md` chỉ giới thiệu; ghi chú vận hành nằm ở mục Vận hành bên dưới.
- **Supabase đã cấu hình xong:** đã chạy `supabase.sql`, tắt tự đăng ký, có tài khoản quản trị.
- **Không để khóa trong repo (từ 21/12/2026, người dùng yêu cầu):** `public/js/cauhinh.js` trong repo để TRỐNG. Pages lấy URL + Publishable key từ GitHub Secrets `SUPABASE_URL`, `SUPABASE_KEY`; trên máy lấy từ `.env` (gitignore). `kiem-thu.yml` chặn mọi chuỗi giống khóa trong repo. Đừng ghi URL dự án hay khóa vào bất kỳ file nào được commit. Đã kiểm tra bằng curl: anon đọc được `noidung`, bị chặn ở `quantri`, `noidung_lichsu`, `nhatky`, `luu_phan`; signup bị tắt.

**Đang chờ người dùng:**
1. **Thử đăng nhập trang quản trị** với Supabase thật (`npm run xem-that`): Claude không có mật khẩu nên chưa thử được.
   - Đừng bao giờ yêu cầu hay nhận mật khẩu, secret key hoặc service_role.
2. **Tên miền:** chưa có. Người dùng muốn đặt trang ở **cả GitHub Pages và máy chủ Trường**. Khi có tên miền thì điền vào `deploy/` và hướng dẫn trỏ DNS (mục Vận hành).
3. Tag `v4.0.0` chưa đẩy được, vì proxy của phiên trước chặn đẩy tag.

**Có thể làm tiếp:**
- Thêm ảnh thật của Trường.
- Kiểm tra lại các số liệu nêu ở trên.
- Thêm trang tra cứu theo phân hệ cho kế hoạch 2026–2030: 144 hạng mục HTTT trong 4 lớp kiến trúc (23 nhóm), 42 dự án.

## Vận hành (để hướng dẫn người dùng khi cần)
- **Cài Supabase mới:** sửa email ở dòng `insert into public.quantri` trong `supabase.sql` → SQL Editor, New query, dán cả file, Run → Authentication: tắt "Allow new users to sign up" → Users, Add user (đúng email đó, tích Auto Confirm) → Project Settings, API Keys: lấy Project URL (không kèm `/rest/v1`) và Publishable key, đưa vào GitHub Secrets `SUPABASE_URL`, `SUPABASE_KEY` và file `.env` trên máy.
- **Đổi khóa:** Supabase → API Keys → tạo Publishable key mới → cập nhật GitHub Secret `SUPABASE_KEY` + `.env` → chạy lại workflow Pages → xóa khóa cũ.
- **Sửa `supabase.sql` xong** phải chạy lại cả file trong SQL Editor thì Supabase mới có thay đổi.
- **Quên mật khẩu:** Supabase → Authentication → Users → đặt lại.
- **Khôi phục bản cũ:** `select id, luc, nguoisua from noidung_lichsu order by id desc;` rồi `update noidung set data = (select data from noidung_lichsu where id = <số>) where id = 1;`
- **Gói miễn phí tự tạm dừng** sau khoảng 1 tuần không có truy cập: nhắc người dùng mở trang vài ngày trước hội nghị.
- **GitHub Pages:** Settings → Pages → Source: GitHub Actions. Tên miền riêng: bản ghi CNAME trỏ `naut001.github.io`, rồi Settings → Pages → Custom domain, tích Enforce HTTPS.
- **Máy chủ Trường:** chép `public/` lên, rồi điền URL + Publishable key vào `js/cauhinh.js` của BẢN TRÊN MÁY CHỦ (nginx: `rsync -a --delete public/ /var/www/ussh-cds/`; IIS: thư mục site + `deploy/web.config`). Trong `deploy/` thay `TEN-MIEN`, `XXXX.supabase.co`, đường dẫn chứng chỉ. Tên miền: bản ghi A trỏ IP máy chủ. Sửa nội dung không cần chép lại, sửa code thì chép lại.
- **Cả hai nơi** cần hai tên miền khác nhau; một tên miền chỉ trỏ được một nơi.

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
- Không commit secret key / service_role của Supabase, mật khẩu hay file `.env`.
