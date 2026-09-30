import type { Metadata } from "next";
import StrukturOrganisasiClient from "./StrukturOrganisasiClient";

// Rute ini sebelumnya hanya menyalin komponen beranda (hero + daftar section)
// tanpa konten struktur sama sekali; sekarang menampilkan pengelompokan
// anggota tim berdasarkan kategori peran.
export const metadata: Metadata = {
  title: "Struktur Organisasi",
  description:
    "Struktur organisasi dan kepengurusan Yayasan Timang / LSM Timang: pengurus, koordinator, dan pelaksana program beserta bidang tanggung jawabnya.",
  alternates: { canonical: "/struktur-organisasi/" },
  openGraph: {
    type: "website",
    url: "/struktur-organisasi/",
    title: "Struktur Organisasi",
    description:
      "Struktur organisasi dan kepengurusan Yayasan Timang / LSM Timang beserta bidang tanggung jawabnya.",
  },
};

export default function StrukturOrganisasiPage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <section className="max-w-6xl mx-auto px-4 pt-12 pb-4">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <p className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">
            Yayasan Timang Aceh
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1d4e89]">
            Struktur Organisasi
          </h1>
          <p className="text-sm text-gray-600 leading-relaxed">
            Susunan pengurus dan tim kerja Yayasan Timang, dikelompokkan menurut
            kategori peran. Pilih kartu untuk melihat profil lengkap.
          </p>
        </div>
      </section>
      <StrukturOrganisasiClient />
    </main>
  );
}
