"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { Program } from "@/types";
import { FaArrowRight } from "react-icons/fa";
import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";

export default function ProgramsSection() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchPrograms() {
    setLoading(true);
    setError(null);
    const response = await supabase
      .from("programs")
      .select("*")
      .eq("is_active", true)
      .order("title", { ascending: true });

    if (response.error) {
      console.error("Supabase error fetching programs:", {
        message: response.error.message,
        details: response.error.details,
        hint: response.error.hint,
        code: response.error.code,
      });

      // Fallback untuk tabel lama yang belum memiliki kolom is_active.
      const fallback = await supabase
        .from("programs")
        .select("*")
        .order("title", { ascending: true });

      if (fallback.error) {
        console.error("Fallback program juga gagal:", {
          message: fallback.error.message,
          details: fallback.error.details,
          hint: fallback.error.hint,
          code: fallback.error.code,
        });
        setError("Gagal memuat program.");
        setPrograms([]);
      } else {
        setPrograms(fallback.data || []);
      }
    } else {
      setPrograms(response.data || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchPrograms();

    const channel = supabase
      .channel("programs_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "programs" }, fetchPrograms)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <section className="py-20 px-4 max-w-6xl mx-auto bg-gray-50/50">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-200 rounded-2xl h-72 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="py-20 px-4 max-w-6xl mx-auto text-center bg-gray-50/50">
        <p className="text-red-500">{error}</p>
      </section>
    );
  }

  if (programs.length === 0) {
    return (
      <section className="py-20 px-4 max-w-6xl mx-auto text-center bg-gradient-to-br from-indigo-50/40 via-white to-purple-50/30">
        <div className="flex items-center gap-3 mb-4 justify-center">
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">Program</span>
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-[#1d4e89]">Program Kami</h2>
        <p className="text-gray-500 mt-4">Belum ada program yang tersedia.</p>
      </section>
    );
  }

  return (
    <section className="py-20 px-4 max-w-6xl mx-auto bg-gradient-to-br from-indigo-50/40 via-white to-purple-50/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
        <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">Program Unggulan</span>
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-[#1d4e89] mb-12">Program Kami</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {programs.map((program) => (
          <Link
            key={program.id}
            href={`/program/${program.id}`}
            className="group bg-white/90 backdrop-blur-sm rounded-2xl shadow-sm hover:shadow-md overflow-hidden transition-all duration-500 hover:-translate-y-3 border border-gray-100"
          >
            <div className="relative overflow-hidden h-52">
              {program.image_url ? (
                <img
                  src={program.image_url}
                  alt={program.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1d4e89]/10 to-[#153a66]/10 flex items-center justify-center text-[#1d4e89] text-4xl font-black">
                  {program.title.charAt(0)}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <span className="absolute bottom-4 left-4 text-xs font-bold text-white bg-[#1d4e89]/80 backdrop-blur-sm px-3 py-1.5 rounded-full">
                <TranslatedText text={program.category} />
              </span>
              {/* Kredit Gambar di Sisi Kiri */}
              {program.credit && (
                <div className="absolute bottom-4 right-4">
                  <span className="text-[10px] text-white/80 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                    📷 {program.credit}
                  </span>
                </div>
              )}
            </div>
            <div className="p-5">
              <h3 className="text-lg font-bold text-gray-800 group-hover:text-[#1d4e89] transition-colors line-clamp-1">
                <TranslatedText text={program.title} />
              </h3>
              <p className="text-sm text-gray-500 mt-2 line-clamp-2"><TranslatedText text={program.description} /></p>
              <div className="flex items-center gap-1 mt-4 text-[#1d4e89] font-medium text-sm group-hover:gap-2 transition-all duration-300">
                <span>Selengkapnya</span>
                <FaArrowRight className="text-xs transition-transform duration-300 group-hover:translate-x-1" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}