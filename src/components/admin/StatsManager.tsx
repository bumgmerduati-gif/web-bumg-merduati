"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { JURONG_OPTIONS } from "@/lib/jurongs";

interface StatsData {
  id: number;
  total_desa: number;
  desa_aktif: number;
  total_kelompok: number;
  penerima_manfaat: number;
  updated_at?: string;
}

const EMPTY_STATS: StatsData = {
  id: 0,
  total_desa: 0,
  desa_aktif: 0,
  total_kelompok: 0,
  penerima_manfaat: 0,
};

export default function StatsManager() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function fetchStats() {
    setLoading(true);
    const { data, error } = await supabase
      .from("stats")
      .select("*")
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Gagal mengambil stats:", error);
      setMessage({ type: 'error', text: 'Gagal mengambil data statistik: ' + error.message });
    } else if (data) {
      setStats(data);
    } else {
      setStats(EMPTY_STATS);   // belum ada baris → tampilkan form pembuatan
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchStats();

    const channel = supabase
      .channel("stats_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "stats" }, fetchStats)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const source = stats ?? EMPTY_STATS;
    setLoading(true);
    setMessage(null);

    const payload = {
      total_desa: source.total_desa,
      desa_aktif: source.desa_aktif,
      total_kelompok: source.total_kelompok,
      penerima_manfaat: source.penerima_manfaat,
      updated_at: new Date().toISOString(),
    };

    try {
      // `stats` bisa datang dari recovered-data ketika remote kosong. Jangan
      // UPDATE no-op, dan jangan kirim `id` saat insert kalau kolomnya
      // `GENERATED ALWAYS AS IDENTITY`. Periksa baris remote secara langsung.
      const { realClient } = await import("@/lib/clientBase");
      const { data: remoteRows, error: checkError } = await realClient
        .from("stats")
        .select("id")
        .order("id", { ascending: true })
        .limit(1);
      if (checkError) throw checkError;

      if (remoteRows && remoteRows.length > 0) {
        const remoteId = (remoteRows[0] as { id: number }).id;
        const { error } = await supabase.from("stats").update(payload).eq("id", remoteId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("stats").insert([payload]);
        if (error) throw error;
      }

      setMessage({ type: 'success', text: 'Statistik berhasil diperbarui!' });
      fetchStats();
    } catch (err) {
      const msg = err instanceof Error ? err.message : typeof err === "object" && err !== null && "message" in err ? String(err.message) : "kesalahan tidak diketahui";
      setMessage({ type: 'error', text: 'Gagal menyimpan perubahan: ' + msg });
    } finally {
      setLoading(false);
    }
  };

  if (loading && !stats) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-gray-200 shadow-sm">
        Memuat data statistik...
      </div>
    );
  }

  const source = stats ?? EMPTY_STATS;

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">1. Kelola Angka Ringkasan Statistik</h2>
      
      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-[#DBEAFE] text-[#1565C0]' : 'bg-red-100 text-red-700'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleUpdate} className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Total Jurong</label>
            <input
              type="number"
              required
              min="0"
              value={source.total_desa}
              onChange={(e) => setStats({ ...source, total_desa: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Jurong Aktif</label>
            <input
              type="number"
              required
              min="0"
              value={source.desa_aktif}
              onChange={(e) => setStats({ ...source, desa_aktif: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Total Kelompok</label>
            <input
              type="number"
              required
              min="0"
              value={source.total_kelompok}
              onChange={(e) => setStats({ ...source, total_kelompok: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Penerima Manfaat</label>
            <input
              type="number"
              required
              min="0"
              value={source.penerima_manfaat}
              onChange={(e) => setStats({ ...source, penerima_manfaat: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-gray-600">Daftar Jurong</p>
          <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            {JURONG_OPTIONS.map((name, index) => (
              <li key={name} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#1565C0] text-[10px] font-bold text-white">{index + 1}</span>
                <span>{name}</span>
              </li>
            ))}
          </ul>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-[#1565C0] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#142D4E] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Menyimpan...' : 'Simpan Statistik'}
        </button>
      </form>
    </div>
  );
}