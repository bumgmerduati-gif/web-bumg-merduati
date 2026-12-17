"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { TranslatedText } from "@/components/TranslatedText";

interface ReportItem {
  id: number;
  title: string;
  year: string;
  file_url: string;
}

export default function LaporanTahunanPage() {
  const { language } = useLanguage();
  const [items, setItems] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("reports")
      .select("*")
      .eq("category", "laporan_tahunan")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setItems(data);
        setLoading(false);
      });
  }, []);

  return (
    <section className="py-12 px-4 max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8 text-[#026FA8]">
        {language === "id" ? "Laporan Tahunan" : "Annual Reports"}
      </h1>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-200 h-20 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-center text-gray-500">
          {language === "id" ? "Belum ada laporan tahunan." : "No annual reports yet."}
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <a
              key={item.id}
              href={item.file_url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-4 bg-white rounded-xl shadow-sm border border-gray-100 p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">📕</span>
                <div>
                  <h2 className="font-bold text-gray-800"><TranslatedText text={item.title} /></h2>
                  <p className="text-xs text-gray-500">{language === "id" ? "Tahun" : "Year"} {item.year}</p>
                </div>
              </div>
              <span className="text-[#026FA8] text-sm font-bold whitespace-nowrap">
                {language === "id" ? "Unduh PDF" : "Download PDF"} →
              </span>
            </a>
          ))}
        </div>
      )}
    </section>
  );
}