-- ============================================================================
-- Tahap 2 — Unit Usaha, Keuangan, dan Aset BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang.
-- ============================================================================

create table if not exists public.business_units (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null,
  type text not null default 'Usaha',
  description text,
  manager_name text,
  phone text,
  initial_capital numeric(15,2) not null default 0,
  status text not null default 'Aktif',
  opened_at date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_categories (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null check (type in ('income','expense')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(name, type)
);

create table if not exists public.financial_transactions (
  id bigint generated always as identity primary key,
  unit_id bigint references public.business_units(id) on delete set null,
  scope text not null default 'BUMG' check (scope in ('BUMG','UNIT')),
  category_id bigint references public.financial_categories(id) on delete set null,
  type text not null check (type in ('income','expense')),
  transaction_date date not null default current_date,
  description text,
  amount numeric(15,2) not null check (amount >= 0),
  proof_url text,
  reference_number text,
  recorded_by bigint references public.rbac_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assets (
  id bigint generated always as identity primary key,
  inventory_code text not null unique,
  name text not null,
  category text not null,
  unit_id bigint references public.business_units(id) on delete set null,
  purchase_year integer,
  purchase_value numeric(15,2) not null default 0,
  location text,
  condition text not null default 'Baik',
  responsible_person text,
  photo_url text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.asset_maintenance (
  id bigint generated always as identity primary key,
  asset_id bigint not null references public.assets(id) on delete cascade,
  maintenance_date date not null,
  description text,
  cost numeric(15,2) not null default 0,
  performer text,
  next_maintenance date,
  created_at timestamptz not null default now()
);


create index if not exists business_units_active_idx on public.business_units(is_active, name);
create index if not exists financial_transactions_unit_date_idx on public.financial_transactions(unit_id, transaction_date desc);
create index if not exists financial_transactions_scope_date_idx on public.financial_transactions(scope, transaction_date desc);
create index if not exists assets_unit_idx on public.assets(unit_id, is_active);
create index if not exists assets_inventory_code_idx on public.assets(inventory_code);
create index if not exists asset_maintenance_asset_date_idx on public.asset_maintenance(asset_id, maintenance_date desc);

alter table public.business_units enable row level security;
alter table public.financial_categories enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.assets enable row level security;
alter table public.asset_maintenance enable row level security;

drop policy if exists "business_units_public_read" on public.business_units;
create policy "business_units_public_read" on public.business_units for select using (is_active = true);
drop policy if exists "business_units_admin_all" on public.business_units;
create policy "business_units_admin_all" on public.business_units for all using (true) with check (true);

drop policy if exists "financial_categories_public_read" on public.financial_categories;
create policy "financial_categories_public_read" on public.financial_categories for select using (is_active = true);
drop policy if exists "financial_categories_admin_all" on public.financial_categories;
create policy "financial_categories_admin_all" on public.financial_categories for all using (true) with check (true);

drop policy if exists "financial_transactions_admin_all" on public.financial_transactions;
create policy "financial_transactions_admin_all" on public.financial_transactions for all using (true) with check (true);

drop policy if exists "assets_public_read" on public.assets;
create policy "assets_public_read" on public.assets for select using (is_active = true);
drop policy if exists "assets_admin_all" on public.assets;
create policy "assets_admin_all" on public.assets for all using (true) with check (true);

drop policy if exists "asset_maintenance_admin_all" on public.asset_maintenance;
create policy "asset_maintenance_admin_all" on public.asset_maintenance for all using (true) with check (true);

insert into public.financial_categories (name, type)
values
  ('Modal Awal', 'income'),
  ('Pendapatan Usaha', 'income'),
  ('Iuran / Layanan', 'income'),
  ('Donasi Terikat', 'income'),
  ('Operasional', 'expense'),
  ('Pengadaan Aset', 'expense'),
  ('Pemeliharaan', 'expense'),
  ('Gaji / Honor', 'expense'),
  ('Transportasi', 'expense')
on conflict (name, type) do nothing;
