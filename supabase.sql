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
        "anh": "assets/img/saigon.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 82,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Mở đầu: nhìn lại chặng đường chuyển đổi số 2020–2025 và định hướng phát triển đến năm 2030.",
      "sukien": "Hội nghị đại biểu viên chức, người lao động",
      "tieude1": "Hành trình",
      "tieude2": "chuyển đổi số",
      "phude": "Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM\nNhìn lại giai đoạn 2020–2025 · Định hướng đến năm 2030",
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
        "anh": "assets/img/linhxuan.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 84,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2020",
      "nhan": "Chuẩn bị hạ tầng",
      "tieude": "Hình thành hạ tầng kỹ thuật tập trung",
      "sohangmuc": "",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "10/2020",
          "noidung": "Đưa vào vận hành phòng máy chủ tại cơ sở Linh Xuân"
        },
        {
          "nhan": "2019–2021",
          "noidung": "Đầu tư, nâng cấp máy chủ, thiết bị lưu trữ, mạng và bảo mật"
        },
        {
          "nhan": "Vận hành",
          "noidung": "Triển khai hệ thống giám sát mạng, ảo hóa và sao lưu dữ liệu"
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
        "anh": "assets/img/hoinghi.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 86,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2021",
      "nhan": "Xác lập chủ trương",
      "tieude": "Chuyển đổi số thành nhiệm vụ trọng tâm của Trường",
      "sohangmuc": "",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "07/05/2021",
          "noidung": "Đảng ủy Trường ban hành Nghị quyết 07-NQ/ĐU về lãnh đạo công tác chuyển đổi số"
        },
        {
          "nhan": "09/2021",
          "noidung": "Tổ chức hội đồng đánh giá luận văn, luận án theo hình thức trực tuyến"
        },
        {
          "nhan": "11/2021",
          "noidung": "Triển khai giảng dạy trực tuyến kết hợp trực tiếp"
        },
        {
          "nhan": "2021–2022",
          "noidung": "Đưa hệ thống quản lý học tập trực tuyến LMS vào sử dụng toàn trường"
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
      "nhan": "Khởi động Đề án",
      "tieude": "Triển khai số hóa công tác quản trị đại học",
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
          "noidung": "Đăng ký học phần, xếp thời khóa biểu, quản lý tuyển sinh"
        },
        {
          "nhan": "Hành chính",
          "noidung": "Quản lý công văn, lịch công tác, phòng họp và kiểm phiếu"
        },
        {
          "nhan": "Tài chính",
          "noidung": "Quản lý học phí, đối soát và gạch nợ liên kết ngân hàng"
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
      "nhan": "Mở rộng đồng bộ",
      "tieude": "Chuẩn hóa dữ liệu và quy tụ hệ thống website",
      "sohangmuc": "35",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "Hạ tầng",
          "noidung": "Trang bị tường lửa bảo vệ hệ thống; đưa website các đơn vị về hạ tầng Trường"
        },
        {
          "nhan": "Dữ liệu",
          "noidung": "Chuẩn hóa dữ liệu người học; kết nối, đồng bộ dữ liệu với ĐHQG-HCM"
        },
        {
          "nhan": "Người học",
          "noidung": "Khảo sát trực tuyến, thiết kế ứng dụng di động và trợ lý hỏi đáp giai đoạn 1"
        },
        {
          "nhan": "Đào tạo",
          "noidung": "Quản lý phòng học, lịch thi và thời khóa biểu phục vụ sinh viên"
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
      "nhan": "Tăng tốc triển khai",
      "tieude": "Đưa dịch vụ số đến viên chức và người học",
      "sohangmuc": "60",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "01/2024",
          "noidung": "Ra mắt ứng dụng di động USSH-VNUHCM, tích hợp thẻ điện tử"
        },
        {
          "nhan": "01–02/2024",
          "noidung": "Mở cổng tra cứu văn bằng, chứng chỉ; khánh thành Không gian văn hóa Hồ Chí Minh"
        },
        {
          "nhan": "Hành chính",
          "noidung": "Áp dụng chữ ký số trên ứng dụng, lịch công tác toàn trường, đóng học phí mã QR"
        },
        {
          "nhan": "Quản trị",
          "noidung": "Vận hành kho dữ liệu dùng chung, quản lý Đảng viên và đánh giá viên chức"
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
        "anh": "assets/img/taphuan-ai.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 88,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nam": "2025",
      "nhan": "Hoàn thiện giai đoạn 1",
      "tieude": "Khép lại giai đoạn 2021–2025, mở nền cho chặng mới",
      "sohangmuc": "27",
      "nhansohangmuc": "hạng mục triển khai",
      "bocuc": "trai",
      "cacmoc": [
        {
          "nhan": "14/04/2025",
          "noidung": "Ban hành Chương trình đột phá phát triển KHCN, đổi mới sáng tạo và chuyển đổi số"
        },
        {
          "nhan": "Đào tạo",
          "noidung": "Mở rộng tuyển sinh đại học nhiều hệ, tuyển sinh – quản lý sau đại học, xét tốt nghiệp"
        },
        {
          "nhan": "Dữ liệu",
          "noidung": "Số hóa bổ sung văn bằng, chứng chỉ; sao lưu dữ liệu đám mây; quản lý cây xanh GreenUNI"
        },
        {
          "nhan": "Con người",
          "noidung": "Hưởng ứng Bình dân học vụ số, tập huấn AI; tiếp nhận 610 ý kiến góp ý cho Đề án mới"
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
      "nhan": "Tổng kết 2020–2025",
      "tieude": "Kết quả nổi bật sau *5 năm* triển khai",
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
      "nhan": "Hệ sinh thái ứng dụng",
      "tieude": "*32* hệ thống số đang vận hành",
      "chuthich": "Các hệ thống tiếp tục được kết nối, nâng cấp và hoàn thiện trong giai đoạn 2026–2030.",
      "nhomht": [
        {
          "ten": "Đào tạo",
          "mau": "#3898d4",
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
          "mau": "#4db3a2",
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
          "mau": "#e5b038",
          "ds": [
            "Văn phòng điện tử e-Office và ký số",
            "Quản lý công văn đi, đến",
            "Quản lý phòng họp",
            "Lịch công tác toàn trường",
            "Theo dõi kết luận Ban Giám hiệu",
            "Điểm danh cuộc họp"
          ]
        },
        {
          "ten": "Tổ chức – Đảng – Đoàn",
          "mau": "#6ba3d6",
          "ds": [
            "Thông tin cán bộ",
            "Đánh giá viên chức",
            "Quản lý Đảng viên",
            "Không gian văn hóa Hồ Chí Minh"
          ]
        },
        {
          "ten": "Tài chính",
          "mau": "#7fa6c9",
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
      "id": "th8a4c2",
      "kieu": "sukien",
      "bat": true,
      "ten": "Hội thảo và tọa đàm",
      "moc": "2025",
      "giay": 0,
      "nen": {
        "kieu": "anh",
        "anh": "assets/img/hoithao-cds.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 90,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "Các diễn đàn học thuật, tọa đàm và chương trình tập huấn giúp lan tỏa nhận thức và năng lực chuyển đổi số trong toàn Trường.",
      "nhan": "Hội thảo, tọa đàm và tập huấn",
      "tieude": "Diễn đàn học thuật và *lan tỏa chuyển đổi số*",
      "ds": [
        {
          "thoigian": "04/11/2022",
          "ten": "Hội thảo khoa học quốc gia “Chuyển đổi số và Quản lý tri thức trong các tổ chức”",
          "donvi": "Khoa Thư viện – Thông tin học chủ trì tổ chức"
        },
        {
          "thoigian": "15–16/12/2023",
          "ten": "Hội thảo quốc tế “Khoa học dữ liệu và Trí tuệ nhân tạo trong kỷ nguyên chuyển đổi số”",
          "donvi": "Phối hợp IEEE, ACIS và ĐH Soongsil (Hàn Quốc); gần 300 đại biểu, 103 báo cáo"
        },
        {
          "thoigian": "10/10/2025",
          "ten": "Tọa đàm quốc tế “Phát triển năng lực sử dụng trí tuệ nhân tạo trong giáo dục đại học”",
          "donvi": "Khoa Thư viện – Thông tin học cùng các chuyên gia Anh Quốc và Thái Lan"
        },
        {
          "thoigian": "25/12/2025",
          "ten": "Hội nghị đại biểu Viên chức và Người lao động năm học 2025–2026",
          "donvi": "Hội trường Văn Khoa; tổng kết chuyển đổi số, tinh gọn bộ máy và quản trị theo KPI"
        },
        {
          "thoigian": "16/07/2026",
          "ten": "Tập huấn “Ứng dụng trí tuệ nhân tạo trong công tác chuyên môn cho đội ngũ chuyên viên”",
          "donvi": "Phòng Tổ chức Cán bộ – Pháp chế phối hợp Trung tâm Tin học"
        },
        {
          "thoigian": "21/08/2026",
          "ten": "Hội thảo quốc tế “Chuyển đổi số và Quốc tế hóa Giáo dục: Định hướng Phát triển Bền vững”",
          "donvi": "Khoa Giáo dục phối hợp ĐH Quốc lập Chi Nan (Đài Loan); hơn 100 đại biểu tại Cơ sở Linh Xuân"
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
      "ghichu": "Cần kiểm tra lại câu chữ cột \"Trước đây\" với các phòng ban trước khi bật trang này.",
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
      "tieude": "610 lượt góp ý từ người học và giảng viên",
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
      "nhan": "Định hướng 2026–2030",
      "tieude": "Đề án chuyển đổi số giai đoạn *2026–2030*",
      "mota": "Phê duyệt ngày 03/06/2026 (Quyết định 1094). Gồm 42 dự án và 144 hạng mục theo 4 lớp kiến trúc, triển khai tuần tự từ hạ tầng, dữ liệu nền đến dịch vụ số và trí tuệ nhân tạo.",
      "cot": [
        {
          "nam": "2026",
          "uutien": "Ưu tiên 1",
          "ten": "Hạ tầng và dữ liệu nền",
          "muc": [
            "Mở rộng phòng máy chủ, máy chủ AI, lưu trữ và sao lưu",
            "Nâng cấp mạng lõi, tường lửa và Wi-Fi toàn trường",
            "Cập nhật website, ứng dụng cho các đơn vị",
            "Xây dựng nền tảng tích hợp và kiến trúc dữ liệu"
          ]
        },
        {
          "nam": "2027",
          "uutien": "Ưu tiên 2",
          "ten": "Hoàn thiện nghiệp vụ",
          "muc": [
            "Không gian học tập hiện đại tại Thư viện",
            "Giám sát an toàn thông tin tập trung",
            "Hoàn thiện đào tạo sau đại học, xây dựng hệ thống bảo đảm chất lượng",
            "Hồ sơ học tập suốt đời và văn bằng, chứng chỉ số"
          ]
        },
        {
          "nam": "2028",
          "uutien": "Ưu tiên 3",
          "ten": "Khai thác dữ liệu",
          "muc": [
            "Mở rộng kho dữ liệu dùng chung và kho dữ liệu học thuật",
            "Triển khai trợ lý hỏi đáp tuyển sinh, hỗ trợ học tập LMS",
            "Nâng cấp hệ thống phục vụ kiểm định chương trình đào tạo",
            "Nâng cấp quản trị nội bộ, tài chính và khảo thí"
          ]
        },
        {
          "nam": "2029",
          "uutien": "Ưu tiên 4",
          "ten": "Trí tuệ nhân tạo và nhận diện",
          "muc": [
            "Quản lý ra vào bằng nhận diện khuôn mặt",
            "Camera an ninh và giám sát thi cử thông minh",
            "Ứng dụng AI hỗ trợ giảng dạy, điều hành và tài chính",
            "Gợi ý, cá nhân hóa lộ trình học tập cho sinh viên"
          ]
        },
        {
          "nam": "2030",
          "uutien": "Ưu tiên 5",
          "ten": "Dự báo và công nghệ chuyên sâu",
          "muc": [
            "Đưa chương trình đào tạo về AI vào giảng dạy",
            "Phân tích dự báo nhu cầu đào tạo và phân bổ nguồn lực",
            "Điểm danh bằng mã QR và thẻ RFID",
            "Ứng dụng thực tế ảo phục vụ tham quan, trưng bày hiện vật"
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
        "anh": "assets/img/green.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 91,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "nhan": "Mục tiêu đến năm 2030",
      "tieude": "Quản trị đại học *dựa trên dữ liệu*",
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
      "nhan": "Trân trọng cảm ơn",
      "tieude": "Sự đồng hành của *tập thể Nhà trường*",
      "ds": [
        "Đảng ủy, Hội đồng trường và Ban Giám hiệu",
        "Tổ Công nghệ thông tin và Dữ liệu, Trung tâm Tin học",
        "Các phòng, ban chức năng",
        "Các khoa, bộ môn và trung tâm trực thuộc",
        "Đoàn Thanh niên và Hội Sinh viên Trường",
        "Các đơn vị phối hợp phát triển phần mềm"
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
        "anh": "assets/img/saigon.jpg",
        "mau1": "#0b5c93",
        "mau2": "#021a33",
        "dotoi": 82,
        "vitri": "giua",
        "chuyendong": true
      },
      "ghichu": "",
      "tieude1": "Cùng xây dựng",
      "tieude2": "trường đại học số",
      "phude": "Hướng tới kỷ niệm 70 năm thành lập Trường (1957–2027) và mục tiêu chuyển đổi số đến năm 2030.",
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
      "ghichu": "Tổng hợp báo cáo tháng 9/2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 2,
      "giatri": "120+",
      "donvi": "",
      "ten": "hạng mục CNTT đã triển khai",
      "ghichu": "Giai đoạn 2022–2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 3,
      "giatri": "70",
      "donvi": "",
      "ten": "website đơn vị trên hạ tầng Trường",
      "ghichu": "Quản lý và bảo trì tập trung"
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
      "ten": "lớp học phần mở trên LMS",
      "ghichu": "Từ 2021–2022 đến 9/2024"
    },
    {
      "nhom": "ketqua",
      "thutu": 6,
      "giatri": "40.274",
      "donvi": "",
      "ten": "lượt sinh viên học trên LMS",
      "ghichu": "Từ 2021–2022 đến 9/2024"
    },
    {
      "nhom": "ketqua",
      "thutu": 7,
      "giatri": "18",
      "donvi": "",
      "ten": "quy trình nghiệp vụ cốt lõi đã số hóa",
      "ghichu": "Tổng kết Đề án 2021–2025"
    },
    {
      "nhom": "ketqua",
      "thutu": 8,
      "giatri": "610",
      "donvi": "",
      "ten": "lượt góp ý cho Đề án mới",
      "ghichu": "429 sinh viên, 181 giảng viên và nghiên cứu viên"
    },
    {
      "nhom": "muctieu",
      "thutu": 1,
      "giatri": "60",
      "donvi": "",
      "ten": "chỉ số KPI có đơn vị phụ trách",
      "ghichu": "Chuẩn hóa trong từ điển KPI"
    },
    {
      "nhom": "muctieu",
      "thutu": 2,
      "giatri": "25",
      "donvi": "",
      "ten": "quy trình có cam kết thời gian xử lý",
      "ghichu": "Theo dõi trạng thái xử lý trực tuyến"
    },
    {
      "nhom": "muctieu",
      "thutu": 3,
      "giatri": "25",
      "donvi": "",
      "ten": "tập dữ liệu ưu tiên dùng chung",
      "ghichu": "Xác định rõ chủ dữ liệu và chuẩn kiểm tra"
    },
    {
      "nhom": "muctieu",
      "thutu": 4,
      "giatri": "80",
      "donvi": "%",
      "ten": "báo cáo định kỳ lấy từ hệ thống",
      "ghichu": "Trích xuất từ phần mềm và kho dữ liệu"
    }
  ]
}$noidung$::jsonb)
on conflict (id) do nothing;
