-- RBAC: Role-Based Access Control untuk panel admin.
-- Jalankan di Supabase SQL Editor (idempotent: aman dijalankan ulang).
-- Struktur izin: 1 role -> N permission (1 baris per modul), aksi view/create/edit/delete.

create table if not exists public.rbac_roles (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text,
  is_system boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists public.rbac_permissions (
  id bigint generated always as identity primary key,
  role_id bigint not null references public.rbac_roles(id) on delete cascade,
  module text not null,
  can_view boolean not null default false,
  can_create boolean not null default false,
  can_edit boolean not null default false,
  can_delete boolean not null default false,
  unique (role_id, module)
);

create table if not exists public.rbac_users (
  id bigint generated always as identity primary key,
  name text not null,
  email text not null unique,
  role_id bigint references public.rbac_roles(id) on delete set null,
  is_active boolean not null default true,
  password_hash text,
  created_at timestamptz default now()
);

-- !! PENTING: seed role HARUS sebelum seed izin/pengguna di bawah,
-- karena semua insert izin merujuk rbac_roles lewat nama.
insert into public.rbac_roles (name, description, is_system) values
  ('Super Admin', 'Akses penuh ke seluruh panel termasuk kelola pengguna. Tidak bisa diubah/dihapus.', true),
  ('Admin Konten', 'Mengelola seluruh konten tanpa akses pengaturan sistem & RBAC.', false),
  ('Editor', 'Menulis & menyunting berita, cerita, dokumentasi, galeri. Tanpa hapus & pengaturan.', false),
  ('Viewer', 'Hanya melihat isi panel (monitoring/evaluasi). Tanpa ubah data.', false)
on conflict (name) do nothing;


-- Seed izin per role (modul x aksi). Dijalankan ulang aman (upsert per role+module).
-- Catatan: modul mengikuti TabKey panel admin: slides, programs, gallery, posts,
-- reports, stories, documentation, pendekatan, intervention, statistik, capaian,
-- profil, partners, programs_list, initiatives, tags, about, logo, info, donation,
-- messages, rbac.
with role_ids as (
  select id, name from public.rbac_roles where name in ('Super Admin', 'Admin Konten', 'Editor', 'Viewer')
),
seed(role_name, module, v, c, e, d) as (
  values
    -- Viewer: semua modul hanya lihat
    ('Viewer', 'slides', true, false, false, false),
    ('Viewer', 'programs', true, false, false, false),
    ('Viewer', 'gallery', true, false, false, false),
    ('Viewer', 'posts', true, false, false, false),
    ('Viewer', 'reports', true, false, false, false),
    ('Viewer', 'stories', true, false, false, false),
    ('Viewer', 'documentation', true, false, false, false),
    ('Viewer', 'pendekatan', true, false, false, false),
    ('Viewer', 'intervention', true, false, false, false),
    ('Viewer', 'statistik', true, false, false, false),
    ('Viewer', 'capaian', true, false, false, false),
    ('Viewer', 'profil', true, false, false, false),
    ('Viewer', 'partners', true, false, false, false),
    ('Viewer', 'programs_list', true, false, false, false),
    ('Viewer', 'initiatives', true, false, false, false),
    ('Viewer', 'tags', true, false, false, false),
    ('Viewer', 'about', true, false, false, false),
    ('Viewer', 'logo', true, false, false, false),
    ('Viewer', 'info', true, false, false, false),
    ('Viewer', 'donation', true, false, false, false),
    ('Viewer', 'messages', true, false, false, false),
    ('Viewer', 'rbac', true, false, false, false),
    -- Editor: tulis berita/cerita/dokumentasi/galeri (tanpa hapus)
    ('Editor', 'posts', true, true, true, false),
    ('Editor', 'stories', true, true, true, false),
    ('Editor', 'documentation', true, true, true, false),
    ('Editor', 'gallery', true, true, true, false),
    ('Editor', 'tags', true, true, false, false),
    ('Editor', 'reports', true, false, false, false)
)
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, s.module, s.v, s.c, s.e, s.d
from seed s join role_ids r on r.name = s.role_name
on conflict (role_id, module) do update
set can_view = excluded.can_view, can_create = excluded.can_create,
    can_edit = excluded.can_edit, can_delete = excluded.can_delete;

-- Super Admin: penuh di semua modul (dibangkitkan dari daftar modul).
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true, true, true, true
from (select id from public.rbac_roles where name = 'Super Admin') r
cross join (values
  ('slides'), ('programs'), ('gallery'), ('posts'), ('reports'), ('stories'),
  ('documentation'), ('pendekatan'), ('intervention'), ('statistik'), ('capaian'),
  ('profil'), ('partners'), ('programs_list'), ('initiatives'), ('tags'),
  ('about'), ('logo'), ('info'), ('donation'), ('messages'), ('rbac')
) as m(module)
on conflict (role_id, module) do update
set can_view = true, can_create = true, can_edit = true, can_delete = true;

-- Admin Konten: penuh di semua modul konten, tanpa RBAC/pengaturan sistem, pesan hanya lihat.
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true, true, true, true
from (select id from public.rbac_roles where name = 'Admin Konten') r
cross join (values
  ('slides'), ('programs'), ('gallery'), ('posts'), ('reports'), ('stories'),
  ('documentation'), ('pendekatan'), ('intervention'), ('statistik'), ('capaian'),
  ('profil'), ('partners'), ('programs_list'), ('initiatives'), ('tags'), ('about')
) as m(module)
on conflict (role_id, module) do update
set can_view = true, can_create = true, can_edit = true, can_delete = true;

insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select id, 'messages', true, false, false, false
from public.rbac_roles where name = 'Admin Konten'
on conflict (role_id, module) do update
set can_view = true, can_create = false, can_edit = false, can_delete = false;

-- 1 pengguna super admin default (hash password default — JANGAN dipakai di
-- produksi). Ganti password lewat panel (RBAC -> Pengguna -> Password) setelah
-- login pertama. Jika repo ini publik, anggap hash default sudah bocor.
--
-- Catatan: setelah `rbac_hardening.sql`, kolom `password_hash` sudah dihapus.
-- Blok ini memeriksa keberadaan kolom agar berkas tetap bisa dijalankan pada
-- database yang sudah di-hardening (tanpa menimpa password yang sudah diganti).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'rbac_users'
      and column_name = 'password_hash'
  ) then
    insert into public.rbac_users (name, email, role_id, is_active, password_hash)
    select 'Super Admin', 'admin@bumgmerduati.local', id, true,
           '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9'
    from public.rbac_roles where name = 'Super Admin'
    on conflict (email) do nothing;
  else
    insert into public.rbac_users (name, email, role_id, is_active)
    select 'Super Admin', 'admin@bumgmerduati.local', id, true
    from public.rbac_roles where name = 'Super Admin'
    on conflict (email) do nothing;
  end if;
end $$;

alter table public.rbac_roles enable row level security;
alter table public.rbac_permissions enable row level security;
alter table public.rbac_users enable row level security;

drop policy if exists "rbac_roles_public_read" on public.rbac_roles;
create policy "rbac_roles_public_read" on public.rbac_roles for select using (true);
drop policy if exists "rbac_roles_admin_all" on public.rbac_roles;
create policy "rbac_roles_admin_all" on public.rbac_roles for all using (true) with check (true);

drop policy if exists "rbac_permissions_public_read" on public.rbac_permissions;
create policy "rbac_permissions_public_read" on public.rbac_permissions for select using (true);
drop policy if exists "rbac_permissions_admin_all" on public.rbac_permissions;
create policy "rbac_permissions_admin_all" on public.rbac_permissions for all using (true) with check (true);

drop policy if exists "rbac_users_public_read" on public.rbac_users;
create policy "rbac_users_public_read" on public.rbac_users for select using (true);
drop policy if exists "rbac_users_admin_all" on public.rbac_users;
create policy "rbac_users_admin_all" on public.rbac_users for all using (true) with check (true);

