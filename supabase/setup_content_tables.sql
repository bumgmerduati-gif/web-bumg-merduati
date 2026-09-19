-- ============================================================
-- SETUP TABEL UNTUK KONTEN "DAMPAK & PUBLIKASI"
-- Jalankan sekali di: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- 1. Tabel Cerita dari Masyarakat
create table if not exists public.stories (
  id bigint generated always as identity primary key,
  title text not null,
  location text default '',
  author_name text default '',
  content text default '',
  image_url text default '',
  credit text default '',
  display_order int default 0,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- 2. Tambahkan kolom kategori di tabel reports (Publikasi / Laporan Tahunan)
alter table public.reports
  add column if not exists category text default 'publikasi';

-- 3. Kebijakan (RLS) untuk stories agar bisa dibaca publik & dikelola dari admin
alter table public.stories enable row level security;
drop policy if exists "stories_public_read" on public.stories;
create policy "stories_public_read" on public.stories for select using (true);
drop policy if exists "stories_admin_all" on public.stories;
create policy "stories_admin_all" on public.stories for all using (true) with check (true);
