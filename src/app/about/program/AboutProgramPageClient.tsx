"use client";

import React, { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import Link from "next/link";

interface Program {
  id: number;
  title: string;
  category: string;
  description: string;
  image_url: string;
  status?: string;
}

function ProgramContent() {
  const { language } = useLanguage();
  const searchParams = useSearchParams();
  const kategori = searchParams.get("kategori") || "semua";
  const status = searchParams.get("status") || "";

  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [filteredPrograms, setFilteredPrograms] = useState<Program[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>(kategori);

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const hiddenCategory = (category: string) =>
    slugify(category) === "program-penguatan-masyarakat" ||
    slugify(category) === "penguatan-masyarakat";

  const categories = Array.from(
    new Map(
      programs
        .filter((program) => program.category && !hiddenCategory(program.category))
        .map((program) => [slugify(program.category), { id: slugify(program.category), label: program.category }])
    ).values()
  );

  async function fetchPrograms() {
    setLoading(true);
    const response = await supabase
      .from("programs")
      .select("*")
      .eq("is_active", true)
      .order("title", { ascending: true });

    if (response.error) {
      console.error("Gagal mengambil program:", {
        message: response.error.message,
        details: response.error.details,
        hint: response.error.hint,
        code: response.error.code,
      });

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
      } else {
        setPrograms(fallback.data || []);
      }
    } else if (response.data) {
      setPrograms(response.data);
    }

    setLoading(false);
  }

  const applyFilters = (data: Program[], filterKategori: string, filterStatus: string) => {
    let filtered = data;

    if (filterKategori && filterKategori !== "semua") {
      filtered = filtered.filter((p) => slugify(p.category) === filterKategori);
    }

    if (filterStatus === "berjalan") {
      // Asumsikan ada kolom status atau filter manual
      filtered = filtered.filter((p) => p.status === "berjalan" || !p.status);
    } else if (filterStatus === "selesai") {
      filtered = filtered.filter((p) => p.status === "selesai");
    }

    setFilteredPrograms(filtered);
    setActiveFilter(filterKategori || "");
  };

  useEffect(() => {
    fetchPrograms();

    const channel = supabase
      .channel("programs_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "programs" }, fetchPrograms)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    applyFilters(programs, kategori, status);
  }, [kategori, status, programs]);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-200 h-64 rounded-2xl animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8">
        {language === "id" ? "Program Kami" : "Our Programs"}
      </h1>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 justify-center mb-8">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => {
              const url = new URL(window.location.href);
              if (cat.id) {
                url.searchParams.set("kategori", cat.id);
              } else {
                url.searchParams.delete("kategori");
              }
              url.searchParams.delete("status");
              window.location.href = url.toString();
            }}
            className={`px-4 py-2 text-sm font-bold rounded-lg transition-all ${
              activeFilter === cat.id
                ? "bg-[#0284C7] text-white shadow-md"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filteredPrograms.length === 0 ? (
        <p className="text-center text-gray-500">
          {language === "id" ? "Tidak ada program ditemukan." : "No programs found."}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPrograms.map((program) => (
            <Link
              key={program.id}
              href={`/program/${program.id}`}
              className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-lg transition-shadow"
            >
              {program.image_url && (
                /* Rasio 16:10 + object-contain: gambar program selalu
                   proporsional (rasio asli terjaga) dan tidak terpotong. */
                <div className="relative aspect-[16/10] overflow-hidden bg-[#F4F6F9]">
                  <img
                    src={program.image_url}
                    alt={program.title}
                    className="h-full w-full object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              )}
              <div className="p-4">
                <span className="text-xs font-bold text-[#0284C7] bg-[#E6F2FB] px-2 py-1 rounded-full">
                  {program.category}
                </span>
                <h3 className="text-lg font-bold mt-2">{program.title}</h3>
                <p className="text-sm text-gray-600 mt-1 line-clamp-3">
                  {program.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

export default function ProgramPage() {
  return (
    <Suspense
      fallback={
        <section className="py-12 px-4 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-200 h-64 rounded-2xl animate-pulse" />
            ))}
          </div>
        </section>
      }
    >
      <ProgramContent />
    </Suspense>
  );
}