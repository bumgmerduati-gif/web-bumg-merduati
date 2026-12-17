import type { Metadata } from "next";
import Link from "next/link";

// Rute ini sebelumnya hanya menampilkan hero slideshow (salinan beranda)
// tanpa isi transparansi apa pun. Sekarang menjadi halaman akuntabilitas yang
// menautkan laporan, donasi, dan kanal kontak resmi.
export const metadata: Metadata = {
  title: "Transparansi & Akuntabilitas",
  description:
    "Komitmen transparansi BUMG Taman Siswa Merduati: laporan tahunan, laporan dan publikasi kegiatan, pengelolaan donasi, serta kanal kontak untuk aspirasi publik.",
  alternates: { canonical: "/transparansi/" },
  openGraph: {
    type: "website",
    url: "/transparansi/",
    title: "Transparansi & Akuntabilitas",
    description:
      "Laporan tahunan, publikasi kegiatan, dan pengelolaan donasi BUMG Taman Siswa Merduati yang terbuka untuk publik.",
  },
};

const commitments = [
  {
    title: "Laporan Tahunan",
    desc: "Ringkasan kegiatan, capaian program, dan pertanggungjawaban keuangan yang dipublikasikan setiap tahun.",
    href: "/dampak/laporan-tahunan",
    cta: "Buka Laporan Tahunan",
  },
  {
    title: "Laporan & Publikasi",
    desc: "Kumpulan laporan dan publikasi tentang kegiatan serta dampak program BUMG Taman Siswa Merduati.",
    href: "/dampak/laporan",
    cta: "Lihat Publikasi",
  },
  {
    title: "Pengelolaan Donasi",
    desc: "Informasi rekening resmi dan QRIS untuk donasi/kerja sama, termasuk mekanisme konfirmasi bukti transfer.",
    href: "/donasi",
    cta: "Info Donasi",
  },
  {
    title: "Aspirasi & Kontak Publik",
    desc: "Kanal resmi untuk pertanyaan, masukan, maupun pelaporan terkait kegiatan organisasi.",
    href: "/kontak",
    cta: "Hubungi Kami",
  },
];

export default function TransparansiPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        <header className="text-center space-y-3 max-w-3xl mx-auto">
          <span className="bg-[#026FA8]/10 text-[#026FA8] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            Akuntabilitas Publik
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#026FA8]">
            Transparansi &amp; Akuntabilitas
          </h1>
          <p className="text-sm text-gray-600 leading-relaxed">
            BUMG Taman Siswa Merduati berkomitmen mengelola setiap program dan donasi
            secara terbuka. Dokumen laporan, publikasi, dan kanal masukan publik
            tersedia di halaman ini.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {commitments.map((item) => (
            <section
              key={item.href}
              className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-3 hover:shadow-md transition-shadow"
            >
              <h2 className="text-base font-bold text-[#026FA8]">{item.title}</h2>
              <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
              <Link
                href={item.href}
                className="inline-block text-xs font-bold text-[#026FA8] hover:underline"
              >
                {item.cta} &rarr;
              </Link>
            </section>
          ))}
        </div>

        <section className="bg-[#026FA8]/5 border border-[#026FA8]/20 rounded-2xl p-6 text-center space-y-2">
          <h2 className="text-sm font-bold text-[#026FA8]">
            Butuh dokumen atau klarifikasi lebih lanjut?
          </h2>
          <p className="text-xs text-gray-600 max-w-xl mx-auto">
            Permintaan informasi publik dapat disampaikan melalui halaman kontak
            resmi kami.
          </p>
          <Link
            href="/kontak"
            className="inline-block bg-[#026FA8] hover:bg-[#0D3B66] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow"
          >
            Kirim Permintaan via Kontak
          </Link>
        </section>
      </div>
    </div>
  );
}
