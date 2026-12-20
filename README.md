# Hành trình chuyển đổi số USSH 2020–2030

Trang trình chiếu cho Hội nghị viên chức, người lao động của Trường ĐH Khoa học Xã hội và Nhân văn, ĐHQG-HCM. Gồm 12 trang: hành trình 2020–2025 theo từng năm, kết quả, các hệ thống đang vận hành, Đề án 2026–2030 và mục tiêu 2030. Có trang quản trị để nhập chỉ số.

## Chạy thử

Trang đọc dữ liệu từ `data/chiso.json`, nên phải mở qua máy chủ web, không mở trực tiếp file `index.html`.

- **VS Code:** cài extension Live Server (VS Code sẽ gợi ý), bấm chuột phải vào `index.html` → *Open with Live Server*.
- **Dòng lệnh:** `npm start` (cần Node.js), rồi mở địa chỉ được in ra.

## Trình chiếu

| Thao tác | Phím |
| --- | --- |
| Trang sau / trước | → ←, PageDown / PageUp, hoặc bấm chuột |
| Toàn màn hình | F |
| Trang đầu / cuối | Home / End |
| Quản trị chỉ số | nút ⚙ hoặc thêm `#quan-tri` vào địa chỉ |

- Màn hình ngang từ 1000px trở lên: chế độ trình chiếu 16:9, tự phóng theo màn hình.
- Điện thoại, máy tính bảng dọc: các trang xếp dọc, cuộn để xem.

## Sửa chỉ số

1. Mở trang quản trị (⚙), sửa hoặc thêm chỉ số, bấm **Lưu** ở từng dòng.
2. Chỉnh sửa được lưu trong trình duyệt của máy đó (localStorage). Máy khác chưa thấy.
3. Để mọi máy cùng thấy: bấm **Tải file chiso.json**, chép đè vào `data/chiso.json`, commit và push.

Cấu trúc một chỉ số:

```json
{ "nhom": "ketqua", "thutu": 1, "giatri": "32", "donvi": "", "ten": "hệ thống số đang vận hành", "ghichu": "Báo cáo tiến độ T9/2025" }
```

`nhom` là `ketqua` (Kết quả 2020–2025) hoặc `muctieu` (Mục tiêu 2030). Mỗi trang hiện tối đa 8 chỉ số.

## Cấu trúc thư mục

```
index.html        Nội dung 12 trang (mốc từng năm sửa trực tiếp ở đây)
css/style.css     Giao diện, gồm phần responsive cho điện thoại
js/app.js         Điều hướng, danh sách hệ thống, 17 phân hệ, trang quản trị
data/chiso.json   Các chỉ số
assets/img/       Ảnh lấy từ hcmussh.edu.vn và logo
```

## Nguồn số liệu

- Mốc và số hạng mục từng năm: dự toán Đề án CĐS 2022–2025, văn bản nội bộ.
- 32 hệ thống: báo cáo tiến độ phần mềm T9/2025.
- Kế hoạch 2026–2030: QĐ 1094/QĐ-XHNV-TCCB-PC ngày 03/06/2026.

Dự án dùng tài liệu nội bộ của Trường: để repo ở chế độ riêng tư (private).

## Hướng phát triển

- Thay localStorage bằng API trên máy chủ Trường (đăng nhập email trường) để nhiều người cùng cập nhật.
- Quản lý từng hạng mục của Đề án 2026–2030 theo mốc công việc.
