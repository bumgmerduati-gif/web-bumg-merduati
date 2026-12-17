-- ============================================================================
-- Tahap 5 — Dana & Sumbangan + Monitoring & Evaluasi (M&E)
-- BUMG MERDUATI DIGITAL
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
--
-- Cakupan fitur spesifikasi:
--   1-4  registrasi donatur, pernyataan kesediaan, data kontak, status
--   5-8  pembayaran/setoran per periode, metode, bukti, penagih
--   9-10 tunggakan & laporan penggunaan dana (alokasi)
--   11-14 indikator kinerja, target vs realisasi, evaluasi tahunan
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1-4. Donatur ---------------------------------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.donors (
  id bigint generated always as identity primary key,
  name text not null,
  nik text,
  phone text,
  email text,
  address text,
  dusun text,
  /* Individu | Keluarga | Lembaga | Dunia Usaha */
  donor_type text not null default 'Individu',
  /* Kesediaan sumbangan rutin per bulan (0 = sukarela). */
  monthly_commitment numeric(12,2) not null default 0 check (monthly_commitment >= 0),
  pledge_date date not null default current_date,
  status text not null default 'Aktif' check (status in ('Aktif','Nonaktif')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5-8. Setoran / pembayaran donasi ------------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.donation_payments (
  id bigint generated always as identity primary key,
  donor_id bigint references public.donors(id) on delete set null,
  /* Format YYYY-MM. */
  period text not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  /* Transfer | Tunai | QRIS */
  method text not null default 'Transfer',
  status text not null default 'Belum Dibayar' check (status in ('Lunas','Belum Dibayar')),
  paid_at timestamptz,
  proof_url text,
  received_by text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (donor_id, period)
);

-- ---------------------------------------------------------------------------
-- 9-10. Laporan penggunaan dana (alokasi) -----------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.donation_allocations (
  id bigint generated always as identity primary key,
  donation_payment_id bigint references public.donation_payments(id) on delete set null,
  allocation_date date not null default current_date,
  /* Program / unit / kegiatan tujuan dana. */
  program text not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  description text,
  proof_url text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 11-12. Indikator kinerja + realisasi --------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.performance_indicators (
  id bigint generated always as identity primary key,
  name text not null,
  /* Keuangan | Operasional | Layanan | Sosial | Lingkungan */
  category text not null default 'Keuangan',
  unit text not null default '%',
  target numeric(14,2) not null default 0 check (target >= 0),
  /* Tahunan | Bulanan */
  period_type text not null default 'Tahunan',
  year integer not null default extract(year from current_date)::int,
  weight numeric(6,2) not null default 1 check (weight >= 0),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.performance_realizations (
  id bigint generated always as identity primary key,
  indicator_id bigint not null references public.performance_indicators(id) on delete cascade,
  /* Format YYYY-MM (bulanan) atau YYYY (tahunan). */
  period text not null,
  value numeric(14,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (indicator_id, period)
);

-- ---------------------------------------------------------------------------
-- 13-14. Evaluasi tahunan ----------------------------------------------------
-- ---------------------------------------------------------------------------
create table if not exists public.performance_evaluations (
  id bigint generated always as identity primary key,
  year integer not null,
  title text not null default 'Evaluasi Tahunan',
  score numeric(6,2),
  summary text,
  /* Draft | Final */
  status text not null default 'Draft' check (status in ('Draft','Final')),
  evaluated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (year)
);

-- ---------------------------------------------------------------------------
-- Indeks --------------------------------------------------------------------
-- ---------------------------------------------------------------------------
create index if not exists donors_dusun_status_idx on public.donors(dusun, status);
create index if not exists donation_payments_period_status_idx on public.donation_payments(period, status);
create index if not exists donation_payments_donor_idx on public.donation_payments(donor_id);
create index if not exists donation_allocations_date_idx on public.donation_allocations(allocation_date desc);
create index if not exists performance_realizations_indicator_idx on public.performance_realizations(indicator_id, period);
create index if not exists performance_indicators_year_active_idx on public.performance_indicators(year, is_active);

-- ---------------------------------------------------------------------------
-- RLS (diketatkan lebih lanjut oleh supabase/rls_hardening_bumg.sql)
-- ---------------------------------------------------------------------------
alter table public.donors enable row level security;
alter table public.donation_payments enable row level security;
alter table public.donation_allocations enable row level security;
alter table public.performance_indicators enable row level security;
alter table public.performance_realizations enable row level security;
alter table public.performance_evaluations enable row level security;

-- Data donatur bersifat pribadi: tidak boleh dibaca publik.
drop policy if exists "donors_admin_all" on public.donors;
create policy "donors_admin_all" on public.donors for all using (true) with check (true);
-- Publik boleh mendaftar sebagai donatur (tanpa membaca data orang lain).
drop policy if exists "donors_public_insert" on public.donors;
create policy "donors_public_insert" on public.donors for insert with check (true);

drop policy if exists "donation_payments_admin_all" on public.donation_payments;
create policy "donation_payments_admin_all" on public.donation_payments for all using (true) with check (true);

drop policy if exists "donation_allocations_admin_all" on public.donation_allocations;
create policy "donation_allocations_admin_all" on public.donation_allocations for all using (true) with check (true);

drop policy if exists "performance_indicators_admin_all" on public.performance_indicators;
create policy "performance_indicators_admin_all" on public.performance_indicators for all using (true) with check (true);

drop policy if exists "performance_realizations_admin_all" on public.performance_realizations;
create policy "performance_realizations_admin_all" on public.performance_realizations for all using (true) with check (true);

drop policy if exists "performance_evaluations_admin_all" on public.performance_evaluations;
create policy "performance_evaluations_admin_all" on public.performance_evaluations for all using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Ringkasan publik (angka agregat saja, tanpa identitas donatur)
-- ---------------------------------------------------------------------------
create or replace view public.public_donation_summary as
select
  coalesce(sum(case when p.status = 'Lunas' then p.amount else 0 end), 0)::numeric(16,2) as total_received,
  coalesce(sum(p.amount), 0)::numeric(16,2) as total_pledged,
  count(distinct p.donor_id) filter (where p.status = 'Lunas') as paid_donors,
  (select coalesce(sum(a.amount), 0) from public.donation_allocations a)::numeric(16,2) as total_allocated
from public.donation_payments p;

grant select on public.public_donation_summary to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Izin RBAC default untuk peran BUMG ----------------------------------------
-- ---------------------------------------------------------------------------
insert into public.rbac_permissions (role_id, module, can_view, can_create, can_edit, can_delete)
select r.id, m.module,
       true,
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator'),
       r.name in ('Super Admin','Direktur BUMG','Bendahara','Operator'),
       r.name in ('Super Admin','Direktur BUMG')
from public.rbac_roles r
cross join (values ('bumg_donations'), ('bumg_performance')) as m(module)
where r.name in (
  'Super Admin','Direktur BUMG','Bendahara','Kepala Unit Usaha',
  'Operator','Keuchik','Pengawas'
)
on conflict (role_id, module) do update set
  can_view = excluded.can_view,
  can_create = excluded.can_create,
  can_edit = excluded.can_edit,
  can_delete = excluded.can_delete;

-- Peran pengawas/keuchik/operator hanya melihat.
update public.rbac_permissions p
set can_create = false, can_edit = false, can_delete = false
from public.rbac_roles r
where p.role_id = r.id
  and r.name in ('Keuchik','Pengawas','Operator')
  and p.module in ('bumg_donations','bumg_performance');
