"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaArrowLeft, FaArrowRight } from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import type { Slide } from "@/types";

const FALLBACK_SLIDES: Slide[] = [
  {
    id: -1,
    image_url: "/home/hero.jpg",
    title: "BUMG Taman Siswa Merduati",
    subtitle: "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi",
    description: "",
    button_text: "Tentang Kami",
    button_link: "/tentang/",
    text_color: "#ffffff",
    text_size: "md",
    text_alignment: "left",
  },
  {
    id: -2,
    image_url: "/recovery-media/1788266965163_proses.jpeg",
    title: "BUMG Taman Siswa Merduati",
    subtitle: "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi",
    description: "",
    button_text: "Tentang Kami",
    button_link: "/tentang/",
    text_color: "#ffffff",
    text_size: "md",
    text_alignment: "left",
  },
];

const SLIDE_INTERVAL_MS = 6000;

export default function HeroCard() {
  const [slides, setSlides] = useState<Slide[]>(FALLBACK_SLIDES);
  const [current, setCurrent] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase
      .from("hero_slides")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) {
          const active = (data as Slide[]).filter(
            (s) => s.is_active !== false && s.image_url
          );
          if (active.length > 0) setSlides(active);
        }
        setLoaded(true);
      });
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [slides.length]);

  const slide = slides[current];
  const goto = (index: number) => setCurrent(index);
  const step = (delta: number) =>
    setCurrent((prev) => (prev + delta + slides.length) % slides.length);

  return (
    <article
      className="col-span-7 min-w-0 rounded-[16px] border border-white/10 bg-[#0A2540] p-6 relative overflow-hidden shadow-[0_30px_60px_-35px_rgba(10,37,64,0.9)] transition-transform duration-300 ease-out hover:-translate-y-0.5 md:p-8"
    >
      <div className="absolute inset-0">
        {/* key + animate-hero-image: pergantian slide fade-in halus;
            eager + fetchPriority karena ini elemen LCP halaman.
            bento-hero-photo: saturate/contrast khusus hero agar foto tidak
            kusam di balik overlay navy. */}
        <img
          key={slide.image_url}
          src={slide.image_url}
          alt=""
          className="h-full w-full object-cover opacity-60 animate-hero-image bento-hero-photo"
          loading="eager"
          fetchPriority="high"
          decoding="async"
        />
        {/* Gradient dua lapis: kiri→kanan untuk keterbacaan judul,
            ditambah scrim bawah agar teks & CTA tetap kontras di foto terang. */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A2540]/95 via-[#0D3B66]/78 to-[#0A2540]/45" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0A2540] via-[#0A2540]/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#10B981] opacity-80" />
      </div>
      <div className="absolute bottom-0 right-0 w-24 h-24 bg-[#0EA5E9]/10 rounded-bl-[16px] blur-3xl pointer-events-none" />
      <div className="relative z-10">
        {slides.length > 1 && (
          <>
            {/* Kendali: titik slide di kiri, tombol prev/next di kanan */}
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goto(i)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${i === current ? "w-5 bg-[#0EA5E9]" : "w-1.5 bg-white/30 hover:bg-white/60"}`}
                    aria-label={`Slide ${i + 1}`}
                    aria-current={i === current}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => step(-1)}
                  aria-label="Slide sebelumnya"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white/80 transition-all duration-200 hover:border-white/50 hover:bg-white/20 hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <FaArrowLeft className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  onClick={() => step(1)}
                  aria-label="Slide berikutnya"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white/80 transition-all duration-200 hover:border-white/50 hover:bg-white/20 hover:text-white active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <FaArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
            {/* Indikator progres dihapus, carousel tetap berjalan otomatis */}
          </>
        )}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white/90 backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#7DD3FC]" />
          BADAN USAHA MILIK GAMPONG (BUMG) MERDUATI • ACEH
        </span>
        <h1 className="mt-4 text-[26px] font-black leading-[1.12] tracking-[-0.02em] text-balance text-white drop-shadow-[0_2px_14px_rgba(2,132,199,0.35)] md:text-[36px]">
          Membangun Ekonomi Mandiri Gampong Merduati
        </h1>
        <p className="mt-4 max-w-[480px] text-[13.5px] leading-relaxed text-white/85 md:text-[15px]">
          Menggerakkan potensi lokal melalui unit usaha produktif, peternakan,
          agribisnis, jasa, dan pemberdayaan ekonomi warga secara mandiri.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/unit-usaha"
            className="group inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_12px_24px_-14px_rgba(2,132,199,0.9)] hover:bg-[#0EA5E9] active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            replace
            passHref
          >
            Jelajahi Unit Usaha{" "}
            <span className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5">
              →
            </span>
          </Link>
          <Link
            href="/program"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/50 text-white bg-white/5 px-5 py-2.5 text-xs font-semibold backdrop-blur-sm hover:border-white hover:bg-white/15 active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            replace
            passHref
          >
            Pelajari Program
          </Link>
        </div>
      </div>
    </article>
  );
}