# Bảo mật

Tóm tắt các nguy cơ đã xét và biện pháp đang có. Kiểm chứng bằng `npm test` (72 kiểm thử tự động).

## Biện pháp theo nguy cơ

| Nguy cơ | Biện pháp |
| --- | --- |
| **Dò, đoán mật khẩu** | Mật khẩu băm scrypt có muối riêng, so sánh thời gian cố định. Sai 5 lần trong 15 phút thì tạm khóa 15 phút (theo tên và theo IP), mỗi lần sai bị trễ 0,4–0,8 giây. nginx giới hạn thêm 5 lần đăng nhập mỗi phút |
| **Mật khẩu yếu** | Ít nhất 10 ký tự, có chữ và số, không chứa tên đăng nhập, chặn chuỗi phổ biến (password, admin, ussh, 123456…) |
| **Mật khẩu do người khác cấp** | Tài khoản mới hoặc vừa được đặt lại mật khẩu phải tự đổi ở lần đăng nhập đầu, chưa đổi thì không làm được gì |
| **Đánh cắp, giả mạo phiên** | Cookie ký HMAC-SHA256, HttpOnly, SameSite=Strict, Secure và tiền tố `__Host-` khi chạy HTTPS. Phiên tối đa 8 giờ, tự hết sau 60 phút không thao tác. Đăng xuất là vô hiệu phiên ngay. Đổi mật khẩu, khóa hoặc đổi quyền thì mọi phiên cũ của người đó mất hiệu lực |
| **Giả mạo yêu cầu (CSRF)** | Ba lớp: SameSite=Strict, bắt header riêng `X-Requested-With`, kiểm tra `Origin` và `Sec-Fetch-Site`. Chỉ nhận JSON |
| **Chèn mã (XSS)** | Mọi nội dung hiển thị bằng `textContent`, không dùng `innerHTML` với dữ liệu. CSP chặt: không cho script hay style nội tuyến, không plugin, ảnh chỉ từ chính trang |
| **Chèn dữ liệu xấu** | Máy chủ kiểm tra từng trường theo kiểu trang: giới hạn độ dài, chỉ nhận màu dạng #RRGGBB, ảnh chỉ trong `assets/img` hoặc `uploads`, mã QR chỉ `http(s)`, bỏ trường lạ |
| **Tải lên file độc** | Chỉ JPG/PNG/WEBP, kiểm tra chữ ký nội dung file (không tin đuôi file), tên file ngẫu nhiên, tối đa 5 MB mỗi ảnh, 300 MB tổng, 30 ảnh mỗi giờ mỗi người. Phục vụ với `nosniff` |
| **Đọc file trái phép** | Chỉ phục vụ thư mục `public/`, chặn `..`, `\`, ký tự null, file ẩn, liên kết tượng trưng; chỉ phục vụ các kiểu file đã liệt kê. Dữ liệu và tài khoản nằm ngoài `public/` |
| **Leo quyền** | Mọi quyền kiểm tra ở máy chủ. Biên tập không xem hay sửa được tài khoản và nhật ký. Luôn giữ ít nhất một quản trị cao nhất; không tự khóa hay tự xóa mình |
| **Nhúng trang để lừa bấm (clickjacking)** | `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN` |
| **Giả IP để vượt giới hạn** | Chỉ tin `X-Forwarded-For` khi bật `TRUST_PROXY`, và chỉ lấy phần tử cuối do proxy của mình thêm vào |
| **Truy cập khu quản trị từ ngoài** | `ADMIN_ALLOW`: chỉ dải IP nội bộ/VPN mới mở được trang quản trị và API sửa. `VIEW_ALLOW`: có thể giới hạn cả trang chiếu |
| **Làm nghẽn máy chủ** | Giới hạn 240 yêu cầu API/phút/IP, 60 lần ghi/phút/IP; timeout header 15 giây (chống slowloris), giới hạn kích thước yêu cầu và độ dài URL. nginx giới hạn thêm số kết nối |
| **Nghe lén đường truyền** | Bắt buộc HTTPS qua nginx/IIS, HSTS 1 năm |
| **Máy chủ bị chiếm quyền** | Không chạy bằng root (ứng dụng tự từ chối); systemd khóa hệ thống file, chỉ cho ghi `data/` và `uploads/`; Node chỉ nghe ở 127.0.0.1 |
| **Mất, hỏng dữ liệu** | Ghi file nguyên tử (ghi tạm rồi đổi tên), tự giữ 50 bản nội dung cũ, kịch bản sao lưu hằng ngày |
| **Không truy vết được** | Nhật ký ghi người, IP, thời điểm cho đăng nhập (cả đăng nhập sai), mọi lần sửa, tải ảnh, thao tác tài khoản |
| **Lộ bí mật qua mã nguồn** | `.gitignore` loại tài khoản, khóa ký phiên, nhật ký, sao lưu, ảnh tải lên, file cấu hình môi trường. Không có thư viện ngoài nên không có rủi ro chuỗi cung ứng |

## Chưa có (nên làm khi mở rộng)

- **Xác thực hai bước** hoặc **đăng nhập bằng tài khoản email Trường (SSO)**. Hiện dựa vào mật khẩu và giới hạn mạng `ADMIN_ALLOW`.
- **Chống tấn công từ chối dịch vụ quy mô lớn**: cần tường lửa của Trường hoặc dịch vụ CDN phía trước.
- **Quét mã độc ảnh tải lên**: ảnh đã được kiểm tra định dạng, nhưng chưa được mã hóa lại.
- **Giám sát tập trung**: nên đẩy log của nginx và ứng dụng về hệ thống giám sát chung của Trường.

## Việc của người vận hành

1. Chỉ 1–2 người giữ quyền Quản trị cao nhất; mỗi người một tài khoản riêng.
2. Đặt `ADMIN_ALLOW` theo dải IP nội bộ hoặc VPN thật của Trường.
3. Quyết định trang chiếu công khai hay nội bộ (`VIEW_ALLOW`): trang có số liệu từ văn bản nội bộ.
4. Khóa ngay tài khoản của người chuyển công tác.
5. Xem thẻ Nhật ký định kỳ, chú ý các lần “Đăng nhập sai”.
6. Cập nhật Node.js LTS khi có bản vá bảo mật; chạy `npm test` sau mỗi lần cập nhật.
