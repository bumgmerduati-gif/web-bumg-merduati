-- Jalankan sekali di Supabase SQL Editor.
create table if not exists public.initiatives (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null default '',
  image_url text,
  credit text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Melengkapi tabel yang sudah terlanjur dibuat dengan schema lama.
alter table public.initiatives
  add column if not exists title text;
alter table public.initiatives
  add column if not exists description text default '';
alter table public.initiatives
  add column if not exists image_url text;
alter table public.initiatives
  add column if not exists credit text;
alter table public.initiatives
  add column if not exists is_active boolean not null default true;
alter table public.initiatives
  add column if not exists created_at timestamptz not null default now();
alter table public.initiatives
  add column if not exists updated_at timestamptz not null default now();

update public.initiatives set is_active = true where is_active is null;
update public.initiatives set created_at = now() where created_at is null;

alter table public.initiatives enable row level security;
drop policy if exists "initiatives_public_read" on public.initiatives;
create policy "initiatives_public_read"
  on public.initiatives for select using (is_active = true);

drop policy if exists "initiatives_admin_all" on public.initiatives;
create policy "initiatives_admin_all"
  on public.initiatives for all using (true) with check (true);

create index if not exists initiatives_active_created_idx
  on public.initiatives (is_active, created_at desc);
