"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";

interface DocumentationItem {
  id: number;
  title: string;
  image_url: string;
  credit?: string;
  category?: string;
}

export default function DocumentationManager() {
  const [items, setItems] = useState<DocumentationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({ title: "", credit: "" });

  async function fetchItems() {
    const { data, error } = await supabase
      .from("gallery")
      .select("*")
      .eq("category", "Dokumentasi")
      .order("id", { ascending: false });

    if (error) {
      console.error("Gagal mengambil dokumentasi:", error);
      setMessage({ type: "error", text: "Gagal memuat dokumentasi: " + error.message });
    } else if (data) {
      setItems(data);
    }
  }

  useEffect(() => {
    fetchItems();
    const channel = supabase
      .channel("documentation_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery" }, fetchItems)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (!imageFile) {
      setMessage({ type: "error", text: "Pilih foto dokumentasi terlebih dahulu." });
      setLoading(false);
      return;
    }

    try {
      const image_url = await uploadMedia(imageFile);
      const { error } = await supabase.from("gallery").insert([
        {
          title: formData.title.trim() || "Dokumentasi",
          category: "Dokumentasi",
          image_url,
          credit: formData.credit.trim() || null,
        },
      ]);

      if (error) throw error;

      setMessage({ type: "success", text: "Dokumentasi berhasil ditambahkan!" });
      setImageFile(null);
      setFormData({ title: "", credit: "" });
      fetchItems();
    } catch (err: any) {
      setMessage({ type: "error", text: "Gagal menyimpan: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus dokumentasi ini?")) return;
    const { error } = await supabase.from("gallery").delete().eq("id", id);
    if (error) alert("Gagal menghapus: " + error.message);
    else fetchItems();
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Tambah Dokumentasi</h2>
        {message && (
          <div className={`p-3 rounded-lg text-sm ${message.type === "success" ? "bg-[#DBEAFE] text-[#1565C0]" : message.type === "error" ? "bg-red-100 text-red-700" : "bg-[#DBEAFE] text-[#1565C0]"}`}>
            {message.text}
          </div>
        )}
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Judul / Keterangan</label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Pelatihan di Desa Cot"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">File Foto / Gambar</label>
          <input
            type="file"
            required
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-500"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kredit / Sumber</label>
          <input
            type="text"
            value={formData.credit}
            onChange={(e) => setFormData({ ...formData, credit: e.target.value })}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Dokumentasi BUMG Taman Siswa Merduati"
          />
        </div>
        <button type="submit" disabled={loading} className="bg-[#1565C0] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#142D4E]">
          {loading ? "Menyimpan..." : "Simpan Dokumentasi"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Dokumentasi</h2>
        {items.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">Belum ada dokumentasi.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
            {items.map((item) => (
              <div key={item.id} className="border rounded-xl p-2 space-y-2 relative bg-gray-50">
                <img src={item.image_url} alt={item.title} className="w-full h-24 object-cover rounded-lg" />
                <div className="flex justify-between items-center px-1">
                  <span className="text-[10px] font-bold text-gray-800 truncate">{item.title}</span>
                  <button onClick={() => handleDelete(item.id)} className="text-red-600 text-[10px] font-bold hover:underline">
                    Hapus
                  </button>
                </div>
                {item.credit && <p className="text-[10px] text-gray-500 truncate px-1">📷 {item.credit}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}