"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Tag {
  id: number;
  name: string;
  created_at?: string;
}

export default function TagManager() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ name: "" });
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  async function fetchTags() {
    const { data, error } = await supabase
      .from("tags")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      console.error("Gagal mengambil tag:", error);
      setMessage({ type: 'error', text: 'Gagal memuat data tag' });
    } else if (data) {
      setTags(data);
    }
  }

  useEffect(() => {
    fetchTags();

    const channel = supabase
      .channel("tags_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "tags" }, fetchTags)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (!formData.name.trim()) {
      setMessage({ type: 'error', text: 'Nama tag tidak boleh kosong.' });
      setLoading(false);
      return;
    }

    const payload = { name: formData.name.trim() };

    let error;
    if (editingId) {
      const result = await supabase
        .from("tags")
        .update(payload)
        .eq("id", editingId);
      error = result.error;
    } else {
      const result = await supabase.from("tags").insert([payload]);
      error = result.error;
    }

    if (error) {
      setMessage({ type: 'error', text: 'Gagal menyimpan: ' + error.message });
    } else {
      setMessage({ type: 'success', text: editingId ? 'Tag berhasil diperbarui!' : 'Tag berhasil ditambahkan!' });
      resetForm();
      fetchTags();
    }
    setLoading(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ name: "" });
  };

  const handleEdit = (item: Tag) => {
    setEditingId(item.id);
    setFormData({ name: item.name });
  };

  const handleCancel = () => {
    resetForm();
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus tag ini?")) return;

    const { count, error: countError } = await supabase
      .from("post_tags")
      .select("*", { count: "exact", head: true })
      .eq("tag_id", id);

    if (countError) {
      alert("Gagal mengecek penggunaan tag: " + countError.message);
      return;
    }

    if (count && count > 0) {
      if (!confirm(`Tag ini digunakan oleh ${count} berita. Tetap hapus?`)) return;
    }

    const { error } = await supabase
      .from("tags")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Gagal menghapus tag: " + error.message);
    } else {
      fetchTags();
      if (editingId === id) resetForm();
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Kelola Tag</h2>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-100 text-green-700' : message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 border-b pb-4">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-gray-700">
            {editingId ? "Edit Tag" : "TAMBAH TAG BARU"}
          </h3>
          {editingId && (
            <button type="button" onClick={handleCancel} className="text-xs text-gray-500 underline hover:text-gray-700">
              Batal Edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Nama Tag</label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="Contoh: Air Bersih, Pemulihan, Pendidikan"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-sm px-6 py-2 rounded-lg transition-colors ${
            editingId ? "bg-amber-600 hover:bg-amber-700" : "bg-[#1d4e89] hover:bg-[#153a66]"
          } text-white disabled:opacity-50`}
        >
          {loading ? "Menyimpan..." : editingId ? "Update Tag" : "Tambah Tag"}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Tag</h3>
        {tags.length === 0 ? (
          <p className="text-gray-500 text-sm">Belum ada tag.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tags.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded-full"
              >
                {item.name}
                <button
                  type="button"
                  onClick={() => handleEdit(item)}
                  className="text-amber-600 hover:text-amber-800 ml-1"
                >
                  ✎
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  className="text-red-500 hover:text-red-700"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-4">
        <p className="text-xs text-gray-400">
          💡 Tag digunakan untuk menandai berita dan akan ditampilkan pada halaman berita.
        </p>
      </div>
    </div>
  );
}