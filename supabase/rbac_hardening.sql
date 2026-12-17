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

