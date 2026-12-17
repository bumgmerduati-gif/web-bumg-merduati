"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";
import Link from "next/link";
import { FaArrowRight } from "react-icons/fa";

export default function ApaYangKamiLakukan() {
  const { language } = useLanguage();

  const content = {
    id: {
      title: "Apa yang Kami Lakukan?",
      description:
        "Kami bekerja bersama masyarakat desa, pemerintah, dan mitra untuk membangun ketahanan, mengelola sumber daya alam secara berkelanjutan, dan menciptakan kehidupan yang lebih baik bagi semua.",
      button: "Selengkapnya",
      link: "/program",
      newsButton: "Lihat Berita",
      newsLink: "/berita",
    },
    en: {
      title: "What We Do?",
      description:
        "We work with rural communities, government, and partners to build resilience, manage natural resources sustainably, and create better lives for all.",
      button: "Learn More",
      link: "/program",
      newsButton: "View News",
      newsLink: "/berita",
    },
  };

  const data = language === "id" ? content.id : content.en;

  return (
    <section className="py-16 sm:py-24 px-4 bg-gradient-to-br from-[#0A2540] via-[#0284C7] to-[#0284C7]">
      <div className="max-w-4xl mx-auto text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-12 h-1 bg-white/50 rounded-full"></div>
          <span className="text-xs font-bold text-white/70 uppercase tracking-wider">
            {language === "id" ? "Aksi" : "Action"}
          </span>
          <div className="w-12 h-1 bg-white/50 rounded-full"></div>
        </div>
        <h2 className="text-3xl md:text-5xl font-bold text-white mb-6">{data.title}</h2>
        <p className="text-base md:text-lg text-white/80 max-w-2xl mx-auto leading-relaxed">
          {data.description}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <Link
            href={data.link}
            className="inline-flex items-center gap-2 px-8 py-4 bg-white text-[#0284C7] font-bold rounded-full shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:scale-105 group"
          >
            {data.button}
            <FaArrowRight className="text-sm transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
          <Link
            href={data.newsLink}
            className="inline-flex items-center gap-2 px-8 py-4 border border-white/60 text-white font-bold rounded-full hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 group"
          >
            {data.newsButton}
            <FaArrowRight className="text-sm transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}