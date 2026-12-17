-- ============================================================================
-- PUBLIC MONITORING & EVALUASI — view kolom terbatas untuk `/monitoring`.
-- Jalankan SETELAH supabase/rls_hardening_bumg.sql + supabase/tahap5_bumg_digital.sql.
-- Idempoten.
--
-- TIDAK membuka `proof_url`, data pelanggan, donatur, pembayaran, `note`,
-- `evaluated_by`, `old_data`, `new_data`, policy admin `_select`, atau tabel
-- operasional. Public views `security definer` (default Postgres) membaca base
-- tabel; policy admin `_select` + tidak ada `_public_read` pada base tetap.
-- ============================================================================

alter table public.performance_indicators enable row level security;
alter table public.performance_realizations enable row level security;
alter table public.performance_evaluations enable row level security;

-- Bersihkan varian policy permissive table-level pada base (kalau pernah dibuat).
drop policy if exists performance_indicators_public_read on public.performance_indicators;
drop policy if exists performance_realizations_public_read on public.performance_realizations;
drop policy if exists performance_evaluations_public_read on public.performance_evaluations;

create or replace view public.public_performance_indicators as
select
  id,
  name,
  category,
  unit,
  target,
  period_type,
  year,
  weight,
  description,
  is_active
from public.performance_indicators
where is_active = true;

create or replace view public.public_performance_realizations as
select
  r.id,
  r.indicator_id,
  r.period,
  r.value
from public.performance_realizations r
join public.performance_indicators i on i.id = r.indicator_id
where i.is_active = true;

create or replace view public.public_performance_evaluations as
select
  id,
  year,
  title,
  score,
  summary,
  status
from public.performance_evaluations
where status = 'Final';

grant select on public.public_performance_indicators to anon, authenticated;
grant select on public.public_performance_realizations to anon, authenticated;
grant select on public.public_performance_evaluations to anon, authenticated;

notify pgrst, 'reload schema';
