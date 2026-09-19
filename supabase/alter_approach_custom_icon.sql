-- ============================================================
-- MIGRASI: Tambah dukungan IKON KUSTOM (upload/URL) di Pendekatan Kami
-- Jalankan sekali di: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================

alter table public.approach_items
  add column if not exists icon_type text not null default 'builtin',
  add column if not exists icon_url text not null default '';
