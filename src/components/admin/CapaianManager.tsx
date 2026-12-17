"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { AdminTable } from "@/components/admin/AdminTable";

interface Capaian {
  id: number;
  number: string;
  label: string;
  lokasi: string | null;
  tampilkan: boolean;
}

export default function CapaianManager() {
  const [capaianList, setCapaianList] = useState<Capaian[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    number: "",
    label: "",
    lokasi: "",
    tampilkan: true,
  });
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  async function fetchCapaian() {
    console.log("Fetching capaian...");
    const { data, error } = await supabase
      .from("capaian_stats")
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      console.error("Gagal mengambil capaian:", error);
      setMessage({ type: 'error', text: 'Gagal memuat data capaian: ' + error.message });
      setCapaianList([]);
    } else if (data) {
      console.log("Data capaian:", data);
      setCapaianList(data);
      if (data.length === 0) {
        setMessage({ type: 'info', text: 'Belum ada data capaian. Silakan tambahkan.' });
      }
    }
  }

  useEffect(() => {
    fetchCapaian();

    const channel = supabase
      .channel("capaian_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "capaian_stats" }, fetchCapaian)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const payload = {
      number: formData.number,
      label: formData.label,
      lokasi: formData.lokasi || null,
      tampilkan: formData.tampilkan,
    };

    let error;
    if (editingId) {
      const result = await supabase
        .from("capaian_stats")
        .update(payload)
        .eq("id", editingId);
      error = result.error;
    } else {
      const result = await supabase.from("capaian_stats").insert([payload]);
      error = result.error;
    }

    if (error) {
      setMessage({ type: 'error', text: 'Gagal menyimpan: ' + error.message });
    } else {
      setMessage({ type: 'success', text: editingId ? 'Capaian berhasil diperbarui!' : 'Capaian berhasil ditambahkan!' });
      setFormData({ number: "", label: "", lokasi: "", tampilkan: true });
      setEditingId(null);
      fetchCapaian();
    }
    setLoading(false);
  };

  const handleEdit = (item: Capaian) => {
    setEditingId(item.id);
    setFormData({
      number: item.number,
      label: item.label,
      lokasi: item.lokasi || "",
      tampilkan: item.tampilkan,
    });
  };

  const handleCancel = () => {
    setEditingId(null);
    setFormData({ number: "", label: "", lokasi: "", tampilkan: true });
  };

  const handleToggle = async (id: number, current: boolean) => {
    const { error } = await supabase
      .from("capaian_stats")
      .update({ tampilkan: !current })
      .eq("id", id);
    if (error) {
      alert("Gagal mengubah status: " + error.message);
    } else {
      fetchCapaian();
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus capaian ini?")) return;
    const { error } = await supabase.from("capaian_stats").delete().eq("id", id);
    if (error) {
      alert("Gagal menghapus: " + error.message);
    } else {
      fetchCapaian();
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">2. Kelola Daftar Indikator Capaian</h2>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${
          message.type === 'success' ? 'bg-[#DBEAFE] text-[#1565C0]' :
          message.type === 'error' ? 'bg-red-100 text-red-700' :
          'bg-[#DBEAFE] text-[#1565C0]'
        }`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 border-b pb-4">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-gray-700">
            {editingId ? "Edit Indikator Capaian" : "TAMBAH INDIKATOR BARU"}
          </h3>
          {editingId && (
            <button type="button" onClick={handleCancel} className="text-xs text-gray-500 underline hover:text-gray-700">
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Angka / Jumlah</label>
            <input
              type="text"
              required
              value={formData.number}
              onChange={(e) => setFormData({ ...formData, number: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="171 atau 5 Unit"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Nama Indikator / Label</label>
            <input
              type="text"
              required
              value={formData.label}
              onChange={(e) => setFormData({ ...formData, label: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Sumur Dibersihkan"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Lokasi / Deskripsi</label>
            <input
              type="text"
              value={formData.lokasi}
              onChange={(e) => setFormData({ ...formData, lokasi: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Aceh Tamiang, Pidie Jaya"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.tampilkan}
            onChange={(e) => setFormData({ ...formData, tampilkan: e.target.checked })}
            className="w-4 h-4"
          />
          <label className="text-sm text-gray-700">Tampilkan indikator ini di halaman depan website</label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-[#1565C0] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#142D4E] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Menyimpan...' : editingId ? 'Update Indikator' : 'Tambah Indikator'}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Indikator Saat Ini</h3>
        <AdminTable
          rows={capaianList}
          columns={[
            { key: "number", label: "Angka", sortable: true },
            { key: "label", label: "Indikator", sortable: true },
            { key: "lokasi", label: "Lokasi / Deskripsi", sortable: true },
            {
              key: "tampilkan",
              label: "Status",
              sortable: true,
              render: (item) => (
                <button
                  type="button"
                  onClick={() => handleToggle(item.id, item.tampilkan)}
                  className={`text-xs font-bold hover:underline ${item.tampilkan ? "text-gray-500" : "text-[#1565C0]"}`}
                >
                  {item.tampilkan ? "Tampil · sembunyikan" : "Disembunyikan · tampilkan"}
                </button>
              ),
            },
          ]}
          getId={(item) => item.id}
          loading={loading && capaianList.length === 0}
          emptyTitle="Belum ada indikator capaian"
          emptyDescription="Tambahkan indikator pertama untuk halaman depan."
          addLabel="Tambah Indikator"
          onAdd={handleCancel}
          onEdit={handleEdit}
          onDelete={(item) => handleDelete(item.id)}
          confirmBeforeDelete={false}
          renderDetail={(item) => <pre className="max-w-full overflow-auto rounded-lg bg-white p-3 text-xs">{JSON.stringify(item, null, 2)}</pre>}
          exportFileName="capaian-stats"
        />
      </div>
    </div>
  );
}