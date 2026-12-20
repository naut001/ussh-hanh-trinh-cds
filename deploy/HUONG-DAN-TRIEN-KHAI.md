# Hướng dẫn đưa lên máy chủ của Trường

Mô hình: người dùng → **HTTPS (nginx hoặc IIS)** → ứng dụng Node.js chỉ nghe ở `127.0.0.1:3000`. Không mở cổng 3000 ra ngoài.

```
Internet / mạng Trường ──443──▶ nginx/IIS (HTTPS, giới hạn tốc độ) ──▶ 127.0.0.1:3000 (Node, user riêng)
```

---

## A. Máy chủ Linux (Ubuntu/Debian), khuyến nghị

### 1. Cài Node.js LTS (20 hoặc 22) và nginx

```bash
sudo apt update && sudo apt install -y nginx
# Node.js LTS theo hướng dẫn chính thức tại https://nodejs.org (NodeSource hoặc gói của bản phân phối)
node --version   # cần 18 trở lên
```

### 2. Tạo user riêng, chép mã nguồn

```bash
sudo useradd --system --home /opt/ussh-cds --shell /usr/sbin/nologin usshcds
sudo mkdir -p /opt/ussh-cds
sudo cp -r ./ussh-hanh-trinh-cds/. /opt/ussh-cds/          # hoặc git clone repo riêng tư
sudo chown -R root:usshcds /opt/ussh-cds
sudo chmod -R o-rwx /opt/ussh-cds
# Chỉ 2 thư mục ứng dụng được ghi
sudo chown -R usshcds:usshcds /opt/ussh-cds/data /opt/ussh-cds/public/uploads
sudo chmod 750 /opt/ussh-cds/data
```

Mã nguồn thuộc `root`, ứng dụng chỉ đọc được. Nếu bị khai thác, kẻ tấn công cũng không sửa được mã.

### 3. Cấu hình

```bash
sudo cp /opt/ussh-cds/deploy/ussh-cds.env.example /etc/ussh-cds.env
sudo chmod 640 /etc/ussh-cds.env && sudo chown root:usshcds /etc/ussh-cds.env
sudo nano /etc/ussh-cds.env     # sửa ADMIN_ALLOW theo dải IP nội bộ thật, quyết định VIEW_ALLOW
```

### 4. Tạo tài khoản quản trị cao nhất

```bash
cd /opt/ussh-cds && sudo -u usshcds node tools/tao-admin.js <ten-dang-nhap>
```

Mật khẩu cần ít nhất 10 ký tự, có chữ và số, không chứa tên đăng nhập.

### 5. Chạy bằng systemd

```bash
sudo cp /opt/ussh-cds/deploy/ussh-cds.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now ussh-cds
sudo systemctl status ussh-cds
curl -s http://127.0.0.1:3000/api/suckhoe      # {"ok":true}
```

### 6. nginx và HTTPS

```bash
sudo cp /opt/ussh-cds/deploy/ussh-cds-proxy.conf /etc/nginx/
sudo cp /opt/ussh-cds/deploy/nginx-ussh-cds.conf /etc/nginx/conf.d/ussh-cds.conf
sudo nano /etc/nginx/conf.d/ussh-cds.conf     # sửa server_name và đường dẫn chứng chỉ
sudo nginx -t && sudo systemctl reload nginx
```

- Chứng chỉ: dùng chứng chỉ của Trường (`*.hcmussh.edu.vn`) do bộ phận quản trị mạng cấp, hoặc Let's Encrypt (`certbot --nginx`) nếu tên miền trỏ ra Internet.
- Nếu phía trước nginx còn một lớp cân bằng tải hoặc tường lửa ứng dụng của Trường, cấu hình `real_ip` của nginx để lấy đúng IP người dùng trước khi chuyển vào ứng dụng.

### 7. Tường lửa

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
# KHÔNG mở cổng 3000
```

### 8. Sao lưu

```bash
sudo mkdir -p /var/backups/ussh-cds && sudo chmod 700 /var/backups/ussh-cds
sudo crontab -e
# thêm dòng:
15 2 * * * /opt/ussh-cds/deploy/saoluu.sh
```

Nên chép tiếp thư mục sao lưu sang hệ thống sao lưu chung của Trường. Ngoài ra, mỗi lần lưu nội dung, ứng dụng tự giữ 50 bản cũ trong `data/saoluu/`.

### 9. Cập nhật phiên bản mới

```bash
cd /opt/ussh-cds
sudo git pull            # hoặc chép mã mới, GIỮ NGUYÊN data/ và public/uploads/
sudo -u usshcds npm test # 72 kiểm thử bảo mật phải đạt
sudo systemctl restart ussh-cds
```

---

## B. Máy chủ Windows (IIS)

1. Cài **Node.js LTS**, **IIS**, **URL Rewrite** và **Application Request Routing (ARR)**.
2. Chép thư mục dự án vào `C:\ussh-cds`.
3. Tạo user Windows thường (không phải Administrator), ví dụ `usshcds`. Chỉ cấp quyền **Modify** cho `C:\ussh-cds\data` và `C:\ussh-cds\public\uploads`; các thư mục khác chỉ **Read**.
4. Tạo tài khoản quản trị: `cd C:\ussh-cds` rồi `node tools\tao-admin.js <ten-dang-nhap>`.
5. Chạy ứng dụng như một dịch vụ bằng **NSSM** (nssm.cc):
   ```
   nssm install ussh-cds "C:\Program Files\nodejs\node.exe" C:\ussh-cds\server.js
   nssm set ussh-cds AppDirectory C:\ussh-cds
   nssm set ussh-cds ObjectName .\usshcds <mat-khau-user-windows>
   nssm set ussh-cds AppEnvironmentExtra PORT=3000 HOST=127.0.0.1 TRUST_PROXY=1 COOKIE_SECURE=1 ADMIN_ALLOW=10.0.0.0/8
   nssm start ussh-cds
   ```
6. Trong IIS: tạo site gắn chứng chỉ HTTPS của Trường, chép `deploy\web.config` vào thư mục gốc site. Bật proxy trong ARR, bật “Preserve client IP… X-Forwarded-For”, thêm `HTTP_X_FORWARDED_PROTO` vào Allowed Server Variables.
7. Windows Firewall: không mở cổng 3000.

---

## C. Kiểm tra trước khi mở cho mọi người

- [ ] `npm test` đạt 72/72 trên máy chủ
- [ ] Truy cập bằng `http://` thì tự chuyển sang `https://`
- [ ] Từ máy ngoài, `https://<ten-mien>:3000` không kết nối được
- [ ] Header có `Strict-Transport-Security` (xem trong DevTools > Network)
- [ ] Từ mạng ngoài, `/quantri.html` báo “Không được truy cập khu quản trị từ mạng này” (nếu đặt ADMIN_ALLOW)
- [ ] Đã quyết định trang chiếu công khai hay chỉ trong mạng nội bộ (`VIEW_ALLOW`), vì trang có số liệu nội bộ
- [ ] Mỗi người một tài khoản riêng, không dùng chung; chỉ 1–2 người có quyền Quản trị cao nhất
- [ ] Đã chạy thử sao lưu và khôi phục
- [ ] `data/taikhoan.json`, `data/.secret`, `/etc/ussh-cds.env` không nằm trong Git

## D. Khi có sự cố

| Tình huống | Cách xử lý |
| --- | --- |
| Nghi lộ mật khẩu một tài khoản | Quản trị cao nhất vào thẻ Tài khoản: **Khóa** (phiên đang mở mất hiệu lực ngay), rồi **Đặt lại mật khẩu** |
| Nghi lộ phiên đăng nhập của mọi người | Xóa `data/.secret` rồi khởi động lại dịch vụ: mọi người phải đăng nhập lại |
| Quên mật khẩu quản trị cao nhất | Trên máy chủ: `sudo -u usshcds node tools/tao-admin.js <ten>` |
| Nội dung bị sửa sai hoặc phá | Xem thẻ Nhật ký (ai, IP nào, lúc nào); chép một bản trong `data/saoluu/` đè lên `data/noidung.json` |
| Máy chủ lỗi | `journalctl -u ussh-cds -n 200` (Linux) hoặc log NSSM (Windows) |
