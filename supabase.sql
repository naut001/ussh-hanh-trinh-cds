-- =====================================================================
-- Hành trình chuyển đổi số USSH: cài đặt cơ sở dữ liệu Supabase
-- Dán CẢ FILE vào Supabase Dashboard → SQL Editor → New query → Run.
-- Chạy lại cũng không sao: không xóa, không ghi đè dữ liệu đã có.
--
-- Mô hình quyền:
--   • Ai cũng ĐỌC được nội dung trang chiếu (để trình chiếu, kể cả trên GitHub Pages).
--   • Chỉ email có trong bảng quantri mới GHI được, và chỉ qua hàm luu_phan.
--   • Không ai ghi thẳng vào bảng; khóa công khai (publishable/anon) không sửa được gì.
-- =====================================================================

-- ------------------------------------------------------------ 0. EMAIL QUẢN TRỊ
-- Mỗi email ở đây phải trùng một tài khoản tạo ở Authentication → Users.
-- Tài khoản @hcmussh.edu.vn đăng nhập được bằng tên ngắn (ví dụ gõ "usshcds" thay cho usshcds@hcmussh.edu.vn).
-- Thu hồi quyền:  delete from public.quantri where email = '...';  (rồi xóa user trong Authentication → Users)
create table if not exists public.quantri (email text primary key check (email = lower(email)));
insert into public.quantri (email) values
  ('minhtuan@hcmussh.edu.vn'),   -- quản trị chính
  ('usshcds@hcmussh.edu.vn')     -- tài khoản dùng chung, cấp cho người được nhờ chỉnh sửa
on conflict do nothing;

-- ------------------------------------------------------------ 1. BẢNG
create table if not exists public.noidung (
  id        int primary key default 1 check (id = 1),           -- chỉ một dòng
  data      jsonb not null check (jsonb_typeof(data) = 'object'),
  capnhat   timestamptz not null default now(),
  nguoisua  text,
  constraint noidung_toida_2mb check (pg_column_size(data) < 2000000)
);

create table if not exists public.noidung_lichsu (              -- giữ 50 bản gần nhất
  id        bigserial primary key,
  data      jsonb not null,
  luc       timestamptz not null default now(),
  nguoisua  text
);

create table if not exists public.nhatky (
  id     bigserial primary key,
  luc    timestamptz not null default now(),
  nguoi  text,
  viec   text not null check (length(viec) <= 300)
);

alter table public.quantri        enable row level security;
alter table public.noidung        enable row level security;
alter table public.noidung_lichsu enable row level security;
alter table public.nhatky         enable row level security;

-- Quyền mức bảng: chặn mọi thao tác ghi trực tiếp từ trình duyệt.
revoke all on public.quantri, public.noidung, public.noidung_lichsu, public.nhatky from anon, authenticated;
-- Người xem chỉ đọc được cột nội dung, KHÔNG đọc được nguoisua (email quản trị).
grant select (id, data, capnhat) on public.noidung to anon, authenticated;
grant select on public.nhatky, public.noidung_lichsu to authenticated;

-- ------------------------------------------------------------ 2. HÀM KIỂM TRA QUYỀN
create or replace function public.la_quantri()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce(auth.role() = 'authenticated', false)
     and exists (select 1 from public.quantri q where q.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.la_quantri() from public;
grant execute on function public.la_quantri() to anon, authenticated;

-- ------------------------------------------------------------ 3. CHÍNH SÁCH ĐỌC (RLS)
drop policy if exists "ai cung doc noi dung" on public.noidung;
create policy "ai cung doc noi dung" on public.noidung for select to anon, authenticated using (true);

drop policy if exists "quan tri doc nhat ky" on public.nhatky;
create policy "quan tri doc nhat ky" on public.nhatky for select to authenticated using (public.la_quantri());

drop policy if exists "quan tri doc lich su" on public.noidung_lichsu;
create policy "quan tri doc lich su" on public.noidung_lichsu for select to authenticated using (public.la_quantri());
-- Không có policy insert/update/delete: mọi thay đổi đi qua hàm bên dưới.

-- ------------------------------------------------------------ 4. HÀM LƯU NỘI DUNG
create or replace function public.luu_phan(phan text, giatri jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  nguoi text := lower(coalesce(auth.jwt() ->> 'email', ''));
  kq jsonb;
begin
  if not public.la_quantri() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  if phan not in ('caidat', 'chiso', 'trang') then
    raise exception 'Phần dữ liệu không hợp lệ' using errcode = '22023';
  end if;
  if (phan = 'caidat' and jsonb_typeof(giatri) <> 'object')
     or (phan <> 'caidat' and jsonb_typeof(giatri) <> 'array') then
    raise exception 'Kiểu dữ liệu không hợp lệ' using errcode = '22023';
  end if;
  if phan = 'trang' and jsonb_array_length(giatri) > 60 then
    raise exception 'Tối đa 60 trang chiếu' using errcode = '22023';
  end if;
  if phan = 'chiso' and jsonb_array_length(giatri) > 100 then
    raise exception 'Tối đa 100 chỉ số' using errcode = '22023';
  end if;

  -- sao lưu bản cũ, chỉ giữ 50 bản
  insert into public.noidung_lichsu (data, nguoisua)
    select n.data, n.nguoisua from public.noidung n where n.id = 1;
  delete from public.noidung_lichsu
    where id not in (select id from public.noidung_lichsu order by id desc limit 50);

  update public.noidung
     set data = jsonb_set(jsonb_set(data, array[phan], giatri, true), '{capnhat}', to_jsonb(now()), true),
         capnhat = now(),
         nguoisua = nguoi
   where id = 1
  returning data -> phan into kq;
  if kq is null then
    raise exception 'Chưa có dữ liệu ban đầu: chạy lại file supabase.sql' using errcode = 'P0002';
  end if;

  insert into public.nhatky (nguoi, viec) values (nguoi, 'Lưu ' || case phan
    when 'trang' then 'trang chiếu (' || jsonb_array_length(giatri) || ' trang)'
    when 'chiso' then 'chỉ số (' || jsonb_array_length(giatri) || ' chỉ số)'
    else 'cài đặt chung' end);
  return kq;
end;
$$;
revoke all on function public.luu_phan(text, jsonb) from public, anon;
grant execute on function public.luu_phan(text, jsonb) to authenticated;

-- Khôi phục một bản trong lịch sử (dùng trong SQL Editor khi cần):
--   select id, luc, nguoisua from public.noidung_lichsu order by id desc;
--   update public.noidung set data = (select data from public.noidung_lichsu where id = <số>), capnhat = now() where id = 1;

create or replace function public.ghi_nhatky(viec text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.la_quantri() then
    raise exception 'Không có quyền' using errcode = '42501';
  end if;
  insert into public.nhatky (nguoi, viec)
    values (lower(coalesce(auth.jwt() ->> 'email', '')), left(coalesce(viec, ''), 300));
  delete from public.nhatky where id not in (select id from public.nhatky order by id desc limit 2000);
end;
$$;
revoke all on function public.ghi_nhatky(text) from public, anon;
grant execute on function public.ghi_nhatky(text) to authenticated;

-- ------------------------------------------------------------ 5. KHO ẢNH, KHO NHẠC
-- Công khai để trình chiếu; chỉ quản trị được tải lên, xóa.
--   anh:  tối đa 5 MB, JPG/PNG/WEBP
--   nhac: tối đa 15 MB, MP3/M4A/OGG (nhạc nền)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anh', 'anh', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nhac', 'nhac', true, 15728640, array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg'])
on conflict (id) do update
  set public = true, file_size_limit = 15728640, allowed_mime_types = array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg'];

drop policy if exists "quan tri xem danh sach anh" on storage.objects;
create policy "quan tri xem danh sach anh" on storage.objects for select to authenticated
  using (bucket_id in ('anh', 'nhac') and public.la_quantri());

drop policy if exists "quan tri tai anh len" on storage.objects;
create policy "quan tri tai anh len" on storage.objects for insert to authenticated
  with check (public.la_quantri() and (
    (bucket_id = 'anh'  and name ~ '^[0-9]{8}-[0-9a-f]{12}\.(jpg|png|webp)$') or
    (bucket_id = 'nhac' and name ~ '^[0-9]{8}-[0-9a-f]{12}\.(mp3|m4a|ogg)$')));

drop policy if exists "quan tri xoa anh" on storage.objects;
create policy "quan tri xoa anh" on storage.objects for delete to authenticated
  using (bucket_id in ('anh', 'nhac') and public.la_quantri());

-- ------------------------------------------------------------ 6. DỮ LIỆU BAN ĐẦU (tools/xem-thu.js cũng đọc khối này làm dữ liệu giả lập)
-- Nếu Supabase đã có nội dung thì lệnh này không ghi đè.
-- Muốn nạp lại từ đầu (mất nội dung đang có): đổi "do nothing" thành
--   do update set data = excluded.data, capnhat = now()
insert into public.noidung (id, data) values (1, $noidung${
  "phienban": 3,
  "capnhat": "2026-12-21",
  "caidat": {
    "tieudetab": "Hành trình chuyển đổi số USSH 2020–2030",
    "mauchinh": "#00689D",
    "maunhan": "#F5B800",
    "maunen": "#04223f",
    "hieuung": true,
    "sotrang": true,
    "nutquantri": true,
    "thanhnam": {
      "bat": true,
      "tu": 2020,
      "den": 2030,
      "hientai": 2025
    },
    "tuchay": {
      "bat": false,
      "tudong": false,
      "giay": 10,
      "lap": true
    },
    "ghichu": {
      "bat": true
    },
    "qr": {
      "bat": false,
      "url": "",
      "chuthich": "Quét để xem lại trên điện thoại"
    }
  },
  "trang": [
    {
      "id": "t119f6e",
      "kieu": "bia",
      "bat": true,
      "ten": "Bìa",
      "moc": "",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/campus.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 80,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Giới thiệu: nhìn lại 5 năm chuyển đổi số và kế hoạch đến 2030.",
      "sukien": "Hội nghị viên chức, người lao động",
      "tieude1": "Hành trình",
      "tieude2": "chuyển đổi số",
      "phude": "Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM\nNhìn lại 2020–2025 · Hướng tới 2030",
      "hienlogo": true
    },
    {
      "id": "t5953e7",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2020",
      "moc": "2020",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/campus.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2020",
      "nhan": "Đặt nền hạ tầng",
      "tieude": "Chuẩn bị “đường ray” cho mọi hệ thống số",
      "sohangmuc": "",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "10/2020",
          "noidung": "Phòng máy chủ tại cơ sở Linh Xuân đi vào vận hành"
        },
        {
          "nhan": "2019–2021",
          "noidung": "Nâng cấp máy chủ, lưu trữ, mạng và bảo mật"
        },
        {
          "nhan": "Hạ tầng",
          "noidung": "Hệ thống quản lý mạng, sao lưu, ảo hóa"
        }
      ]
    },
    {
      "id": "t2eb2ff",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2021",
      "moc": "2021",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/laptop.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2021",
      "nhan": "Định hướng",
      "tieude": "Chuyển đổi số trở thành chủ trương của Nhà trường",
      "sohangmuc": "",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "07/05/2021",
          "noidung": "Đảng ủy Trường ban hành Nghị quyết 07-NQ/ĐU về chuyển đổi số"
        },
        {
          "nhan": "09/2021",
          "noidung": "Hội đồng đánh giá luận văn, luận án trực tuyến"
        },
        {
          "nhan": "11/2021",
          "noidung": "Đào tạo trực tuyến kết hợp truyền thống"
        },
        {
          "nhan": "2021–2022",
          "noidung": "Hệ thống học tập trực tuyến LMS đưa vào sử dụng"
        }
      ]
    },
    {
      "id": "tdc77a4",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2022",
      "moc": "2022",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/green.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2022",
      "nhan": "Đề án chuyển đổi số",
      "tieude": "Bắt đầu số hóa công tác quản trị",
      "sohangmuc": "13",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "04/01/2022",
          "noidung": "Phê duyệt Đề án chuyển đổi số trong công tác quản trị giai đoạn 2021–2025"
        },
        {
          "nhan": "Đào tạo",
          "noidung": "Đăng ký môn học, thời khóa biểu, quản lý tuyển sinh"
        },
        {
          "nhan": "Hành chính",
          "noidung": "Công văn, lịch công tác, phòng họp, kiểm phiếu"
        },
        {
          "nhan": "Tài chính",
          "noidung": "Quản lý học phí, gạch nợ liên kết ngân hàng"
        }
      ]
    },
    {
      "id": "t091a34",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2023",
      "moc": "2023",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/reading.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2023",
      "nhan": "Mở rộng",
      "tieude": "Dữ liệu được chuẩn hóa, website về chung một nhà",
      "sohangmuc": "35",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "Hạ tầng",
          "noidung": "Tường lửa bảo vệ hệ thống; website các đơn vị chuyển về máy chủ của Trường"
        },
        {
          "nhan": "Dữ liệu",
          "noidung": "Chuẩn hóa dữ liệu sinh viên; đồng bộ dữ liệu với ĐHQG-HCM"
        },
        {
          "nhan": "Người học",
          "noidung": "Khảo sát trực tuyến, chatbot giai đoạn 1, ứng dụng di động"
        },
        {
          "nhan": "Đào tạo",
          "noidung": "Lịch thi, phòng học, thời khóa biểu cho sinh viên"
        }
      ]
    },
    {
      "id": "t5350cd",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2024",
      "moc": "2024",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/grad.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2024",
      "nhan": "Tăng tốc",
      "tieude": "Dịch vụ số đến tay người học và viên chức",
      "sohangmuc": "60",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "01/2024",
          "noidung": "Ra mắt ứng dụng USSH-VNUHCM (iOS, Android), tích hợp thẻ điện tử"
        },
        {
          "nhan": "01–02/2024",
          "noidung": "Tra cứu văn bằng, chứng chỉ trực tuyến; Không gian văn hóa Hồ Chí Minh (18/02/2024)"
        },
        {
          "nhan": "Hành chính",
          "noidung": "Ký số trên ứng dụng, lịch công tác toàn trường, thanh toán học phí mã QR"
        },
        {
          "nhan": "Quản trị",
          "noidung": "Dữ liệu dùng chung, quản lý Đảng viên, đánh giá viên chức và người lao động"
        }
      ]
    },
    {
      "id": "tf27835",
      "kieu": "nam",
      "bat": true,
      "ten": "Năm 2025",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/crowd.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 85,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2025",
      "nhan": "Hoàn thiện",
      "tieude": "Khép lại giai đoạn 1, chuẩn bị giai đoạn mới",
      "sohangmuc": "27",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "14/04/2025",
          "noidung": "Chương trình đột phá khoa học công nghệ, đổi mới sáng tạo và chuyển đổi số (NQ 57-NQ/TW)"
        },
        {
          "nhan": "Tuyển sinh",
          "noidung": "Tuyển sinh đại học nhiều phân hệ, tuyển sinh và quản lý sau đại học, xét tốt nghiệp"
        },
        {
          "nhan": "Dữ liệu",
          "noidung": "Số hóa bổ sung văn bằng, chứng chỉ; sao lưu dữ liệu đám mây; quản lý cây xanh GreenUNI"
        },
        {
          "nhan": "Con người",
          "noidung": "Bình dân học vụ số (05–10/2025), tập huấn AI; 610 người góp ý cho giai đoạn mới"
        }
      ]
    },
    {
      "id": "te6b5c4",
      "kieu": "chiso",
      "bat": true,
      "ten": "Kết quả 2020–2025",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Kết quả 2020–2025",
      "tieude": "Những con số của *5 năm*",
      "nhom": "ketqua",
      "toida": 8,
      "hienphanhe": false
    },
    {
      "id": "tc307ab",
      "kieu": "hethong",
      "bat": true,
      "ten": "Hệ thống đang vận hành",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Hệ thống số của Trường",
      "tieude": "*32* hệ thống đang vận hành",
      "chuthich": "Các hệ thống tiếp tục được nâng cấp, hoàn thiện trong giai đoạn 2026–2030.",
      "nhomht": [
        {
          "ten": "Đào tạo",
          "mau": "#2aa3e0",
          "ds": [
            "Tuyển sinh đại học",
            "Quản lý đào tạo đại học",
            "Tuyển sinh sau đại học",
            "Quản lý đào tạo sau đại học",
            "Học tập trực tuyến LMS",
            "Tra cứu điểm, chứng chỉ",
            "Đăng ký thi tiếng Anh 6 bậc"
          ]
        },
        {
          "ten": "Người học",
          "mau": "#2fbf71",
          "ds": [
            "Ứng dụng USSH-VNUHCM (thẻ điện tử)",
            "Tra cứu văn bằng trực tuyến",
            "Quản lý sinh viên",
            "Quản lý sinh viên mới",
            "Đăng ký lễ tốt nghiệp",
            "Khảo sát trực tuyến"
          ]
        },
        {
          "ten": "Hành chính",
          "mau": "#f39c12",
          "ds": [
            "Văn phòng điện tử e-Office & ký số",
            "Công văn đi, đến",
            "Quản lý phòng họp",
            "Lịch công tác",
            "Kết luận của Ban Giám hiệu",
            "Điểm danh cuộc họp"
          ]
        },
        {
          "ten": "Tổ chức – Đảng – Đoàn",
          "mau": "#e5484d",
          "ds": [
            "Thông tin cán bộ",
            "Đánh giá viên chức",
            "Quản lý Đảng viên",
            "Không gian văn hóa Hồ Chí Minh"
          ]
        },
        {
          "ten": "Tài chính",
          "mau": "#a970ff",
          "ds": [
            "Quản lý học phí",
            "Thu học phí trung tâm",
            "Lương, thuế, bảo hiểm",
            "Thù lao giảng dạy",
            "Giao nhận hồ sơ",
            "Kế toán",
            "Hóa đơn điện tử"
          ]
        },
        {
          "ten": "Dữ liệu và cơ sở vật chất",
          "mau": "#F5B800",
          "ds": [
            "Dữ liệu dùng chung, bảo đảm chất lượng",
            "Quản lý cây xanh GreenUNI"
          ]
        }
      ]
    },
    {
      "id": "tdfdb73",
      "kieu": "truocsau",
      "bat": false,
      "ten": "Trước và sau",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Cần kiểm tra lại câu chữ cột \"Trước\" với các phòng ban trước khi bật trang này.",
      "nhan": "Thay đổi trong công việc hằng ngày",
      "tieude": "Trước và *sau* chuyển đổi số",
      "dong": [
        {
          "viec": "Xin giấy chứng nhận sinh viên",
          "truoc": "Nộp đơn giấy, chờ xử lý tại phòng",
          "sau": "Đăng ký trực tuyến"
        },
        {
          "viec": "Tra cứu văn bằng",
          "truoc": "Gửi công văn, chờ xác minh",
          "sau": "Tra cứu trực tuyến"
        },
        {
          "viec": "Ký văn bản",
          "truoc": "Trình ký bản giấy",
          "sau": "Ký số trên ứng dụng"
        },
        {
          "viec": "Đóng học phí",
          "truoc": "Nộp tại quầy",
          "sau": "Thanh toán bằng mã QR"
        }
      ]
    },
    {
      "id": "t47cb80",
      "kieu": "tiengnoi",
      "bat": false,
      "ten": "Tiếng nói người dùng",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/crowd.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 90,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Thay bằng câu trích thật từ khảo sát trước khi bật trang này.",
      "nhan": "Tiếng nói người dùng",
      "tieude": "610 người đã góp ý",
      "trich": [
        {
          "noidung": "Điền câu trích từ khảo sát sinh viên.",
          "nguoi": "Sinh viên"
        },
        {
          "noidung": "Điền câu trích từ khảo sát giảng viên.",
          "nguoi": "Giảng viên"
        }
      ]
    },
    {
      "id": "t495bf2",
      "kieu": "kehoach",
      "bat": true,
      "ten": "Đề án 2026–2030",
      "moc": "2026",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Giai đoạn 2026–2030",
      "tieude": "Đề án chuyển đổi số *2026–2030*",
      "mota": "Phê duyệt ngày 03/06/2026 (QĐ 1094). 42 dự án, 144 hạng mục theo 4 lớp kiến trúc: từ hạ tầng và dữ liệu nền đến dịch vụ số, AI và công nghệ chuyên sâu.",
      "cot": [
        {
          "nam": "2026",
          "uutien": "Ưu tiên 1",
          "ten": "Nền tảng",
          "muc": [
            "Phòng máy chủ, máy chủ AI, lưu trữ, sao lưu",
            "Mạng, tường lửa, Wi-Fi",
            "Website, ứng dụng cho đơn vị",
            "Tích hợp và kiến trúc dữ liệu"
          ]
        },
        {
          "nam": "2027",
          "uutien": "Ưu tiên 2",
          "ten": "Hoàn thiện nghiệp vụ",
          "muc": [
            "Không gian học tập tại Thư viện",
            "Giám sát an toàn thông tin tập trung",
            "Đào tạo sau đại học, hệ thống QAIS",
            "Hồ sơ học tập suốt đời, văn bằng số"
          ]
        },
        {
          "nam": "2028",
          "uutien": "Ưu tiên 3",
          "ten": "Khai thác dữ liệu",
          "muc": [
            "Kho dữ liệu dùng chung, kho CSDL lớn",
            "Chatbot tuyển sinh, trợ lý học tập LMS",
            "Nâng cấp QAIS kiểm định CTĐT",
            "Quản trị nội bộ, tài chính, khảo thí"
          ]
        },
        {
          "nam": "2029",
          "uutien": "Ưu tiên 4",
          "ten": "AI và nhận diện",
          "muc": [
            "Nhận diện khuôn mặt ra vào",
            "Camera AI an ninh",
            "AI hỗ trợ học tập, đào tạo",
            "Cá nhân hóa lộ trình học"
          ]
        },
        {
          "nam": "2030",
          "uutien": "Ưu tiên 5",
          "ten": "Dự báo, chuyên sâu",
          "muc": [
            "Chương trình đào tạo về AI",
            "Dự báo nhu cầu đào tạo",
            "Điểm danh QR, RFID",
            "VR/AR tham quan, hiện vật"
          ]
        }
      ]
    },
    {
      "id": "t9585c9",
      "kieu": "chiso",
      "bat": true,
      "ten": "Mục tiêu 2030",
      "moc": "2030",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/future.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 93,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Mục tiêu đến 2030",
      "tieude": "Quản trị số dựa trên *dữ liệu*",
      "nhom": "muctieu",
      "toida": 8,
      "hienphanhe": true
    },
    {
      "id": "td44382",
      "kieu": "camon",
      "bat": true,
      "ten": "Cảm ơn",
      "moc": "2030",
      "giay": 0,
      "nen": {
        "kieu": "gradient",
        "anh": "",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 0,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Ghi nhận",
      "tieude": "Cảm ơn các đơn vị đã *đồng hành*",
      "ds": [
        "Ban Giám hiệu, Đảng ủy Trường",
        "Tổ Công nghệ thông tin và Dữ liệu, Trung tâm Tin học",
        "Các phòng, ban chức năng",
        "Các khoa, bộ môn, trung tâm",
        "Đoàn Thanh niên, Hội Sinh viên",
        "Đơn vị phát triển phần mềm đối tác"
      ]
    },
    {
      "id": "t832b19",
      "kieu": "ket",
      "bat": true,
      "ten": "Kết thúc",
      "moc": "2030",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/flag.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 80,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "tieude1": "Cùng xây dựng",
      "tieude2": "trường đại học số",
      "phude": "Hướng tới 70 năm thành lập Trường (1957–2027) và mục tiêu 2030.",
      "hienlogo70": true,
      "hienqr": true
    }
  ],
  "chiso": [
    {
      "nhom": "ketqua",
      "thutu": 1,
      "giatri": "32",
      "donvi": "",
      "ten": "hệ thống số đang vận hành",
      "ghichu": "Báo cáo tiến độ T9/2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 2,
      "giatri": "120+",
      "donvi": "",
      "ten": "hạng mục CNTT được triển khai",
      "ghichu": "2022–2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 3,
      "giatri": "70",
      "donvi": "",
      "ten": "website đơn vị trên hạ tầng của Trường",
      "ghichu": ""
    },
    {
      "nhom": "ketqua",
      "thutu": 4,
      "giatri": "45.000+",
      "donvi": "",
      "ten": "văn bằng tra cứu trực tuyến",
      "ghichu": "Cử nhân, thạc sĩ, tiến sĩ, cao đẳng"
    },
    {
      "nhom": "ketqua",
      "thutu": 5,
      "giatri": "11.768",
      "donvi": "",
      "ten": "môn học được mở trên LMS",
      "ghichu": "2021–2022 đến 9/2024"
    },
    {
      "nhom": "ketqua",
      "thutu": 6,
      "giatri": "40.274",
      "donvi": "",
      "ten": "lượt sinh viên học trên LMS",
      "ghichu": "2021–2022 đến 9/2024"
    },
    {
      "nhom": "ketqua",
      "thutu": 7,
      "giatri": "18",
      "donvi": "",
      "ten": "quy trình nghiệp vụ được số hóa",
      "ghichu": "Đề án CĐS 2026–2030"
    },
    {
      "nhom": "ketqua",
      "thutu": 8,
      "giatri": "610",
      "donvi": "",
      "ten": "người góp ý cho giai đoạn mới",
      "ghichu": "429 sinh viên, 181 giảng viên/nghiên cứu viên"
    },
    {
      "nhom": "muctieu",
      "thutu": 1,
      "giatri": "60",
      "donvi": "",
      "ten": "KPI có đơn vị chịu trách nhiệm",
      "ghichu": "Chuẩn hóa trong từ điển KPI"
    },
    {
      "nhom": "muctieu",
      "thutu": 2,
      "giatri": "25",
      "donvi": "",
      "ten": "quy trình có cam kết thời gian xử lý",
      "ghichu": "Đo trạng thái xử lý theo SLA"
    },
    {
      "nhom": "muctieu",
      "thutu": 3,
      "giatri": "25",
      "donvi": "",
      "ten": "tập dữ liệu ưu tiên dùng chung",
      "ghichu": "Có chủ dữ liệu và quy tắc kiểm tra"
    },
    {
      "nhom": "muctieu",
      "thutu": 4,
      "giatri": "80",
      "donvi": "%",
      "ten": "báo cáo lấy trực tiếp từ hệ thống",
      "ghichu": "Hoặc từ kho dữ liệu dùng chung"
    }
  ]
}$noidung$::jsonb)
on conflict (id) do nothing;
