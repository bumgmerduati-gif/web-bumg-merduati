-- Bersihkan tabel lama `bumg_management`.
--
-- Sejak nama/jabatan/foto pengurus dikelola lewat `team_members`
-- (menu admin "Profil Tim / Anggota" dan tab "Pengurus BUMG" yang kini membaca
-- tabel yang sama), `bumg_management` tidak lagi dipakai sebagai sumber data.
-- Jalankan skrip ini sekali di Supabase SQL Editor (butuh hak owner/service
-- role) agar tidak ada baris lama yang tertinggal.
--
-- Catatan: tabel sengaja TIDAK di-DROP supaya policy/izin RBAC lama yang masih
-- merujuk modul `bumg_management` tidak rusak. Aplikasi juga sudah membersihkan
-- baris lama secara otomatis saat admin membuka tab "Pengurus BUMG".

delete from public.bumg_management;

comment on table public.bumg_management is
  'DEPRECATED — data pengurus resmi ada di public.team_members (Profil Tim / Anggota). Tabel ini hanya fallback kosong.';

-- Verifikasi: hasil harus 0.
-- select count(*) from public.bumg_management;
