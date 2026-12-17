-- ============================================================================
--  BUMG MERDUATI DIGITAL — BUNDEL SQL SUPABASE (SIAP JALAN)
--  Dihasilkan otomatis oleh scripts/buildSqlBundle.mjs — JANGAN edit manual.
--  Ubah berkas sumber di supabase/, lalu jalankan: npm run db:bundle
-- ============================================================================
--
--  CARA PAKAI
--    1. Supabase Dashboard -> SQL Editor -> New query.
--    2. Salin SELURUH isi berkas ini, tempel, lalu Run.
--    3. Tunggu sampai selesai tanpa teks merah.
--    4. Lanjutkan dengan: npm run check:supabase
--
--  ISI (urutan eksekusi)
--    1. supabase/rbac.sql
--    2. supabase/rbac_hardening.sql
--    3. supabase/tahap1_bumg_digital.sql
--    4. supabase/tahap2_bumg_digital.sql
--    5. supabase/tahap3_bumg_digital.sql
--    6. supabase/tahap4_bumg_digital.sql
--    7. supabase/tahap5_bumg_digital.sql
--    8. supabase/rls_hardening_bumg.sql
--    9. supabase/public_monitoring.sql
--   10. supabase/auth_bridge.sql
--
--  CATATAN PENTING
--   * Bundel ini idempoten dan aman dijalankan ulang secara UTUH. Jangan
--     menjalankan sebagian berkas saja, karena rbac.sql membuka policy lama
--     yang harus ditutup kembali oleh rls_hardening_bumg.sql di akhir.
--   * Akun default: admin@bumgmerduati.local / admin123
--     GANTI PASSWORD setelah login pertama (RBAC -> Pengguna -> Password).
--   * Setelah SQL ini, build/deploy ulang aplikasi agar header x-bumg-token
--     terkirim, lalu logout dan login ulang.
--   * Bagian auth_bridge.sql membuat jembatan Supabase Auth. Login lama tetap
--     dipakai sampai NEXT_PUBLIC_BUMG_AUTH_MODE=supabase di-set dan di-build.
-- ============================================================================

-- ##########################################################################
-- ## [1/10] supabase/rbac.sql
-- ##########################################################################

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

-- ##########################################################################
-- ## [2/10] supabase/rbac_hardening.sql
-- ##########################################################################

-- ============================================================================
--  RBAC HARDENING — BUMG Gampong Merduati
--  Jalankan SETELAH supabase/rbac.sql (idempoten, aman dijalankan ulang).
--
--  Masalah yang diperbaiki:
--   1. `rbac_users.password_hash` bisa dibaca PUBLIK (anon key ikut tersemat di
--      bundel statis) → hash dapat diunduh lalu di-crack offline.
--   2. Keputusan izin hanya di browser (src/lib/rbacGuard.ts) → bisa dilewati
--      dari DevTools.
--
--  Solusi:
--   * Hash + salt pindah ke `public.rbac_credentials` (RLS aktif, TANPA policy
--     → anon ditolak total).
--   * Sesi login jadi token server-side di `public.rbac_sessions` (juga tanpa
--     policy).
--   * Operasi sensitif (login, logout, ganti password, kelola pengguna) lewat
--     fungsi SECURITY DEFINER yang memeriksa izin peran DI SERVER.
--   * Kolom `rbac_users.password_hash` dihapus agar `select *` tak membawa hash.
--
--  Batasan: tabel KONTEN (programs, posts, gallery, ...) masih memakai policy
--  anon `using (true)` karena panel mengelola konten langsung dari browser.
--  Lihat bagian 5 untuk peningkatan opsional berikutnya.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. Kredensial (salt + hash) — tertutup untuk anon
-- ---------------------------------------------------------------------------
create table if not exists public.rbac_credentials (
  user_id bigint primary key references public.rbac_users(id) on delete cascade,
  /* Kosong ('') = hash lama tanpa salt (sha256(password)); diisi salt acak
     pada kesempatan pertama (login pertama / ganti password). */
  salt text not null default '',
  password_hash text not null,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.rbac_credentials enable row level security;
-- Sengaja TIDAK ada policy: anon ditolak total. Satu-satunya jalan masuk adalah
-- fungsi SECURITY DEFINER di bagian 4.
revoke all on table public.rbac_credentials from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Sesi token di server — tertutup untuk anon
-- ---------------------------------------------------------------------------
create table if not exists public.rbac_sessions (
  token uuid primary key default gen_random_uuid(),
  user_id bigint not null references public.rbac_users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '12 hours'
);
alter table public.rbac_sessions enable row level security;
revoke all on table public.rbac_sessions from anon, authenticated;
create index if not exists rbac_sessions_user_idx on public.rbac_sessions (user_id);

-- ---------------------------------------------------------------------------
-- 3. Pindahkan hash lama dari rbac_users, lalu buang kolomnya
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rbac_users' and column_name = 'password_hash'
  ) then
    insert into public.rbac_credentials (user_id, salt, password_hash)
    select u.id, '', u.password_hash
    from public.rbac_users u
    where u.password_hash is not null and u.password_hash <> ''
    on conflict (user_id) do nothing;

    alter table public.rbac_users drop column password_hash;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Fungsi bantu
-- ---------------------------------------------------------------------------
/* Konvensi hash: salt kosong → sha256(password); ada salt → sha256(salt:password). */
create or replace function public.timang_hash_password(p_password text, p_salt text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select case
    when coalesce(p_salt, '') = '' then encode(digest(p_password, 'sha256'), 'hex')
    else encode(digest(p_salt || ':' || p_password, 'sha256'), 'hex')
  end;
$$;

/** Salt acak 32 hex untuk kredensial baru. */
create or replace function public.timang_new_salt()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select encode(gen_random_bytes(16), 'hex');
$$;

/** Token sesi → user_id, atau null bila token salah/kadaluarsa/nonaktif. */
create or replace function public.timang_session_user(p_token uuid)
returns bigint
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id bigint;
begin
  if p_token is null then return null; end if;

  select s.user_id into v_user_id
  from public.rbac_sessions s
  where s.token = p_token and s.expires_at > now();
  if not found then return null; end if;

  if exists (select 1 from public.rbac_users u where u.id = v_user_id and u.is_active is false) then
    delete from public.rbac_sessions where token = p_token;
    return null;
  end if;
  return v_user_id;
end $$;

/** True bila peran `p_role_id` boleh melakukan `p_action` pada `p_module`. */
create or replace function public.timang_role_can(p_role_id bigint, p_module text, p_action text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_is_system boolean;
  v_perm public.rbac_permissions;
begin
  if p_role_id is null then return false; end if;

  select r.is_system into v_is_system from public.rbac_roles r where r.id = p_role_id;
  if coalesce(v_is_system, false) then return true; end if;

  select * into v_perm from public.rbac_permissions p
  where p.role_id = p_role_id and p.module = p_module;
  if not found then return false; end if;

  return case p_action
    when 'view' then v_perm.can_view
    when 'create' then v_perm.can_create
    when 'edit' then v_perm.can_edit
    when 'delete' then v_perm.can_delete
    else false
  end;
end $$;

/** Hapus sesi kedaluwarsa (housekeeping). */
create or replace function public.timang_purge_expired_sessions()
returns void
language sql
volatile
security definer
set search_path = public, extensions
as $$
  delete from public.rbac_sessions where expires_at <= now();
$$;

revoke all on function public.timang_hash_password(text, text) from anon, authenticated;
revoke all on function public.timang_new_salt() from anon, authenticated;
revoke all on function public.timang_session_user(uuid) from anon, authenticated;
revoke all on function public.timang_role_can(bigint, text, text) from anon, authenticated;
revoke all on function public.timang_purge_expired_sessions() from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. RPC untuk klien — satu-satunya pintu masuk bagi anon
-- ---------------------------------------------------------------------------

-- 5.1 Login: verifikasi password + terbitkan token sesi (hash tak pernah keluar)
create or replace function public.verify_admin_login(p_email text, p_password text)
returns table (user_id bigint, name text, email text, role_id bigint, session_token uuid)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user public.rbac_users;
  v_cred public.rbac_credentials;
  v_salt text;
  v_token uuid;
begin
  if coalesce(trim(p_email), '') = '' or coalesce(p_password, '') = '' then return; end if;

  select * into v_user from public.rbac_users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;
  if not found then return; end if;
  if v_user.is_active is false then return; end if;

  select * into v_cred from public.rbac_credentials c where c.user_id = v_user.id;

  if found then
    if v_cred.locked_until is not null and v_cred.locked_until > now() then
      return; -- terkunci sementara karena percobaan gagal berulang
    end if;

    if public.timang_hash_password(p_password, v_cred.salt) <> v_cred.password_hash then
      update public.rbac_credentials c
      set failed_attempts = c.failed_attempts + 1,
          locked_until = case
            when c.failed_attempts + 1 >= 8 then now() + interval '10 minutes'
            else c.locked_until
          end
      where c.user_id = v_user.id;
      return;
    end if;

    update public.rbac_credentials c
    set failed_attempts = 0, locked_until = null
    where c.user_id = v_user.id;
  else
    -- Pengguna warisan tanpa baris kredensial: hanya admin default (id 1) yang
    -- diizinkan memakai hash bawaan, lalu langsung dipindah ke hash bersalt.
    if v_user.id <> 1 then return; end if;
    if public.timang_hash_password(p_password, '') <>
       '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9' then
      return;
    end if;

    v_salt := public.timang_new_salt();
    insert into public.rbac_credentials (user_id, salt, password_hash, failed_attempts, locked_until, updated_at)
    values (v_user.id, v_salt, public.timang_hash_password(p_password, v_salt), 0, null, now())
    on conflict (user_id) do update
      set salt = excluded.salt,
          password_hash = excluded.password_hash,
          failed_attempts = 0,
          locked_until = null,
          updated_at = now();
  end if;

  perform public.timang_purge_expired_sessions();
  insert into public.rbac_sessions (user_id) values (v_user.id) returning token into v_token;

  return query select v_user.id, v_user.name, v_user.email, v_user.role_id, v_token;
end $$;

-- 5.2 Logout: cabut token sesi
create or replace function public.admin_logout(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_token is null then return false; end if;
  delete from public.rbac_sessions where token = p_token;
  return found;
end $$;


-- 5.3 Identitas + izin efektif (otoritatif; dipakai gerbang RBAC di klien)
create or replace function public.admin_whoami(p_token uuid)
returns table (
  user_id bigint, name text, email text, role_id bigint,
  is_system boolean, modules jsonb
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid bigint;
  v_user public.rbac_users;
  v_role public.rbac_roles;
begin
  v_uid := public.timang_session_user(p_token);
  if v_uid is null then return; end if;

  select * into v_user from public.rbac_users u where u.id = v_uid;
  if not found then return; end if;

  select * into v_role from public.rbac_roles r where r.id = v_user.role_id;

  return query
  select v_user.id, v_user.name, v_user.email, v_user.role_id,
         coalesce(v_role.is_system, false),
         coalesce((
           select jsonb_agg(jsonb_build_object(
             'module', p.module,
             'view', p.can_view,
             'create', p.can_create,
             'edit', p.can_edit,
             'delete', p.can_delete
           ))
           from public.rbac_permissions p
           where p.role_id = v_user.role_id
         ), '[]'::jsonb);
end $$;

-- 5.4 Ganti password. Boleh untuk diri sendiri; pengguna lain butuh izin
--     modul 'rbac' aksi edit (diperiksa server, bukan browser).
create or replace function public.admin_set_password(
  p_token uuid,
  p_user_id bigint,
  p_new_password text
)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_actor bigint;
  v_actor_role bigint;
  v_salt text;
begin
  v_actor := public.timang_session_user(p_token);
  if v_actor is null then return 'Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.'; end if;
  if length(coalesce(p_new_password, '')) < 6 then return 'Password minimal 6 karakter.'; end if;
  if p_user_id is null or not exists (select 1 from public.rbac_users u where u.id = p_user_id) then
    return 'Pengguna tidak ditemukan.';
  end if;

  select u.role_id into v_actor_role from public.rbac_users u where u.id = v_actor;
  if v_actor <> p_user_id and not public.timang_role_can(v_actor_role, 'rbac', 'edit') then
    return 'Akses ditolak (RBAC): peran Anda tidak berhak mengubah password pengguna lain.';
  end if;

  v_salt := public.timang_new_salt();
  insert into public.rbac_credentials (user_id, salt, password_hash, failed_attempts, locked_until, updated_at)
  values (p_user_id, v_salt, public.timang_hash_password(p_new_password, v_salt), 0, null, now())
  on conflict (user_id) do update
    set salt = excluded.salt,
        password_hash = excluded.password_hash,
        failed_attempts = 0,
        locked_until = null,
        updated_at = now();

  -- Sesi lain pengguna tersebut dicabut agar password baru berlaku menyeluruh.
  delete from public.rbac_sessions where user_id = p_user_id and token <> p_token;

  return null; -- null = sukses
end $$;


-- 5.5 Tambah / ubah pengguna (termasuk set password opsional)
create or replace function public.admin_upsert_user(
  p_token uuid,
  p_user_id bigint,
  p_name text,
  p_email text,
  p_role_id bigint,
  p_is_active boolean,
  p_password text
)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_actor bigint;
  v_actor_role bigint;
  v_actor_is_system boolean;
  v_existing public.rbac_users;
  v_target_is_system boolean;
  v_action text;
  v_new_id bigint;
  v_salt text;
begin
  v_actor := public.timang_session_user(p_token);
  if v_actor is null then return 'Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.'; end if;
  if coalesce(trim(p_name), '') = '' then return 'Nama pengguna wajib diisi.'; end if;
  if coalesce(trim(p_email), '') = '' then return 'Email wajib diisi.'; end if;

  select u.role_id into v_actor_role from public.rbac_users u where u.id = v_actor;
  select coalesce(r.is_system, false) into v_actor_is_system
  from public.rbac_roles r where r.id = v_actor_role;

  if p_user_id is not null then
    select * into v_existing from public.rbac_users u where u.id = p_user_id;
    if not found then return 'Pengguna tidak ditemukan.'; end if;
    select coalesce(r.is_system, false) into v_target_is_system
    from public.rbac_roles r where r.id = v_existing.role_id;

    -- Cegah admin mengunci dirinya sendiri (nonaktif / turun peran).
    if p_user_id = v_actor and (p_is_active is false or p_role_id is distinct from v_actor_role) then
      return 'Tidak bisa menonaktifkan atau mengubah peran akun Anda sendiri.';
    end if;
    -- Hanya Super Admin yang boleh menyentuh akun Super Admin lain.
    if v_target_is_system and not v_actor_is_system then
      return 'Akses ditolak: hanya Super Admin yang boleh mengubah akun Super Admin.';
    end if;
    v_action := 'edit';
  else
    v_action := 'create';
  end if;

  if not public.timang_role_can(v_actor_role, 'rbac', v_action) then
    return 'Akses ditolak (RBAC): peran Anda tidak berhak menambah/mengubah pengguna.';
  end if;

  if exists (
    select 1 from public.rbac_users u
    where lower(u.email) = lower(trim(p_email)) and u.id is distinct from p_user_id
  ) then
    return 'Email sudah dipakai pengguna lain.';
  end if;

  if p_user_id is null then
    insert into public.rbac_users (name, email, role_id, is_active)
    values (trim(p_name), lower(trim(p_email)), p_role_id, coalesce(p_is_active, true))
    returning id into v_new_id;
  else
    update public.rbac_users u
    set name = trim(p_name),
        email = lower(trim(p_email)),
        role_id = p_role_id,
        is_active = coalesce(p_is_active, true)
    where u.id = p_user_id
    returning u.id into v_new_id;
  end if;

  if coalesce(p_password, '') <> '' then
    if length(p_password) < 6 then return 'Password minimal 6 karakter.'; end if;
    v_salt := public.timang_new_salt();
    insert into public.rbac_credentials (user_id, salt, password_hash, failed_attempts, locked_until, updated_at)
    values (v_new_id, v_salt, public.timang_hash_password(p_password, v_salt), 0, null, now())
    on conflict (user_id) do update
      set salt = excluded.salt,
          password_hash = excluded.password_hash,
          failed_attempts = 0,
          locked_until = null,
          updated_at = now();
  end if;

  return null; -- null = sukses
end $$;


-- 5.6 Ubah peran saja
create or replace function public.admin_set_user_role(p_token uuid, p_user_id bigint, p_role_id bigint)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_actor bigint;
  v_actor_role bigint;
begin
  v_actor := public.timang_session_user(p_token);
  if v_actor is null then return 'Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.'; end if;
  if p_user_id = v_actor then return 'Tidak bisa mengubah peran akun Anda sendiri.'; end if;

  select u.role_id into v_actor_role from public.rbac_users u where u.id = v_actor;
  if not public.timang_role_can(v_actor_role, 'rbac', 'edit') then
    return 'Akses ditolak (RBAC): peran Anda tidak berhak mengubah peran pengguna.';
  end if;

  update public.rbac_users set role_id = p_role_id where id = p_user_id;
  if not found then return 'Pengguna tidak ditemukan.'; end if;

  -- Izin selalu diperiksa ulang di server pada tiap operasi, sehingga perubahan
  -- peran langsung berlaku tanpa perlu mencabut token sesi.
  return null;
end $$;

-- 5.7 Hapus pengguna
create or replace function public.admin_delete_user(p_token uuid, p_user_id bigint)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_actor bigint;
  v_actor_role bigint;
  v_target public.rbac_users;
  v_target_is_system boolean;
  v_actor_is_system boolean;
  v_active_users int;
begin
  v_actor := public.timang_session_user(p_token);
  if v_actor is null then return 'Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.'; end if;
  if p_user_id = v_actor then return 'Tidak bisa menghapus akun Anda sendiri.'; end if;

  select u.role_id into v_actor_role from public.rbac_users u where u.id = v_actor;
  select coalesce(r.is_system, false) into v_actor_is_system
  from public.rbac_roles r where r.id = v_actor_role;

  select * into v_target from public.rbac_users u where u.id = p_user_id;
  if not found then return 'Pengguna tidak ditemukan.'; end if;
  select coalesce(r.is_system, false) into v_target_is_system
  from public.rbac_roles r where r.id = v_target.role_id;

  if v_target_is_system and not v_actor_is_system then
    return 'Akses ditolak: hanya Super Admin yang boleh menghapus akun Super Admin.';
  end if;

  select count(*) into v_active_users from public.rbac_users u
  where u.is_active is not false and u.id <> p_user_id;
  if v_active_users = 0 then
    return 'Tidak bisa menghapus pengguna aktif terakhir.';
  end if;

  if not public.timang_role_can(v_actor_role, 'rbac', 'delete') then
    return 'Akses ditolak (RBAC): peran Anda tidak berhak menghapus pengguna.';
  end if;

  delete from public.rbac_users where id = p_user_id; -- kredensial & sesi ikut terhapus (cascade)
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Hak eksekusi + pengetatan policy rbac_users
-- ---------------------------------------------------------------------------
grant execute on function public.verify_admin_login(text, text) to anon, authenticated;
grant execute on function public.admin_logout(uuid) to anon, authenticated;
grant execute on function public.admin_whoami(uuid) to anon, authenticated;
grant execute on function public.admin_set_password(uuid, bigint, text) to anon, authenticated;
grant execute on function public.admin_upsert_user(uuid, bigint, text, text, bigint, boolean, text) to anon, authenticated;
grant execute on function public.admin_set_user_role(uuid, bigint, bigint) to anon, authenticated;
grant execute on function public.admin_delete_user(uuid, bigint) to anon, authenticated;

-- Daftar pengguna (nama/email/peran) tetap boleh dibaca panel admin, tetapi
-- MENULIS hanya lewat RPC di atas. Tanpa policy `for all`, anon tidak bisa lagi
-- insert/update/delete langsung ke rbac_users.
drop policy if exists "rbac_users_admin_all" on public.rbac_users;
drop policy if exists "rbac_users_public_read" on public.rbac_users;
drop policy if exists "rbac_users_read" on public.rbac_users;
create policy "rbac_users_read" on public.rbac_users for select using (true);

-- ---------------------------------------------------------------------------
-- 7. Belum tertutup (didokumentasikan — jangan dianggap aman)
--    Tabel KONTEN masih `using (true)` untuk anon karena panel admin mengelola
--    konten langsung dari browser memakai anon key. Peningkatan menyeluruh =
--    migrasi ke Supabase Auth (JWT) lalu ubah policy menjadi berbasis auth.uid()
--    + peran. Lihat juga catatan di README bagian keamanan.
-- ---------------------------------------------------------------------------

-- ##########################################################################
-- ## [3/10] supabase/tahap1_bumg_digital.sql
-- ##########################################################################

-- ============================================================================
-- Tahap 1 — BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
-- ============================================================================

create table if not exists public.bumg_profile (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'BUMG GAMPONG MERDUATI',
  tagline text not null default 'Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong.',
  legal_name text,
  sk_number text,
  sk_date date,
  address text,
  village text default 'Gampong Merduati',
  district text,
  regency text,
  phone text,
  email text,
  vision text,
  mission text,
  description text,
  management_period text,
  established_year integer,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bumg_management (
  id bigint generated always as identity primary key,
  name text not null,
  position text not null,
  category text not null default 'Pengurus',
  period_start date,
  period_end date,
  phone text,
  email text,
  bio text,
  photo_url text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title text not null,
  excerpt text,
  content text,
  type text not null default 'Pengumuman',
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  is_pinned boolean not null default false,
  created_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id bigint generated always as identity primary key,
  title text not null,
  category text not null default 'Kelembagaan',
  document_number text,
  document_date date,
  file_url text,
  is_public boolean not null default true,
  description text,
  created_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  user_id bigint references public.rbac_users(id) on delete set null,
  user_email text,
  action text not null,
  entity text not null,
  entity_id text,
  summary text,
  old_data jsonb,
  new_data jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists bumg_management_active_order_idx on public.bumg_management(is_active, display_order);
create index if not exists announcements_active_time_idx on public.announcements(is_active, starts_at, ends_at);
create index if not exists announcements_pinned_idx on public.announcements(is_pinned, created_at desc);
create index if not exists documents_category_date_idx on public.documents(category, document_date desc);
create index if not exists audit_logs_entity_created_idx on public.audit_logs(entity, created_at desc);

alter table public.bumg_profile enable row level security;
alter table public.bumg_management enable row level security;
alter table public.announcements enable row level security;
alter table public.documents enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "bumg_profile_public_read" on public.bumg_profile;
create policy "bumg_profile_public_read" on public.bumg_profile for select using (true);
drop policy if exists "bumg_profile_admin_all" on public.bumg_profile;
create policy "bumg_profile_admin_all" on public.bumg_profile for all using (true) with check (true);

drop policy if exists "bumg_management_public_read" on public.bumg_management;
create policy "bumg_management_public_read" on public.bumg_management for select using (is_active = true);
drop policy if exists "bumg_management_admin_all" on public.bumg_management;
create policy "bumg_management_admin_all" on public.bumg_management for all using (true) with check (true);

drop policy if exists "announcements_public_read" on public.announcements;
create policy "announcements_public_read" on public.announcements for select using (
  is_active = true
  and (
    lower(type) = 'agenda'
    or (
      (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at >= now())
    )
  )
);
drop policy if exists "announcements_admin_all" on public.announcements;
create policy "announcements_admin_all" on public.announcements for all using (true) with check (true);

drop policy if exists "documents_public_read" on public.documents;
create policy "documents_public_read" on public.documents for select using (is_public = true);
drop policy if exists "documents_admin_all" on public.documents;
create policy "documents_admin_all" on public.documents for all using (true) with check (true);

drop policy if exists "audit_logs_admin_all" on public.audit_logs;
create policy "audit_logs_admin_all" on public.audit_logs for all using (true) with check (true);

insert into public.bumg_profile (id, name, tagline, village)
values (1, 'BUMG GAMPONG MERDUATI', 'Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong.', 'Gampong Merduati')
on conflict (id) do nothing;

insert into public.rbac_roles (name, description, is_system)
values
  ('Super Admin', 'Akses penuh seluruh modul dan konfigurasi sistem.', true),
  ('Direktur BUMG', 'Mengelola dan memantau seluruh kegiatan BUMG.', false),
  ('Bendahara', 'Mengelola transaksi dan laporan keuangan.', false),
  ('Kepala Unit Usaha', 'Mengelola unit usaha masing-masing.', false),
  ('Operator', 'Melakukan input dan pembaruan data sesuai kewenangan.', false),
  ('Keuchik', 'Mengakses dashboard monitoring dan laporan BUMG.', false),
  ('Pengawas', 'Mengakses laporan dan melakukan pemeriksaan.', false),
  ('Masyarakat', 'Mengakses informasi publik dan layanan masyarakat.', false)
on conflict (name) do update set
  description = excluded.description,
  is_system = excluded.is_system;

-- Izin default Tahap 1 untuk peran operasional target.
-- Idempoten dengan on conflict pada role_id/module.
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true,
       m.module in ('bumg_profile','bumg_management','bumg_announcements','bumg_documents'),
       m.module in ('bumg_profile','bumg_management','bumg_announcements','bumg_documents'),
       m.module in ('bumg_profile','bumg_management','bumg_announcements','bumg_documents')
from public.rbac_roles r
cross join (values
  ('bumg_dashboard'), ('bumg_profile'), ('bumg_management'),
  ('bumg_announcements'), ('bumg_documents'), ('bumg_audit')
) as m(module)
where r.name = 'Direktur BUMG'
on conflict (role_id, module) do update set
  can_view = excluded.can_view,
  can_create = excluded.can_create,
  can_edit = excluded.can_edit,
  can_delete = excluded.can_delete;

insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true, false, false, false
from public.rbac_roles r
cross join (values
  ('bumg_dashboard'), ('bumg_profile'), ('bumg_management'),
  ('bumg_announcements'), ('bumg_documents'), ('bumg_audit')
) as m(module)
where r.name in ('Keuchik', 'Pengawas')
on conflict (role_id, module) do update set
  can_view = true, can_create = false, can_edit = false, can_delete = false;

insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true, false, false, false
from public.rbac_roles r
cross join (values ('bumg_dashboard'), ('bumg_profile'), ('bumg_announcements'), ('bumg_documents')) as m(module)
where r.name = 'Masyarakat'
on conflict (role_id, module) do update set
  can_view = true, can_create = false, can_edit = false, can_delete = false;

-- ##########################################################################
-- ## [4/10] supabase/tahap2_bumg_digital.sql
-- ##########################################################################

-- ============================================================================
-- Tahap 2 — Unit Usaha, Keuangan, dan Aset BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang.
-- ============================================================================

create table if not exists public.business_units (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null,
  type text not null default 'Usaha',
  description text,
  manager_name text,
  phone text,
  initial_capital numeric(15,2) not null default 0,
  status text not null default 'Aktif',
  opened_at date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_categories (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null check (type in ('income','expense')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(name, type)
);

create table if not exists public.financial_transactions (
  id bigint generated always as identity primary key,
  unit_id bigint references public.business_units(id) on delete set null,
  scope text not null default 'BUMG' check (scope in ('BUMG','UNIT')),
  category_id bigint references public.financial_categories(id) on delete set null,
  type text not null check (type in ('income','expense')),
  transaction_date date not null default current_date,
  description text,
  amount numeric(15,2) not null check (amount >= 0),
  proof_url text,
  reference_number text,
  recorded_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assets (
  id bigint generated always as identity primary key,
  inventory_code text not null unique,
  name text not null,
  category text not null,
  unit_id bigint references public.business_units(id) on delete set null,
  purchase_year integer,
  purchase_value numeric(15,2) not null default 0,
  location text,
  condition text not null default 'Baik',
  responsible_person text,
  photo_url text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.asset_maintenance (
  id bigint generated always as identity primary key,
  asset_id bigint not null references public.assets(id) on delete cascade,
  maintenance_date date not null,
  description text,
  cost numeric(15,2) not null default 0,
  performer text,
  next_maintenance date,
  created_at timestamptz not null default now()
);


create index if not exists business_units_active_idx on public.business_units(is_active, name);
create index if not exists financial_transactions_unit_date_idx on public.financial_transactions(unit_id, transaction_date desc);
create index if not exists financial_transactions_scope_date_idx on public.financial_transactions(scope, transaction_date desc);
create index if not exists assets_unit_idx on public.assets(unit_id, is_active);
create index if not exists assets_inventory_code_idx on public.assets(inventory_code);
create index if not exists asset_maintenance_asset_date_idx on public.asset_maintenance(asset_id, maintenance_date desc);

alter table public.business_units enable row level security;
alter table public.financial_categories enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.assets enable row level security;
alter table public.asset_maintenance enable row level security;

drop policy if exists "business_units_public_read" on public.business_units;
create policy "business_units_public_read" on public.business_units for select using (is_active = true);
drop policy if exists "business_units_admin_all" on public.business_units;
create policy "business_units_admin_all" on public.business_units for all using (true) with check (true);

drop policy if exists "financial_categories_public_read" on public.financial_categories;
create policy "financial_categories_public_read" on public.financial_categories for select using (is_active = true);
drop policy if exists "financial_categories_admin_all" on public.financial_categories;
create policy "financial_categories_admin_all" on public.financial_categories for all using (true) with check (true);

drop policy if exists "financial_transactions_admin_all" on public.financial_transactions;
create policy "financial_transactions_admin_all" on public.financial_transactions for all using (true) with check (true);

drop policy if exists "assets_public_read" on public.assets;
create policy "assets_public_read" on public.assets for select using (is_active = true);
drop policy if exists "assets_admin_all" on public.assets;
create policy "assets_admin_all" on public.assets for all using (true) with check (true);

drop policy if exists "asset_maintenance_admin_all" on public.asset_maintenance;
create policy "asset_maintenance_admin_all" on public.asset_maintenance for all using (true) with check (true);

insert into public.financial_categories (name, type)
values
  ('Modal Awal', 'income'),
  ('Pendapatan Usaha', 'income'),
  ('Iuran / Layanan', 'income'),
  ('Donasi Terikat', 'income'),
  ('Operasional', 'expense'),
  ('Pengadaan Aset', 'expense'),
  ('Pemeliharaan', 'expense'),
  ('Gaji / Honor', 'expense'),
  ('Transportasi', 'expense')
on conflict (name, type) do nothing;

-- ##########################################################################
-- ## [5/10] supabase/tahap3_bumg_digital.sql
-- ##########################################################################

-- ============================================================================
-- Tahap 3 — UMKM, Pelayanan Masyarakat, dan Pengaduan BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang.
-- ============================================================================

create table if not exists public.customers (
  id bigint generated always as identity primary key,
  name text not null,
  nik text,
  phone text,
  email text,
  address text,
  dusun text,
  village text default 'Gampong Merduati',
  status text not null default 'Aktif',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_requests (
  id bigint generated always as identity primary key,
  customer_id bigint references public.customers(id) on delete set null,
  service_type text not null,
  description text,
  status text not null default 'Diajukan',
  submitted_at timestamptz not null default now(),
  resolved_at timestamptz,
  handled_by bigint references public.rbac_users(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.complaints (
  id bigint generated always as identity primary key,
  customer_id bigint references public.customers(id) on delete set null,
  subject text not null,
  message text not null,
  status text not null default 'Baru',
  priority text not null default 'Sedang',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  handled_by bigint references public.rbac_users(id) on delete set null,
  response text
);

create table if not exists public.umkm (
  id bigint generated always as identity primary key,
  owner_name text not null,
  business_name text not null,
  nik text,
  phone text,
  address text,
  dusun text,
  business_type text,
  products text,
  photo_url text,
  location text,
  legal_status text,
  partnership_status text not null default 'Belum Mitral',
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_village_status_idx on public.customers(village, status);
create index if not exists service_requests_status_idx on public.service_requests(status, submitted_at desc);
create index if not exists complaints_status_idx on public.complaints(status, created_at desc);
create index if not exists umkm_partnership_idx on public.umkm(partnership_status, is_public);

alter table public.customers enable row level security;
alter table public.service_requests enable row level security;
alter table public.complaints enable row level security;
alter table public.umkm enable row level security;

drop policy if exists "customers_public_read" on public.customers;
create policy "customers_public_read" on public.customers for select using (true);
drop policy if exists "customers_admin_all" on public.customers;
create policy "customers_admin_all" on public.customers for all using (true) with check (true);

drop policy if exists "service_requests_public_insert" on public.service_requests;
create policy "service_requests_public_insert" on public.service_requests for insert with check (true);
drop policy if exists "service_requests_admin_all" on public.service_requests;
create policy "service_requests_admin_all" on public.service_requests for all using (true) with check (true);

drop policy if exists "complaints_public_insert" on public.complaints;
create policy "complaints_public_insert" on public.complaints for insert with check (true);
drop policy if exists "complaints_admin_all" on public.complaints;
create policy "complaints_admin_all" on public.complaints for all using (true) with check (true);

drop policy if exists "umkm_public_read" on public.umkm;
create policy "umkm_public_read" on public.umkm for select using (is_public = true);
drop policy if exists "umkm_admin_all" on public.umkm;
create policy "umkm_admin_all" on public.umkm for all using (true) with check (true);

-- ##########################################################################
-- ## [6/10] supabase/tahap4_bumg_digital.sql
-- ##########################################################################

-- ============================================================================
-- Tahap 4 — Smart Waste Management (Pengelolaan Sampah Berbasis Masyarakat)
-- BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
--
-- Cakupan fitur spesifikasi:
--   1-3  pelanggan rumah tangga, kepala keluarga, alamat & dusun
--   4    petugas pengangkut sampah
--   5-6  jadwal & rute pengangkutan
--   7-9  pencatatan iuran, status pembayaran, bukti pembayaran
--   10    bank sampah
--   11-13 sampah masuk, terpilah, dan penjualan sampah
--   14-15 monitoring volume & laporan pendapatan/operasional (dihitung di UI)
-- ============================================================================

-- 1-3. Pelanggan rumah tangga ------------------------------------------------
create table if not exists public.waste_customers (
  id bigint generated always as identity primary key,
  name text not null,
  head_of_family text,
  nik text,
  phone text,
  address text,
  dusun text,
  rt text,
  rw text,
  household_size integer not null default 1 check (household_size >= 0),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  status text not null default 'Aktif',
  joined_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Petugas pengangkut ------------------------------------------------------
create table if not exists public.waste_officers (
  id bigint generated always as identity primary key,
  name text not null,
  phone text,
  vehicle text,
  area text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5-6. Jadwal & rute ---------------------------------------------------------
create table if not exists public.waste_schedules (
  id bigint generated always as identity primary key,
  officer_id bigint references public.waste_officers(id) on delete set null,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  route text not null,
  start_time time,
  end_time time,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7-9. Iuran & pembayaran ----------------------------------------------------
create table if not exists public.waste_transactions (
  id bigint generated always as identity primary key,
  customer_id bigint references public.waste_customers(id) on delete set null,
  period text not null,                       -- format YYYY-MM
  amount numeric(12,2) not null default 0 check (amount >= 0),
  status text not null default 'Belum Lunas' check (status in ('Lunas','Belum Lunas')),
  paid_at timestamptz,
  proof_url text,
  collected_by bigint references public.waste_officers(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, period)
);

-- 10. Bank sampah ------------------------------------------------------------
create table if not exists public.waste_bank (
  id bigint generated always as identity primary key,
  name text not null,
  address text,
  manager_name text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11-13. Sampah masuk, terpilah, dan penjualan -------------------------------
create table if not exists public.waste_bank_records (
  id bigint generated always as identity primary key,
  bank_id bigint not null references public.waste_bank(id) on delete cascade,
  record_date date not null default current_date,
  kind text not null default 'masuk' check (kind in ('masuk','terpilah','jual')),
  waste_type text not null default 'Campuran',
  weight_kg numeric(12,2) not null default 0 check (weight_kg >= 0),
  price_per_kg numeric(12,2) not null default 0 check (price_per_kg >= 0),
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  buyer text,
  officer_id bigint references public.waste_officers(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

-- Indeks ---------------------------------------------------------------------
create index if not exists waste_customers_dusun_status_idx on public.waste_customers(dusun, status);
create index if not exists waste_schedules_officer_day_idx on public.waste_schedules(officer_id, day_of_week);
create index if not exists waste_transactions_period_status_idx on public.waste_transactions(period, status);
create index if not exists waste_transactions_customer_idx on public.waste_transactions(customer_id);
create index if not exists waste_bank_records_bank_date_idx on public.waste_bank_records(bank_id, record_date desc);
create index if not exists waste_bank_records_kind_idx on public.waste_bank_records(kind, record_date desc);

-- RLS ------------------------------------------------------------------------
alter table public.waste_customers enable row level security;
alter table public.waste_officers enable row level security;
alter table public.waste_schedules enable row level security;
alter table public.waste_transactions enable row level security;
alter table public.waste_bank enable row level security;
alter table public.waste_bank_records enable row level security;

-- Data pelanggan & iuran bersifat internal (tidak dibaca publik).
drop policy if exists "waste_customers_admin_all" on public.waste_customers;
create policy "waste_customers_admin_all" on public.waste_customers for all using (true) with check (true);

drop policy if exists "waste_transactions_admin_all" on public.waste_transactions;
create policy "waste_transactions_admin_all" on public.waste_transactions for all using (true) with check (true);

-- Petugas, jadwal, dan bank sampah boleh dibaca publik (informasi layanan).
drop policy if exists "waste_officers_public_read" on public.waste_officers;
create policy "waste_officers_public_read" on public.waste_officers for select using (is_active = true);
drop policy if exists "waste_officers_admin_all" on public.waste_officers;
create policy "waste_officers_admin_all" on public.waste_officers for all using (true) with check (true);

drop policy if exists "waste_schedules_public_read" on public.waste_schedules;
create policy "waste_schedules_public_read" on public.waste_schedules for select using (is_active = true);
drop policy if exists "waste_schedules_admin_all" on public.waste_schedules;
create policy "waste_schedules_admin_all" on public.waste_schedules for all using (true) with check (true);

drop policy if exists "waste_bank_public_read" on public.waste_bank;
create policy "waste_bank_public_read" on public.waste_bank for select using (is_active = true);
drop policy if exists "waste_bank_admin_all" on public.waste_bank;
create policy "waste_bank_admin_all" on public.waste_bank for all using (true) with check (true);

drop policy if exists "waste_bank_records_public_read" on public.waste_bank_records;
create policy "waste_bank_records_public_read" on public.waste_bank_records for select using (true);
drop policy if exists "waste_bank_records_admin_all" on public.waste_bank_records;
create policy "waste_bank_records_admin_all" on public.waste_bank_records for all using (true) with check (true);

-- Izin RBAC default untuk peran operasional --------------------------------
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true,
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator','Kepala Unit Usaha'),
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator','Kepala Unit Usaha'),
       r.name in ('Super Admin','Direktur BUMG','Bendahara')
from public.rbac_roles r
cross join (values
  ('bumg_waste_customers'), ('bumg_waste_officers'), ('bumg_waste_schedules'),
  ('bumg_waste_payments'), ('bumg_waste_bank')
) as m(module)
where r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator','Kepala Unit Usaha','Keuchik','Pengawas')
on conflict (role_id, module) do update set
  can_view = excluded.can_view,
  can_create = excluded.can_create,
  can_edit = excluded.can_edit,
  can_delete = excluded.can_delete;

-- Keuchik & Pengawas hanya melihat.
update public.rbac_permissions p
set can_create = false, can_edit = false, can_delete = false
from public.rbac_roles r
where p.role_id = r.id
  and r.name in ('Keuchik','Pengawas')
  and p.module like 'bumg_waste_%';

-- ##########################################################################
-- ## [7/10] supabase/tahap5_bumg_digital.sql
-- ##########################################################################

-- ============================================================================
-- Tahap 5 — Dana & Sumbangan + Monitoring & Evaluasi (M&E)
-- BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
--
-- Cakupan fitur spesifikasi:
--   1-4  registrasi donatur, pernyataan kesediaan, data kontak, status
--   5-8  pembayaran/setoran per periode, metode, bukti, penagih
--   9-10 tunggakan & laporan penggunaan dana (alokasi)
--   11-14 indikator kinerja, target vs realisasi, evaluasi tahunan
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1-4. Donatur ---------------------------------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.donors (
  id bigint generated always as identity primary key,
  name text not null,
  nik text,
  phone text,
  email text,
  address text,
  dusun text,
  /* Individu | Keluarga | Lembaga | Dunia Usaha */
  donor_type text not null default 'Individu',
  /* Kesediaan sumbangan rutin per bulan (0 = sukarela). */
  monthly_commitment numeric(12,2) not null default 0 check (monthly_commitment >= 0),
  pledge_date date not null default current_date,
  status text not null default 'Aktif' check (status in ('Aktif','Nonaktif')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5-8. Setoran / pembayaran donasi ------------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.donation_payments (
  id bigint generated always as identity primary key,
  donor_id bigint references public.donors(id) on delete set null,
  /* Format YYYY-MM. */
  period text not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  /* Transfer | Tunai | QRIS */
  method text not null default 'Transfer',
  status text not null default 'Belum Dibayar' check (status in ('Lunas','Belum Dibayar')),
  paid_at timestamptz,
  proof_url text,
  received_by text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (donor_id, period)
);

-- ---------------------------------------------------------------------------
-- 9-10. Laporan penggunaan dana (alokasi) -----------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.donation_allocations (
  id bigint generated always as identity primary key,
  donation_payment_id bigint references public.donation_payments(id) on delete set null,
  allocation_date date not null default current_date,
  /* Program / unit / kegiatan tujuan dana. */
  program text not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  description text,
  proof_url text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 11-12. Indikator kinerja + realisasi --------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.performance_indicators (
  id bigint generated always as identity primary key,
  name text not null,
  /* Keuangan | Operasional | Layanan | Sosial | Lingkungan */
  category text not null default 'Keuangan',
  unit text not null default '%',
  target numeric(14,2) not null default 0 check (target >= 0),
  /* Tahunan | Bulanan */
  period_type text not null default 'Tahunan',
  year integer not null default extract(year from current_date)::int,
  weight numeric(6,2) not null default 1 check (weight >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.performance_realizations (
  id bigint generated always as identity primary key,
  indicator_id bigint not null references public.performance_indicators(id) on delete cascade,
  /* Format YYYY-MM (bulanan) atau YYYY (tahunan). */
  period text not null,
  value numeric(14,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (indicator_id, period)
);

-- ---------------------------------------------------------------------------
-- 13-14. Evaluasi tahunan ----------------------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.performance_evaluations (
  id bigint generated always as identity primary key,
  year integer not null,
  title text not null default 'Evaluasi Tahunan',
  score numeric(6,2),
  summary text,
  /* Draft | Final */
  status text not null default 'Draft' check (status in ('Draft','Final')),
  evaluated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (year)
);

-- ---------------------------------------------------------------------------
-- Indeks --------------------------------------------------------------------
-- ---------------------------------------------------------------------------
create index if not exists donors_dusun_status_idx on public.donors(dusun, status);
create index if not exists donation_payments_period_status_idx on public.donation_payments(period, status);
create index if not exists donation_payments_donor_idx on public.donation_payments(donor_id);
create index if not exists donation_allocations_date_idx on public.donation_allocations(allocation_date desc);
create index if not exists performance_realizations_indicator_idx on public.performance_realizations(indicator_id, period);
create index if not exists performance_indicators_year_active_idx on public.performance_indicators(year, is_active);

-- ---------------------------------------------------------------------------
-- RLS (diketatkan lebih lanjut oleh supabase/rls_hardening_bumg.sql)
-- ---------------------------------------------------------------------------
alter table public.donors enable row level security;
alter table public.donation_payments enable row level security;
alter table public.donation_allocations enable row level security;
alter table public.performance_indicators enable row level security;
alter table public.performance_realizations enable row level security;
alter table public.performance_evaluations enable row level security;

-- Data donatur bersifat pribadi: tidak boleh dibaca publik.
drop policy if exists "donors_admin_all" on public.donors;
create policy "donors_admin_all" on public.donors for all using (true) with check (true);
-- Publik boleh mendaftar sebagai donatur (tanpa membaca data orang lain).
drop policy if exists "donors_public_insert" on public.donors;
create policy "donors_public_insert" on public.donors for insert with check (true);

drop policy if exists "donation_payments_admin_all" on public.donation_payments;
create policy "donation_payments_admin_all" on public.donation_payments for all using (true) with check (true);

drop policy if exists "donation_allocations_admin_all" on public.donation_allocations;
create policy "donation_allocations_admin_all" on public.donation_allocations for all using (true) with check (true);

drop policy if exists "performance_indicators_admin_all" on public.performance_indicators;
create policy "performance_indicators_admin_all" on public.performance_indicators for all using (true) with check (true);

drop policy if exists "performance_realizations_admin_all" on public.performance_realizations;
create policy "performance_realizations_admin_all" on public.performance_realizations for all using (true) with check (true);

drop policy if exists "performance_evaluations_admin_all" on public.performance_evaluations;
create policy "performance_evaluations_admin_all" on public.performance_evaluations for all using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Ringkasan publik (angka agregat saja, tanpa identitas donatur)
-- ---------------------------------------------------------------------------
create or replace view public.public_donation_summary as
select
  coalesce(sum(case when p.status = 'Lunas' then p.amount else 0 end), 0)::numeric(16,2) as total_received,
  coalesce(sum(p.amount), 0)::numeric(16,2) as total_pledged,
  count(distinct p.donor_id) filter (where p.status = 'Lunas') as paid_donors,
  (select coalesce(sum(a.amount), 0) from public.donation_allocations a)::numeric(16,2) as total_allocated
from public.donation_payments p;

grant select on public.public_donation_summary to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Izin RBAC default untuk peran BUMG ----------------------------------------
-- ---------------------------------------------------------------------------
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module,
       true,
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator'),
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator'),
       r.name in ('Super Admin','Direktur BUMG')
from public.rbac_roles r
cross join (values ('bumg_donations'), ('bumg_performance')) as m(module)
where r.name in (
  'Super Admin','Direktur BUMG','Bendahara','Kepala Unit Usaha',
  'Operator','Keuchik','Pengawas'
)
on conflict (role_id, module) do update set
  can_view = excluded.can_view,
  can_create = excluded.can_create,
  can_edit = excluded.can_edit,
  can_delete = excluded.can_delete;

-- Peran pengawas/keuchik/operator hanya melihat.
update public.rbac_permissions p
set can_create = false, can_edit = false, can_delete = false
from public.rbac_roles r
where p.role_id = r.id
  and r.name in ('Keuchik','Pengawas','Operator')
  and p.module in ('bumg_donations','bumg_performance');

-- ##########################################################################
-- ## [8/10] supabase/rls_hardening_bumg.sql
-- ##########################################################################

-- ============================================================================
-- RLS HARDENING — BUMG MERDUATI DIGITAL
-- Jalankan SETELAH semua migrasi tahap 1-5 dan supabase/rbac_hardening.sql.
-- Idempoten: aman dijalankan berulang.
--
-- MASALAH YANG DIPERBAIKI
--   Sebelum skrip ini, hampir semua tabel memakai policy
--     for all using (true) with check (true)
--   sehingga siapa pun yang memegang anon key (tersemat di bundel statis)
--   bisa menulis/menghapus data, dan `customers` bahkan membuka NIK ke publik.
--
-- STRATEGI
--   * Tidak memaksa migrasi penuh ke Supabase Auth. Sesi kustom yang sudah ada
--     (token di public.rbac_sessions) dikirim klien lewat header `x-bumg-token`.
--   * Policy RLS memanggil public.timang_request_can(module, aksi) yang
--     memverifikasi token DI SERVER lalu memeriksa public.rbac_permissions.
--   * Bila nanti Supabase Auth diaktifkan (supabase/auth_bridge.sql), fungsi
--     yang sama juga menerima JWT `auth.uid()` yang sudah dipetakan ke
--     rbac_users.auth_user_id.
--   * Tabel publik tetap bisa dibaca anon (profil, pengumuman, unit usaha,
--     UMKM publik). Data pribadi (NIK pelanggan/donatur) TIDAK lagi terbuka.
--   * Penulisan audit log diizinkan untuk sesi apa pun yang sah agar
--     Bendahara/Operator tidak gagal mencatat aktivitas.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Kolom penghubung Supabase Auth (opsional, dipakai auth_bridge.sql)
-- ---------------------------------------------------------------------------
alter table public.rbac_users add column if not exists auth_user_id uuid;
create unique index if not exists rbac_users_auth_uid_idx
  on public.rbac_users(auth_user_id) where auth_user_id is not null;

-- ---------------------------------------------------------------------------
-- 2. Fungsi bantu: token header -> user -> role -> izin modul
-- ---------------------------------------------------------------------------
create or replace function public.timang_request_token()
returns uuid
language plpgsql
stable
set search_path = public, extensions
as $$
declare
  v_headers text;
begin
  v_headers := nullif(current_setting('request.headers', true), '');
  if v_headers is null then return null; end if;
  return nullif(v_headers::jsonb ->> 'x-bumg-token', '')::uuid;
exception when others then
  return null;
end $$;

create or replace function public.timang_request_user_id()
returns bigint
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  return public.timang_session_user(public.timang_request_token());
exception when others then
  return null;
end $$;

create or replace function public.timang_role_of(p_user_id bigint)
returns bigint
language sql
stable
security definer
set search_path = public, extensions
as $$
  select u.role_id
  from public.rbac_users u
  where u.id = p_user_id and u.is_active is not false;
$$;

create or replace function public.timang_request_role_id()
returns bigint
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_role bigint;
  v_auth_uid uuid;
begin
  -- Jalur 1: token sesi kustom (x-bumg-token).
  v_role := public.timang_role_of(public.timang_request_user_id());
  if v_role is not null then return v_role; end if;

  -- Jalur 2: Supabase Auth (bila auth_bridge.sql sudah dijalankan).
  begin
    execute 'select auth.uid()' into v_auth_uid;
  exception when others then
    v_auth_uid := null;
  end;
  if v_auth_uid is null then return null; end if;

  select u.role_id into v_role
  from public.rbac_users u
  where u.auth_user_id = v_auth_uid and u.is_active is not false
  limit 1;
  return v_role;
end $$;

create or replace function public.timang_request_can(p_module text, p_action text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  return coalesce(public.timang_role_can(public.timang_request_role_id(), p_module, p_action), false);
exception when others then
  return false;
end $$;

/** True bila ada sesi sah (kustom atau Supabase Auth). */
create or replace function public.timang_is_authenticated()
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  return public.timang_request_role_id() is not null;
end $$;

revoke all on function public.timang_request_token() from anon, authenticated;
revoke all on function public.timang_request_user_id() from anon, authenticated;
revoke all on function public.timang_role_of(bigint) from anon, authenticated;
revoke all on function public.timang_request_role_id() from anon, authenticated;
revoke all on function public.timang_request_can(text, text) from anon, authenticated;
revoke all on function public.timang_is_authenticated() from anon, authenticated;
-- Policy RLS dieksekusi sebagai anon/authenticated, jadi fungsi pembungkus
-- harus boleh dipanggil oleh mereka (isinya SECURITY DEFINER).
grant execute on function public.timang_request_can(text, text) to anon, authenticated;
grant execute on function public.timang_is_authenticated() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Tabel BUMG: hapus policy permissive, buat policy berbasis peran
-- ---------------------------------------------------------------------------
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('bumg_profile',           'bumg_profile'),
      ('bumg_management',        'bumg_management'),
      ('announcements',          'bumg_announcements'),
      ('documents',              'bumg_documents'),
      ('business_units',         'bumg_units'),
      ('financial_categories',   'bumg_finance'),
      ('financial_transactions', 'bumg_finance'),
      ('assets',                 'bumg_assets'),
      ('asset_maintenance',      'bumg_assets'),
      ('customers',              'bumg_customers'),
      ('service_requests',       'bumg_service_requests'),
      ('complaints',             'bumg_complaints'),
      ('umkm',                   'bumg_umkm'),
      ('waste_customers',        'bumg_waste_customers'),
      ('waste_officers',         'bumg_waste_officers'),
      ('waste_schedules',        'bumg_waste_schedules'),
      ('waste_transactions',     'bumg_waste_payments'),
      ('waste_bank',             'bumg_waste_bank'),
      ('waste_bank_records',     'bumg_waste_bank'),
      ('donors',                 'bumg_donations'),
      ('donation_payments',      'bumg_donations'),
      ('donation_allocations',   'bumg_donations'),
      ('performance_indicators', 'bumg_performance'),
      ('performance_realizations','bumg_performance'),
      ('performance_evaluations','bumg_performance')
    ) as t(tbl, module)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    -- Buang policy serba-boleh lama.
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_all', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_anon_all', rec.tbl);
    execute format('drop policy if exists %I on public.%I', 'anon_all_' || rec.tbl, rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_write', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_insert', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_update', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_delete', rec.tbl);
    -- Tulis = butuh izin modul sesuai aksi.
    execute format(
      'create policy %I on public.%I for insert with check (public.timang_request_can(%L, %L))',
      rec.tbl || '_insert', rec.tbl, rec.module, 'create');
    execute format(
      'create policy %I on public.%I for update using (public.timang_request_can(%L, %L)) with check (public.timang_request_can(%L, %L))',
      rec.tbl || '_update', rec.tbl, rec.module, 'edit', rec.module, 'edit');
    execute format(
      'create policy %I on public.%I for delete using (public.timang_request_can(%L, %L))',
      rec.tbl || '_delete', rec.tbl, rec.module, 'delete');
  end loop;
end $$;

-- 3.1 Tabel yang boleh dibaca publik (OR dengan izin admin)
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('bumg_profile',      'bumg_profile',      'true'),
      ('bumg_management',   'bumg_management',   'is_active = true'),
      ('announcements',     'bumg_announcements','is_active = true and (lower(type) = '''agenda''' or ((starts_at is null or starts_at <= now()) and (ends_at is null or ends_at >= now())))'),
      ('documents',         'bumg_documents',    'is_public = true'),
      ('business_units',    'bumg_units',        'is_active = true'),
      ('umkm',              'bumg_umkm',         'is_public = true'),
      ('waste_officers',    'bumg_waste_officers','is_active = true'),
      ('waste_schedules',   'bumg_waste_schedules','is_active = true'),
      ('waste_bank',        'bumg_waste_bank',   'is_active = true')
    ) as t(tbl, module, public_cond)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_public_read', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_select', rec.tbl);
    execute format(
      'create policy %I on public.%I for select using ((%s) or public.timang_request_can(%L, %L))',
      rec.tbl || '_public_read', rec.tbl, rec.public_cond, rec.module, 'view');
  end loop;
end $$;

-- 3.2 Tabel internal: hanya peran dengan izin `view`
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('financial_categories',   'bumg_finance'),
      ('financial_transactions', 'bumg_finance'),
      ('assets',                 'bumg_assets'),
      ('asset_maintenance',      'bumg_assets'),
      ('customers',              'bumg_customers'),
      ('service_requests',       'bumg_service_requests'),
      ('complaints',             'bumg_complaints'),
      ('waste_customers',        'bumg_waste_customers'),
      ('waste_transactions',     'bumg_waste_payments'),
      ('waste_bank_records',     'bumg_waste_bank'),
      ('donors',                 'bumg_donations'),
      ('donation_payments',      'bumg_donations'),
      ('donation_allocations',   'bumg_donations'),
      ('performance_indicators', 'bumg_performance'),
      ('performance_realizations','bumg_performance'),
      ('performance_evaluations','bumg_performance'),
      ('contact_messages',       'messages')
    ) as t(tbl, module)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_public_read', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_select', rec.tbl);
    execute format(
      'create policy %I on public.%I for select using (public.timang_request_can(%L, %L))',
      rec.tbl || '_select', rec.tbl, rec.module, 'view');
  end loop;
end $$;

-- 3.3 Formulir publik: izinkan INSERT tanpa sesi (tetap tidak bisa membaca).
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('contact_messages', 'contact_messages_public_insert'),
      ('service_requests', 'service_requests_public_insert'),
      ('complaints',       'complaints_public_insert'),
      ('umkm',             'umkm_public_insert'),
      ('donors',           'donors_public_insert')
    ) as t(tbl, policy_name)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', rec.policy_name, rec.tbl);
    execute format(
      'create policy %I on public.%I for insert with check (true)',
      rec.policy_name, rec.tbl);
  end loop;
end $$;

-- 3.4 Audit log: tulis boleh untuk sesi sah; baca/hapus butuh modul audit.
drop policy if exists "audit_logs_admin_all" on public.audit_logs;
drop policy if exists "audit_logs_select" on public.audit_logs;
drop policy if exists "audit_logs_insert" on public.audit_logs;
drop policy if exists "audit_logs_delete" on public.audit_logs;
create policy "audit_logs_select" on public.audit_logs
  for select using (public.timang_request_can('bumg_audit', 'view'));
create policy "audit_logs_insert" on public.audit_logs
  for insert with check (public.timang_is_authenticated());
create policy "audit_logs_delete" on public.audit_logs
  for delete using (public.timang_request_can('bumg_audit', 'delete'));

-- ---------------------------------------------------------------------------
-- 4. Tabel konten lama: minimal TULIS tidak lagi terbuka untuk anon
--    (baca publik dipertahankan agar halaman publik tetap hidup).
-- ---------------------------------------------------------------------------
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('hero_slides',          'slides'),
      ('programs',             'programs'),
      ('gallery',              'gallery'),
      ('gallery_categories',   'gallery'),
      ('posts',                'posts'),
      ('post_tags',            'posts'),
      ('categories',           'posts'),
      ('tags',                 'tags'),
      ('reports',              'reports'),
      ('stories',              'stories'),
      ('approach_items',       'pendekatan'),
      ('site_settings',        'logo'),
      ('intervention_areas',   'intervention'),
      ('map_layers',           'intervention'),
      ('stats',                'statistik'),
      ('capaian_stats',        'capaian'),
      ('team_members',         'profil'),
      ('partners',             'partners'),
      ('initiatives',          'initiatives'),
      ('about_content',        'about'),
      ('company_info',         'info'),
      ('donation_info',        'donation'),
      ('work_area_highlights', 'intervention'),
      ('contact_messages',     'messages')
    ) as t(tbl, module)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_all', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_anon_all', rec.tbl);
    execute format('drop policy if exists %I on public.%I', 'anon_all_' || rec.tbl, rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_insert', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_update', rec.tbl);
    execute format('drop policy if exists %I on public.%I', rec.tbl || '_delete', rec.tbl);
    execute format(
      'create policy %I on public.%I for insert with check (public.timang_request_can(%L, %L))',
      rec.tbl || '_insert', rec.tbl, rec.module, 'create');
    execute format(
      'create policy %I on public.%I for update using (public.timang_request_can(%L, %L)) with check (public.timang_request_can(%L, %L))',
      rec.tbl || '_update', rec.tbl, rec.module, 'edit', rec.module, 'edit');
    execute format(
      'create policy %I on public.%I for delete using (public.timang_request_can(%L, %L))',
      rec.tbl || '_delete', rec.tbl, rec.module, 'delete');
  end loop;
end $$;

-- 4.2 Aktifkan RLS pada tabel konten dan pastikan halaman publik tetap bisa
--     membaca. Table yang sudah punya policy SELECT (mis. hanya is_active)
--     TIDAK ditimpa agar filter publiknya tidak melebar.
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('hero_slides'), ('programs'), ('gallery'), ('gallery_categories'),
      ('posts'), ('post_tags'), ('categories'), ('tags'), ('reports'),
      ('stories'), ('approach_items'), ('site_settings'),
      ('intervention_areas'), ('map_layers'), ('stats'), ('capaian_stats'),
      ('team_members'), ('partners'), ('initiatives'), ('about_content'),
      ('company_info'), ('donation_info'), ('work_area_highlights')
    ) as t(tbl)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    execute format('alter table public.%I enable row level security', rec.tbl);
    if not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = rec.tbl and cmd = 'SELECT'
    ) then
      execute format(
        'create policy %I on public.%I for select using (true)',
        rec.tbl || '_public_read', rec.tbl);
    end if;
  end loop;
end $$;

-- 4.1 Daftar pengguna/role/izin: baca butuh sesi; tulis butuh izin modul rbac.
--     Policy `*_admin_all` dari rbac.sql WAJIB dibuang — kalau tidak, policy
--     `for all using (true)` tetap memberi anon akses tulis ke tabel izin.
do $$
begin
  if to_regclass('public.rbac_users') is not null then
    drop policy if exists "rbac_users_public_read" on public.rbac_users;
    drop policy if exists "rbac_users_read" on public.rbac_users;
    drop policy if exists "rbac_users_admin_all" on public.rbac_users;
    drop policy if exists "rbac_users_insert" on public.rbac_users;
    drop policy if exists "rbac_users_update" on public.rbac_users;
    drop policy if exists "rbac_users_delete" on public.rbac_users;
    create policy "rbac_users_read" on public.rbac_users
      for select using (public.timang_is_authenticated());
    -- Sengaja tanpa policy tulis: kelola pengguna hanya lewat RPC SECURITY DEFINER.
  end if;

  if to_regclass('public.rbac_roles') is not null then
    drop policy if exists "rbac_roles_public_read" on public.rbac_roles;
    drop policy if exists "rbac_roles_read" on public.rbac_roles;
    drop policy if exists "rbac_roles_admin_all" on public.rbac_roles;
    drop policy if exists "rbac_roles_insert" on public.rbac_roles;
    drop policy if exists "rbac_roles_update" on public.rbac_roles;
    drop policy if exists "rbac_roles_delete" on public.rbac_roles;
    create policy "rbac_roles_read" on public.rbac_roles
      for select using (public.timang_is_authenticated());
    create policy "rbac_roles_insert" on public.rbac_roles
      for insert with check (public.timang_request_can('rbac', 'create'));
    create policy "rbac_roles_update" on public.rbac_roles
      for update using (public.timang_request_can('rbac', 'edit'))
      with check (public.timang_request_can('rbac', 'edit'));
    create policy "rbac_roles_delete" on public.rbac_roles
      for delete using (public.timang_request_can('rbac', 'delete'));
  end if;

  if to_regclass('public.rbac_permissions') is not null then
    drop policy if exists "rbac_permissions_public_read" on public.rbac_permissions;
    drop policy if exists "rbac_permissions_read" on public.rbac_permissions;
    drop policy if exists "rbac_permissions_admin_all" on public.rbac_permissions;
    drop policy if exists "rbac_permissions_insert" on public.rbac_permissions;
    drop policy if exists "rbac_permissions_update" on public.rbac_permissions;
    drop policy if exists "rbac_permissions_delete" on public.rbac_permissions;
    create policy "rbac_permissions_read" on public.rbac_permissions
      for select using (public.timang_is_authenticated());
    create policy "rbac_permissions_insert" on public.rbac_permissions
      for insert with check (public.timang_request_can('rbac', 'create'));
    create policy "rbac_permissions_update" on public.rbac_permissions
      for update using (public.timang_request_can('rbac', 'edit'))
      with check (public.timang_request_can('rbac', 'edit'));
    create policy "rbac_permissions_delete" on public.rbac_permissions
      for delete using (public.timang_request_can('rbac', 'delete'));
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Ringkasan keuangan unit untuk halaman publik (agregat, bukan baris)
-- ---------------------------------------------------------------------------
create or replace view public.public_unit_finance as
select
  unit_id,
  coalesce(sum(case when type = 'income'  then amount else 0 end), 0)::numeric(16,2) as income,
  coalesce(sum(case when type = 'expense' then amount else 0 end), 0)::numeric(16,2) as expense
from public.financial_transactions
where scope = 'UNIT' and unit_id is not null
group by unit_id;

grant select on public.public_unit_finance to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Verifikasi cepat (jalankan manual setelah migrasi)
-- ---------------------------------------------------------------------------
-- select tablename, policyname, cmd, qual from pg_policies
--  where schemaname = 'public' and tablename in ('customers','financial_transactions')
--  order by tablename, policyname;

-- ##########################################################################
-- ## [9/10] supabase/public_monitoring.sql
-- ##########################################################################

-- ============================================================================
-- PUBLIC MONITORING & EVALUASI — view kolom terbatas untuk `/monitoring`.
-- Jalankan SETELAH supabase/rls_hardening_bumg.sql + supabase/tahap5_bumg_digital.sql.
-- Idempoten.
--
-- TIDAK membuka `proof_url`, data pelanggan, donatur, pembayaran, `note`,
-- `evaluated_by`, `old_data`, `new_data`, policy admin `_select`, atau tabel
-- operasional. Public views `security definer` (default Postgres) membaca base
-- tabel; policy admin `_select` + tidak ada `_public_read` pada base tetap.
-- ============================================================================

alter table public.performance_indicators enable row level security;
alter table public.performance_realizations enable row level security;
alter table public.performance_evaluations enable row level security;

-- Bersihkan varian policy permissive table-level pada base (kalau pernah dibuat).
drop policy if exists performance_indicators_public_read on public.performance_indicators;
drop policy if exists performance_realizations_public_read on public.performance_realizations;
drop policy if exists performance_evaluations_public_read on public.performance_evaluations;

create or replace view public.public_performance_indicators as
select
  id,
  name,
  category,
  unit,
  target,
  period_type,
  year,
  weight,
  description,
  is_active
from public.performance_indicators
where is_active = true;

create or replace view public.public_performance_realizations as
select
  r.id,
  r.indicator_id,
  r.period,
  r.value
from public.performance_realizations r
join public.performance_indicators i on i.id = r.indicator_id
where i.is_active = true;

create or replace view public.public_performance_evaluations as
select
  id,
  year,
  title,
  score,
  summary,
  status
from public.performance_evaluations
where status = 'Final';

grant select on public.public_performance_indicators to anon, authenticated;
grant select on public.public_performance_realizations to anon, authenticated;
grant select on public.public_performance_evaluations to anon, authenticated;

notify pgrst, 'reload schema';

-- ##########################################################################
-- ## [10/10] supabase/auth_bridge.sql
-- ##########################################################################

-- ============================================================================
-- SUPABASE AUTH BRIDGE — BUMG MERDUATI DIGITAL (OPSIONAL, direkomendasikan)
-- Jalankan SETELAH supabase/rls_hardening_bumg.sql.
-- Idempoten.
--
-- TUJUAN
--   Memindahkan verifikasi password dari tabel kustom (SHA-256 + salt) ke
--   Supabase Auth (bcrypt, rate-limit, reset password, verifikasi email),
--   TANPA membongkar seluruh aplikasi.
--
-- CARA KERJA
--   1. Pengguna dibuat di Supabase Dashboard → Authentication → Users
--      (email harus sama dengan `rbac_users.email`).
--   2. Trigger di bawah menautkan auth.users.id ke rbac_users.auth_user_id.
--   3. Klien login lewat `supabase.auth.signInWithPassword`, lalu memanggil
--      RPC `bumg_auth_issue_session()` yang menerbitkan token sesi lama.
--   4. Semua RLS/hak akses yang sudah ada tetap bekerja (header x-bumg-token),
--      dan juga menerima JWT Supabase Auth lewat auth.uid().
--
-- AKTIFKAN DI APLIKASI
--   Set NEXT_PUBLIC_BUMG_AUTH_MODE=supabase lalu build ulang.
--   Bila tidak diisi, login lama (RPC verify_admin_login) tetap dipakai.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Tautkan auth.users -> rbac_users berdasarkan email
-- ---------------------------------------------------------------------------
create or replace function public.bumg_link_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.email is null then return new; end if;
  update public.rbac_users u
  set auth_user_id = new.id,
      updated_at = now()
  where lower(u.email) = lower(new.email)
    and (u.auth_user_id is null or u.auth_user_id = new.id);
  return new;
end $$;

drop trigger if exists bumg_link_auth_user on auth.users;
create trigger bumg_link_auth_user
  after insert or update of email on auth.users
  for each row execute function public.bumg_link_auth_user();

-- Backfill pengguna yang sudah ada.
do $$
begin
  if to_regclass('auth.users') is not null then
    update public.rbac_users u
    set auth_user_id = a.id
    from auth.users a
    where lower(a.email) = lower(u.email)
      and u.auth_user_id is null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Terbitkan token sesi aplikasi setelah login Supabase Auth berhasil
-- ---------------------------------------------------------------------------
create or replace function public.bumg_auth_issue_session()
returns table (
  user_id bigint, name text, email text, role_id bigint, session_token uuid
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_auth_uid uuid;
  v_user public.rbac_users;
  v_token uuid;
begin
  begin
    v_auth_uid := auth.uid();
  exception when others then
    v_auth_uid := null;
  end;
  if v_auth_uid is null then return; end if;

  select * into v_user
  from public.rbac_users u
  where u.auth_user_id = v_auth_uid and u.is_active is not false
  limit 1;
  if not found then return; end if;

  perform public.timang_purge_expired_sessions();
  insert into public.rbac_sessions (user_id) values (v_user.id)
  returning token into v_token;

  return query
    select v_user.id, v_user.name, v_user.email, v_user.role_id, v_token;
end $$;

grant execute on function public.bumg_auth_issue_session() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Identitas + izin efektif untuk jalur JWT (opsional, untuk diagnosa)
-- ---------------------------------------------------------------------------
create or replace function public.bumg_auth_whoami()
returns table (
  user_id bigint, name text, email text, role_id bigint,
  is_system boolean, modules jsonb
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_auth_uid uuid;
  v_user public.rbac_users;
  v_role public.rbac_roles;
begin
  begin
    v_auth_uid := auth.uid();
  exception when others then
    v_auth_uid := null;
  end;
  if v_auth_uid is null then return; end if;

  select * into v_user from public.rbac_users u
  where u.auth_user_id = v_auth_uid and u.is_active is not false
  limit 1;
  if not found then return; end if;

  select * into v_role from public.rbac_roles r where r.id = v_user.role_id;

  return query
    select v_user.id, v_user.name, v_user.email, v_user.role_id,
           coalesce(v_role.is_system, false),
           coalesce((
             select jsonb_agg(jsonb_build_object(
               'module', p.module,
               'view', p.can_view,
               'create', p.can_create,
               'edit', p.can_edit,
               'delete', p.can_delete
             ))
             from public.rbac_permissions p
             where p.role_id = v_user.role_id
           ), '[]'::jsonb);
end $$;

grant execute on function public.bumg_auth_whoami() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Pastikan provider email/password aktif (lakukan di Dashboard)
--    Authentication → Providers → Email: ON
--    Authentication → URL Configuration → Site URL = domain produksi
-- ---------------------------------------------------------------------------

-- ============================================================================
--  VERIFIKASI (buka komentar satu per satu bila perlu)
-- ============================================================================
--
-- -- 1. Semua tabel BUMG Tahap 1-5 ada
-- select table_name from information_schema.tables
-- where table_schema = 'public' and table_name in (
--   'bumg_profile','bumg_management','announcements','documents','audit_logs',
--   'business_units','financial_categories','financial_transactions','assets','asset_maintenance',
--   'customers','service_requests','complaints','umkm',
--   'waste_customers','waste_officers','waste_schedules','waste_transactions','waste_bank','waste_bank_records',
--   'donors','donation_payments','donation_allocations',
--   'performance_indicators','performance_realizations','performance_evaluations'
-- ) order by table_name;
--
-- -- 2. Role: 4 role lama + 7 role BUMG (total 11)
-- select id, name, is_system from public.rbac_roles order by id;
--
-- -- 3. RLS aktif pada tabel sensitif
-- select c.relname, c.relrowsecurity from pg_class c
-- join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r'
--   and c.relname in ('customers','donors','financial_transactions','umkm','rbac_permissions')
-- order by c.relname;
--
-- -- 4. Simulasi anon: data pribadi harus 0, konten publik tetap terbaca
-- set role anon;
-- select count(*) from public.posts;
-- select count(*) from public.public_unit_finance;
-- select count(*) from public.customers;
-- select count(*) from public.donors;
-- select count(*) from public.financial_transactions;
-- reset role;
--
-- ============================================================================
--  SELESAI. Lanjutkan: npm run check:supabase
-- ============================================================================
