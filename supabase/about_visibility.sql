-- Jalankan satu kali di Supabase SQL Editor.
-- Konten lama tetap tampil secara default.

alter table public.about_content
  add column if not exists is_active boolean not null default true;

update public.about_content
set is_active = true
where is_active is null;