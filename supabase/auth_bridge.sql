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
