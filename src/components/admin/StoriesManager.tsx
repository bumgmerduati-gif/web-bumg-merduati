"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";
import RichTextEditor from "./RichTextEditor";
import type { Story } from "@/types";

export default function StoriesManager() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    location: "",
    author_name: "",
    content: "",
    credit: "",
    display_order: 0,
    is_active: true,
  });

  async function fetchStories() {
    const { data, error } = await supabase
      .from("stories")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      console.error("Gagal mengambil cerita:", error);
      setMessage({ type: "error", text: "Gagal memuat data cerita: " + error.message });
    } else if (data) {
      setStories(data);
    }
  }

  useEffect(() => {
    fetchStories();

    const channel = supabase
      .channel("stories_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "stories" }, fetchStories)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setImageFile(null);
    setFormData({
      title: "",
      location: "",
      author_name: "",
      content: "",
      credit: "",
      display_order: 0,
      is_active: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (!formData.title.trim()) {
      setMessage({ type: "error", text: "Judul cerita tidak boleh kosong." });
      setLoading(false);
      return;
    }

    try {
      let image_url = "";
      if (imageFile) {
        image_url = await uploadMedia(imageFile);
      }

      const payload: Record<string, unknown> = {
        title: formData.title.trim(),
        location: formData.location.trim(),
        author_name: formData.author_name.trim(),
        content: formData.content,
        credit: formData.credit.trim(),
        display_order: Number(formData.display_order) || 0,
        is_active: formData.is_active,
      };
      if (image_url) payload.image_url = image_url;

      let result;
      if (editingId) {
        result = await supabase.from("stories").update(payload).eq("id", editingId);
      } else {
        result = await supabase.from("stories").insert([payload]);
      }

      if (result.error) throw result.error;

      setMessage({ type: "success", text: editingId ? "Cerita berhasil diperbarui!" : "Cerita berhasil ditambahkan!" });
      resetForm();
      fetchStories();
    } catch (err: any) {
      setMessage({ type: "error", text: "Gagal menyimpan: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item: Story) => {
    setEditingId(item.id);
    setImageFile(null);
    setFormData({
      title: item.title,
      location: item.location || "",
      author_name: item.author_name || "",
      content: item.content || "",
      credit: item.credit || "",
      display_order: item.display_order || 0,
      is_active: item.is_active ?? true,
    });
  };

  const handleToggle = async (id: number, current: boolean) => {
    const { error } = await supabase
      .from("stories")
      .update({ is_active: !current })
      .eq("id", id);
    if (error) alert("Gagal mengubah status: " + error.message);
    else fetchStories();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus cerita ini?")) return;
    const { error } = await supabase.from("stories").delete().eq("id", id);
    if (error) alert("Gagal menghapus: " + error.message);
    else {
      fetchStories();
      if (editingId === id) resetForm();
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Kelola Cerita dari Masyarakat</h2>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === "success" ? "bg-[#DBEAFE] text-[#1565C0]" : message.type === "error" ? "bg-red-100 text-red-700" : "bg-[#DBEAFE] text-[#1565C0]"}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 border-b pb-5">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-gray-700">
            {editingId ? "Edit Cerita" : "TAMBAH CERITA BARU"}
          </h3>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-gray-500 underline hover:text-gray-700">
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Judul Cerita</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Contoh: Kisah Bu Siti dan Air Bersih"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Nama Pencerita / Sumber</label>
            <input
              type="text"
              value={formData.author_name}
              onChange={(e) => setFormData({ ...formData, author_name: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Contoh: Siti Aminah"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Lokasi</label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Contoh: Desa Cot, Pidie"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Urutan Tampil</label>
            <input
              type="number"
              value={formData.display_order}
              onChange={(e) => setFormData({ ...formData, display_order: Number(e.target.value) })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="0 (urutan terkecil tampil paling dulu)"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Foto Cerita</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-500"
          />
          <p className="text-[10px] text-gray-500 mt-1">
            {editingId ? "Kosongkan bila ingin mempertahankan foto saat ini." : "Pilih foto untuk cerita (opsional)."}
          </p>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kredit Foto</label>
          <input
            type="text"
            value={formData.credit}
            onChange={(e) => setFormData({ ...formData, credit: e.target.value })}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="Contoh: Dokumentasi BUMG Taman Siswa Merduati"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Isi Cerita</label>
          <RichTextEditor
            value={formData.content}
            onChange={(v) => setFormData({ ...formData, content: v })}
            height={220}
            placeholder="Tulis kisah lengkap masyarakat di sini..."
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={formData.is_active}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
            className="w-4 h-4"
          />
          <label className="text-sm text-gray-700">Tampilkan di halaman website</label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-sm px-6 py-2 rounded-lg transition-colors ${
            editingId ? "bg-[#1565C0] hover:bg-[#142D4E]" : "bg-[#1565C0] hover:bg-[#142D4E]"
          } text-white disabled:opacity-50`}
        >
          {loading ? "Menyimpan..." : editingId ? "Update Cerita" : "Tambah Cerita"}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Cerita</h3>
        {stories.length === 0 ? (
          <p className="text-gray-500 text-sm">Belum ada cerita. Silakan tambahkan cerita baru di atas.</p>
        ) : (
          <div className="space-y-3">
            {stories.map((item) => (
              <div key={item.id} className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                {item.image_url && (
                  <img src={item.image_url} alt={item.title} className="w-20 h-20 object-cover rounded-lg flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-gray-800">{item.title}</span>
                    {item.location && <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">📍 {item.location}</span>}
                  </div>
                  {item.author_name && <p className="text-xs text-gray-500 mt-0.5">oleh {item.author_name}</p>}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button
                    onClick={() => handleToggle(item.id, !!item.is_active)}
                    className={`text-xs font-bold hover:underline ${item.is_active ? "text-gray-500" : "text-[#1565C0]"}`}
                  >
                    {item.is_active ? "Sembunyikan" : "Tampilkan"}
                  </button>
                  <button onClick={() => handleEdit(item)} className="text-[#1565C0] text-xs font-bold hover:underline">Edit</button>
                  <button onClick={() => handleDelete(item.id)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-3">
        <p className="text-xs text-gray-500">
          💡 Cerita ini akan ditampilkan pada halaman <b>/dampak/cerita</b> (Cerita dari Masyarakat).
        </p>
      </div>
    </div>
  );
}