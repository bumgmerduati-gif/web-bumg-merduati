"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaArrowRight } from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import type { Program } from "@/types";

const FALLBACK_PROGRAMS: Program[] = [
  {
    id: -1,
    title: "Program Penggemukan Sapi & Ternak",
    category: "Peternakan",
    description: "Program Penggemukan Sapi & Ternak bertujuan untuk mengembangkan usaha peternakan lokal di Gampong Merduati melalui sistem bagi hasil yang adil dan transparan. Warga peternak menerima ternak untuk dipelihara dengan pakan mandiri dari agribisnis lokal, sementara BUMG menyediakan bimbingan kesehatan ternak, manajemen kandang, dan dukungan pemasaran. Keuntungan dari penjualan dibagi secara proporsional, sehingga peternak dapat memulai usaha tanpa beban modal awal yang besar dan warga terlibat langsung dalam rantai nilai peternakan berkelanjutan.",
    image_url: "https://images.unsplash.com/photo-1583382731391-0a46809b76e3?q=80&w=1200&auto=format&fit=crop",
    is_active: true,
  },
];

export default function ProgramCard() {
  const [programs, setPrograms] = useState<Program[]>(FALLBACK_PROGRAMS);
  const [current, setCurrent] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase
      .from("programs")
      .select("*")
      .eq("is_active", true)
      .order("title", { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) {
          const valid = (data as Program[]).filter((p) => Boolean(p.image_url));
          if (valid.length > 0) setPrograms(valid);
          else setPrograms(FALLBACK_PROGRAMS);
        } else {
          setPrograms(FALLBACK_PROGRAMS);
        }
        setLoaded(true);
      });
  }, []);

  useEffect(() => {
    if (programs.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % programs.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [programs.length]);

  const program = programs[current];

  // Tanpa h-full: tinggi kartu = tinggi kontennya sendiri, tidak ikut
  // melar mengikuti tinggi kolom "Pendekatan Kami" di sebelahnya
  // (wrapper grid tetap stretch, tapi article block tinggi = konten).
  return (
    <article className="bento-card group relative min-w-0 overflow-hidden p-6 md:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-4 text-2xl opacity-15 transition-opacity duration-300 group-hover:opacity-25"
      >
        🐮
      </div>
      {/* Rasio 16:9 + object-cover: foto selalu mengisi bingkai tanpa area
          abu-abu di samping, tidak terpotong kasar, dan tinggi kartu tetap
          stabil saat slideshow berganti. Latar hanya terlihat saat gambar
          masih dimuat (warna senada palet, bukan abu-abu netral). */}
      <div className="relative mb-3 aspect-[16/9] overflow-hidden rounded-xl bg-[#E6F2FB] ring-1 ring-slate-900/5">
        <img
          key={program.id}
          src={program.image_url}
          alt={program.title}
          className="h-full w-full object-cover object-center animate-hero-image bento-photo"
          loading="lazy"
          decoding="async"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
        <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/85 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#0A2540] backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-[#0284C7]" />
          {program.category}
        </span>
      </div>
      <h2 className="text-lg font-bold leading-tight tracking-tight text-[#0A2540] line-clamp-2">
        {program.title}
      </h2>
      <span aria-hidden="true" className="bento-accent mt-2 mb-3" />
      <p className="text-sm text-slate-600 leading-relaxed mb-2 line-clamp-3">
        {program.description}
      </p>
      {/* Tombol dulu invisible (putih di kartu putih) → ruang kosong 70px
          di bawah narasi tanpa isi. Sekarang warnanya mengikuti palet kartu
          dan ukurannya dipadatkan. */}
      <div className="mt-2 pt-3 border-t border-slate-100">
        <Link
          href={`/program/${program.id}`}
          className="group/cta inline-flex items-center gap-1.5 rounded-lg border border-[#0284C7]/30 text-[#0284C7] bg-[#0284C7]/5 px-4 py-1.5 text-[11px] font-semibold hover:bg-[#0284C7] hover:text-white active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
          replace
          passHref
        >
          Lihat Detail Program{" "}
          <span className="h-3 w-3 transition-transform duration-200 group-hover/cta:translate-x-0.5">
            →
          </span>
        </Link>
      </div>
      {programs.length > 1 && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            onClick={() =>
              setCurrent((prev) => (prev - 1 + programs.length) % programs.length)
            }
            className="p-2 rounded-lg text-slate-500 transition-colors duration-200 hover:bg-[#E6F2FB] hover:text-[#0284C7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            aria-label="Program sebelumnya"
          >
            <FaArrowRight className="h-3.5 w-3.5 rotate-180" />
          </button>
          <div className="flex gap-1.5">
            {programs.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${i === current ? "w-5 bg-[#0284C7]" : "w-1.5 bg-slate-300 hover:bg-slate-400"}`}
                aria-label={`Program ${i + 1}`}
                aria-current={i === current}
              />
            ))}
          </div>
          <button
            onClick={() => setCurrent((prev) => (prev + 1) % programs.length)}
            className="p-2 rounded-lg text-slate-500 transition-colors duration-200 hover:bg-[#E6F2FB] hover:text-[#0284C7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            aria-label="Program berikutnya"
          >
            <FaArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </article>
  );
}