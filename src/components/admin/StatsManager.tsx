"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

interface StatsData {
  id: number;
  total_desa: number;
  desa_aktif: number;
  total_kelompok: number;
  penerima_manfaat: number;
  updated_at?: string;
}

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
      .single();

    if (error) {
      console.error("Gagal mengambil stats:", error);
      setMessage({ type: 'error', text: 'Gagal mengambil data statistik: ' + error.message });
    } else if (data) {
      setStats(data);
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
    if (!stats) return;
    setLoading(true);
    setMessage(null);

    const { error } = await supabase
      .from("stats")
      .update({
        total_desa: stats.total_desa,
        desa_aktif: stats.desa_aktif,
        total_kelompok: stats.total_kelompok,
        penerima_manfaat: stats.penerima_manfaat,
        updated_at: new Date().toISOString(),
      })
      .eq("id", stats.id);

    if (error) {
      console.error("Gagal update stats:", error);
      setMessage({ type: 'error', text: 'Gagal menyimpan perubahan: ' + error.message });
    } else {
      setMessage({ type: 'success', text: 'Statistik berhasil diperbarui!' });
      fetchStats();
    }
    setLoading(false);
  };

  if (loading && !stats) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-gray-200 shadow-sm">
        Memuat data statistik...
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="p-6 bg-white rounded-2xl border border-gray-200 shadow-sm">
        <p className="text-gray-500">Belum ada data statistik. Tambahkan melalui Supabase.</p>
        <p className="text-xs text-gray-400 mt-1">Pastikan tabel <code>stats</code> memiliki minimal 1 baris data.</p>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">1. Kelola Angka Ringkasan Statistik</h2>
      
      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleUpdate} className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Total Desa</label>
            <input
              type="number"
              required
              min="0"
              value={stats.total_desa}
              onChange={(e) => setStats({ ...stats, total_desa: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Desa Aktif</label>
            <input
              type="number"
              required
              min="0"
              value={stats.desa_aktif}
              onChange={(e) => setStats({ ...stats, desa_aktif: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Total Kelompok</label>
            <input
              type="number"
              required
              min="0"
              value={stats.total_kelompok}
              onChange={(e) => setStats({ ...stats, total_kelompok: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Penerima Manfaat</label>
            <input
              type="number"
              required
              min="0"
              value={stats.penerima_manfaat}
              onChange={(e) => setStats({ ...stats, penerima_manfaat: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="bg-[#1d4e89] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#153a66] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Menyimpan...' : 'Simpan Statistik'}
        </button>
      </form>
    </div>
  );
}