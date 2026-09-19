-- Jalankan satu kali di Supabase SQL Editor.
-- Memastikan slide lama yang belum memiliki status tetap aktif.

alter table public.hero_slides
  add column if not exists is_active boolean not null default true;

alter table public.hero_slides
  add column if not exists display_order integer not null default 0;

alter table public.hero_slides
  add column if not exists image_url text;

update public.hero_slides
set is_active = true
where is_active is null;

update public.hero_slides
set display_order = id
where display_order is null;

alter table public.hero_slides enable row level security;

drop policy if exists "hero_slides_public_read" on public.hero_slides;
create policy "hero_slides_public_read"
  on public.hero_slides for select
  using (is_active = true);

drop policy if exists "hero_slides_admin_all" on public.hero_slides;
create policy "hero_slides_admin_all"
  on public.hero_slides for all
  using (true)
  with check (true);