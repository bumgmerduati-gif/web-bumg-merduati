"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";

interface Slide {
  id: number;
  title: string;
  image_url: string;
}

export default function HomePage() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [currentBg, setCurrentBg] = useState(0);

  // Ambil gambar slideshow dari Supabase
  useEffect(() => {
    async function fetchSlides() {
      const { data } = await supabase.from("hero_slides").select("*").order("id", { ascending: false });
      if (data && data.length > 0) {
        setSlides(data);
      } else {
        // Default fallback jika belum ada foto di database
        setSlides([
          { id: 1, title: "Default 1", image_url: "https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?q=80&w=1600&auto=format&fit=crop" },
          { id: 2, title: "Default 2", image_url: "https://images.unsplash.com/photo-1509099836639-18ba1795216d?q=80&w=1600&auto=format&fit=crop" }
        ]);
      }
    }
    fetchSlides();
  }, []);

  // Efek ganti foto background otomatis tiap 5 detik
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentBg((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides]);

  return (
    <main className="min-h-screen">
      {/* HERO SECTION DENGAN SLIDESHOW DARI DATABASE */}
      <section className="relative h-[85vh] flex items-center justify-center text-white overflow-hidden bg-gray-900">
        {slides.map((slide, index) => (
          <div
            key={slide.id || index}
            className={`absolute inset-0 bg-cover bg-center transition-all duration-1000 ease-in-out ${
              index === currentBg ? "opacity-100 scale-105" : "opacity-0 scale-100"
            }`}
            style={{
              backgroundImage: `url('${slide.image_url}')`,
              transition: "opacity 1.5s ease-in-out, transform 6s ease-out",
            }}
          />
        ))}

        {/* Overlay Gelap agar Teks Tetap Jelas */}
        <div className="absolute inset-0 bg-black/50 bg-gradient-to-t from-black/80 via-black/40 to-black/30" />

        {/* Konten Hero */}
        <div className="relative z-10 max-w-4xl mx-auto text-center px-4 space-y-6">
          <span className="bg-[#1d4e89]/80 text-white text-xs font-bold px-4 py-1.5 rounded-full uppercase tracking-widest backdrop-blur-sm border border-white/20">
            Yayasan Timang Aceh
          </span>
          <h1 className="text-3xl sm:text-5xl font-black leading-tight drop-shadow-md">
            Mewujudkan Kesetaraan & Pendampingan Bagi Masyarakat
          </h1>
          <p className="text-sm sm:text-base text-gray-200 max-w-2xl mx-auto leading-relaxed drop-shadow">
            Berkomitmen memberikan perlindungan, advokasi, dan edukasi berkelanjutan untuk mewujudkan masyarakat inklusif di Aceh.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-4">
            <Link href="/program" className="bg-[#1d4e89] hover:bg-[#153a66] text-white text-xs font-bold px-6 py-3 rounded-xl transition-all shadow-lg hover:scale-105">
              Lihat Program Kami
            </Link>
            <Link href="/kontak" className="bg-white/10 hover:bg-white/20 border border-white/40 backdrop-blur-md text-white text-xs font-bold px-6 py-3 rounded-xl transition-all">
              Hubungi Kami
            </Link>
          </div>
        </div>

        {/* Navigation Dots */}
        {slides.length > 1 && (
          <div className="absolute bottom-6 z-10 flex gap-2">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentBg(index)}
                className={`h-2 rounded-full transition-all ${
                  index === currentBg ? "w-8 bg-white" : "w-2 bg-white/50"
                }`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Ringkasan Yayasan */}
      <section className="py-16 bg-white px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
            <div className="text-3xl font-black text-[#1d4e89]">10+</div>
            <h3 className="font-bold text-gray-800 text-sm">Tahun Mengabdi</h3>
            <p className="text-xs text-gray-500">Pendampingan sosial dan kemanusiaan secara konsisten di Aceh.</p>
          </div>
          <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
            <div className="text-3xl font-black text-[#1d4e89]">50+</div>
            <h3 className="font-bold text-gray-800 text-sm">Program Terlaksana</h3>
            <p className="text-xs text-gray-500">Edukasi, advokasi hak, dan aksi tanggap darurat di berbagai wilayah.</p>
          </div>
          <div className="p-6 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
            <div className="text-3xl font-black text-[#1d4e89]">1.000+</div>
            <h3 className="font-bold text-gray-800 text-sm">Penerima Manfaat</h3>
            <p className="text-xs text-gray-500">Individu dan keluarga yang mendapatkan pendampingan berkelanjutan.</p>
          </div>
        </div>
      </section>
    </main>
  );
}