"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

interface StatsData {
  id: number;
  total_desa: number;
  desa_aktif: number;
  total_kelompok: number;
  penerima_manfaat: number;
}

interface StatItem {
  id?: number;
  number: string;
  label: string;
  desc: string;
  is_visible: boolean;
}

export default function AdminCapaianPage() {
  // State Ringkasan Stats (Tabel: stats)
  const [statsData, setStatsData] = useState<StatsData>({
    id: 1,
    total_desa: 0,
    desa_aktif: 0,
    total_kelompok: 0,
    penerima_manfaat: 0,
  });
  const [loadingStats, setLoadingStats] = useState(true);
  const [savingStats, setSavingStats] = useState(false);

  // State Indikator Capaian (Tabel: capaian_stats)
  const [items, setItems] = useState<StatItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [savingItem, setSavingItem] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [formDataItem, setFormDataItem] = useState({
    number: "",
    label: "",
    desc: "",
    is_visible: true,
  });

  // 1. Fetch Ringkasan Stats
  const fetchStats = async () => {
    setLoadingStats(true);
    const { data, error } = await supabase
      .from("stats")
      .select("*")
      .eq("id", 1)
      .single();

    if (!error && data) {
      setStatsData(data);
    } else if (error) {
      console.error("Error fetching stats:", error.message);
    }
    setLoadingStats(false);
  };

  // 2. Fetch Indikator Capaian
  const fetchItems = async () => {
    setLoadingItems(true);
    const { data, error } = await supabase
      .from("capaian_stats")
      .select("*")
      .order("id", { ascending: true });

    if (!error && data) {
      setItems(
        data.map((item: any) => ({
          id: item.id,
          number: item.number,
          label: item.label,
          desc: item.desc || item.description || "",
          is_visible: item.is_visible !== false, // default to true if null/undefined
        }))
      );
    } else if (error) {
      console.error("Error fetching capaian_stats:", error.message);
    }
    setLoadingItems(false);
  };

  useEffect(() => {
    fetchStats();
    fetchItems();
  }, []);

  // --- HANDLER TABEL STATS ---
  const handleStatsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStatsData({
      ...statsData,
      [e.target.name]: Number(e.target.value) || 0,
    });
  };

  const handleStatsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStats(true);

    const { error } = await supabase
      .from("stats")
      .update({
        total_desa: statsData.total_desa,
        desa_aktif: statsData.desa_aktif,
        total_kelompok: statsData.total_kelompok,
        penerima_manfaat: statsData.penerima_manfaat,
      })
      .eq("id", 1);

    if (error) {
      alert("Gagal memperbarui data statistik: " + error.message);
    } else {
      alert("✅ Data statistik berhasil diperbarui!");
      fetchStats();
    }
    setSavingStats(false);
  };

  // --- HANDLER TABEL CAPAIAN_STATS ---
  const handleItemChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormDataItem({
      ...formDataItem,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingItem(true);

    const payload = {
      number: formDataItem.number,
      label: formDataItem.label,
      desc: formDataItem.desc,
      is_visible: formDataItem.is_visible,
    };

    if (editingId) {
      const { error } = await supabase
        .from("capaian_stats")
        .update(payload)
        .eq("id", editingId);

      if (error) alert("Gagal memperbarui indikator: " + error.message);
      else alert("✅ Indikator berhasil diperbarui!");
    } else {
      const { error } = await supabase
        .from("capaian_stats")
        .insert([payload]);

      if (error) alert("Gagal menambahkan indikator: " + error.message);
      else alert("✅ Indikator berhasil ditambahkan!");
    }

    setFormDataItem({ number: "", label: "", desc: "", is_visible: true });
    setEditingId(null);
    setSavingItem(false);
    fetchItems();
  };

  const handleEditItem = (item: StatItem) => {
    setEditingId(item.id || null);
    setFormDataItem({
      number: item.number,
      label: item.label,
      desc: item.desc,
      is_visible: item.is_visible,
    });
  };

  // Toggle Cepat Status Tampil / Sembunyikan dari Daftar
  const handleToggleVisibility = async (item: StatItem) => {
    if (!item.id) return;
    const newStatus = !item.is_visible;

    const { error } = await supabase
      .from("capaian_stats")
      .update({ is_visible: newStatus })
      .eq("id", item.id);

    if (error) {
      alert("Gagal mengubah status penayangan: " + error.message);
    } else {
      fetchItems();
    }
  };

  const handleDeleteItem = async (id?: number) => {
    if (!id) return;
    if (confirm("Apakah Anda yakin ingin menghapus indikator ini?")) {
      const { error } = await supabase
        .from("capaian_stats")
        .delete()
        .eq("id", id);

      if (error) alert("Gagal menghapus dari Supabase: " + error.message);
      else {
        alert("✅ Indikator berhasil dihapus!");
        fetchItems();
      }
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-10 my-8">
      {/* BAGIAN 1: STATISTIK GLOBAL */}
      <section className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h1 className="text-2xl font-bold text-gray-800 mb-6">
          1. Kelola Angka Ringkasan Statistik
        </h1>

        {loadingStats ? (
          <p className="text-sm text-gray-500">Memuat data statistik...</p>
        ) : (
          <form onSubmit={handleStatsSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Total Jurong
                </label>
                <input
                  type="number"
                  name="total_desa"
                  value={statsData.total_desa}
                  onChange={handleStatsChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Jurong Aktif
                </label>
                <input
                  type="number"
                  name="desa_aktif"
                  value={statsData.desa_aktif}
                  onChange={handleStatsChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Total Kelompok
                </label>
                <input
                  type="number"
                  name="total_kelompok"
                  value={statsData.total_kelompok}
                  onChange={handleStatsChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Penerima Manfaat
                </label>
                <input
                  type="number"
                  name="penerima_manfaat"
                  value={statsData.penerima_manfaat}
                  onChange={handleStatsChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingStats}
              className="px-6 py-2.5 bg-[#1565C0] hover:bg-[#142D4E] text-white font-bold text-xs rounded-lg transition-all disabled:opacity-50"
            >
              {savingStats ? "Menyimpan..." : "Simpan Statistik"}
            </button>
          </form>
        )}
      </section>

      {/* BAGIAN 2: DAFTAR INDIKATOR CAPAIAN */}
      <section className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">
          2. Kelola Daftar Indikator Capaian
        </h2>

        {/* FORM INPUT / EDIT INDIKATOR */}
        <form onSubmit={handleItemSubmit} className="bg-gray-50 p-5 rounded-xl border border-gray-200 mb-8 space-y-4">
          <h3 className="text-sm font-bold text-[#1565C0] uppercase tracking-wide">
            {editingId ? "Edit Indikator" : "Tambah Indikator Baru"}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Angka / Jumlah (Misal: 171)
              </label>
              <input
                type="text"
                name="number"
                value={formDataItem.number}
                onChange={handleItemChange}
                placeholder="Misal: 171 atau 5 Unit"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Nama Indikator / Label
              </label>
              <input
                type="text"
                name="label"
                value={formDataItem.label}
                onChange={handleItemChange}
                placeholder="Misal: Sumur Dibersihkan"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                Lokasi / Deskripsi Keterangan
              </label>
              <input
                type="text"
                name="desc"
                value={formDataItem.desc}
                onChange={handleItemChange}
                placeholder="Misal: Aceh Tamiang, Pidie Jaya"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1565C0]"
                required
              />
            </div>
          </div>

          {/* CHECKBOX SETTING TAMPILKAN DI WEBSITE */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="is_visible"
              name="is_visible"
              checked={formDataItem.is_visible}
              onChange={handleItemChange}
              className="w-4 h-4 text-[#1565C0] rounded border-gray-300 focus:ring-[#1565C0] cursor-pointer"
            />
            <label htmlFor="is_visible" className="text-xs font-semibold text-gray-700 cursor-pointer select-none">
              Tampilkan indikator ini di halaman depan website
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={savingItem}
              className="px-6 py-2 bg-[#1565C0] hover:bg-[#142D4E] text-white font-bold text-xs rounded-lg transition-all disabled:opacity-50"
            >
              {savingItem ? "Menyimpan..." : editingId ? "Update Indikator" : "Tambah Indikator"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setFormDataItem({ number: "", label: "", desc: "", is_visible: true });
                }}
                className="px-4 py-2 bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold text-xs rounded-lg"
              >
                Batal
              </button>
            )}
          </div>
        </form>

        {/* DAFTAR INDIKATOR */}
        <h3 className="text-base font-bold text-gray-800 mb-4">Daftar Indikator Saat Ini</h3>

        {loadingItems ? (
          <p className="text-sm text-gray-500">Memuat indikator...</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Belum ada data di tabel capaian_stats.</p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-xl border flex items-center justify-between transition-all bg-white ${
                  item.is_visible ? "border-gray-200" : "border-gray-200 bg-gray-50/70 opacity-75"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#1565C0] text-lg">{item.number}</span>
                    <span className="font-bold text-gray-800 text-sm">{item.label}</span>
                    
                    {/* STATUS BADGE */}
                    {item.is_visible ? (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded-full">
                        Publik
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-bold bg-gray-200 text-gray-600 rounded-full">
                        Disembunyikan
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{item.desc}</p>
                </div>

                <div className="flex items-center gap-2">
                  {/* TOMBOL TOGGLE CEPAT */}
                  <button
                    onClick={() => handleToggleVisibility(item)}
                    className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                      item.is_visible
                        ? "bg-slate-100 hover:bg-slate-200 text-slate-700"
                        : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {item.is_visible ? "Sembunyikan" : "Tampilkan"}
                  </button>

                  <button
                    onClick={() => handleEditItem(item)}
                    className="px-3 py-1.5 bg-[#1565C0] hover:bg-[#142D4E] text-white font-bold text-xs rounded-lg"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteItem(item.id)}
                    className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}