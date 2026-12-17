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
      <section className="border-y border-slate-200/80 bg-white/70 px-4 py-20 sm:py-24">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200/60" />
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="border-y border-slate-200/80 bg-white/70 px-4 py-16 text-center">
        <p className="text-sm text-red-600">{error}</p>
      </section>
    );
  }

  if (programs.length === 0) {
    return (
      <section id="program" className="border-y border-slate-200/80 bg-white/70 px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0284C7]">Program</p>
          <h2 className="mt-2.5 text-[28px] font-extrabold tracking-tight text-[#0A2540] sm:text-[32px]">
            Program Unggulan BUMG
          </h2>
          <p className="mt-3 text-[14.5px] text-slate-600">Belum ada program yang tersedia.</p>
        </div>
      </section>
    );
  }

  return (
    <section id="program" className="border-y border-slate-200/80 bg-white/70 px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-[620px]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0284C7]">
              Unit Usaha &amp; Program
            </p>
            <h2 className="mt-2.5 text-[28px] font-extrabold leading-tight tracking-tight text-[#0A2540] sm:text-[32px] md:text-[34px]">
              Program Unggulan BUMG
            </h2>
          </div>
          <Link
            href="/program"
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#0284C7] transition hover:text-[#0A2540]"
          >
            Lihat semua program
            <FaArrowRight className="text-xs" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((program) => (
            <Link
              key={program.id}
              href={`/program/${program.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_18px_45px_-34px_rgba(13,59,102,0.55)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_55px_-32px_rgba(13,59,102,0.5)]"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                {program.image_url ? (
                  <img
                    src={program.image_url}
                    alt={program.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0284C7]/10 to-[#0A2540]/10 text-4xl font-black text-[#0284C7]">
                    {program.title.charAt(0)}
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#0284C7] shadow-sm backdrop-blur">
                  <TranslatedText text={program.category} />
                </span>
                {program.credit && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white/85 backdrop-blur-sm">
                    📷 {program.credit}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-[16.5px] font-bold leading-snug text-[#0D3B66]">
                  <TranslatedText text={program.title} />
                </h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-slate-500 line-clamp-2">
                  <TranslatedText text={program.description} />
                </p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-[13px] font-semibold text-[#0284C7] transition group-hover:text-[#0A2540]">
                  Detail Program
                  <FaArrowRight className="text-xs transition-transform duration-300 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
