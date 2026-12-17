-- Tambahkan sumber kredit gambar untuk komponen ProgramsManager.
-- Idempoten. Jalankan setelah public.programs tersedia.
alter table public.programs add column if not exists credit text;
