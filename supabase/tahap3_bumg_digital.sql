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
