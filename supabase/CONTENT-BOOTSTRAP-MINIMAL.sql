-- ============================================================================
-- CONTENT BOOTSTRAP MINIMAL — konten lama legacy, KOSONG (tanpa seed data)
-- BUMG MERDUATI DIGITAL
--
-- Tujuan: melengkapi tabel konten yang tidak dibuat oleh
--   supabase/RUN-ALL-BUMG.sql
--   supabase/setup_content_tables.sql
--   supabase/missing_content_tables.sql
-- pada project Supabase kosong.
--
-- Semua `create table if not exists`, aman dijalankan ulang. Tidak ada data.
-- Tidak menghapus data.
--
-- CARA PAKAI
--   1. Jalankan supabase/RUN-ALL-BUMG.sql.
--   2. Jalankan supabase/setup_content_tables.sql   (sudah membuat stories + reports alter)
--   3. Jalankan supabase/missing_content_tables.sql (gallery/contact/donation/...)
--   4. Jalankan BERKAS INI.
--   5. Jalankan supabase/RUN-ALL-BUMG.sql LAGI agar policy RLS ketat ikut
--      menutup policy permissive lama + membersihkan `*_admin_all`.
--   6. npm run check:supabase
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Pastikan basis BUMG konten ada (no-op jika sudah)
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.programs (
  id bigint generated always as identity primary key,
  title text not null default '',
  category text,
  description text not null default '',
  image_url text,
  credit text,
  status text not null default 'berjalan',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Berita: posts / tags / post_tags
-- ---------------------------------------------------------------------------
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  title text not null default '',
  content text not null default '',
  image_url text,
  credit text,
  category_id bigint references public.categories(id) on delete set null,
  program_id bigint references public.programs(id) on delete set null,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.tags (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.post_tags (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  tag_id bigint not null references public.tags(id) on delete cascade,
  unique (post_id, tag_id)
);

create index if not exists posts_created_at_idx on public.posts (created_at desc);
create index if not exists posts_category_idx on public.posts (category_id);
create index if not exists posts_program_idx on public.posts (program_id);
create index if not exists post_tags_post_idx on public.post_tags (post_id);
create index if not exists post_tags_tag_idx on public.post_tags (tag_id);

-- ---------------------------------------------------------------------------
-- Pengurus, mitra, hero
-- ---------------------------------------------------------------------------
create table if not exists public.team_members (
  id bigint generated always as identity primary key,
  name text not null default '',
  position text,
  role_category text,
  bio text,
  image_url text,
  credit text,
  display_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.partners (
  id bigint generated always as identity primary key,
  name text not null default '',
  logo_url text,
  credit text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.hero_slides (
  id bigint generated always as identity primary key,
  title text not null default '',
  subtitle text,
  description text,
  button_text text,
  button_link text,
  image_url text,
  credit text,
  text_alignment text,
  text_color text,
  text_size text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);

-- ---------------------------------------------------------------------------
-- About / pendekatan / perusahaan / site settings / stats / work areas
-- ---------------------------------------------------------------------------
create table if not exists public.about_content (
  id bigint generated always as identity primary key,
  key text,
  title_id text,
  title_en text,
  content_id text,
  content_en text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz
);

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
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_info (
  id bigint primary key,                      -- aplikasi memakai upsert id = 1
  address text,
  contact_media_email text,
  contact_media_phone text,
  email text,
  email_media text,
  facebook text,
  fax text,
  hours text,
  instagram text,
  linkedin text,
  logo_url text,
  map_embed text,
  map_lat numeric,
  map_lng numeric,
  map_url text,
  membership_email text,
  membership_whatsapp text,
  office_address_full text,
  office_city text,
  office_country text,
  office_name text,
  office_province text,
  phone text,
  phone_media text,
  social_facebook text,
  social_instagram text,
  social_linkedin text,
  social_whatsapp text,
  social_youtube text,
  twitter text,
  updated_at timestamptz,
  whatsapp text,
  working_days text,
  working_hours text,
  youtube text
);

create table if not exists public.site_settings (
  id bigint generated always as identity primary key,
  key text not null unique,
  value text,
  updated_at timestamptz
);

create table if not exists public.stats (
  id bigint generated always as identity primary key,
  total_desa bigint not null default 0,
  desa_aktif bigint not null default 0,
  total_kelompok bigint not null default 0,
  penerima_manfaat bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.work_area_highlights (
  id bigint generated always as identity primary key,
  icon text,
  title_id text,
  title_en text,
  description_id text,
  description_en text,
  display_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Inisiatif & layer peta (selaras repo supabase/initiatives.sql +
-- supabase/map_layers_management.sql, schema kosong)
-- ---------------------------------------------------------------------------
create table if not exists public.initiatives (
  id bigint generated always as identity primary key,
  title text not null default '',
  description text not null default '',
  image_url text,
  credit text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists initiatives_active_created_idx
  on public.initiatives (is_active, created_at desc);

create or replace function public.handle_updated_at()
returns trigger language 'plpgsql' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.map_layers (
  id bigint generated always as identity primary key,
  name text not null default '',
  description text default '',
  file_name text not null default '',
  file_type text default 'geojson' check (file_type in ('geojson', 'json', 'kml', 'kmz', 'shp')),
  layer_type text default 'boundary' check (layer_type in ('boundary', 'kabupaten')),
  is_active boolean default true,
  display_order int default 0,
  style_settings jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

drop trigger if exists set_updated_at_on_map_layers on public.map_layers;
create trigger set_updated_at_on_map_layers
  before update on public.map_layers
  for each row execute procedure public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- RLS dibiarkan ke `supabase/RUN-ALL-BUMG.sql` (jalankan ulang bundel setelah
-- berkas ini). Fallback minimal kalau Anda hanya jalankan berkas ini:
-- ---------------------------------------------------------------------------
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('posts'), ('tags'), ('post_tags'), ('team_members'), ('partners'),
      ('hero_slides'), ('about_content'), ('approach_items'), ('company_info'),
      ('site_settings'), ('stats'), ('work_area_highlights'), ('initiatives'),
      ('map_layers'), ('reports'), ('stories'), ('gallery'), ('gallery_categories'),
      ('programs'), ('categories'), ('contact_messages'), ('donation_info'),
      ('capaian_stats'), ('intervention_areas')
    ) as t(tbl)
  loop
    if to_regclass('public.' || rec.tbl) is null then continue; end if;
    execute format('alter table public.%I enable row level security', rec.tbl);
  end loop;
end $$;
