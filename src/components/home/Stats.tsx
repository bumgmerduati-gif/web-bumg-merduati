"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

interface StatsData {
  total_desa: number;
  desa_aktif: number;
  total_kelompok: number;
  penerima_manfaat: number;
}

interface Capaian {
  id: number;
  number: string;
  label: string;
  lokasi: string | null;
  tampilkan: boolean;
}

export default function Stats() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [capaianList, setCapaianList] = useState<Capaian[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchData() {
    setLoading(true);
    setError(null);
    try {
      const { data: statsData, error: statsError } = await supabase
        .from("stats")
        .select("*")
        .limit(1)
        .single();

      if (statsError) {
        console.error("Error stats:", statsError);
      } else if (statsData) {
        setStats({
          total_desa: statsData.total_desa || 0,
          desa_aktif: statsData.desa_aktif || 0,
          total_kelompok: statsData.total_kelompok || 0,
          penerima_manfaat: statsData.penerima_manfaat || 0,
        });
      }

      const { data: capaianData, error: capaianError } = await supabase
        .from("capaian_stats")
        .select("*")
        .eq("tampilkan", true)
        .order("id", { ascending: true });

      if (capaianError) {
        console.error("Error capaian:", capaianError);
        setError("Gagal memuat capaian: " + capaianError.message);
      } else {
        setCapaianList(capaianData || []);
      }
    } catch (err: any) {
      console.error("Error fetch:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("stats_capaian_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "stats" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "capaian_stats" }, fetchData)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <section className="py-20 px-4 bg-gray-50/50">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-gray-200 h-32 rounded-2xl animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-20 px-4 bg-gradient-to-br from-blue-50/60 via-white to-indigo-50/40">
      <div className="max-w-6xl mx-auto">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm mb-6">
            Error: {error}
          </div>
        )}

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-16">
            <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 text-center shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
              <div className="text-4xl md:text-5xl font-black text-[#1d4e89] group-hover:scale-105 transition-transform duration-300">
                {stats.total_desa}
              </div>
              <div className="text-sm text-gray-500 mt-2 font-medium">Total Desa</div>
            </div>
            <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 text-center shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
              <div className="text-4xl md:text-5xl font-black text-[#1d4e89] group-hover:scale-105 transition-transform duration-300">
                {stats.desa_aktif}
              </div>
              <div className="text-sm text-gray-500 mt-2 font-medium">Desa Aktif</div>
            </div>
            <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 text-center shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
              <div className="text-4xl md:text-5xl font-black text-[#1d4e89] group-hover:scale-105 transition-transform duration-300">
                {stats.total_kelompok}
              </div>
              <div className="text-sm text-gray-500 mt-2 font-medium">Total Kelompok</div>
            </div>
            <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 text-center shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
              <div className="text-4xl md:text-5xl font-black text-[#1d4e89] group-hover:scale-105 transition-transform duration-300">
                {stats.penerima_manfaat}
              </div>
              <div className="text-sm text-gray-500 mt-2 font-medium">Penerima Manfaat</div>
            </div>
          </div>
        )}

        {capaianList.length > 0 && (
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
              <h2 className="text-2xl md:text-3xl font-bold text-[#1d4e89]">Capaian Kami</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {capaianList.map((item) => (
                <div
                  key={item.id}
                  className="group bg-white/90 backdrop-blur-sm border border-gray-100 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 bg-gradient-to-br from-[#1d4e89] to-[#153a66] text-white text-2xl font-bold rounded-2xl w-16 h-16 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-300">
                      {item.number}
                    </div>
                    <div className="flex-1">
                      <h3 className="text-md font-bold text-gray-800 group-hover:text-[#1d4e89] transition-colors">{item.label}</h3>
                      {item.lokasi && <p className="text-sm text-gray-500 mt-1">{item.lokasi}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}