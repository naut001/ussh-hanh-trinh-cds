# Hành trình chuyển đổi số USSH 2020–2030

Trang trình chiếu cho Hội nghị viên chức, người lao động của Trường ĐH Khoa học Xã hội và Nhân văn, ĐHQG-HCM, kèm trang quản trị có đăng nhập để sửa nội dung.

- **Trang chiếu** (`/`): 12 trang gồm bìa, hành trình từng năm 2020–2025, kết quả, 32 hệ thống, Đề án 2026–2030, mục tiêu 2030 và trang kết.
- **Trang quản trị** (`/quantri.html`): đăng nhập bằng tài khoản, mật khẩu để sửa nội dung từng năm, kế hoạch, chỉ số, tải ảnh và quản lý tài khoản.

## Cài đặt và chạy

Cần **Node.js 18 trở lên**. Không phải cài thêm thư viện nào.

```bash
npm run tao-admin    # lần đầu: tạo tài khoản quản trị cao nhất (gõ tên, họ tên, mật khẩu)
npm start            # chạy máy chủ ở http://localhost:3000
```

Trong VS Code có thể bấm F5 (cấu hình “Chạy máy chủ” đã có sẵn).

| Biến môi trường | Ý nghĩa |
| --- | --- |
| `PORT` | Cổng chạy, mặc định 3000 |
| `HOST` | Địa chỉ lắng nghe, mặc định `0.0.0.0` |
| `COOKIE_SECURE=1` | Bật khi chạy qua HTTPS |
| `TRUST_PROXY=1` | Bật khi đứng sau nginx, IIS (để lấy đúng IP người dùng) |

## Phân quyền

| Quyền | Được làm |
| --- | --- |
| **Quản trị cao nhất** | Mọi việc của Biên tập; thêm, khóa, xóa, đổi quyền, đặt lại mật khẩu tài khoản; xem nhật ký |
| **Biên tập** | Sửa hành trình theo năm, kế hoạch, chỉ số; tải ảnh lên; đổi mật khẩu của mình |

Người xem trang chiếu không cần đăng nhập.

- Quên mật khẩu quản trị cao nhất: chạy lại `npm run tao-admin` với đúng tên đăng nhập để đặt mật khẩu mới.
- Hệ thống luôn giữ ít nhất một quản trị cao nhất đang hoạt động. Không ai tự khóa hay tự xóa được tài khoản của mình.

## Bảo mật

- Mật khẩu băm bằng scrypt, không lưu dạng gốc. Mật khẩu cần ít nhất 8 ký tự, có chữ và số.
- Phiên đăng nhập kéo dài 8 giờ, cookie HttpOnly, SameSite=Strict. Đổi mật khẩu, khóa hoặc đổi quyền thì phiên cũ hết hiệu lực.
- Sai mật khẩu 5 lần trong 15 phút thì tạm khóa đăng nhập 15 phút (theo tên đăng nhập và theo IP).
- Mọi yêu cầu sửa dữ liệu phải đến từ chính trang quản trị (chống CSRF). Có header CSP, chống nhúng iframe.
- Ảnh tải lên chỉ nhận JPG, PNG, WEBP (kiểm tra nội dung file), tối đa 5 MB.
- Mỗi lần lưu, bản cũ được sao lưu vào `data/saoluu/` (giữ 50 bản gần nhất). Mọi thao tác ghi vào `data/nhatky.json`.

Khi đưa lên mạng thật, nên chạy sau HTTPS (nginx hoặc IIS) và bật `COOKIE_SECURE=1`, `TRUST_PROXY=1`.

## Cấu trúc thư mục

```
server.js              Máy chủ: trang tĩnh + API
lib/auth.js            Tài khoản, mật khẩu, phiên đăng nhập
tools/tao-admin.js     Tạo hoặc đặt lại tài khoản quản trị cao nhất
data/noidung.json      Nội dung trang chiếu (năm, kế hoạch, chỉ số)
data/taikhoan.json     Tài khoản (tự tạo, KHÔNG đưa lên GitHub)
data/.secret           Khóa ký phiên đăng nhập (tự tạo, KHÔNG đưa lên GitHub)
public/index.html      Trang chiếu
public/quantri.html    Trang quản trị
public/js/, css/       Mã giao diện
public/assets/img/     Ảnh có sẵn (lấy từ hcmussh.edu.vn) và logo
public/uploads/        Ảnh tải lên qua trang quản trị
```

`.gitignore` đã loại các file tài khoản, khóa bí mật, nhật ký, sao lưu và ảnh tải lên.

## Trình chiếu

| Thao tác | Phím |
| --- | --- |
| Trang sau / trước | → ←, PageDown / PageUp, bấm chuột, vuốt |
| Toàn màn hình | F |
| Trang đầu / cuối | Home / End |

Màn ngang từ 1000px: trình chiếu 16:9 tự co theo màn hình. Điện thoại, máy tính bảng dọc: các trang xếp dọc để cuộn.

Mở `public/index.html` bằng Live Server (không chạy máy chủ) vẫn xem được trang chiếu, nhưng không đăng nhập hay sửa được.

## API

| Phương thức | Đường dẫn | Quyền |
| --- | --- | --- |
| GET | `/api/noidung` | Công khai |
| POST | `/api/dangnhap`, `/api/dangxuat` | Công khai |
| GET | `/api/toi`; POST `/api/toi/matkhau` | Đã đăng nhập |
| PUT | `/api/noidung/namhoc`, `/kehoach`, `/chiso` | Biên tập |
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
