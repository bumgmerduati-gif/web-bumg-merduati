-- ============================================================================
--  TABEL KONTEN YANG DIPAKAI KODE TAPI BELUM PUNYA MIGRATION (bagian 1/2)
--  BUMG Gampong Merduati — dibuat 2026-09-20 dari audit kode.
--
--  Tabel-tabel di bawah dipakai langsung oleh aplikasi tetapi tidak punya
--  `CREATE TABLE` di repo mana pun (supabase/*.sql maupun recovery/seed.sql):
--    gallery, capaian_stats, intervention_areas,
--    contact_messages, donation_info, categories
--  Akibatnya rebuild project Supabase dari repo menghasilkan aplikasi yang
--  error ("relation does not exist"). Jalankan file ini di SQL Editor SETELAH
--  migration lain (idempoten, aman dijalankan ulang).
--
--  Bentuk kolom diturunkan dari pemakaian aktual di src/ (lihat komentar
--  per tabel).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. gallery — foto galeri kegiatan
--    Dipakai: src/app/admin/page.tsx (handleAddGallery, handleUpdateGallery
--    + fallback kolom lawas tanpa category_id/program_id).
-- ----------------------------------------------------------------------------
create table if not exists public.gallery (
  id bigint generated always as identity primary key,
  title text not null default '',
  category text not null default 'Kegiatan',
  category_id bigint references public.gallery_categories(id) on delete set null,
  program_id bigint references public.programs(id) on delete set null,
  image_url text not null default '',
  credit text,
  created_at timestamptz not null default now()
);
alter table public.gallery enable row level security;
drop policy if exists "gallery_public_read" on public.gallery;
create policy "gallery_public_read" on public.gallery for select using (true);
drop policy if exists "gallery_admin_all" on public.gallery;
create policy "gallery_admin_all" on public.gallery for all using (true) with check (true);

-- ----------------------------------------------------------------------------
-- 2. capaian_stats — indikator capaian di halaman depan
--    Dipakai: src/components/admin/CapaianManager.tsx,
--    src/components/home/Stats.tsx (filter tampilkan = true).
-- ----------------------------------------------------------------------------
create table if not exists public.capaian_stats (
  id bigint generated always as identity primary key,
  number text not null default '',
  label text not null default '',
  lokasi text,
  tampilkan boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.capaian_stats enable row level security;
drop policy if exists "capaian_stats_public_read" on public.capaian_stats;
create policy "capaian_stats_public_read" on public.capaian_stats for select using (true);
drop policy if exists "capaian_stats_admin_all" on public.capaian_stats;
create policy "capaian_stats_admin_all" on public.capaian_stats for all using (true) with check (true);

-- ----------------------------------------------------------------------------
-- 3. intervention_areas — titik wilayah intervensi di peta
--    Dipakai: src/app/admin/page.tsx (interface InterventionArea).
-- ----------------------------------------------------------------------------
create table if not exists public.intervention_areas (
  id bigint generated always as identity primary key,
  kabupaten text not null default '',
  kecamatan text not null default '',
  desa text not null default '',
  latitude double precision not null default 0,
  longitude double precision not null default 0,
  program_type text not null default '',
  beneficiaries_count integer not null default 0,
  status text not null default '',
  created_at timestamptz not null default now()
);
alter table public.intervention_areas enable row level security;
drop policy if exists "intervention_areas_public_read" on public.intervention_areas;
create policy "intervention_areas_public_read" on public.intervention_areas for select using (true);

-- ----------------------------------------------------------------------------
-- 4. contact_messages — pesan masuk dari formulir kontak publik
--    Dipakai: src/app/admin/page.tsx (fetchMessages), Message di
--    src/types/index.ts. Satu-satunya tabel yang boleh di-INSERT tanpa sesi
--    (lihat TABLE_MODULES/pengecualian di src/lib/rbacGuard.ts).
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id bigint generated always as identity primary key,
  sender_name text not null default '',
  email text not null default '',
  subject text not null default '',
  message text not null default '',
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
drop policy if exists "contact_messages_public_insert" on public.contact_messages;
create policy "contact_messages_public_insert" on public.contact_messages for insert with check (true);
drop policy if exists "contact_messages_admin_all" on public.contact_messages;
create policy "contact_messages_admin_all" on public.contact_messages for all using (true) with check (true);

-- ----------------------------------------------------------------------------
-- 5. donation_info — info rekening donasi (satu baris, id = 1)
--    Dipakai: src/app/admin/page.tsx (handleUpdateDonation via upsert),
--    DonationInfo di src/types/index.ts.
-- ----------------------------------------------------------------------------
create table if not exists public.donation_info (
  id bigint primary key,
  bank_name text not null default '',
  account_number text not null default '',
  account_holder text not null default '',
  qris_image_url text,
  updated_at timestamptz not null default now()
);
alter table public.donation_info enable row level security;
drop policy if exists "donation_info_public_read" on public.donation_info;
create policy "donation_info_public_read" on public.donation_info for select using (true);
drop policy if exists "donation_info_admin_all" on public.donation_info;
create policy "donation_info_admin_all" on public.donation_info for all using (true) with check (true);

insert into public.donation_info (id, bank_name, account_number, account_holder)
values (1, '', '', '')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 6. categories — kategori berita (dipakai PostsManager: select/order/insert)
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);
alter table public.categories enable row level security;
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories for select using (true);
drop policy if exists "categories_admin_all" on public.categories;
create policy "categories_admin_all" on public.categories for all using (true) with check (true);

drop policy if exists "intervention_areas_admin_all" on public.intervention_areas;
create policy "intervention_areas_admin_all" on public.intervention_areas for all using (true) with check (true);
