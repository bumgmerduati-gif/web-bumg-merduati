-- ============================================================================
-- Tahap 4 — Smart Waste Management (Pengelolaan Sampah Berbasis Masyarakat)
-- BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
--
-- Cakupan fitur spesifikasi:
--   1-3  pelanggan rumah tangga, kepala keluarga, alamat & dusun
--   4    petugas pengangkut sampah
--   5-6  jadwal & rute pengangkutan
--   7-9  pencatatan iuran, status pembayaran, bukti pembayaran
--   10    bank sampah
--   11-13 sampah masuk, terpilah, dan penjualan sampah
--   14-15 monitoring volume & laporan pendapatan/operasional (dihitung di UI)
-- ============================================================================

-- 1-3. Pelanggan rumah tangga ------------------------------------------------
create table if not exists public.waste_customers (
  id bigint generated always as identity primary key,
  name text not null,
  head_of_family text,
  nik text,
  phone text,
  address text,
  dusun text,
  rt text,
  rw text,
  household_size integer not null default 1 check (household_size >= 0),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  status text not null default 'Aktif',
  joined_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Petugas pengangkut ------------------------------------------------------
create table if not exists public.waste_officers (
  id bigint generated always as identity primary key,
  name text not null,
  phone text,
  vehicle text,
  area text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5-6. Jadwal & rute ---------------------------------------------------------
create table if not exists public.waste_schedules (
  id bigint generated always as identity primary key,
  officer_id bigint references public.waste_officers(id) on delete set null,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  route text not null,
  start_time time,
  end_time time,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7-9. Iuran & pembayaran ----------------------------------------------------
create table if not exists public.waste_transactions (
  id bigint generated always as identity primary key,
  customer_id bigint references public.waste_customers(id) on delete set null,
  period text not null,                       -- format YYYY-MM
  amount numeric(12,2) not null default 0 check (amount >= 0),
  status text not null default 'Belum Lunas' check (status in ('Lunas','Belum Lunas')),
  paid_at timestamptz,
  proof_url text,
  collected_by bigint references public.waste_officers(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, period)
);

-- 10. Bank sampah ------------------------------------------------------------
create table if not exists public.waste_bank (
  id bigint generated always as identity primary key,
  name text not null,
  address text,
  manager_name text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11-13. Sampah masuk, terpilah, dan penjualan -------------------------------
create table if not exists public.waste_bank_records (
  id bigint generated always as identity primary key,
  bank_id bigint not null references public.waste_bank(id) on delete cascade,
  record_date date not null default current_date,
  kind text not null default 'masuk' check (kind in ('masuk','terpilah','jual')),
  waste_type text not null default 'Campuran',
  weight_kg numeric(12,2) not null default 0 check (weight_kg >= 0),
  price_per_kg numeric(12,2) not null default 0 check (price_per_kg >= 0),
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  buyer text,
  officer_id bigint references public.waste_officers(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

-- Indeks ---------------------------------------------------------------------
create index if not exists waste_customers_dusun_status_idx on public.waste_customers(dusun, status);
create index if not exists waste_schedules_officer_day_idx on public.waste_schedules(officer_id, day_of_week);
create index if not exists waste_transactions_period_status_idx on public.waste_transactions(period, status);
create index if not exists waste_transactions_customer_idx on public.waste_transactions(customer_id);
create index if not exists waste_bank_records_bank_date_idx on public.waste_bank_records(bank_id, record_date desc);
create index if not exists waste_bank_records_kind_idx on public.waste_bank_records(kind, record_date desc);

-- RLS ------------------------------------------------------------------------
alter table public.waste_customers enable row level security;
alter table public.waste_officers enable row level security;
alter table public.waste_schedules enable row level security;
alter table public.waste_transactions enable row level security;
alter table public.waste_bank enable row level security;
alter table public.waste_bank_records enable row level security;

-- Data pelanggan & iuran bersifat internal (tidak dibaca publik).
drop policy if exists "waste_customers_admin_all" on public.waste_customers;
create policy "waste_customers_admin_all" on public.waste_customers for all using (true) with check (true);

drop policy if exists "waste_transactions_admin_all" on public.waste_transactions;
create policy "waste_transactions_admin_all" on public.waste_transactions for all using (true) with check (true);

-- Petugas, jadwal, dan bank sampah boleh dibaca publik (informasi layanan).
drop policy if exists "waste_officers_public_read" on public.waste_officers;
create policy "waste_officers_public_read" on public.waste_officers for select using (is_active = true);
drop policy if exists "waste_officers_admin_all" on public.waste_officers;
create policy "waste_officers_admin_all" on public.waste_officers for all using (true) with check (true);

drop policy if exists "waste_schedules_public_read" on public.waste_schedules;
create policy "waste_schedules_public_read" on public.waste_schedules for select using (is_active = true);
drop policy if exists "waste_schedules_admin_all" on public.waste_schedules;
create policy "waste_schedules_admin_all" on public.waste_schedules for all using (true) with check (true);

drop policy if exists "waste_bank_public_read" on public.waste_bank;
create policy "waste_bank_public_read" on public.waste_bank for select using (is_active = true);
drop policy if exists "waste_bank_admin_all" on public.waste_bank;
create policy "waste_bank_admin_all" on public.waste_bank for all using (true) with check (true);

drop policy if exists "waste_bank_records_public_read" on public.waste_bank_records;
create policy "waste_bank_records_public_read" on public.waste_bank_records for select using (true);
drop policy if exists "waste_bank_records_admin_all" on public.waste_bank_records;
create policy "waste_bank_records_admin_all" on public.waste_bank_records for all using (true) with check (true);

-- Izin RBAC default untuk peran operasional --------------------------------
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module, true,
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator','Kepala Unit Usaha'),
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator','Kepala Unit Usaha'),
       r.name in ('Super Admin','Direktur BUMG','Bendahara')
from public.rbac_roles r
cross join (values
  ('bumg_waste_customers'), ('bumg_waste_officers'), ('bumg_waste_schedules'),
  ('bumg_waste_payments'), ('bumg_waste_bank')
) as m(module)
where r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator','Kepala Unit Usaha','Keuchik','Pengawas')
on conflict (role_id, module) do update set
  can_view = excluded.can_view,
  can_create = excluded.can_create,
  can_edit = excluded.can_edit,
  can_delete = excluded.can_delete;

-- Keuchik & Pengawas hanya melihat.
update public.rbac_permissions p
set can_create = false, can_edit = false, can_delete = false
from public.rbac_roles r
where p.role_id = r.id
  and r.name in ('Keuchik','Pengawas')
  and p.module like 'bumg_waste_%';
