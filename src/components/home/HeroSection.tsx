"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import type { Slide } from "@/types";

/**
 * Hero beranda.
 *
 * Teks utama sengaja statis (mengikuti desain): headline + subteks + dua CTA.
 * Sumber foto latar: `hero_slides` (pilihan admin). Bila belum ada slide
 * berfoto, foto Galeri dipakai sebagai cadangan sehingga foto yang sudah
 * diunggah ke Galeri bisa langsung tampil tanpa unggah ulang.
 */
const fallbackSlides: Slide[] = [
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

export default function HeroSection() {
  const { language } = useLanguage();
  const [slides, setSlides] = useState<Slide[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [paused, setPaused] = useState(false);

  async function fetchSlides() {
    const { data, error } = await supabase
      .from("hero_slides")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      console.error("Gagal mengambil slides:", error);
      setSlides(fallbackSlides);
      return;
    }

    const active = (data || []).filter((slide) => slide.is_active !== false && slide.image_url);
    if (active.length > 0) {
      setSlides(active);
      return;
    }

    // Cadangan: pakai foto Galeri (foto yang sama, tanpa unggah ulang).
    const { data: galleryData } = await supabase
      .from("gallery")
      .select("id,title,category,image_url,credit")
      .order("id", { ascending: false })
      .limit(20);

    const gallerySlides: Slide[] = (galleryData || [])
      .filter((photo) => photo.image_url)
      .map((photo, index) => ({
        id: -1000 - index,
        image_url: photo.image_url,
        title: photo.title || "Galeri BUMG",
        subtitle: photo.category || undefined,
        credit: photo.credit || undefined,
        is_active: true,
      }));

    setSlides(gallerySlides.length > 0 ? gallerySlides : fallbackSlides);
  }

  useEffect(() => {
    setImageFailed(false);
    setOverlayVisible(false);
    setPortrait(false);
  }, [currentSlide, slides[currentSlide]?.id, slides[currentSlide]?.image_url]);

  useEffect(() => {
    setCurrentSlide((previous) => Math.min(previous, Math.max(slides.length - 1, 0)));
  }, [slides.length]);

  useEffect(() => {
    fetchSlides();
    const channel = supabase
      .channel("hero_slides_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "hero_slides" }, fetchSlides)
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery" }, fetchSlides)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    // Hormati preferensi pengguna yang mengurangi animasi.
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [slides, paused]);

  const slide = slides[currentSlide] ?? fallbackSlides[0];
  // Slide tanpa foto / foto gagal dimuat → tampilkan banner placeholder lokal.
  const showPlaceholder = !slide.image_url || imageFailed;

  return (
    <section
      className="relative w-full overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-label="Sorotan utama BUMG Taman Siswa Merduati"
    >
      <div className="absolute inset-0 bg-[#0A2540]">
        {/* Banner dasar: selalu ada, sehingga hero tidak pernah kosong meski
            slide belum punya foto atau fotonya gagal dimuat. */}
        <img
          src="/home/hero.jpg"
          alt="Kegiatan warga Gampong Merduati"
          fetchPriority="high"
          decoding="async"
          className="h-full w-full object-cover"
        />

        {/* Foto terpilih menimpa banner dasar hanya setelah benar-benar
            termuat (fade-in), jadi tidak ada kedipan latar kosong. */}
        {!showPlaceholder && slide.image_url !== "/home/hero.jpg" && (
          <>
            {/* Latar blur: menjaga foto potret tetap utuh tanpa crop ekstrem. */}
            <img
              key={`bg-${slide.id}`}
              src={slide.image_url}
              alt=""
              aria-hidden="true"
              decoding="async"
              className={`absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-700 ${
                overlayVisible ? "opacity-90" : "opacity-0"
              }`}
            />
            <img
              key={slide.id}
              src={slide.image_url}
              alt="Kegiatan warga Gampong Merduati"
              decoding="async"
              className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
                portrait ? "object-contain" : "object-cover"
              } ${overlayVisible ? "opacity-100" : "opacity-0"}`}
              onLoad={(event) => {
                const el = event.currentTarget;
                setPortrait(el.naturalWidth < el.naturalHeight);
                setOverlayVisible(true);
              }}
              onError={() => setImageFailed(true)}
            />
          </>
        )}
      </div>

      <div className="absolute inset-0 bg-[linear-gradient(94deg,rgba(8,35,61,0.94)_0%,rgba(10,44,76,0.78)_38%,rgba(10,44,76,0.34)_66%,rgba(10,44,76,0.06)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,35,61,0.28)_0%,transparent_30%,transparent_72%,rgba(8,35,61,0.34)_100%)]" />

      <div className="relative mx-auto max-w-[1200px] px-5 pb-24 pt-12 sm:px-6 sm:pb-28 sm:pt-16 lg:px-8 lg:pb-32 lg:pt-20">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/90 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-[#7DD3FC]" />
          {language === "id"
            ? "Badan Usaha Milik Gampong (BUMG) Merduati"
            : "Village-Owned Enterprise (BUMG) Merduati"}
        </span>

        <h1 className="mt-5 max-w-[780px] text-[31px] font-extrabold leading-[1.08] tracking-tight text-white sm:text-4xl md:text-[48px]">
          {language === "id" ? (
            <>
              Membangun Ekonomi Mandiri{" "}
              <span className="text-[#7DD3FC]">Gampong Merduati</span>
            </>
          ) : (
            <>
              Building an Independent Economy{" "}
              <span className="text-[#7DD3FC]">for Gampong Merduati</span>
            </>
          )}
        </h1>

        <p className="mt-4 max-w-[560px] text-[14.5px] leading-relaxed text-white/85 sm:text-base">
          {language === "id"
            ? "Menggerakkan potensi desa melalui unit usaha produktif, peternakan, agribisnis, dan pemberdayaan ekonomi warga."
            : "Mobilizing village potential through productive business units, livestock, agribusiness, and community economic empowerment."}
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/unit-usaha"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0284C7] px-6 py-3 text-[13.5px] font-semibold text-white shadow-[0_10px_30px_-12px_rgba(2,132,199,0.9)] transition hover:bg-[#026FA8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {language === "id" ? "Jelajahi Unit Usaha" : "Explore Business Units"}
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m13 6 6 6-6 6" />
            </svg>
          </Link>
          <Link
            href="/program"
            className="inline-flex items-center gap-2 rounded-lg border border-white/70 px-6 py-3 text-[13.5px] font-semibold text-white transition hover:bg-white hover:text-[#0D3B66] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {language === "id" ? "Pelajari Program" : "Learn About Programs"}
          </Link>
        </div>
      </div>

    </section>
  );
}
