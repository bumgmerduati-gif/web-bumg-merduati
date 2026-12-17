/**
 * Pembentukan tautan media sosial dari nilai yang diisi di panel admin.
 *
 * Kenapa dipusatkan: sebelumnya tiap halaman menyusun URL sendiri dengan awalan
 * yang dipaku, mis. `https://linkedin.com/in/${nilai}`. Karena admin mengisi
 * "company/107828798/" (bukan username), terbentuklah
 * `https://linkedin.com/in/company/107828798/` — LinkedIn memotongnya menjadi
 * `/in/company`, sehingga tautan LinkedIn di situs menuju halaman yang salah.
 *
 * Helper ini menerima beberapa bentuk masukan (slug saja, path `company/...`,
 * path `in/...`, URL lengkap) dan selalu mengembalikan URL yang benar.
 */

const LINKEDIN_BASE = "https://www.linkedin.com/";

/** Bersihkan masukan: buang spasi, '@' di awal, dan garis miring di tepi. */
function cleanValue(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
}

/** Tambahkan garis miring di akhir khusus URL halaman perusahaan LinkedIn. */
function withCompanySlash(url: string): string {
  const match = url.match(/^(https:\/\/www\.linkedin\.com\/company\/[^/?#]+)$/i);
  return match ? `${match[1]}/` : url;
}

/**
 * URL LinkedIn dari nilai apa pun yang diisi admin.
 *
 * | Masukan | Hasil |
 * | --- | --- |
 * | `bumg-merduati` | `https://www.linkedin.com/company/bumg-merduati/` |
 * | `@bumg-merduati` | `https://www.linkedin.com/company/bumg-merduati/` |
 * | `company/bumg-merduati` | `https://www.linkedin.com/company/bumg-merduati/` |
 * | `company/107828798/` | `https://www.linkedin.com/company/107828798/` |
 * | `in/nama-orang` | `https://www.linkedin.com/in/nama-orang` |
 * | `linkedin.com/company/bumg-merduati` | `https://www.linkedin.com/company/bumg-merduati/` |
 * | `https://www.linkedin.com/company/bumg-merduati/` | dipakai apa adanya |
 *
 * Kosong / tidak ada isi → `null`, supaya tautan disembunyikan alih-alih
 * menghasilkan tautan rusak.
 */
export function linkedInUrl(raw?: string | null): string | null {
  if (raw === undefined || raw === null) return null;
  const value = cleanValue(String(raw));
  if (!value) return null;

  // Sudah URL lengkap.
  if (/^https?:\/\//i.test(value)) return withCompanySlash(value);

  // Domain tanpa skema, mis. "linkedin.com/company/bumg-merduati" atau "www.linkedin.com/in/x".
  if (/^(?:www\.)?linkedin\.com\//i.test(value)) {
    const path = value.replace(/^(?:www\.)?linkedin\.com\//i, "");
    return withCompanySlash(`${LINKEDIN_BASE}${path}`);
  }

  // Sudah menyebut jenis halamannya: "company/bumg-merduati" atau "in/nama-orang".
  if (/^(?:company|in)\//i.test(value)) {
    return withCompanySlash(`${LINKEDIN_BASE}${value}`);
  }

  // Hanya nama/slug → perlakukan sebagai halaman perusahaan BUMG Taman Siswa Merduati.
  return `${LINKEDIN_BASE}company/${value}/`;
}