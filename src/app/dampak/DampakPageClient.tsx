"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";

interface StatsData {
  total_desa: number;
  desa_aktif: number;
  total_kelompok: number;
  penerima_manfaat: number;
}

export default function DampakPage() {
  const { language } = useLanguage();
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchStats() {
    setLoading(true);
    const { data, error } = await supabase
      .from("stats")
      .select("*")
      .limit(1)
      .single();

    if (error) {
      console.error("Gagal mengambil statistik:", error);
    } else if (data) {
      setStats({
        total_desa: data.total_desa || 0,
        desa_aktif: data.desa_aktif || 0,
        total_kelompok: data.total_kelompok || 0,
        penerima_manfaat: data.penerima_manfaat || 0,
      });
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchStats();
    const channel = supabase
      .channel("stats_dampak_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "stats" }, fetchStats)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-gray-200 h-24 rounded-2xl animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8">
        {language === "id" ? "Dampak Kami" : "Our Impact"}
      </h1>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="bg-[#E6F2FB] rounded-2xl p-6 text-center shadow-sm border border-[#E6F2FB]">
            <div className="text-3xl font-black text-[#026FA8]">{stats.total_desa}</div>
            <div className="text-sm text-gray-600 mt-1">{language === "id" ? "Total Jurong" : "Total Jurong"}</div>
          </div>
          <div className="bg-[#E6F2FB] rounded-2xl p-6 text-center shadow-sm border border-[#E6F2FB]">
            <div className="text-3xl font-black text-[#026FA8]">{stats.desa_aktif}</div>
            <div className="text-sm text-gray-600 mt-1">{language === "id" ? "Jurong Aktif" : "Active Jurong"}</div>
          </div>
          <div className="bg-[#E6F2FB] rounded-2xl p-6 text-center shadow-sm border border-[#E6F2FB]">
            <div className="text-3xl font-black text-[#026FA8]">{stats.total_kelompok}</div>
            <div className="text-sm text-gray-600 mt-1">{language === "id" ? "Total Kelompok" : "Total Groups"}</div>
          </div>
          <div className="bg-yellow-50 rounded-2xl p-6 text-center shadow-sm border border-yellow-100">
            <div className="text-3xl font-black text-[#026FA8]">{stats.penerima_manfaat}</div>
            <div className="text-sm text-gray-600 mt-1">{language === "id" ? "Penerima Manfaat" : "Beneficiaries"}</div>
          </div>
        </div>
      )}
    </section>
  );
}