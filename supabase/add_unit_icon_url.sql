-- ============================================================================
-- Tambah kolom icon_url (symbol unit usaha) pada tabel business_units
-- Idempoten: aman dijalankan berulang di Supabase SQL Editor.
-- ============================================================================

alter table public.business_units
  add column if not exists icon_url text;

-- Pastikan RLS tetap aktif dan publik masih bisa baca (policy sudah ada)
alter table public.business_units enable row level security;