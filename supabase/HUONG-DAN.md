# Dùng Supabase làm cơ sở dữ liệu

Khi bật Supabase, trang chiếu và trang quản trị đọc, ghi thẳng vào Supabase. Vì vậy trang chạy được trên GitHub Pages mà không cần máy chủ riêng.

**Chỉ có MỘT tài khoản quản trị.** Tài khoản này nằm trên Supabase, nên máy nào, trình duyệt nào cũng đăng nhập bằng cùng email và mật khẩu.

## Dữ liệu nằm ở đâu

| Nơi trong Supabase | Chứa gì |
|---|---|
| Bảng `noidung` (1 dòng) | Toàn bộ trang chiếu, cài đặt, chỉ số |
| Bảng `noidung_lichsu` | 50 bản cũ gần nhất, tự lưu mỗi lần bấm Lưu |
| Bảng `nhatky` | Ai lưu gì, lúc nào |
| Bảng `quantri` | Email được quyền quản trị |
| Storage, bucket `anh` | Ảnh tải lên (tối đa 5 MB, JPG/PNG/WEBP) |
| Authentication → Users | Tài khoản đăng nhập duy nhất |

## Cài đặt (làm một lần, khoảng 10 phút)

1. **Tạo dự án.** Vào https://supabase.com, đăng nhập (có thể bằng GitHub), bấm **New project**.
   - Region: chọn **Southeast Asia (Singapore)** để gần Việt Nam nhất.
   - Database password: đặt mật khẩu mạnh và cất riêng. Trang web không dùng mật khẩu này.

2. **Tạo bảng và phân quyền.**
   1. Vào **SQL Editor → New query**.
   2. Mở file `supabase/1-cai-dat.sql`. Ở dòng `insert into public.quantri`, **sửa email** thành email bạn sẽ dùng để đăng nhập.
   3. Dán toàn bộ nội dung file vào ô truy vấn và bấm **Run**.

3. **Nạp nội dung ban đầu.** Tạo một query mới, dán toàn bộ file `supabase/2-du-lieu-ban-dau.sql`, rồi bấm **Run**.

4. **Tắt tự đăng ký.** Vào **Authentication → Sign In / Providers**, tắt **Allow new users to sign up**.
   Nhờ vậy không ai tự tạo được tài khoản. Ngay cả khi ai đó có tài khoản, họ cũng không ghi được nếu email không nằm trong bảng `quantri`.

5. **Tạo tài khoản duy nhất.**
   1. Vào **Authentication → Users → Add user → Create new user**.
   2. Nhập **đúng email đã điền ở bước 2** và một mật khẩu (ít nhất 10 ký tự, có chữ và số).
   3. Tích **Auto Confirm User**.

6. **Lấy địa chỉ và khóa công khai.** Vào **Project Settings → API Keys** (hoặc **Data API**) và chép hai giá trị:
   - **Project URL**, dạng `https://xxxx.supabase.co`
   - **Publishable key**, dạng `sb_publishable_...` (dự án cũ thì dùng `anon public`)

   > ⚠️ KHÔNG dùng **Secret key** hay **service_role**. Khóa đó có toàn quyền, không bao giờ được đưa vào trang web. Nếu lỡ dán, trang sẽ từ chối chạy.

7. **Điền vào `public/js/cauhinh.js`:**
   ```js
   window.CDS_CAUHINH = {
     supabaseUrl: 'https://xxxx.supabase.co',
     supabaseKey: 'sb_publishable_...'
   };
   ```
   Commit file này và đẩy lên GitHub. GitHub Pages sẽ tự dựng lại trang, có cả trang quản trị.

## Sử dụng hằng ngày

- **Sửa nội dung:** vào `…/quantri.html`, đăng nhập bằng email và mật khẩu ở bước 5, sửa rồi bấm **Lưu**. Trang chiếu đọc nội dung mới khi tải lại.
- **Đổi mật khẩu:** bấm nút **Đổi mật khẩu** trong trang quản trị.
- **Quên mật khẩu:** vào Supabase, **Authentication → Users**, chọn tài khoản, rồi đặt lại mật khẩu.
- **Khôi phục bản cũ:** chạy trong SQL Editor:
  ```sql
  select id, luc, nguoisua from public.noidung_lichsu order by id desc;
  update public.noidung set data = (select data from public.noidung_lichsu where id = <số>), capnhat = now() where id = 1;
  ```
- **Đổi email quản trị:** thêm email mới vào bảng `quantri` và xóa email cũ, rồi đổi email của tài khoản trong Authentication cho khớp.

## Lưu ý gói miễn phí

- **Tạm dừng khi không dùng:** dự án tự tạm dừng nếu gần như không có truy cập trong khoảng 1 tuần. Supabase gửi email báo trước. Vài ngày trước hội nghị, bạn nên mở trang chiếu hoặc trang quản trị một lần.
- **Không sao lưu tự động hằng ngày:** thỉnh thoảng nên chép dữ liệu ra ngoài, hoặc dùng bảng `noidung_lichsu` để khôi phục.
- **Dữ liệu ở nước ngoài:** dữ liệu nằm trên máy chủ ở Singapore. Nên hỏi Trường xem có quy định gì về việc này không.

## Quay lại dùng máy chủ của Trường

Để trống `supabaseUrl` trong `cauhinh.js`. Khi đó `server.js` dùng lại thư mục `data/` như trước.

## Thử trên máy khi chưa có dự án Supabase

```bash
node tests/supabase-gia-lap.js        # in ra email và mật khẩu thử
```
Tạm điền `supabaseUrl: 'http://127.0.0.1:54321'` và `supabaseKey: 'gia-lap'` vào `cauhinh.js`, rồi chạy `npm start`. **Nhớ trả `cauhinh.js` về như cũ trước khi commit.**
