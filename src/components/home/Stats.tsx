"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

/**
 * Pita KPI beranda — menimpa tepi bawah hero (gaya kartu metrik).
 *
 * Sumber angka (berurutan):
 * 1. Tabel `capaian_stats` bila admin sudah mengisinya (Admin → Capaian).
 * 2. Tabel `stats` (Total Jurong, Jurong Aktif, Kelompok, Penerima Manfaat).
 * 3. Placeholder "—" agar tidak pernah menampilkan angka karangan.
 */
interface Capaian {
  id: number;
  number: string;
  label: string;
  lokasi: string | null;
  tampilkan: boolean;
}

interface StatsData {
  total_desa: number;
  desa_aktif: number;
  total_kelompok: number;
  penerima_manfaat: number;
}

function Icon({ index }: { index: number }) {
  const common = {
    className: "h-5 w-5",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (index % 4) {
    case 0:
      return (
        <svg {...common}>
          <path d="M4 9.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9.5" />
          <path d="M3 9.5 4.6 4.6A1 1 0 0 1 5.6 4h12.8a1 1 0 0 1 1 .6L21 9.5" />
          <path d="M3 9.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 3 0" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case 1:
      return (
        <svg {...common}>
          <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" />
          <circle cx="10" cy="8" r="3.2" />
          <path d="M20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4" />
          <path d="M15.6 5.2a3.2 3.2 0 0 1 0 6" />
        </svg>
      );
    case 2:
      return (
        <svg {...common}>
          <path d="m11 17 2 2a2 2 0 0 0 2.8 0l3.9-3.9a2 2 0 0 0 0-2.8L15 7.6a2 2 0 0 0-1.4-.6H9.8a2 2 0 0 0-1.4.6L4.2 11" />
          <path d="m8 13 2.4 2.4a2 2 0 0 0 2.8 0l1.3-1.3" />
          <path d="M3 11h3l3-3" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M4 20h16" />
          <path d="M7 20v-6" />
          <path d="M12 20V8" />
          <path d="M17 20V4" />
        </svg>
      );
  }
}

export default function Stats() {
  const [capaian, setCapaian] = useState<Capaian[] | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function fetchData() {
    const { data: statsData } = await supabase.from("stats").select("*").limit(1).maybeSingle();
    if (statsData) {
      setStats({
        total_desa: statsData.total_desa || 0,
        desa_aktif: statsData.desa_aktif || 0,
        total_kelompok: statsData.total_kelompok || 0,
        penerima_manfaat: statsData.penerima_manfaat || 0,
      });
    }

    const { data, error: capaianError } = await supabase
      .from("capaian_stats")
      .select("*")
      .eq("tampilkan", true)
      .order("id", { ascending: true });

    if (capaianError) {
      console.error("Error capaian:", capaianError);
      setError("Gagal memuat capaian: " + capaianError.message);
      setCapaian([]);
    } else {
      setError(null);
      setCapaian((data as Capaian[]) || []);
    }
    setLoaded(true);
  }

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("stats_capaian_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "capaian_stats" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "stats" }, fetchData)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fromCapaian = (capaian?.length ?? 0) > 0;
  const items: { id: string; number: string; label: string; sub?: string }[] = fromCapaian
    ? (capaian as Capaian[]).map((c) => ({
        id: String(c.id),
        number: c.number,
        label: c.label,
        sub: c.lokasi || undefined,
      }))
    : stats
      ? [
          { id: "jurong", number: String(stats.total_desa), label: "Total Jurong", sub: "Wilayah kerja BUMG" },
          { id: "aktif", number: String(stats.desa_aktif), label: "Jurong Aktif", sub: "Jurong yang berjalan" },
          { id: "kelompok", number: String(stats.total_kelompok), label: "Total Kelompok", sub: "Kelompok masyarakat" },
          { id: "manfaat", number: String(stats.penerima_manfaat), label: "Penerima Manfaat", sub: "Warga terlayani" },
        ]
      : [
          { id: "jurong", number: "—", label: "Total Jurong" },
          { id: "aktif", number: "—", label: "Jurong Aktif" },
          { id: "kelompok", number: "—", label: "Total Kelompok" },
          { id: "manfaat", number: "—", label: "Penerima Manfaat" },
        ];

  const kpi = items.slice(0, 4);
  const rest = items.slice(4);

  return (
    <section
      aria-label="Ringkasan capaian"
      className="relative z-10 mx-auto -mt-12 w-full max-w-[1200px] px-5 sm:px-6 lg:-mt-20 lg:px-8"
    >
      {error && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {kpi.map((item, index) => (
          <div
            key={item.id}
            className="flex items-center gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_16px_40px_-30px_rgba(13,59,102,0.55)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_45px_-30px_rgba(13,59,102,0.6)] sm:p-[18px]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#E6F2FB] text-[#0284C7]">
              <Icon index={index} />
            </span>
            <div className="min-w-0">
              <div
                className={`text-[22px] font-extrabold leading-none tracking-tight text-[#0A2540]${
                  loaded ? "" : " animate-pulse text-slate-300"
                }`}
              >
                {item.number}
              </div>
              <div className="mt-1.5 truncate text-[12.5px] font-semibold text-slate-700">{item.label}</div>
              {item.sub && (
                <div className="mt-0.5 truncate text-[11px] text-slate-500">{item.sub}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {rest.length > 0 && (
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0A2540] to-[#0284C7] text-sm font-bold text-white">
                {item.number}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#0A2540]">{item.label}</h3>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
