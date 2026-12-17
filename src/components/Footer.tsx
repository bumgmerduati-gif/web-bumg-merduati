"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabaseClient";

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

  // Ambil visi & misi dari tabel yang sama dengan /profil-bumg (public.bumg_profile, id = 1)
  // agar footer selalu selaras dengan halaman profil BUMG.
  const [profile, setProfile] = useState<{ vision?: string | null; mission?: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase
        .from("bumg_profile")
        .select("vision, mission")
        .eq("id", 1)
        .maybeSingle();
      if (!active) return;
      if (data) {
        setProfile(data as { vision?: string | null; mission?: string | null });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const groups: { title: string; links: FooterLink[] }[] =
    language === "id"
      ? [
          {
            title: "Profil",
            links: [
              { label: "Tentang Kami", href: "/tentang" },
              { label: "Visi & Misi", href: "/vision" },
              { label: "Struktur Organisasi", href: "/struktur-organisasi" },
              { label: "Dokumen Kelembagaan", href: "/profil-bumg#dokumen-publik" },
              { label: "Transparansi", href: "/transparansi" },
            ],
          },
          {
            title: "Kegiatan",
            links: [
              { label: "Program", href: "/program" },
              { label: "Inisiatif", href: "/inisiatif" },
              { label: "Dampak Kami", href: "/dampak" },
              { label: "Monitoring & Evaluasi", href: "/monitoring" },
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
              { label: "Institutional Documents", href: "/profil-bumg#dokumen-publik" },
              { label: "Transparency", href: "/transparansi" },
            ],
          },
          {
            title: "Activities",
            links: [
              { label: "Programs", href: "/program" },
              { label: "Initiatives", href: "/inisiatif" },
              { label: "Our Impact", href: "/dampak" },
              { label: "Monitoring & Evaluation", href: "/monitoring" },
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
    <footer className="mt-auto bg-[#0A2540] text-slate-300">
      <div className="mx-auto max-w-6xl px-4 pt-12 pb-28 sm:px-6 sm:pb-12 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 lg:grid-cols-5">
          {/* Identitas */}
          <div className="col-span-2 space-y-3 md:col-span-4 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <img
                src="/bumg-merduati-logo.png"
                alt="Logo BUMG Taman Siswa Merduati"
                className="h-10 w-10 shrink-0 object-contain"
                loading="lazy"
                decoding="async"
              />
              <span className="text-sm font-extrabold tracking-tight text-white">BUMG Taman Siswa Merduati</span>
            </div>
            <p className="text-xs leading-relaxed text-white/55">
              {language === "id"
                ? "Digitalisasi Usaha, Transparansi, dan Kemandirian Ekonomi Gampong"
                : "Business Digitalization, Transparency, and Gampong Economic Independence"}
            </p>
            {/* Ringkasan Visi (disinkronkan dengan /profil-bumg via bumg_profile) */}
            <p className="text-[11px] leading-relaxed text-white/40 mt-1">
              {language === "id"
                ? `Visi: ${profile?.vision ?? "Masyarakat tangguh, mandiri, inklusif, berkeadilan melalui kolaborasi."}`
                : `Vision: ${profile?.vision ?? "Resilient, independent, inclusive society through collaboration."}`}
            </p>
            <p className="text-[11px] leading-relaxed text-white/40">
              Kec. Kutaraja, Banda Aceh — Pidie Jaya, Aceh
            </p>
          </div>

          {/* Tautan cepat */}
          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-white/90">
                {group.title}
              </h2>
              <ul className="space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-xs text-white/60 transition-colors hover:text-white hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row">
          <p className="text-[11px] text-white/45">
            &copy; {new Date().getFullYear()} BUMG Taman Siswa Merduati.{" "}
            {language === "id" ? "Hak cipta dilindungi." : "All rights reserved."}
          </p>
          <p className="text-[11px] text-white/45">Aceh, Indonesia</p>
        </div>
      </div>
    </footer>
  );
}
