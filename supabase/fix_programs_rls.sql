-- Perbaikan RLS untuk Program Unggulan dan Program Fokus
-- Jalankan sekali di Supabase Dashboard -> SQL Editor -> Run.
--
-- Catatan: aplikasi saat ini memakai Supabase anon key tanpa autentikasi
-- database untuk admin, sehingga operasi CRUD perlu diizinkan oleh policy ini.

-- Program Unggulan
alter table public.programs enable row level security;

drop policy if exists "programs_public_read" on public.programs;
create policy "programs_public_read"
  on public.programs for select
  using (true);

drop policy if exists "programs_admin_all" on public.programs;
create policy "programs_admin_all"
  on public.programs for all
  using (true)
  with check (true);

-- Program Fokus (sumber kategori Program Unggulan)
alter table public.focus_programs enable row level security;

drop policy if exists "focus_programs_public_read" on public.focus_programs;
create policy "focus_programs_public_read"
  on public.focus_programs for select
  using (true);

drop policy if exists "focus_programs_admin_all" on public.focus_programs;
create policy "focus_programs_admin_all"
  on public.focus_programs for all
  using (true)
  with check (true);
