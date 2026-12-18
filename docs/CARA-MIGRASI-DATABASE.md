# Cara Migrasi Database (Urutan SQL)

Jalankan berkas SQL berikut **berurutan** di Supabase SQL Editor. Semua migrasi
idempoten (aman dijalankan berulang), jadi menjalankan ulang tidak merusak data.

| # | Berkas | Isi |
|---|---|---|
| 0 | `supabase/setup_content_tables.sql` | Tabel konten lama (berita, program, galeri, dst.) |
| 0 | `supabase/missing_content_tables.sql` | Tabel konten yang belum ada |
| 0 | `supabase/rbac.sql` | Role, permission, user Super Admin |
| 0 | `supabase/rbac_hardening.sql` | RPC login/sesi + fungsi RBAC |
| 1 | `supabase/tahap1_bumg_digital.sql` | Profil BUMG, pengurus, pengumuman, dokumen, audit log |
| 2 | `supabase/tahap2_bumg_digital.sql` | Unit usaha, kategori & transaksi keuangan, aset |
| 3 | `supabase/tahap3_bumg_digital.sql` | Pelanggan, layanan, pengaduan, UMKM |
| 4 | `supabase/tahap4_bumg_digital.sql` | Smart Waste: pelanggan sampah, petugas, jadwal, iuran, bank sampah |
| 5 | `supabase/tahap5_bumg_digital.sql` | Dana & Sumbangan (donatur, setoran, alokasi) + Monitoring & Evaluasi |
| 6 | `supabase/rls_hardening_bumg.sql` | **Wajib**: RLS ketat berbasis peran + header `x-bumg-token` |
| 7 | `supabase/auth_bridge.sql` | Opsional: tautkan Supabase Auth ke sesi aplikasi |

> **Cara tercepat:** jalankan `supabase/RUN-ALL-BUMG.sql` (atau
> `supabase/RUN-ALL-BUMG-AUTH.sql` bila memakai Supabase Auth) — bundel ini
> berisi semua berkas di atas dalam urutan yang benar. Perbarui dengan
> `npm run db:bundle`. Panduan rinci: `docs/PANDUAN-JALANKAN-SQL.md`.

Setelah migrasi:

1. `npm run check:supabase` — verifikasi koneksi & tabel.
2. `npm run dev` → buka `/admin` → login Super Admin.
3. Isi data dari panel: Profil BUMG → Pengurus → Unit Usaha → Keuangan → Aset →
   Pelanggan/Layanan → UMKM → Sampah.

## Modul publik

| URL | Sumber data |
|---|---|
| `/profil-bumg` | `bumg_profile`, `bumg_management`, `documents` (publik) |
| `/pengumuman` | `announcements` (aktif) |
| `/unit-usaha` | `business_units`, `financial_transactions` (scope UNIT) |
| `/umkm` | `umkm` (is_public) + formulir pendaftaran |
| `/layanan` | formulir → `service_requests`, `complaints` |
| `/donasi` | `donation_info` + agregat `public_donation_summary` + formulir `donors` |
| `/struktur-organisasi` | `bumg_management`, fallback `team_members` |

## Keamanan RLS (wajib)

`supabase/rls_hardening_bumg.sql` mengubah policy dari `using (true)` menjadi
pemeriksaan peran di server. Klien mengirim token sesi lewat header
`x-bumg-token` (otomatis dipasang `src/lib/clientBase.ts`).

- Data pribadi (`customers`, `donors`, `waste_customers`) **tidak** bisa dibaca anon.
- `financial_transactions` hanya bisa dibaca peran ber-izin; halaman publik
  memakai view agregat `public_unit_finance`.
- Halaman publik tetap jalan: profil, pengumuman, unit usaha, UMKM publik.
- Formulir publik (kontak, layanan, pengaduan, pendaftaran UMKM/donatur) hanya
  boleh `insert`, tidak boleh membaca.

Verifikasi cepat:

```sql
select tablename, policyname, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('customers','financial_transactions','donors')
order by tablename, policyname;
```

## Migrasi Supabase Auth (opsional, direkomendasikan)

1. Jalankan `supabase/auth_bridge.sql`.
2. Buat pengguna di Supabase Dashboard → Authentication → Users dengan email
   yang sama seperti `rbac_users.email`.
3. Set `NEXT_PUBLIC_BUMG_AUTH_MODE=supabase` di `.env.local`/`.env.production`.
4. Build ulang. Login akan memverifikasi password di Supabase Auth (bcrypt),
   lalu menerbitkan token sesi aplikasi lewat `bumg_auth_issue_session()`.

Tanpa langkah ini, login lama (`verify_admin_login`) tetap berfungsi.
