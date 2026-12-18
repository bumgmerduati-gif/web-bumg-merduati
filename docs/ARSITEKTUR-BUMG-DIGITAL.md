# Arsitektur BUMG MERDUATI DIGITAL

## Ringkasan
Platform ini menggunakan Next.js App Router, React, Tailwind CSS, Supabase (PostgreSQL/Auth/RLS/Storage), dan Leaflet untuk pengembangan bertahap.

## Lapisan aplikasi
- **Frontend publik:** `src/app/**`, komponen `src/components/home/**`.
- **Panel enterprise:** `src/app/admin/page.tsx`, `src/components/admin/**`.
- **Autentikasi/RBAC:** `src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/rbacGuard.ts`, RPC Supabase.
- **Data:** Supabase sebagai sumber utama; `public/recovery-data/**` sebagai fallback lokal.
- **Pemetaan:** Leaflet + OpenStreetMap pada modul GIS fase 5.

## Modul Tahap 1
1. Dashboard ringkasan data aktual.
2. Profil dan identitas BUMG Gampong Merduati.
3. Struktur organisasi dan masa jabatan.
4. Berita dan pengumuman.
5. Dokumen kelembagaan.
6. Audit log aktivitas.
7. RBAC delapan peran target.

## Prinsip
- Fitur baru dipisahkan per komponen reusable.
- Database utama adalah Supabase PostgreSQL.
- Semua operasi sensitif divalidasi oleh RBAC server/session.
- Tabel publik memakai read policy; tabel operasional membatasi aksi.
- NIK dan data pribadi tidak ditampilkan pada direktori publik.
- Perubahan dipertahankan idempotent dan dapat dijalankan ulang.

## Rencana tahapan
- **Tahap 1:** fondasi organisasi, dashboard, autentikasi, berita, pengumuman.
- **Tahap 2:** unit usaha, keuangan, aset, inventaris, laporan.
- **Tahap 3:** UMKM, masyarakat, layanan, pengaduan.
- **Tahap 4:** sampah, jadwal, iuran, bank sampah.
- **Tahap 5:** dana, monitoring, GIS, laporan integrasi.
