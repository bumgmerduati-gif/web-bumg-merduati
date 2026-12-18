# Panduan Menjalankan SQL di Supabase (Tahap 1–5 + RLS)

Panduan ini menjelaskan urutan resmi migrasi, cara menjalankannya di Supabase
SQL Editor, cara memverifikasi hasilnya, dan cara membaca hasil
`npm run check:supabase`.

> **Penting:** semua berkas migrasi idempoten (aman dijalankan ulang). Namun
> `rbac.sql` membuka policy lama `for all using (true)`; karena itu setelah
> menjalankannya **wajib** diakhiri dengan `rls_hardening_bumg.sql`. Cara paling
> aman adalah memakai bundel di bagian 0.1 yang sudah menyusun semuanya.

---

## 0.1 Cara tercepat: satu bundel siap tempel

Dua berkas berikut dihasilkan otomatis dari migrasi di `supabase/`:

| Berkas | Isi |
|---|---|
| `supabase/RUN-ALL-BUMG.sql` | 8 berkas wajib: rbac → rbac_hardening → tahap 1–5 → RLS hardening |
| `supabase/RUN-ALL-BUMG-AUTH.sql` | Semua di atas + `auth_bridge.sql` |

Cara pakai: buka berkas → **Ctrl+A, Ctrl+C** → tempel di Supabase SQL Editor →
**Run**. Selesai, lanjut ke `npm run check:supabase`.

Untuk memperbarui bundel setelah mengubah berkas migrasi:

```bash
npm run db:bundle
```

Bundel aman dijalankan ulang secara utuh (idempoten). Jangan menjalankan
potongan tengahnya saja.

---

## 0. Ringkasan urutan

| # | Berkas | Wajib? | Isi |
|---|---|---|---|
| 0 | `supabase/setup_content_tables.sql`, `supabase/missing_content_tables.sql` | Hanya jika project baru | Tabel konten lama (posts, programs, gallery, dst.) |
| 1 | `supabase/rbac.sql` | Ya | Role, permission, user Super Admin |
| 2 | `supabase/rbac_hardening.sql` | Ya | RPC login/sesi + kredensial server-side |
| 3 | `supabase/tahap1_bumg_digital.sql` | Ya | Profil, pengurus, pengumuman, dokumen, audit |
| 4 | `supabase/tahap2_bumg_digital.sql` | Ya | Unit usaha, keuangan, aset |
| 5 | `supabase/tahap3_bumg_digital.sql` | Ya | Pelanggan, layanan, pengaduan, UMKM |
| 6 | `supabase/tahap4_bumg_digital.sql` | Ya | Smart waste (pelanggan, petugas, jadwal, iuran, bank sampah) |
| 7 | `supabase/tahap5_bumg_digital.sql` | Ya | Donatur, setoran, alokasi, indikator & evaluasi |
| 8 | `supabase/rls_hardening_bumg.sql` | **Ya** | RLS ketat per peran + header `x-bumg-token` |
| 9 | `supabase/auth_bridge.sql` | Opsional | Tautkan Supabase Auth ke sesi aplikasi |

Estimasi waktu: 10–20 menit.

---

## 1. Persiapan

### 1.1 Backup dulu

Supabase Dashboard → **Database** → **Backups** → *Create backup*
(atau `pg_dump` bila langganan mendukung).

### 1.2 Pastikan kredensial lokal benar

```bash
# di root repo
cat .env.local        # NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY
```

Kalau belum ada, salin dari `.env.example` lalu isi. Untuk build produksi,
nilai yang sama harus ada di `.env.production`.

### 1.3 Cek kondisi awal (opsional)

```bash
npm run check:supabase
```

Sebelum migrasi, wajar bila muncul peringatan “tabel belum ada” atau
“RPC belum ada”. Itu berarti migrasi memang belum dijalankan.

---

## 2. Menjalankan SQL di Supabase SQL Editor

1. Buka **Supabase Dashboard** → pilih project → **SQL Editor** (ikon database di sidebar).
2. Klik **New query**.
3. Buka berkas SQL dari repo, **salin seluruh isinya**, tempel ke editor.
4. Klik **Run** (Ctrl/Cmd + Enter).
5. Pastikan muncul **“Success. No rows returned”** atau daftar hasil tanpa
   tulisan merah. Bila ada error, **jangan lanjut** ke berkas berikutnya.
6. Ulangi untuk berkas berikutnya, **satu berkas per query** agar error mudah
   dilacak.

> Jangan menempel beberapa berkas sekaligus. `do $$ ... $$;` yang panjang akan
> sulit dilacak bila ada satu error.

---

## 3. Langkah per langkah

### Langkah 1 — `supabase/rbac.sql`

Tempel seluruh isi, Run.

**Yang terjadi:** membuat `rbac_roles`, `rbac_permissions`, `rbac_users`, lalu
seed 4 role lama (Super Admin, Admin Konten, Editor, Viewer), izin per modul,
dan satu akun Super Admin default.

**Verifikasi:**

```sql
select id, name, is_system from public.rbac_roles order by id;
```

Harus ada minimal 4 baris, dengan **Super Admin = id 1**.

```sql
select email, is_active from public.rbac_users order by id;
```

Harus ada `admin@bumgmerduati.local`.

> Akun default: `admin@bumgmerduati.local` / `admin123`.
> **Ganti password setelah login pertama.**

### Langkah 2 — `supabase/rbac_hardening.sql`

Tempel, Run.

**Yang terjadi:**

- memindahkan `password_hash` dari `rbac_users` ke `rbac_credentials`
  (tabel tanpa policy → tidak bisa dibaca anon);
- membuat `rbac_sessions` untuk token sesi server-side;
- membuat RPC: `verify_admin_login`, `admin_whoami`, `admin_logout`,
  `admin_set_password`, `admin_upsert_user`, `admin_set_user_role`,
  `admin_delete_user`;
- **menghapus kolom `rbac_users.password_hash`**.

**Verifikasi:**

```sql
select proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and proname in (
    'verify_admin_login','admin_whoami','admin_logout',
    'admin_set_password','admin_upsert_user',
    'admin_set_user_role','admin_delete_user'
  )
order by proname;
```

Harus muncul **7 fungsi**.

```sql
select column_name
from information_schema.columns
where table_schema = 'public' and table_name = 'rbac_users'
order by ordinal_position;
```

Kolom `password_hash` **sudah tidak ada** (pindah ke `rbac_credentials`).

### Langkah 3 — `supabase/tahap1_bumg_digital.sql`

**Yang terjadi:** `bumg_profile`, `bumg_management`, `announcements`,
`documents`, `audit_logs`; menambah **7 peran BUMG baru** (Direktur BUMG,
Bendahara, Kepala Unit Usaha, Operator, Keuchik, Pengawas, Masyarakat) setelah
4 role lama, sehingga total menjadi 11 role; seed izin modul Tahap 1.

**Verifikasi:**

```sql
select id, name from public.rbac_roles order by id;
-- id 1..4 tetap role lama, role BUMG mulai id 5

select to_regclass('public.bumg_profile')      as profil,
       to_regclass('public.bumg_management')   as pengurus,
       to_regclass('public.announcements')     as pengumuman,
       to_regclass('public.documents')         as dokumen,
       to_regclass('public.audit_logs')        as audit;
```

Semua kolom hasil harus **tidak null**.

### Langkah 4 — `supabase/tahap2_bumg_digital.sql`

**Yang terjadi:** `business_units`, `financial_categories`,
`financial_transactions`, `assets`, `asset_maintenance`; seed kategori dan
izin modul keuangan/aset.

**Verifikasi:**

```sql
select count(*) as kategori_keuangan from public.financial_categories;
select count(*) as unit_usaha from public.business_units;
```

Tidak error; jumlah boleh 0 sebelum diisi dari panel.

### Langkah 5 — `supabase/tahap3_bumg_digital.sql`

**Yang terjadi:** `customers`, `service_requests`, `complaints`, `umkm`.

**Verifikasi:**

```sql
select to_regclass('public.customers')        as pelanggan,
       to_regclass('public.service_requests') as layanan,
       to_regclass('public.complaints')       as pengaduan,
       to_regclass('public.umkm')             as umkm;
```

### Langkah 6 — `supabase/tahap4_bumg_digital.sql`

**Yang terjadi:** `waste_customers`, `waste_officers`, `waste_schedules`,
`waste_bank`, `waste_transactions`, `waste_bank_records`; index + RLS awal +
seed izin modul sampah.

**Verifikasi:**

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name like 'waste_%'
order by table_name;
-- harus 6 baris
```

### Langkah 7 — `supabase/tahap5_bumg_digital.sql`

**Yang terjadi:** `donors`, `donation_payments`, `donation_allocations`,
`performance_indicators`, `performance_realizations`,
`performance_evaluations`, view `public_donation_summary`, index, RLS awal,
seed izin `bumg_donations` & `bumg_performance`.

**Verifikasi:**

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in (
    'donors','donation_payments','donation_allocations',
    'performance_indicators','performance_realizations','performance_evaluations'
  )
order by table_name;
-- harus 6 baris

select * from public.public_donation_summary;
-- harus 1 baris (boleh bernilai 0)
```

### Langkah 8 — `supabase/rls_hardening_bumg.sql` (WAJIB)

Tempel, Run. Ini langkah keamanan utama.

**Yang terjadi:**

- policy `using (true)` untuk tabel internal diganti menjadi pemeriksaan
  peran di server (`public.timang_request_can(module, aksi)`);
- token sesi dibaca dari header `x-bumg-token` (dikirim otomatis oleh
  `src/lib/clientBase.ts`);
- tabel berisi data pribadi (`customers`, `donors`, `waste_customers`)
  **tidak bisa dibaca anon**;
- `financial_transactions` hanya bisa dibaca peran berizin; halaman publik
  memakai view agregat `public_unit_finance`;
- formulir publik tetap bisa **insert** (kontak, layanan, pengaduan, UMKM,
  donatur), tetapi **tidak bisa membaca**;
- halaman publik tetap berjalan: `bumg_profile`, `bumg_management` (aktif),
  `announcements` (aktif), `documents` (publik), `business_units` (aktif),
  `umkm` (is_public);
- view `public_unit_finance` dibuat/diperbarui dan diberi akses `anon`.

**Verifikasi A — semua tabel punya RLS:**

```sql
select c.relname as tabel, c.relrowsecurity as rls_aktif
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
  and c.relname in (
    'customers','donors','donation_payments','financial_transactions',
    'waste_customers','umkm','bumg_profile','announcements','posts'
  )
order by c.relname;
```

Semua `rls_aktif = true`.

**Verifikasi B — policy internal memakai header, bukan `true`:**

```sql
select tablename, policyname, cmd, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('customers','donors','financial_transactions','audit_logs')
order by tablename, policyname;
```

`qual` untuk `*_select` harus memuat `timang_request_can`.

**Verifikasi C — simulasi anon (jalankan di SQL Editor):**

```sql
set role anon;

select count(*) from public.posts;                    -- boleh > 0 (publik)
select count(*) from public.public_unit_finance;      -- boleh (agregat)
select count(*) from public.customers;                -- harus 0
select count(*) from public.donors;                   -- harus 0
select count(*) from public.financial_transactions;   -- harus 0

reset role;
```

> Catatan: SQL Editor berjalan sebagai `postgres` yang **melewati RLS**.
> Karena itu `set role anon` wajib dipakai saat menguji. Bila muncul
> `permission denied`, itu juga berarti akses tertutup (benar).

**Verifikasi D — insert publik tetap boleh, baca tetap tidak:**

```sql
set role anon;

insert into public.donors (name, phone) values ('Uji Publik', '0800000');
select count(*) from public.donors;   -- harus tetap 0

reset role;

delete from public.donors where name = 'Uji Publik';  -- bersihkan data uji
```

### Langkah 9 — `supabase/auth_bridge.sql` (opsional)

Lewati bila tetap memakai login lama. Jalankan bila ingin verifikasi password
dihandle Supabase Auth (bcrypt, rate limit, reset password).

1. Jalankan `auth_bridge.sql` di SQL Editor.
2. Dashboard → **Authentication** → **Users** → **Add user**.
   Email **harus sama** dengan `rbac_users.email`
   (mis. `admin@bumgmerduati.local`), isi password baru.
3. Tambahkan ke `.env.local` **dan** `.env.production`:

   ```env
   NEXT_PUBLIC_BUMG_AUTH_MODE=supabase
   ```

4. Build ulang (variabel `NEXT_PUBLIC_*` ditanam saat build):

   ```bash
   npm run build
   ```

5. Login di `/login` memakai email + password Supabase Auth tadi.

**Verifikasi tautan akun:**

```sql
select u.email, u.auth_user_id is not null as tertaut
from public.rbac_users u
order by u.id;
```

---

## 4. Bucket storage `media`

`check:supabase` ikut menguji bucket `media`. Pilih **salah satu**:

### Cara A — Dashboard

Dashboard → **Storage** → **Create bucket** → nama `media`, centang *Public
bucket*. Lalu tambahkan policy storage di bawah.

### Cara B — SQL Editor (lengkap, siap copy)

```sql
-- bucket publik `media`
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

-- baca publik
drop policy if exists "media_public_read" on storage.objects;
create policy "media_public_read"
  on storage.objects for select
  using (bucket_id = 'media');

-- unggah (insert)
drop policy if exists "media_write" on storage.objects;
create policy "media_write"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'media');

-- perbarui / hapus
drop policy if exists "media_update" on storage.objects;
create policy "media_update"
  on storage.objects for update to anon, authenticated
  using (bucket_id = 'media')
  with check (bucket_id = 'media');

drop policy if exists "media_delete" on storage.objects;
create policy "media_delete"
  on storage.objects for delete to anon, authenticated
  using (bucket_id = 'media');
```

Lalu jalankan `npm run check:supabase` lagi.

> Policy storage **tidak** memakai `timang_request_can()` karena storage-api
> tidak meneruskan header `x-bumg-token` ke Postgres. Batasi risiko dengan
> hanya memakai panel admin untuk unggah, dan audit berkala isi bucket.
> Untuk pengerasan sesungguhnya, pindahkan verifikasi ke Supabase Auth
> (`auth.uid()` + peran) setelah `auth_bridge.sql`.

---

## 5. Verifikasi akhir: `npm run check:supabase`

```bash
npm run check:supabase
```

Skrip membaca `.env.local` lalu `.env.production`, memeriksa:

1. REST + anon key diterima;
2. seluruh tabel aplikasi ada (termasuk 12 tabel Tahap 4–5);
3. 7 RPC RBAC terpasang;
4. bucket `media` publik dan satu gambar benar-benar bisa diakses.

### Cara membaca hasil

| Tanda | Arti |
|---|---|
| `✅` | OK |
| `⚠️` | Peringatan, tidak menggagalkan skrip (mis. tabel opsional kosong, RPC belum ada) |
| `❌` | Masalah nyata → skrip keluar dengan kode 1 |
| `dibatasi RLS` | **Normal setelah Langkah 8** — tabel internal memang tidak bisa dibaca anon |

Contoh hasil sehat setelah hardening:

```
✅ REST + anon key diterima (posts: 12 baris).
   ... customers=dibatasi RLS  donors=dibatasi RLS  financial_transactions=dibatasi RLS ...
✅ RPC RBAC terpasang (login & kelola pengguna divalidasi di server).
✅ Bucket media publik OK (...).
🎉 Koneksi Supabase cloud sehat.
```

Bila muncul `❌ ref di anon key ≠ ref di URL`, berarti `.env.local` memakai
key dari project lain — perbaiki dulu.

---

## 6. Uji fungsional setelah migrasi

1. `npm run dev` → buka `/login`.
2. Login `admin@bumgmerduati.local` / `admin123` (atau akun Supabase Auth bila
   Langkah 9 dipakai).
3. Buka `/admin`, cek menu **BUMG Dana & M&E — Tahap 5**:
   - tambah 1 donatur;
   - *Generate Tagihan* satu periode;
   - tandai satu setoran *Lunas* + unggah bukti;
   - catat 1 alokasi;
   - tambah 1 indikator + realisasi.
4. Cek halaman publik:
   - `/donasi` menampilkan ringkasan agregat dan formulir donatur;
   - `/profil-bumg`, `/pengumuman`, `/unit-usaha`, `/umkm`, `/layanan` terbuka.
5. Login sebagai peran lain (mis. Operator) → pastikan modul di luar izinnya
   tidak bisa dibuka/ditulis.

---

## 7. Peringatan & troubleshooting

### `rbac.sql` setelah `rbac_hardening.sql`

`rbac_hardening.sql` menghapus kolom `rbac_users.password_hash`. Blok seed di
`rbac.sql` sudah dibuat kompatibel (memeriksa keberadaan kolom), jadi tidak
error lagi. **Tetapi** `rbac.sql` juga membuat policy lama `for all using (true)`
pada tabel RBAC; kalau dijalankan sendiri, policy itu kembali terbuka.

Aturan aman:

- jalankan **bundel utuh** (`RUN-ALL-BUMG.sql`) — diakhiri hardening, atau
- setelah `rbac.sql`, **selalu** jalankan `rls_hardening_bumg.sql` lagi.

Bila project benar-benar perlu di-reset, pulihkan dari backup.

### `function ... already exists`

Aman diabaikan: semua fungsi memakai `create or replace`. Bila muncul saat
`create table`, berarti berkas memang idempoten dan tidak ada yang rusak.

### `must be owner of table ...`

Pastikan menjalankan SQL Editor sebagai pemilik project (default `postgres`),
bukan role lain.

### Setelah hardening, admin tidak bisa membaca data

Penyebab paling umum: build yang dipakai masih lama sehingga belum mengirim
header `x-bumg-token`.

1. Pastikan `src/lib/clientBase.ts` versi terbaru ter-build.
2. `npm run build` lalu deploy ulang.
3. Logout → login ulang (token sesi baru), hard refresh.

### `permission denied for table rbac_sessions`

Normal bila diakses anon. Tabel sesi sengaja tanpa policy; akses hanya lewat
RPC `SECURITY DEFINER`.

### Halaman publik kosong setelah hardening

Cek bahwa policy publik masih ada:

```sql
select tablename, policyname, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('bumg_profile','announcements','documents','business_units','umkm')
order by tablename;
```

`qual` harus berisi filter publik (`is_active = true`, `is_public = true`, dsb).

### `npm run check:supabase` gagal “anon key ditolak”

Key di `.env.local` sudah dirotasi/dicabut. Ambil ulang dari Dashboard →
**Settings** → **API** → *anon public key*, lalu ulangi.

---

## 8. Urutan rollback (bila perlu)

Tidak ada rollback otomatis. Karena migrasi hanya menambah objek:

1. Pulihkan backup dari Dashboard (cara teraman).
2. Atau hapus manual tabel Tahap 5 → 4 → 3 → 2 → 1, lalu tabel RBAC, dengan
   urutan terbalik dan `cascade` (hanya di lingkungan uji).
3. Setelah rollback, jalankan ulang dari Langkah 1.

---

## 9. Checklist singkat

- [ ] Backup database dibuat
- [ ] `.env.local` berisi URL + anon key project yang benar
- [ ] `supabase/RUN-ALL-BUMG.sql` dijalankan (atau 8 berkas sesuai urutan)
- [ ] `supabase/RUN-ALL-BUMG-AUTH.sql` bila memakai Supabase Auth
- [ ] Bucket `media` publik
- [ ] `npm run check:supabase` hijau tanpa `❌`
- [ ] Login admin berhasil, modul Tahap 5 bisa CRUD
- [ ] Halaman publik (`/donasi`, `/profil-bumg`, `/pengumuman`, `/unit-usaha`,
      `/umkm`, `/layanan`) terbuka
- [ ] Password admin default sudah diganti
