// Cấu hình nguồn dữ liệu.
// Để trống supabaseUrl: dùng máy chủ server.js (dữ liệu trong thư mục data/).
// Điền supabaseUrl và supabaseKey: trang chiếu và trang quản trị đọc, ghi vào Supabase.
//
// supabaseKey là khóa CÔNG KHAI (Publishable key, dạng sb_publishable_..., hoặc "anon" key cũ).
// Khóa này được phép nằm trong mã nguồn web; quyền ghi do chính sách bảo mật trong cơ sở dữ liệu quyết định.
// TUYỆT ĐỐI KHÔNG điền Secret key / service_role key vào đây.
window.CDS_CAUHINH = {
  supabaseUrl: '',
  supabaseKey: ''
};
