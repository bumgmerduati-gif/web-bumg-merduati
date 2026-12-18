# Daftar Modul dan Hubungan — Tahap 1

| Modul | Tabel | Modul turunan | Hak akses utama |
|---|---|---|---|
| Dashboard | profil + unit berita + pengumuman + aset/keuangan (fase berikutnya) | Ringkasan | Semua peran internal |
| Profil BUMG | bumg_profile | Dokumen / pengurus | Super Admin, Direktur |
| Struktur Organisasi | bumg_management | Profil | Super Admin, Direktur, Operator |
| Berita | posts, categories, post_tags | Publikasi | Super Admin, Direktur, Operator |
| Pengumuman | announcements | Berita | Super Admin, Direktur, Operator |
| Dokumen | documents | Audit log | Super Admin, Direktur, Pengawas |
| Audit Log | audit_logs | Semua modul | Super Admin, Pengawas |

## Peran target
Super Admin, Direktur BUMG, Bendahara, Kepala Unit Usaha, Operator, Keuchik, Pengawas, Masyarakat.
