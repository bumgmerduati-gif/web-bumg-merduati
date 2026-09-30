"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import type { Slide } from "@/types";

const fallbackSlides: Slide[] = [
  {
    id: -1,
    image_url: "/hero1.jpg",
    title: "Seuramoe Timang",
    subtitle: "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi",
    description: "Kami percaya bahwa keberlanjutan hanya dapat terwujud ketika masyarakat menjadi pelaku utama dalam setiap proses pembangunan.",
    button_text: "Tentang Kami",
    button_link: "/about",
    text_color: "#ffffff",
    text_size: "md",
    text_alignment: "center",
  },
  {
    id: -2,
    image_url: "/hero2.jpg",
    title: "Seuramoe Timang",
    subtitle: "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi",
    description: "Kami percaya bahwa keberlanjutan hanya dapat terwujud ketika masyarakat menjadi pelaku utama dalam setiap proses pembangunan.",
    button_text: "Tentang Kami",
    button_link: "/about",
    text_color: "#ffffff",
    text_size: "md",
    text_alignment: "center",
  },
  {
    id: -3,
    image_url: "/hero3.jpg",
    title: "Seuramoe Timang",
    subtitle: "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi",
    description: "Kami percaya bahwa keberlanjutan hanya dapat terwujud ketika masyarakat menjadi pelaku utama dalam setiap proses pembangunan.",
    button_text: "Tentang Kami",
    button_link: "/about",
    text_color: "#ffffff",
    text_size: "md",
    text_alignment: "center",
  },
];

export default function HeroSection() {
  const { language } = useLanguage();
  const [slides, setSlides] = useState<Slide[]>([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loading, setLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);

  async function fetchSlides() {
    setLoading(true);
    const { data, error } = await supabase
      .from("hero_slides")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      console.error("Gagal mengambil slides:", error);
      setSlides(fallbackSlides);
    } else if (data && data.length > 0) {
      const validSlides = data.filter(
        (slide) =>
          slide.is_active !== false &&
          typeof slide.image_url === "string" &&
          slide.image_url.trim() !== ""
      );
      setSlides(validSlides.length > 0 ? validSlides : fallbackSlides);
    } else {
      setSlides(fallbackSlides);
    }
    setLoading(false);
  }

  useEffect(() => {
    setImageFailed(false);
  }, [currentSlide]);

  useEffect(() => {
    setCurrentSlide((previous) => Math.min(previous, Math.max(slides.length - 1, 0)));
  }, [slides.length]);

  useEffect(() => {
    fetchSlides();
    const channel = supabase
      .channel("hero_slides_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "hero_slides" }, fetchSlides)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (slides.length === 0) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [slides]);

  if (loading || slides.length === 0) {
    return <div className="h-screen bg-gray-100 animate-pulse" />;
  }

  const slide = slides[currentSlide];
  const title = slide.title || "Seuramoe Timang";
  const subtitle = slide.subtitle || "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi";
  const description = slide.description || "";
  const buttonText = slide.button_text || (language === "id" ? "Tentang Kami" : "About Us");
  const buttonLink = slide.button_link || "/about";
  const textColor = slide.text_color || "#ffffff";
  const textSize = slide.text_size || "md";
  const textAlignment = slide.text_alignment || "center";

  const sizeClasses = {
    sm: "text-2xl md:text-4xl lg:text-5xl",
    md: "text-3xl md:text-5xl lg:text-6xl",
    lg: "text-4xl md:text-6xl lg:text-7xl",
  };

  const titleSize = sizeClasses[textSize as keyof typeof sizeClasses] || sizeClasses.md;

  return (
    <section className="relative w-full h-screen overflow-hidden">
      <div className="absolute inset-0 bg-gray-900">
        {imageFailed ? (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1a2940] to-[#2a5fa8] text-6xl font-black text-white/80">
            {title.charAt(0)}
          </div>
        ) : (
          <img
            key={slide.id}
            src={slide.image_url}
            alt={title}
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover animate-hero-image"
            onError={() => setImageFailed(true)}
          />
        )}
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/25 to-black/50 flex items-center justify-center">
        <div
          className="text-center px-4 max-w-4xl animate-fade-in-up"
          style={{ color: textColor, textAlign: textAlignment as any }}
        >
          <span className="inline-block text-sm font-bold tracking-[0.2em] uppercase bg-white/15 backdrop-blur-sm px-4 py-1.5 rounded-full mb-4 border border-white/10">
            {title}
          </span>
          <h1 className={`${titleSize} font-black tracking-tight leading-tight drop-shadow-lg`}>
            {title}
          </h1>
          {subtitle && (
            <p className={`text-base md:text-xl font-light opacity-90 max-w-2xl mx-auto mt-4 leading-relaxed ${textSize === 'sm' ? 'text-sm md:text-base' : textSize === 'lg' ? 'text-lg md:text-2xl' : ''}`}>
              {subtitle}
            </p>
          )}
          {description && (
            <p className="text-sm md:text-base font-light opacity-80 max-w-2xl mx-auto mt-2 leading-relaxed">
              {description}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-4 mt-8">
            <Link
              href={buttonLink}
              className="px-8 py-3 bg-white text-[#1d4e89] font-bold rounded-full shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:scale-105"
            >
              {buttonText}
            </Link>
            {buttonLink !== "/about" && (
              <Link
                href="/program"
                className="px-8 py-3 bg-transparent border-2 border-white text-white font-bold rounded-full hover:bg-white hover:text-[#1d4e89] transition-all duration-300 hover:-translate-y-1 hover:scale-105"
              >
                {language === "id" ? "Program Kami" : "Our Programs"}
              </Link>
            )}
          </div>
        </div>
      </div>

      {slide.credit && (
        <div className="absolute bottom-20 left-4 md:left-8 z-10">
          <div className="bg-black/50 backdrop-blur-sm text-white text-[10px] md:text-xs px-3 py-1.5 rounded-full border border-white/10">
            📷 {slide.credit}
          </div>
        </div>
      )}

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 z-10">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
              index === currentSlide ? "bg-white w-8" : "bg-white/40 hover:bg-white/70"
            }`}
          />
        ))}
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-8 right-4 z-10 rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
          {currentSlide + 1} / {slides.length}
        </div>
      )}

      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Slide sebelumnya"
            onClick={() => setCurrentSlide((previous) => (previous - 1 + slides.length) % slides.length)}
            className="absolute left-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/30 px-4 py-3 text-xl text-white backdrop-blur-sm transition hover:bg-black/50"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Slide berikutnya"
            onClick={() => setCurrentSlide((previous) => (previous + 1) % slides.length)}
            className="absolute right-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/30 px-4 py-3 text-xl text-white backdrop-blur-sm transition hover:bg-black/50"
          >
            ›
          </button>
        </>
      )}
    </section>
  );
}