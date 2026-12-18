# Cara Menjalankan Tahap 1

1. Jalankan migration `supabase/tahap1_bumg_digital.sql` di Supabase SQL Editor.
2. Pastikan migration `supabase/rbac_hardening.sql` sudah aktif.
3. Jalankan `npm install` bila dependency berubah.
4. Jalankan `npm run dev` dan buka `http://localhost:3000/admin`.
5. Masuk sebagai Super Admin, Direktur BUMG, atau akun yang diberi izin.
6. Isi profil BUMG, pengurus, pengumuman, dan dokumen dari panel admin.

## Verifikasi
- `npm run test`
- `npm run typecheck`
- `npm run build`
- `npm run check:supabase`
