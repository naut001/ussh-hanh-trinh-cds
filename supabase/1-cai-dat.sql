-- =====================================================================
-- Hành trình chuyển đổi số USSH: cài đặt cơ sở dữ liệu Supabase
-- Chạy MỘT LẦN trong Supabase Dashboard → SQL Editor → New query → Run.
-- Chạy lại cũng không sao (không xóa dữ liệu đã có).
--
-- Mô hình quyền:
--   • Ai cũng ĐỌC được nội dung trang chiếu (để trình chiếu, kể cả trên GitHub Pages).
--   • Chỉ email có trong bảng quantri mới GHI được, và chỉ qua hàm luu_phan.
--   • Không ai ghi thẳng vào bảng; khóa công khai (publishable/anon) không sửa được gì.
-- =====================================================================

-- ------------------------------------------------------------ 0. EMAIL QUẢN TRỊ
-- Sửa email bên dưới cho trùng với tài khoản bạn tạo ở Authentication → Users.
create table if not exists public.quantri (email text primary key check (email = lower(email)));
insert into public.quantri (email) values ('minhtuan@hcmussh.edu.vn') on conflict do nothing;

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
grant select on public.noidung to anon, authenticated;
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
    raise exception 'Chưa có dữ liệu ban đầu: chạy file 2-du-lieu-ban-dau.sql' using errcode = 'P0002';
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

-- ------------------------------------------------------------ 5. KHO ẢNH
-- Ảnh công khai để trình chiếu; tối đa 5 MB; chỉ JPG/PNG/WEBP; chỉ quản trị được tải lên, xóa.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('anh', 'anh', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "quan tri xem danh sach anh" on storage.objects;
create policy "quan tri xem danh sach anh" on storage.objects for select to authenticated
  using (bucket_id = 'anh' and public.la_quantri());

drop policy if exists "quan tri tai anh len" on storage.objects;
create policy "quan tri tai anh len" on storage.objects for insert to authenticated
  with check (bucket_id = 'anh' and public.la_quantri() and name ~ '^[0-9]{8}-[0-9a-f]{12}\.(jpg|png|webp)$');

drop policy if exists "quan tri xoa anh" on storage.objects;
create policy "quan tri xoa anh" on storage.objects for delete to authenticated
  using (bucket_id = 'anh' and public.la_quantri());
