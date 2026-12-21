-- Kiểm tra phân quyền của supabase.sql trên PostgreSQL thường (không cần Supabase).
-- Chạy trên một CSDL TRỐNG:  createdb thu_quyen && psql -d thu_quyen -f tests/supabase-quyen.sql
-- Mỗi mục "== n." in kết quả; các dòng ERROR là mong đợi (thao tác bị chặn đúng).
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth; create schema storage;
grant usage on schema public, auth, storage to anon, authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
alter table storage.objects enable row level security;
grant select, insert, delete on storage.objects to anon, authenticated;
\i supabase.sql
\set ON_ERROR_STOP 0
\echo == 1. anon đọc được nội dung
set role anon; select jsonb_array_length(data->'trang') as so_trang from public.noidung; reset role;
\echo == 1b. anon KHÔNG đọc được email người sửa (phải ERROR permission denied)
set role anon; select nguoisua from public.noidung; reset role;
\echo == 2. anon không sửa thẳng được bảng
set role anon; update public.noidung set data='{}' where id=1; reset role;
\echo == 3. anon không gọi được luu_phan
set role anon; select public.luu_phan('chiso','[]'); reset role;
\echo == 4. tài khoản lạ (không có trong quantri) không lưu được
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"ke-la@gmail.com"}';
select public.luu_phan('chiso','[]'); rollback;
\echo == 5. quản trị không sửa thẳng bảng được (chỉ qua hàm)
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
update public.noidung set data='{}' where id=1; rollback;
\echo == 6. quản trị lưu chỉ số (email viết hoa vẫn nhận)
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"MinhTuan@hcmussh.edu.vn"}';
select jsonb_array_length(public.luu_phan('chiso', (select data->'chiso' from public.noidung))) as so_chiso; commit;
\echo == 7. sai kiểu, sai phần bị từ chối
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
select public.luu_phan('caidat','[]'); rollback;
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
select public.luu_phan('phienban','1'); rollback;
\echo == 8. lịch sử, nhật ký; anon không đọc được nhật ký
select count(*) as lichsu from public.noidung_lichsu; select nguoi, viec from public.nhatky;
set role anon; select * from public.nhatky; reset role;
\echo == 9. ảnh: lạ không tải được, quản trị tải được, tên lạ bị chặn
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"ke-la@gmail.com"}';
insert into storage.objects(bucket_id,name) values ('anh','20261221-0123456789ab.jpg'); rollback;
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
insert into storage.objects(bucket_id,name) values ('anh','20261221-0123456789ab.jpg'); select 'tai anh OK'; commit;
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
insert into storage.objects(bucket_id,name) values ('anh','../x.html'); rollback;
\echo == 9b. nhạc: quản trị tải được mp3, tên lạ / đuôi lạ bị chặn, người lạ bị chặn
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
insert into storage.objects(bucket_id,name) values ('nhac','20261221-0123456789ab.mp3'); select 'tai nhac OK'; commit;
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"minhtuan@hcmussh.edu.vn"}';
insert into storage.objects(bucket_id,name) values ('nhac','20261221-0123456789ab.html'); rollback;
begin; set local role authenticated; set local request.jwt.claims='{"role":"authenticated","email":"ke-la@gmail.com"}';
insert into storage.objects(bucket_id,name) values ('nhac','20261221-0123456789ab.mp3'); rollback;
\echo == 10. capnhat trong data đã đổi
select data->>'capnhat' is not null as co_capnhat, nguoisua from public.noidung;
