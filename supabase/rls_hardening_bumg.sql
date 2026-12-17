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
