-- ============================================================
-- SETUP TABEL UNTUK "PENDEKATAN KAMI" (HOME SECTION)
-- Jalankan sekali di: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

create table if not exists public.approach_items (
  id bigint generated always as identity primary key,
  title_id text not null default '',
  title_en text not null default '',
  desc_id text not null default '',
  desc_en text not null default '',
  icon text not null default 'hands',
  icon_type text not null default 'builtin',
  icon_url text not null default '',
  color text not null default 'from-blue-400 to-blue-500',
  bg text not null default 'bg-blue-50',
  display_order int not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.approach_items enable row level security;
drop policy if exists "approach_items_public_read" on public.approach_items;
create policy "approach_items_public_read" on public.approach_items for select using (true);
drop policy if exists "approach_items_admin_all" on public.approach_items;
create policy "approach_items_admin_all" on public.approach_items for all using (true) with check (true);

-- Seed 4 item default (hanya dijalankan jika tabel masih kosong)
insert into public.approach_items (title_id, title_en, desc_id, desc_en, icon, color, bg, display_order)
select * from (values
  ('Kolaboratif dan Kemitraan', 'Collaborative & Partnership', 'Kami bekerja bersama masyarakat, pemerintah, dan mitra untuk menciptakan solusi yang berkelanjutan.', 'We work with communities, governments, and partners to create sustainable solutions.', 'hands', 'from-blue-400 to-blue-500', 'bg-blue-50', 1),
  ('Pengelolaan dan Penguatan Ketahanan', 'Sustainability & Resilience', 'Membangun ketahanan masyarakat melalui pengelolaan sumber daya yang bijak dan berkelanjutan.', 'Building community resilience through wise and sustainable resource management.', 'leaf', 'from-emerald-400 to-emerald-500', 'bg-emerald-50', 2),
  ('Berbasis Aspek Sosial', 'Community-Led', 'Setiap program berakar pada kebutuhan dan potensi sosial masyarakat setempat.', 'Every program is rooted in the social needs and potential of local communities.', 'users', 'from-purple-400 to-purple-500', 'bg-purple-50', 3),
  ('Berbasis Data dan Pengetahuan', 'Data & Knowledge-Based', 'Keputusan dan kebijakan didasarkan pada data, riset, dan kearifan lokal.', 'Decisions and policies are based on data, research, and local wisdom.', 'book', 'from-amber-400 to-amber-500', 'bg-amber-50', 4)
) as seed(title_id, title_en, desc_id, desc_en, icon, color, bg, display_order)
where not exists (select 1 from public.approach_items limit 1);
