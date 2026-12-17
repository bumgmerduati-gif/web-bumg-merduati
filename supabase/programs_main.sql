-- Program utama BUMG Gampong Merduati.
-- Jalankan setelah tabel public.programs tersedia.

alter table public.programs
  add column if not exists status text not null default 'berjalan';

alter table public.programs
  add column if not exists is_active boolean not null default true;

alter table public.programs
  add column if not exists created_at timestamptz default now();

alter table public.programs
  add column if not exists updated_at timestamptz default now();

alter table public.programs
  add column if not exists description text default '';

alter table public.programs
  add column if not exists image_url text default '';

-- Seed awal. "Semua Program" adalah filter virtual di aplikasi,
-- bukan record di tabel programs.
insert into public.programs (title, category, description, image_url, status, is_active)
select seed.title, 'Program Utama', '', '', 'berjalan', true
from (values
  ('Pemberdayaan Masyarakat'),
  ('Ketahanan & Resiliensi'),
  ('Lingkungan & Keberlanjutan'),
  ('Inklusi & Perlindungan')
) as seed(title)
where not exists (
  select 1 from public.programs p where lower(trim(p.title)) = lower(trim(seed.title))
);

alter table public.programs enable row level security;
drop policy if exists "programs_public_read" on public.programs;
create policy "programs_public_read"
  on public.programs for select
  using (is_active = true);

drop policy if exists "programs_admin_all" on public.programs;
create policy "programs_admin_all"
  on public.programs for all
  using (true)
  with check (true);

create index if not exists programs_active_title_idx
  on public.programs (is_active, title);
