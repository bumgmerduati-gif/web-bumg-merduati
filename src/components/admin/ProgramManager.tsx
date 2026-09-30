"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { optimizeImage } from "@/lib/optimizeImage";

interface MainProgram {
  id: number;
  title: string;
  description?: string;
  image_url?: string;
  status?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

/**
 * Nama file unik untuk upload media.
 * Ditaruh di level modul (bukan di dalam komponen) karena memakai Date.now()
 * yang bersifat impure -- pola ini yang diminta oleh rule react-hooks/purity
 * pada React Compiler.
 */
function makeMediaFileName(file: File): string {
  return `${Date.now()}_${file.name.replace(/\s+/g, "_")}`;
}

export default function ProgramManager() {
  const [programs, setPrograms] = useState<MainProgram[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    status: "berjalan",
    is_active: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  async function fetchPrograms() {
    const { data, error } = await supabase
      .from("programs")
      .select("id, title, description, image_url, status, is_active, created_at, updated_at")
      .order("title", { ascending: true });

    if (error) {
      console.error("Gagal mengambil program:", error);
      setMessage({ type: 'error', text: 'Gagal memuat data program' });
    } else if (data) {
      setPrograms(data);
    }
  }

  useEffect(() => {
    fetchPrograms();

    const channel = supabase
      .channel("programs_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "programs" }, fetchPrograms)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (!formData.title.trim()) {
      setMessage({ type: 'error', text: 'Nama program tidak boleh kosong.' });
      setLoading(false);
      return;
    }

    const payload: {
      title: string;
      description: string;
      status: string;
      is_active: boolean;
      updated_at: string;
      image_url?: string;
    } = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      status: formData.status,
      is_active: formData.is_active,
      updated_at: new Date().toISOString(),
    };

    try {
      if (imageFile) {
        // Kompresi di klien sebelum upload (foto bisa ratusan KB–MB).
        const optimizedImage = await optimizeImage(imageFile);
        const fileName = makeMediaFileName(optimizedImage);
        const { error: uploadError } = await supabase.storage.from("media").upload(fileName, optimizedImage);
        if (uploadError) throw uploadError;
        payload.image_url = supabase.storage.from("media").getPublicUrl(fileName).data.publicUrl;
      } else if (editingId) {
        const current = programs.find((program) => program.id === editingId);
        payload.image_url = current?.image_url || "";
      } else {
        payload.image_url = "";
      }

      let error;
      if (editingId) {
        const result = await supabase.from("programs").update(payload).eq("id", editingId);
        error = result.error;
      } else {
        const result = await supabase.from("programs").insert([{ ...payload, category: "Program Utama", created_at: new Date().toISOString() }]);
        error = result.error;
      }

      if (error) {
        setMessage({ type: 'error', text: 'Gagal menyimpan: ' + error.message });
      } else {
        setMessage({ type: 'success', text: editingId ? 'Program berhasil diperbarui!' : 'Program berhasil ditambahkan!' });
        resetForm();
        fetchPrograms();
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Gagal menyimpan: ' + (error instanceof Error ? error.message : "Terjadi kesalahan") });
    }
    setImageFile(null);
    setLoading(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ title: "", description: "", status: "berjalan", is_active: true });
    setImageFile(null);
  };

  const handleEdit = (item: MainProgram) => {
    setEditingId(item.id);
    setFormData({
      title: item.title,
      description: item.description || "",
      status: item.status || "berjalan",
      is_active: item.is_active !== false,
    });
    setImageFile(null);
  };

  const handleCancel = () => {
    resetForm();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus program ini?")) return;

    const { count, error: countError } = await supabase
      .from("posts")
      .select("*", { count: "exact", head: true })
      .eq("program_id", id);

    if (countError) {
      alert("Gagal mengecek penggunaan program: " + countError.message);
      return;
    }

    if (count && count > 0) {
      if (!confirm(`Program ini digunakan oleh ${count} berita. Tetap hapus?`)) return;
    }

    const { error } = await supabase
      .from("programs")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Gagal menghapus program: " + error.message);
    } else {
      fetchPrograms();
      if (editingId === id) resetForm();
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Kelola Program</h2>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-100 text-green-700' : message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 border-b pb-4">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-gray-700">
            {editingId ? "Edit Program" : "TAMBAH PROGRAM BARU"}
          </h3>
          {editingId && (
            <button type="button" onClick={handleCancel} className="text-xs text-gray-500 underline hover:text-gray-700">
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Nama Program</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Contoh: Pemberdayaan Masyarakat"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-gray-700 mb-1">Narasi / Deskripsi Program</label>
            <textarea
              required
              rows={5}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Jelaskan tujuan, kegiatan, penerima manfaat, dan dampak program..."
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-gray-700 mb-1">Foto Profil Program</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-gray-500"
            />
            {editingId && !imageFile && (
              <p className="text-[10px] text-gray-400 mt-1">Kosongkan jika ingin mempertahankan foto saat ini.</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Status Program</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
            >
              <option value="berjalan">Sedang Berjalan</option>
              <option value="selesai">Sudah Selesai</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-gray-700 md:col-span-2">
            <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} />
            Tampilkan di website
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-sm px-6 py-2 rounded-lg transition-colors ${
            editingId ? "bg-amber-600 hover:bg-amber-700" : "bg-[#1d4e89] hover:bg-[#153a66]"
          } text-white disabled:opacity-50`}
        >
          {loading ? "Menyimpan..." : editingId ? "Update Program" : "Tambah Program"}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Program</h3>
        {programs.length === 0 ? (
          <p className="text-gray-500 text-sm">Belum ada program.</p>
        ) : (
          <div className="divide-y space-y-2 max-h-[500px] overflow-y-auto pr-2">
            {programs.map((item) => (
              <div key={item.id} className="pt-2 flex items-start justify-between gap-4">
                <div className="flex-1">
                  {item.image_url && <img src={item.image_url} alt={item.title} className="w-20 h-14 object-cover rounded-lg mb-2" />}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-gray-800">{item.title}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      item.status === "berjalan" ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-500"
                    }`}>
                      {item.status === "berjalan" ? "Sedang Berjalan" : "Sudah Selesai"}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${item.is_active !== false ? "bg-blue-100 text-blue-700" : "bg-red-100 text-red-700"}`}>
                      {item.is_active !== false ? "Tampil" : "Disembunyikan"}
                    </span>
                  </div>
                  {item.description && <p className="text-xs text-gray-500 mt-1 line-clamp-2">{item.description}</p>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => handleEdit(item)} className="text-amber-600 text-xs font-bold hover:underline">Edit</button>
                  <button onClick={() => handleDelete(item.id)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-4">
        <p className="text-xs text-gray-400">
          💡 Program digunakan untuk menghubungkan berita dengan fokus program di halaman website.
        </p>
      </div>
    </div>
  );
}