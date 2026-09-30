-- ============================================================
-- TABEL UNTUK MANAJEMEN LAYER & BATAS PETA
-- Jalankan sekali di: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

-- 0. Fungsi helper untuk update otomatis kolom updated_at
create or replace function public.handle_updated_at()
returns trigger language 'plpgsql' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Tabel untuk mengelola layer/batas peta secara terstruktur
create table if not exists public.map_layers (
  id bigint generated always as identity primary key,
  name text not null,
  description text default '',
  file_name text not null,
  file_type text default 'geojson' check (file_type in ('geojson', 'json', 'kml', 'kmz', 'shp')),
  layer_type text default 'boundary' check (layer_type in ('boundary', 'kabupaten')),
  is_active boolean default true,
  display_order int default 0,
  style_settings jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. Set style default untuk batas wilayah dan kabupaten
comment on table public.map_layers is 'Layer/batas peta yang ditampilkan di peta intervensi';

-- 3. RLS untuk akses publik ke layer yang aktif
alter table public.map_layers enable row level security;
drop policy if exists "map_layers_public_read" on public.map_layers;
create policy "map_layers_public_read" on public.map_layers for select using (is_active = true);
drop policy if exists "map_layers_admin_all" on public.map_layers;
create policy "map_layers_admin_all" on public.map_layers for all using (true) with check (true);

-- 4. Trigger untuk update updated_at
drop trigger if exists set_updated_at_on_map_layers on public.map_layers;
create trigger set_updated_at_on_map_layers
  before update on public.map_layers
  for each row execute procedure public.handle_updated_at();
