-- =====================================================================
--  Bồi dưỡng HSG Toán – Cô Nguyễn Yến Thy · Tâm Trí Education
--  Cơ sở dữ liệu cho LMS (chạy 1 lần trong Supabase → SQL Editor → Run)
-- =====================================================================

-- 1) Giáo viên (quản trị). SỬA email bên dưới thành email của cô trước khi chạy.
create table if not exists public.app_admins (
  email text primary key
);
insert into public.app_admins(email) values ('EMAIL_CUA_CO@gmail.com')
  on conflict do nothing;

create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.app_admins a
                where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- 2) Hồ sơ người dùng (tự tạo khi đăng ký)
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  full_name  text,
  cls        text default '',
  note       text default '',
  status     text not null default 'pending' check (status in ('pending','active','blocked')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles p where p.id = auth.uid() and p.status = 'active');
$$;

-- 3) Kho tài liệu (mỗi dòng = 1 chuyên đề / đề thi)
create table if not exists public.items (
  id         text primary key,
  title      text not null,
  kind       text not null default 'cd' check (kind in ('cd','de')),
  khoi       text default '9',
  grp        text default '',
  set_name   text default '',
  ord        integer default 0,
  descr      text default '',
  hidden     boolean not null default false,
  token      text not null,             -- thư mục chứa nội dung trong Storage: c/<token>/
  de_files   text[] not null default '{}',
  da_files   text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- 4) Quyền: level 1 = xem Đề, level 2 = xem Đề + Đáp án
create table if not exists public.grants (
  student_id uuid references public.profiles(id) on delete cascade,
  item_id    text references public.items(id) on delete cascade,
  level      smallint not null check (level in (1,2)),
  granted_at timestamptz not null default now(),
  primary key (student_id, item_id)
);

-- 5) Tiến độ học của học sinh
create table if not exists public.progress (
  student_id uuid references public.profiles(id) on delete cascade,
  item_id    text references public.items(id) on delete cascade,
  opened_at  timestamptz,
  done_at    timestamptz,
  primary key (student_id, item_id)
);

-- ---------------------------------------------------------------------
-- Bảo mật theo dòng (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.app_admins enable row level security;
alter table public.profiles   enable row level security;
alter table public.items      enable row level security;
alter table public.grants     enable row level security;
alter table public.progress   enable row level security;

drop policy if exists admins_read on public.app_admins;
create policy admins_read on public.app_admins for select using (public.is_teacher());

drop policy if exists prof_read on public.profiles;
create policy prof_read on public.profiles for select using (id = auth.uid() or public.is_teacher());
drop policy if exists prof_teacher_write on public.profiles;
create policy prof_teacher_write on public.profiles for update using (public.is_teacher()) with check (public.is_teacher());
drop policy if exists prof_teacher_delete on public.profiles;
create policy prof_teacher_delete on public.profiles for delete using (public.is_teacher());

-- Học sinh tự sửa họ tên của mình (không sửa được trạng thái/lớp)
create or replace function public.update_my_name(n text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set full_name = left(n, 120) where id = auth.uid();
$$;

drop policy if exists items_read on public.items;
create policy items_read on public.items for select using (
  public.is_teacher()
  or (public.is_active() and (not hidden or exists(
        select 1 from public.grants g where g.item_id = items.id and g.student_id = auth.uid())))
);
drop policy if exists items_write on public.items;
create policy items_write on public.items for all using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists grants_read on public.grants;
create policy grants_read on public.grants for select using (student_id = auth.uid() or public.is_teacher());
drop policy if exists grants_write on public.grants;
create policy grants_write on public.grants for all using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists prog_read on public.progress;
create policy prog_read on public.progress for select using (student_id = auth.uid() or public.is_teacher());
drop policy if exists prog_ins on public.progress;
create policy prog_ins on public.progress for insert with check (
  student_id = auth.uid() and public.is_active()
  and exists(select 1 from public.grants g where g.student_id = auth.uid() and g.item_id = progress.item_id));
drop policy if exists prog_upd on public.progress;
create policy prog_upd on public.progress for update using (student_id = auth.uid()) with check (student_id = auth.uid());
drop policy if exists prog_del on public.progress;
create policy prog_del on public.progress for delete using (public.is_teacher());

-- ---------------------------------------------------------------------
-- Kho tệp nội dung (riêng tư). Học sinh chỉ tải được tệp của chuyên đề đã được cấp:
--   c/<token>/de-*.json  cần level >= 1
--   c/<token>/da-*.json  cần level  = 2
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('content', 'content', false)
on conflict (id) do update set public = false;

create or replace function public.can_read_file(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_teacher() or (
    public.is_active() and exists(
      select 1 from public.items i
      join public.grants g on g.item_id = i.id and g.student_id = auth.uid()
      where split_part(path, '/', 1) = 'c'
        and split_part(path, '/', 2) = i.token
        and (
          (split_part(path, '/', 3) like 'de-%' and g.level >= 1) or
          (split_part(path, '/', 3) like 'da-%' and g.level = 2)
        )
    )
  );
$$;

drop policy if exists content_read on storage.objects;
create policy content_read on storage.objects for select
  using (bucket_id = 'content' and public.can_read_file(name));
drop policy if exists content_teacher_ins on storage.objects;
create policy content_teacher_ins on storage.objects for insert
  with check (bucket_id = 'content' and public.is_teacher());
drop policy if exists content_teacher_upd on storage.objects;
create policy content_teacher_upd on storage.objects for update
  using (bucket_id = 'content' and public.is_teacher()) with check (bucket_id = 'content' and public.is_teacher());
drop policy if exists content_teacher_del on storage.objects;
create policy content_teacher_del on storage.objects for delete
  using (bucket_id = 'content' and public.is_teacher());

-- Quyền gọi hàm cho người đã đăng nhập
grant execute on function public.is_teacher(), public.is_active(), public.can_read_file(text), public.update_my_name(text) to authenticated;
