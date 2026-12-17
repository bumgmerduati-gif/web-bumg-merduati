"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { supabase } from "@/lib/supabaseClient";
import type { InterventionArea } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

interface WorkAreaHighlight {
  id: number;
  icon: string;
  title_id: string;
  title_en: string;
  description_id: string;
  description_en: string;
  display_order: number;
  is_active: boolean;
}

// Shared InterventionMap component (SSR-safe)
const InterventionMap = dynamic(() => import("@/components/InterventionMap"), {
  ssr: false,
  loading: () => (
    <div className="h-96 w-full bg-gray-200 animate-pulse rounded-3xl" />
  ),
});

export default function WilayahKerjaPage() {
  const { language } = useLanguage();
  const [highlights, setHighlights] = useState<WorkAreaHighlight[]>([]);
  const [areas, setAreas] = useState<InterventionArea[]>([]);
  const [loadingMap, setLoadingMap] = useState(true);

  const titleLang = (item: WorkAreaHighlight) => language === "id" ? item.title_id : item.title_en;
  const descLang = (item: WorkAreaHighlight) => language === "id" ? item.description_id : item.description_en;

  const fetchHighlights = async () => {
    const { data, error } = await supabase
      .from("work_area_highlights")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    if (error) {
      console.error("Gagal mengambil highlight wilayah kerja:", error);
      setHighlights([]);
      return;
    }
    if (data) setHighlights(data);
  };

  const fetchAreas = async () => {
    setLoadingMap(true);
    try {
      const { data, error } = await supabase
        .from("intervention_areas")
        .select("*")
        .order("kabupaten", { ascending: true });
      if (!error && data) {
        setAreas(data as InterventionArea[]);
      }
    } catch (err) {
      console.error("Error fetching intervention areas:", err);
    } finally {
      setLoadingMap(false);
    }
  };

  useEffect(() => {
    fetchHighlights();
    fetchAreas();

    const highlightsChannel = supabase
      .channel("wilayah_kerja_highlights_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "work_area_highlights" }, fetchHighlights)
      .subscribe();
    const areasChannel = supabase
      .channel("wilayah_kerja_intervention_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "intervention_areas" }, fetchAreas)
      .subscribe();
    return () => {
      supabase.removeChannel(highlightsChannel);
      supabase.removeChannel(areasChannel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-white">
      {/* Header Section */}
      <section className="py-12 px-4 max-w-6xl mx-auto border-b border-gray-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-1 bg-[#026FA8]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#026FA8] uppercase tracking-wider">
            {language === "id" ? "Lokasi Kerja" : "Work Location"}
          </span>
        </div>
        <h1 className="text-4xl font-bold text-[#026FA8] mb-4">
          {language === "id" ? "Wilayah Kerja Kami" : "Our Work Areas"}
        </h1>
        <p className="text-gray-600 max-w-2xl leading-relaxed">
          {language === "id"
            ? "BUMG Taman Siswa Merduati bekerja di 5 Jurong. Sebaran wilayah intervensi BUMG Taman Siswa merduati dapat dilihat pada peta interaktif di bawah ini."
            : "BUMG Taman Siswa Merduati works in 5 Jurong. The distribution of BUMG Taman Siswa Merduati intervention areas can be seen on the interactive map below."}
        </p>
      </section>

      {/* Map Section - Single Map */}
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="bg-gradient-to-br from-emerald-50/40 via-white to-teal-50/30 rounded-3xl p-6 border border-gray-100 shadow-sm">
          <InterventionMap />
        </div>
      </section>

      {/* Intervention Statistics Cards */}
      <section className="py-8 px-4 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#E6F2FB] rounded-xl p-6 border border-[#E6F2FB]">
            <p className="text-[#026FA8] text-sm font-bold">
              {language === "id" ? "Total Lokasi" : "Total Locations"}
            </p>
            <p className="text-3xl font-bold text-[#026FA8] mt-2">{areas.length}</p>
          </div>
          <div className="bg-[#E6F2FB] rounded-xl p-6 border border-[#E6F2FB]">
            <p className="text-[#026FA8] text-sm font-bold">
              {language === "id" ? "Total Penerima" : "Total Beneficiaries"}
            </p>
            <p className="text-3xl font-bold text-[#026FA8] mt-2">
              {areas.reduce((sum, a) => sum + a.beneficiaries_count, 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-[#E6F2FB] rounded-xl p-6 border border-[#E6F2FB]">
            <p className="text-[#026FA8] text-sm font-bold">
              Jurong
            </p>
            <p className="text-3xl font-bold text-[#026FA8] mt-2">
              {new Set(areas.map((a) => a.desa)).size}
            </p>
          </div>
          <div className="bg-[#E6F2FB] rounded-xl p-6 border border-[#E6F2FB]">
            <p className="text-[#026FA8] text-sm font-bold">
              {language === "id" ? "Program" : "Programs"}
            </p>
            <p className="text-3xl font-bold text-[#026FA8] mt-2">
              {new Set(areas.map((a) => a.program_type)).size}
            </p>
          </div>
        </div>
      </section>

      {/* Info Section - Highlight Cards from DB */}
      <section className="py-12 px-4 max-w-6xl mx-auto bg-[#E6F2FB]/30 rounded-3xl">
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-[#026FA8]">
            {language === "id" ? "Informasi Wilayah Kerja" : "Work Area Information"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {highlights.length > 0
              ? highlights.map((item) => (
                  <div key={item.id} className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
                    <div className="text-3xl mb-3">{item.icon || "🗺️"}</div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">{titleLang(item)}</h3>
                    <p
                      className="text-sm text-gray-600"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(descLang(item)) }}
                    />
                  </div>
                ))
              : (
                <p className="col-span-full text-sm text-gray-500 py-8 text-center">
                  {language === "id"
                    ? "Belum ada highlight wilayah kerja. Tambahkan lewat panel admin."
                    : "No work area highlights yet. Add them from the admin panel."}
                </p>
              )}
          </div>
        </div>
      </section>
    </div>
  );
}
