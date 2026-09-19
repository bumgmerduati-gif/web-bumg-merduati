-- Jalankan satu kali di Supabase SQL Editor.
-- Nilai default TRUE menjaga seluruh data lama tetap tampil.

alter table public.team_members
  add column if not exists is_visible boolean not null default true;

alter table public.partners
  add column if not exists is_visible boolean not null default true;

update public.team_members set is_visible = true where is_visible is null;
update public.partners set is_visible = true where is_visible is null;