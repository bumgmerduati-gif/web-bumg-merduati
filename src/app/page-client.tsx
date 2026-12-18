"use client";

import { useEffect, useState } from "react";
import HeroCard from "@/components/mockup/sections/HeroCard";
import PhotoCard from "@/components/mockup/sections/PhotoCard";
import MetricCard from "@/components/mockup/sections/MetricCard";
import ProgramCard from "@/components/mockup/sections/ProgramCard";
import PendekatanCard from "@/components/mockup/sections/PendekatanCard";
import Link from "next/link";
import {
  FaBuilding,
  FaUsers,
  FaMapMarkerAlt,
  FaPhone,
  FaEnvelope,
} from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import type { Post } from "@/types";

/**
 * Kontak kantor diambil dari tabel yang sama dengan halaman /profil-bumg
 * (public.bumg_profile, id = 1) agar informasi di homepage selalu selaras.
 */
interface BumgProfile {
  id?: number;
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

/**
 * Daftar unit usaha diambil dari tabel yang sama dengan halaman /unit-usaha
 * (public.business_units) agar informasi di homepage selalu selaras.
 */
interface BusinessUnit {
  id: number;
  code: string;
  name: string;
  status?: string | null;
}

const DOT_COLORS = [
  "bg-[#0EA5E9]",
  "bg-[#10B981]",
  "bg-[#0284C7]",
  "bg-[#8B5CF6]",
];

export function HomePageClient() {
  const [news, setNews] = useState<Post[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);

  // Data yang disamakan dengan /profil-bumg dan /unit-usaha.
  const [profile, setProfile] = useState<BumgProfile | null>(null);
  // Email kontak diambil dari tabel yang sama dengan halaman /kontak (public.company_info, id = 1)
  // agar kotak kontak di homepage selalu selaras dengan halaman kontak.
  const [contactEmail, setContactEmail] = useState<string | null>(null);
  const [units, setUnits] = useState<BusinessUnit[]>([]);

  useEffect(() => {
    let active = true;

    async function load() {
      // 1. Berita terbaru (tidak berubah)
      const newsRes = await supabase
        .from("posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(3);
      if (!active) return;
      if (newsRes.data) {
        setNews(newsRes.data as Post[]);
      }
      setNewsLoading(false);

      // 2. Kontak kantor dari bumg_profile — identik dengan /profil-bumg
      const profileRes = await supabase
        .from("bumg_profile")
        .select("id, name, address, phone, email")
        .eq("id", 1)
        .maybeSingle();
      if (!active) return;
      if (profileRes.data) {
        setProfile(profileRes.data as BumgProfile);
      }

      // 2b. Email kontak dari company_info — identik dengan halaman /kontak
      const contactRes = await supabase
        .from("company_info")
        .select("email")
        .eq("id", 1)
        .maybeSingle();
      if (!active) return;
      if (contactRes.data) {
        setContactEmail(contactRes.data.email ?? null);
      }

      // 3. Daftar unit usaha aktif dari business_units — identik dengan /unit-usaha
      const unitsRes = await supabase
        .from("business_units")
        .select("id, code, name, status")
        .eq("is_active", true)
        .order("name");
      if (!active) return;
      if (unitsRes.data) {
        setUnits(unitsRes.data as BusinessUnit[]);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const unitCount = units.length || 5;

  const address = profile?.address ?? "Jl. Hasan Saleh, Gampong Merduati, Kutaraja, Banda Aceh";
  const phone = profile?.phone ?? "0812-788-9999";
  const email = contactEmail ?? profile?.email ?? "info@bumgmerduati.com";

  return (
    <div className="overflow-x-hidden bg-[#F5F7FA]">
      {/* Baris atas: Hero (kiri) + Foto + 2 Statistik (kanan) */}
      <div className="mx-auto max-w-[1200px] px-4 grid gap-4 grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 min-w-0">
          <HeroCard />
        </div>
        <div className="lg:col-span-5 grid gap-4 grid-cols-1 sm:grid-cols-2 min-w-0">
          <div className="sm:col-span-2">
            <PhotoCard />
          </div>
          <MetricCard
            number={String(unitCount)}
            label="Unit Usaha Aktif"
            note="Perdagangan, Jasa, Peternakan, Kuliner"
            icon={<FaBuilding className="h-5 w-5" />}
          />
          <MetricCard
            number="100+"
            label="Warga Berdaya"
            note="Penerima Manfaat & Tenaga Kerja Lokal"
            icon={<FaUsers className="h-5 w-5" />}
          />
        </div>
      </div>

      {/* Baris bawah: Program (kiri) + Pendekatan & Unit Usaha (kanan) */}
      <div className="mx-auto max-w-[1200px] px-4 grid gap-4 items-stretch grid-cols-1 lg:grid-cols-12 mt-4">
        {/* Kolom kiri — Program Slideshow (lg:col-span-6) */}
        <div className="lg:col-span-6 min-w-0">
          <ProgramCard />
        </div>

        {/* Kolom kanan — 2 kartu sejajar (lg:col-span-6, internal grid) */}
        <div className="lg:col-span-6 grid gap-4 grid-cols-1 sm:grid-cols-2 h-full min-w-0">
          {/* Sub-kolom 1 — Pendekatan Kami */}
          <div className="col-span-2 sm:col-span-1 h-full flex flex-col justify-between">
            <div className="flex-1">
              <PendekatanCard />
            </div>
          </div>

          {/* Sub-kolom 2 — Unit Usaha & Program Lainnya */}
          <article className="bento-card col-span-2 flex h-full min-w-0 flex-col p-6 sm:col-span-1 md:p-7">
            <div className="flex-1">
              <h2 className="text-base font-bold leading-tight tracking-tight text-[#0A2540]">
                Unit Usaha &amp; Program Lainnya
              </h2>
              <span aria-hidden="true" className="bento-accent mt-2 mb-4" />
              {units.length > 0 ? (
                <ul className="space-y-2.5 mb-5">
                  {units.map((u, i) => (
                    <li key={u.id} className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed">
                      <span
                        aria-hidden="true"
                        className={`mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full ${DOT_COLORS[i % DOT_COLORS.length]}`}
                      />
                      <div className="leading-relaxed">
                        <div className="font-semibold text-[#0A2540]">{u.name}</div>
                        {u.code && (
                          <p className="text-xs font-bold text-[#0284C7] mt-0.5">
                            {u.code}
                          </p>
                        )}
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${u.status === "Nonaktif" ? "bg-slate-100 text-slate-600" : "bg-[#0284C7]/15 text-[#0284C7]"}`}
                        >
                          {u.status || "Aktif"}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="space-y-2.5 mb-5">
                  <li className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#0EA5E9]"
                    />
                    Kemitraan Pangan &amp; Sembako Desa
                  </li>
                  <li className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#0EA5E9]"
                    />
                    Sentra Usaha Jasa &amp; Logistik Mandiri
                  </li>
                  <li className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#10B981]"
                    />
                    Pengelolaan Air Bersih Gampong
                  </li>
                  <li className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#10B981]"
                    />
                    Unit Kerajinan &amp; Olahan Lokal
                  </li>
                </ul>
              )}
              <Link
                href="/unit-usaha"
                className="group/cta inline-flex items-center gap-1.5 rounded-lg border border-[#0284C7]/30 bg-[#0284C7]/5 px-5 py-2.5 text-xs font-semibold text-[#0284C7] hover:bg-[#0284C7] hover:text-white active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
                replace
                passHref
              >
                Lihat Semua Unit Usaha{" "}
                <span className="h-3 w-3 transition-transform duration-200 group-hover/cta:translate-x-0.5">
                  →
                </span>
              </Link>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] mb-3">
                Kontak Kantor
              </h3>
              <dl className="space-y-2 text-sm text-slate-600">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#E6F2FB] text-[#0284C7]">
                    <FaMapMarkerAlt className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="leading-relaxed">{address}</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#E6F2FB] text-[#0284C7]">
                    <FaPhone className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="leading-relaxed">{phone}</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#E6F2FB] text-[#0284C7]">
                    <FaEnvelope className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <div className="leading-relaxed">
                    <a href={`mailto:${email}`} className="text-[#0284C7] hover:underline">
                      {email}
                    </a>
                  </div>
                </div>
              </dl>
            </div>
          </article>
        </div>
      </div>

      {/* Baris Berita Terbaru (3 kolom) */}
      <div className="mx-auto max-w-[1200px] px-4 grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 mt-4">
        {newsLoading ? (
          <>
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-[16px] border border-slate-200 bg-white shadow-sm h-full flex flex-col overflow-hidden animate-pulse"
              >
                <div className="h-40 bg-slate-200" />
                <div className="p-4 flex-1 flex flex-col">
                  <div className="h-4 w-20 bg-slate-200 rounded-full mb-3" />
                  <div className="h-3.5 bg-slate-200 rounded mb-2" />
                  <div className="h-3 bg-slate-200 rounded w-3/4" />
                </div>
              </div>
            ))}
          </>
        ) : news.length === 0 ? (
          <div className="col-span-full rounded-[16px] border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada berita yang dipublikasikan.
          </div>
        ) : (
          news.map((post) => (
            <Link
              key={post.id}
              href={`/berita/${post.id}`}
              className="block min-w-0"
              replace
              passHref
            >
              <article className="bento-card group flex h-full min-w-0 flex-col overflow-hidden">
                <div className="relative h-40 overflow-hidden bg-[#E6F2FB]">
                  {post.image_url ? (
                    <img
                      src={post.image_url}
                      alt={post.title}
                      className="h-full w-full object-cover bento-photo transition-transform duration-700 ease-out group-hover:scale-105"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-[#0284C7]/10 to-[#0A2540]/10 flex items-center justify-center text-[#0284C7] text-4xl font-bold">
                      {post.title.charAt(0)}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/35 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center gap-1 mb-2">
                    <span className="inline-flex items-center rounded-full bg-[#E6F2FB] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0284C7]">
                      {new Date(post.created_at).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#0A2540] leading-snug line-clamp-2 mb-2 group-hover:text-[#0284C7] transition-colors duration-200">
                    {post.title}
                  </h3>
                  {/* Bukan link aktif: kartu sudah dibungkus tautan ke detail
                      berita — tautan bersarang memicu error hydration
                      "an anchor cannot be a descendant of an anchor". */}
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0284C7] transition-colors duration-200 group-hover:text-[#0A2540] mt-auto">
                    Baca selengkapnya{" "}
                    <span className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5">
                      →
                    </span>
                  </span>
                </div>
              </article>
            </Link>
          ))
        )}
      </div>
      {/* Tautan ke halaman semua berita */}
      <div className="mx-auto max-w-[1200px] px-4 mt-3 pb-8 text-right">
        <Link
          href="/berita"
          className="group inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] hover:text-[#0A2540] underline underline-offset-4 transition-colors duration-200"
        >
          Lihat Semua Berita{" "}
          <span className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5">
            →
          </span>
        </Link>
      </div>
    </div>
  );
}