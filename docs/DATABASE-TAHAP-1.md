# Rancangan Database — Tahap 1

## tabel baru

### bumg_profile
Menyimpan satu profil lembaga: nama, legalitas, alamat, visi, misi, deskripsi, periode kepengurusan, kontak, dan metadata pembaruan.

### bumg_management
Menyimpan pengurus BUMG: nama, jabatan, kategori, periode jabatan, telepon, status aktif, urutan, dan foto.

### announcements
Menyimpan pengumuman publik: judul, ringkasan, konten, tipe, tanggal mulai/berakhir, status aktif, dan pengunggah.

### documents
Menyimpan dokumen kelembagaan: judul, kategori, nomor dokumen, tanggal dokumen, file URL, status publik, dan metadata.

### audit_logs
Menyimpan jejak aktivitas: pengguna, aksi, tabel, record, ringkasan, data lama/baru, IP sederhana, dan waktu.

## Relasi
- `bumg_management.created_by` → `rbac_users.id` jika tersedia.
- `announcements.created_by` → `rbac_users.id`.
- `documents.created_by` → `rbac_users.id`.
- `audit_logs.user_id` → `rbac_users.id` dengan `ON DELETE SET NULL`.
- `bumg_profile` dirancang sebagai satu row operasional (singleton `id = 1`).

## Indeks
- Jabatan/urutan pengurus.
- Status dan rentang waktu pengumuman.
- Kategori dan tanggal dokumen.
- Entitas, aksi, dan waktu audit log.

## Keamanan
- Data profil dan pengumuman publik dapat dibaca masyarakat.
- INSERT/UPDATE/DELETE harus dibatasi melalui RBAC server saat migration keamanan lengkap diterapkan.
- Dokumen rahasia memakai `is_public=false` dan tidak boleh diekspos ke direktori publik.
