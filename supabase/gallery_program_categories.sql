-- Jalankan sekali di Supabase SQL Editor.
alter table public.gallery add column if not exists category_id bigint;
-- Jika program_id belum ada, baris berikut juga membuatnya agar relasi program galeri konsisten.
alter table public.gallery add column if not exists program_id bigint references public.programs(id) on delete set null;
create table if not exists public.gallery_categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz default now()
);
insert into public.gallery_categories (name) values ('Kegiatan'), ('Pendampingan'), ('Edukasi'), ('Dokumentasi') on conflict (name) do nothing;
alter table public.gallery_categories enable row level security;
drop policy if exists "gallery_categories_public_read" on public.gallery_categories;
create policy "gallery_categories_public_read" on public.gallery_categories for select using (true);
drop policy if exists "gallery_categories_admin_all" on public.gallery_categories;
create policy "gallery_categories_admin_all" on public.gallery_categories for all using (true) with check (true);
alter table public.gallery enable row level security;
drop policy if exists "gallery_public_read" on public.gallery;
create policy "gallery_public_read" on public.gallery for select using (true);
drop policy if exists "gallery_admin_all" on public.gallery;
create policy "gallery_admin_all" on public.gallery for all using (true) with check (true);
