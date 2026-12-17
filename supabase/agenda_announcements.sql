-- BUMG Agenda + Pengumuman — idempotent RLS adjustment, NO schema change.
-- Jalankan SETELAH supabase/tahap1_bumg_digital.sql + supabase/rls_hardening_bumg.sql
-- (atau re-run supabase/RUN-ALL-BUMG.sql versi regenerasi terbaru).
--
-- `announcements.starts_at` pada type=Agenda adalah WAKTU AGENDA, bukan hanya
-- batas `Berlaku mulai`. RLS lama hanya mempublikasikan item yang sedang
-- berlaku; agenda upcoming/past + kalender memerlukan baris Agenda aktif.
-- `starts_at` + `ends_at` tetap dibaca halaman publik untuk filter waktu.
-- Tidak ada perubahan kolom atau penghapusan data. Tidak ada penghapusan tabel.

drop policy if exists "announcements_public_read" on public.announcements;
create policy "announcements_public_read" on public.announcements
  for select
  using (
    is_active = true
    and (
      lower(type) = 'agenda'
      or (
        (starts_at is null or starts_at <= now())
        and (ends_at is null or ends_at >= now())
      )
    )
  );
