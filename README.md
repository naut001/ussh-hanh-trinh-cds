# Hành trình chuyển đổi số USSH 2020–2030

Trang trình chiếu cho Hội nghị viên chức, người lao động của Trường ĐH Khoa học Xã hội và Nhân văn, ĐHQG-HCM. Toàn bộ nội dung và cách hiển thị nằm trong cấu hình, sửa được ở trang quản trị có đăng nhập.

- **Trang chiếu** (`/`): dựng từ danh sách trang trong `data/noidung.json`.
- **Trang quản trị** (`/quantri.html`): sửa từng trang, chỉ số, cài đặt chung, tài khoản; có khung xem trước cập nhật ngay khi sửa.

## Cài đặt và chạy

Cần **Node.js 18 trở lên**. Không phải cài thêm thư viện nào.

```bash
npm run tao-admin    # lần đầu: tạo tài khoản quản trị cao nhất
npm start            # chạy ở http://127.0.0.1:3000 (chỉ máy này truy cập)
npm test             # 72 kiểm thử bảo mật tự động
```

Trong VS Code có thể bấm F5 (cấu hình “Chạy máy chủ” có sẵn). Muốn các máy khác trong mạng LAN xem thử: `HOST=0.0.0.0 npm start` (Windows PowerShell: `$env:HOST="0.0.0.0"; npm start`).

**Đưa lên máy chủ của Trường:** làm theo [deploy/HUONG-DAN-TRIEN-KHAI.md](deploy/HUONG-DAN-TRIEN-KHAI.md) (nginx hoặc IIS, HTTPS, systemd/NSSM, sao lưu). Các biện pháp bảo mật: [BAO-MAT.md](BAO-MAT.md).

| Biến môi trường | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT` / `HOST` | 3000 / 127.0.0.1 | Cổng, địa chỉ lắng nghe |
| `TRUST_PROXY` | 0 | Bật (1) khi chạy sau nginx/IIS |
| `COOKIE_SECURE` | 0 | Bật (1) khi chạy qua HTTPS |
| `SESSION_HOURS` / `IDLE_MINUTES` | 8 / 60 | Phiên tối đa, tự hết khi không thao tác |
| `ADMIN_ALLOW` | (trống) | Dải IP được mở trang quản trị, ví dụ `10.0.0.0/8,192.168.0.0/16` |
| `VIEW_ALLOW` | (trống) | Dải IP được xem trang chiếu (trống = công khai) |
| `UPLOAD_MAX_MB` / `UPLOAD_QUOTA_MB` | 5 / 300 | Giới hạn ảnh tải lên |
| `DATA_DIR` | `./data` | Thư mục dữ liệu |

Mẫu cấu hình: `deploy/ussh-cds.env.example`.

## Cấu hình trang chiếu

Mỗi trang là một mục trong danh sách, ở thẻ **Trang chiếu** của trang quản trị:

- **Bật/tắt** từng trang, **kéo thả hoặc ▲▼** để đổi thứ tự, **Nhân bản**, **Xóa**, **+ Thêm trang**.
- **Chung**: tên trong danh sách, năm hiện trên thanh năm, số giây riêng khi tự chạy.
- **Nền**: ảnh (chọn có sẵn hoặc tải lên, chọn phần ảnh giữ lại trên/giữa/dưới, độ tối lớp phủ, bật tắt chuyển động), chuyển màu 2 màu, hoặc một màu.
- **Nội dung**: tùy kiểu trang (bảng dưới). Trong tiêu đề, chữ đặt trong `*dấu sao*` được tô màu nhấn.
- **Ghi chú người nói**: chỉ người trình bày thấy.

| Kiểu trang | Nội dung sửa được |
| --- | --- |
| Bìa | Dòng nhãn, tiêu đề 2 dòng, phụ đề, hiện logo |
| Một năm | Năm, nhãn, câu chủ đề, số nổi bật và chữ đi kèm, bố cục (năm trái / phải / trên), tối đa 10 mốc |
| Chỉ số | Nhãn, tiêu đề, nhóm chỉ số (kết quả hoặc mục tiêu), số thẻ tối đa, hiện 17 phân hệ |
| Hệ thống | Nhãn, tiêu đề, các nhóm (tên, màu, danh sách hệ thống), chú thích |
| Kế hoạch | Nhãn, tiêu đề, mô tả, tối đa 6 cột năm |
| Trước và sau | Các dòng: công việc, trước đây, hiện nay |
| Tiếng nói người dùng | Tối đa 4 câu trích và người nói |
| Cảm ơn | Danh sách đơn vị |
| Kết thúc | Tiêu đề 2 dòng, phụ đề, logo 70 năm, mã QR |

Trang **Trước và sau** và **Tiếng nói người dùng** đang tắt sẵn: nội dung mẫu cần được kiểm tra hoặc thay bằng câu trích thật trước khi bật.

## Cài đặt chung (bật/tắt)

| Mục | Tùy chọn |
| --- | --- |
| Giao diện | Tiêu đề tab, màu chính, màu nhấn, màu nền; hiệu ứng chuyển động; số trang; nút ⚙ |
| Thanh năm | Bật/tắt, từ năm, đến năm, năm hiện tại (các năm sau hiện nét đứt) |
| Tự chạy | Cho phép (nút ▶, phím A), tự chạy ngay khi mở, số giây mỗi trang, lặp lại |
| Ghi chú người nói | Bật/tắt (nút ✎, phím N, cửa sổ người trình bày riêng) |
| Mã QR | Bật/tắt, địa chỉ dẫn tới (trống = trang hiện tại), chú thích |

**Cửa sổ người trình bày:** bấm N, rồi “Mở cửa sổ riêng”. Cửa sổ mới (kéo sang màn hình laptop) hiện ghi chú, đồng hồ, tên trang sau và nút chuyển trang, đồng bộ với màn chiếu.

## Phân quyền

| Quyền | Được làm |
| --- | --- |
| **Quản trị cao nhất** | Mọi việc của Biên tập; thêm, khóa, xóa, đổi quyền, đặt lại mật khẩu tài khoản; xem nhật ký |
| **Biên tập** | Sửa trang chiếu, chỉ số, cài đặt chung; tải ảnh lên; đổi mật khẩu của mình |

Người xem trang chiếu không cần đăng nhập.

- Quên mật khẩu quản trị cao nhất: chạy lại `npm run tao-admin` với đúng tên đăng nhập để đặt mật khẩu mới.
- Hệ thống luôn giữ ít nhất một quản trị cao nhất đang hoạt động. Không ai tự khóa hay tự xóa được tài khoản của mình.

## Bảo mật

Tóm tắt: mật khẩu băm scrypt, tối thiểu 10 ký tự, bắt đổi ở lần đăng nhập đầu; khóa tạm khi sai 5 lần; phiên ký HMAC, HttpOnly, SameSite=Strict, tự hết khi không thao tác, đăng xuất là vô hiệu ngay; chống CSRF 3 lớp; CSP chặt không cho mã nội tuyến; kiểm tra dữ liệu theo từng trường; ảnh tải lên kiểm tra nội dung; giới hạn tần suất; giới hạn IP cho khu quản trị; nhật ký có IP; không chạy bằng root. Chi tiết trong [BAO-MAT.md](BAO-MAT.md).

## Cấu trúc thư mục

```
server.js              Máy chủ: trang tĩnh + API
lib/auth.js            Tài khoản, mật khẩu, phiên đăng nhập
tools/tao-admin.js     Tạo hoặc đặt lại tài khoản quản trị cao nhất
lib/security.js        Header bảo mật, giới hạn IP, giới hạn tần suất
lib/validate.js        Kiểm tra dữ liệu gửi lên
tests/baomat.test.js   Kiểm thử bảo mật (npm test)
deploy/                Cấu hình nginx, IIS, systemd, sao lưu, hướng dẫn triển khai
data/noidung.json      Cấu hình: cài đặt chung, danh sách trang, chỉ số
data/taikhoan.json     Tài khoản (tự tạo, KHÔNG đưa lên GitHub)
data/.secret           Khóa ký phiên đăng nhập (tự tạo, KHÔNG đưa lên GitHub)
public/index.html      Trang chiếu
public/quantri.html    Trang quản trị
public/js/, css/       Mã giao diện
public/vendor/qrcode.js  Thư viện tạo mã QR (MIT, Kazuhiko Arase)
public/assets/img/     Ảnh có sẵn (lấy từ hcmussh.edu.vn) và logo
public/uploads/        Ảnh tải lên qua trang quản trị
```

`.gitignore` đã loại các file tài khoản, khóa bí mật, nhật ký, sao lưu và ảnh tải lên.

## Trình chiếu

| Thao tác | Phím |
| --- | --- |
| Trang sau / trước | → ←, PageDown / PageUp, bấm chuột, vuốt |
| Toàn màn hình | F |
| Tự chạy / dừng | A |
| Ghi chú người nói | N |
| Trang đầu / cuối | Home / End |

Màn ngang từ 1000px: trình chiếu 16:9 tự co theo màn hình. Điện thoại, máy tính bảng dọc: các trang xếp dọc để cuộn.

Mở `public/index.html` bằng Live Server (không chạy máy chủ) vẫn xem được trang chiếu, nhưng không đăng nhập hay sửa được.

## API

| Phương thức | Đường dẫn | Quyền |
| --- | --- | --- |
| GET | `/api/noidung`, `/api/suckhoe` | Công khai |
| POST | `/api/dangnhap`, `/api/dangxuat` | Công khai |
| GET | `/api/toi`; POST `/api/toi/matkhau` | Đã đăng nhập |
| PUT | `/api/noidung/trang`, `/caidat`, `/chiso` | Biên tập |
| GET, POST | `/api/anh` | Biên tập |
| GET, POST | `/api/taikhoan`; PUT, DELETE `/api/taikhoan/:ten` | Quản trị cao nhất |
| GET | `/api/nhatky` | Quản trị cao nhất |

Yêu cầu sửa dữ liệu cần header `X-Requested-With: ussh-cds`.

## Nguồn số liệu

- Mốc và số hạng mục từng năm: dự toán Đề án CĐS 2022–2025 (văn bản nội bộ).
- 32 hệ thống: báo cáo tiến độ phần mềm T9/2025.
- Kế hoạch 2026–2030: QĐ 1094/QĐ-XHNV-TCCB-PC ngày 03/06/2026.

Dự án dùng tài liệu nội bộ của Trường: để repo GitHub ở chế độ riêng tư (private).

## Hướng phát triển

- Đăng nhập bằng email trường (SSO) thay cho mật khẩu riêng.
- Theo dõi 143 hạng mục Đề án 2026–2030 theo mốc công việc.
- Chuyển dữ liệu sang PostgreSQL khi nhiều đơn vị cùng cập nhật.

## Hai cách lưu dữ liệu

| | Supabase (khuyên dùng khi chạy online) | Máy chủ Trường (`server.js`) |
|---|---|---|
| Bật bằng | Điền `public/js/cauhinh.js` | Để trống `cauhinh.js` |
| Tài khoản | **Một** tài khoản duy nhất trên Supabase, dùng chung mọi máy | Tạo bằng `npm run tao-admin` trên máy chủ |
| Dữ liệu | Bảng `noidung`, `noidung_lichsu`, `nhatky`; ảnh trong Storage | Thư mục `data/`, `public/uploads/` |
| Chạy trên GitHub Pages | Có, kể cả trang quản trị | Chỉ bản xem |

Hướng dẫn cài Supabase từng bước: [`supabase/HUONG-DAN.md`](supabase/HUONG-DAN.md).

## GitHub Pages

Workflow `.github/workflows/pages.yml` tự dựng trang mỗi khi `public/` hoặc `data/noidung.json` thay đổi trên nhánh `main`.

- Đã điền Supabase trong `cauhinh.js`: có cả trang chiếu và trang quản trị (`…/quantri.html`); dữ liệu đọc, ghi ở Supabase.
- Chưa điền: bản **chỉ xem**, nút ⚙ tự ẩn, không đưa trang quản trị lên.
- Bật lần đầu: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
- GitHub Pages của repo riêng tư cần gói trả phí (Pro, Team hoặc Enterprise); gói miễn phí chỉ dùng Pages cho repo công khai.
- Trang Pages **công khai** với ai có đường link (trừ gói Enterprise có tùy chọn giới hạn). Không đưa nội dung chưa được phép công bố lên.
