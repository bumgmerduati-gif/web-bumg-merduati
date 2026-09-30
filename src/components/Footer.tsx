"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Footer global (dipasang di root layout sehingga tampil di SEMUA halaman,
 * bukan hanya beranda). Isinya tautan navigasi cepat + identitas organisasi.
 * Kontak detail (alamat/telepon/sosial) tetap diambil dari Supabase oleh
 * ContactSection (beranda) dan /kontak — footer ini sengaja statis agar
 * tidak menambah request saat hydration.
 */
interface FooterLink {
  label: string;
  href: string;
}

export default function Footer() {
  const { language } = useLanguage();

  const groups: { title: string; links: FooterLink[] }[] =
    language === "id"
      ? [
          {
            title: "Profil",
            links: [
              { label: "Tentang Kami", href: "/tentang" },
              { label: "Visi & Misi", href: "/vision" },
              { label: "Struktur Organisasi", href: "/struktur-organisasi" },
              { label: "Transparansi", href: "/transparansi" },
            ],
          },
          {
            title: "Kegiatan",
            links: [
              { label: "Program", href: "/program" },
              { label: "Inisiatif", href: "/inisiatif" },
              { label: "Dampak Kami", href: "/dampak" },
              { label: "Wilayah Kerja", href: "/dampak/wilayah-kerja" },
            ],
          },
          {
            title: "Informasi",
            links: [
              { label: "Berita", href: "/berita" },
              { label: "Galeri Foto", href: "/galeri" },
              { label: "Laporan & Publikasi", href: "/dampak/laporan" },
              { label: "Donasi", href: "/donasi" },
            ],
          },
          {
            title: "Layanan",
            links: [
              { label: "Kontak", href: "/kontak" },
              { label: "Peta Interaktif", href: "/map" },
              { label: "Pengalaman Kami", href: "/experience" },
            ],
          },
        ]
      : [
          {
            title: "Profile",
            links: [
              { label: "About Us", href: "/tentang" },
              { label: "Vision & Mission", href: "/vision" },
              { label: "Organizational Structure", href: "/struktur-organisasi" },
              { label: "Transparency", href: "/transparansi" },
            ],
          },
          {
            title: "Activities",
            links: [
              { label: "Programs", href: "/program" },
              { label: "Initiatives", href: "/inisiatif" },
              { label: "Our Impact", href: "/dampak" },
              { label: "Work Areas", href: "/dampak/wilayah-kerja" },
            ],
          },
          {
            title: "Information",
            links: [
              { label: "News", href: "/berita" },
              { label: "Photo Gallery", href: "/galeri" },
              { label: "Reports & Publications", href: "/dampak/laporan" },
              { label: "Donation", href: "/donasi" },
            ],
          },
          {
            title: "Services",
            links: [
              { label: "Contact", href: "/kontak" },
              { label: "Interactive Map", href: "/map" },
              { label: "Our Experience", href: "/experience" },
            ],
          },
        ];

  return (
    <footer className="bg-[#0f2c4d] text-gray-300 mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
          {/* Identitas */}
          <div className="col-span-2 md:col-span-4 lg:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <img
                src="/timangsimbol.png"
                alt="Logo LSM Timang"
                className="h-8 w-auto object-contain"
                loading="lazy"
                decoding="async"
              />
              <span className="font-bold text-white text-sm">LSM Timang</span>
            </div>
            <p className="text-xs leading-relaxed text-gray-400">
              {language === "id"
                ? "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi. Mendukung pemulihan pasca bencana dan pemberdayaan masyarakat di Aceh."
                : "Collaboration - Sustainable - Inclusive - Resilience. Supporting post-disaster recovery and community empowerment in Aceh."}
            </p>
          </div>

          {/* Tautan cepat */}
          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
                {group.title}
              </h2>
              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-xs hover:text-white hover:underline transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-t border-white/10 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[11px] text-gray-400">
            &copy; {new Date().getFullYear()} Yayasan Timang / LSM Timang.{" "}
            {language === "id" ? "Hak cipta dilindungi." : "All rights reserved."}
          </p>
          <p className="text-[11px] text-gray-500">
            {language === "id"
              ? "Aceh, Indonesia"
              : "Aceh, Indonesia"}
          </p>
        </div>
      </div>
    </footer>
  );
}
