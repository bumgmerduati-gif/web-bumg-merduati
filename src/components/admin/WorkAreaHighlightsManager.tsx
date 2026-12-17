"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { translateText } from "@/lib/translate";
import RichTextEditor from "./RichTextEditor";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

interface WorkAreaHighlight {
  id: number;
  icon: string;
  title_id: string;
  title_en: string;
  description_id: string;
  description_en: string;
  display_order: number;
  is_active: boolean;
  updated_at?: string;
}

export default function WorkAreaHighlightsManager() {
  const [items, setItems] = useState<WorkAreaHighlight[]>([]);
  const [loading, setLoading] = useState(false);
  const [translating, setTranslating] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    icon: "🗺️",
    title_id: "",
    title_en: "",
    description_id: "",
    description_en: "",
    display_order: 0,
    is_active: true,
  });
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const iconOptions = ["🗺️", "👥", "📊", "🌍", "💧", "🏠", "🎯", "📈", "🏆", "🌱", "🤝", "📱"];

  async function fetchItems() {
    const { data, error } = await supabase
      .from("work_area_highlights")
      .select("*")
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Gagal mengambil highlight:", error);
      setMessage({ type: 'error', text: 'Gagal memuat data' });
    } else if (data) {
      setItems(data);
    }
  }

  useEffect(() => {
    fetchItems();

    const channel = supabase
      .channel("work_area_highlights_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "work_area_highlights" }, fetchItems)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleTranslate = async (field: "title" | "description", direction: "id2en" | "en2id") => {
    const sourceField = direction === "id2en" 
      ? `${field}_id` as const 
      : `${field}_en` as const;
    const targetField = direction === "id2en" 
      ? `${field}_en` as const 
      : `${field}_id` as const;
    
    const sourceText = formData[sourceField];
    if (!sourceText.trim()) return;

    setTranslating(`${field}_${direction}`);
    try {
      const translated = await translateText(sourceText, direction === "id2en" ? "en" : "id");
      setFormData(prev => ({
        ...prev,
        [targetField]: translated
      }));
      setMessage({ type: 'success', text: 'Berhasil diterjemahkan!' });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setTranslating(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const payload = {
      icon: formData.icon || "🗺️",
      title_id: formData.title_id,
      title_en: formData.title_en,
      description_id: formData.description_id,
      description_en: formData.description_en,
      display_order: formData.display_order,
      is_active: formData.is_active,
      updated_at: new Date().toISOString(),
    };

    try {
      if (editingId) {
        const { error } = await supabase.from("work_area_highlights").update(payload).eq("id", editingId);
        if (error) throw error;
        setMessage({ type: 'success', text: 'Highlight berhasil diperbarui!' });
      } else {
        const { error } = await supabase.from("work_area_highlights").insert([payload]);
        if (error) throw error;
        setMessage({ type: 'success', text: 'Highlight berhasil ditambahkan!' });
      }
      resetForm();
      await fetchItems();
    } catch (err: any) {
      setMessage({ type: 'error', text: 'Gagal menyimpan: ' + err.message });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      icon: "🗺️",
      title_id: "",
      title_en: "",
      description_id: "",
      description_en: "",
      display_order: items.length + 1,
      is_active: true,
    });
  };

  const handleEdit = (item: WorkAreaHighlight) => {
    setEditingId(item.id);
    setFormData({
      icon: item.icon || "🗺️",
      title_id: item.title_id || "",
      title_en: item.title_en || "",
      description_id: item.description_id || "",
      description_en: item.description_en || "",
      display_order: item.display_order || 0,
      is_active: item.is_active !== undefined ? item.is_active : true,
    });
  };

  const handleCancel = () => {
    resetForm();
  };

  const handleToggleActive = async (id: number, current: boolean) => {
    const { error } = await supabase
      .from("work_area_highlights")
      .update({ is_active: !current, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      alert("Gagal mengubah status: " + error.message);
    } else {
      await fetchItems();
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus highlight ini?")) return;
    const { error } = await supabase.from("work_area_highlights").delete().eq("id", id);
    if (error) {
      alert("Gagal menghapus: " + error.message);
    } else {
      await fetchItems();
    }
  };

  const moveUp = async (id: number, currentOrder: number) => {
    const prevItem = items.find(item => item.display_order === currentOrder - 1);
    if (!prevItem) return;
    
    const { error: firstError } = await supabase.from("work_area_highlights").update({ display_order: currentOrder }).eq("id", prevItem.id);
    if (firstError) { setMessage({ type: 'error', text: 'Gagal mengurutkan: ' + firstError.message }); return; }
    const { error: secondError } = await supabase.from("work_area_highlights").update({ display_order: currentOrder - 1 }).eq("id", id);
    if (secondError) setMessage({ type: 'error', text: 'Gagal mengurutkan: ' + secondError.message });
    await fetchItems();
  };

  const moveDown = async (id: number, currentOrder: number) => {
    const nextItem = items.find(item => item.display_order === currentOrder + 1);
    if (!nextItem) return;
    
    const { error: firstError } = await supabase.from("work_area_highlights").update({ display_order: currentOrder }).eq("id", nextItem.id);
    if (firstError) { setMessage({ type: 'error', text: 'Gagal mengurutkan: ' + firstError.message }); return; }
    const { error: secondError } = await supabase.from("work_area_highlights").update({ display_order: currentOrder + 1 }).eq("id", id);
    if (secondError) setMessage({ type: 'error', text: 'Gagal mengurutkan: ' + secondError.message });
    await fetchItems();
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">2. Kelola Highlight Wilayah Kerja (Info Cards)</h2>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-[#DBEAFE] text-[#1565C0]' : message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-[#DBEAFE] text-[#1565C0]'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 border-b pb-4">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-gray-700">
            {editingId ? "Edit Highlight" : "TAMBAH HIGHLIGHT BARU"}
          </h3>
          {editingId && (
            <button type="button" onClick={handleCancel} className="text-xs text-gray-500 underline hover:text-gray-700">
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Icon Emoji</label>
            <input
              type="text"
              value={formData.icon}
              onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              maxLength={5}
            />
            <div className="flex flex-wrap gap-1 mt-1">
              {iconOptions.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setFormData({ ...formData, icon })}
                  className={`text-sm p-1 rounded border ${formData.icon === icon ? 'bg-[#1565C0] text-white border-[#1565C0]' : 'bg-gray-50 hover:bg-gray-100 border-gray-200'}`}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Urutan Tampil</label>
            <input
              type="number"
              value={formData.display_order}
              onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
            <p className="text-[10px] text-gray-500 mt-1">Semakin kecil angka, semakin atas tampilannya.</p>
          </div>
          <div className="flex items-end">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="w-4 h-4"
              />
              <label className="text-sm text-gray-700">Aktif (tampil di website)</label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Judul (Indonesia)</label>
            <input
              type="text"
              required
              value={formData.title_id}
              onChange={(e) => setFormData({ ...formData, title_id: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Jangkauan Luas"
            />
            <div className="mt-1">
              <button
                type="button"
                onClick={() => handleTranslate("title", "id2en")}
                disabled={translating === "title_id2en" || !formData.title_id.trim()}
                className="text-xs px-3 py-1 bg-[#DBEAFE] text-[#1565C0] rounded hover:bg-[#DBEAFE] disabled:opacity-50 transition"
              >
                {translating === "title_id2en" ? "Menerjemahkan..." : "🇮🇩 → 🇺🇸 Terjemahkan ke EN"}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Judul (Inggris)</label>
            <input
              type="text"
              required
              value={formData.title_en}
              onChange={(e) => setFormData({ ...formData, title_en: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Wide Coverage"
            />
            <div className="mt-1">
              <button
                type="button"
                onClick={() => handleTranslate("title", "en2id")}
                disabled={translating === "title_en2id" || !formData.title_en.trim()}
                className="text-xs px-3 py-1 bg-[#DBEAFE] text-[#1565C0] rounded hover:bg-[#DBEAFE] disabled:opacity-50 transition"
              >
                {translating === "title_en2id" ? "Menerjemahkan..." : "🇺🇸 → 🇮🇩 Terjemahkan ke ID"}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Deskripsi (Indonesia)</label>
            <RichTextEditor
              value={formData.description_id}
              onChange={(value) => setFormData({ ...formData, description_id: value })}
              placeholder="Tulis deskripsi dalam bahasa Indonesia..."
              height={200}
            />
            <div className="mt-1">
              <button
                type="button"
                onClick={() => handleTranslate("description", "id2en")}
                disabled={translating === "description_id2en" || !formData.description_id.trim()}
                className="text-xs px-3 py-1 bg-[#DBEAFE] text-[#1565C0] rounded hover:bg-[#DBEAFE] disabled:opacity-50 transition"
              >
                {translating === "description_id2en" ? "Menerjemahkan..." : "🇮🇩 → 🇺🇸 Terjemahkan ke EN"}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Deskripsi (Inggris)</label>
            <RichTextEditor
              value={formData.description_en}
              onChange={(value) => setFormData({ ...formData, description_en: value })}
              placeholder="Write description in English..."
              height={200}
            />
            <div className="mt-1">
              <button
                type="button"
                onClick={() => handleTranslate("description", "en2id")}
                disabled={translating === "description_en2id" || !formData.description_en.trim()}
                className="text-xs px-3 py-1 bg-[#DBEAFE] text-[#1565C0] rounded hover:bg-[#DBEAFE] disabled:opacity-50 transition"
              >
                {translating === "description_en2id" ? "Menerjemahkan..." : "🇺🇸 → 🇮🇩 Terjemahkan ke ID"}
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-[#1565C0] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#142D4E] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Menyimpan...' : editingId ? 'Update Highlight' : 'Tambah Highlight'}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Highlight</h3>
        {items.length === 0 ? (
          <p className="text-gray-500 text-sm">Belum ada highlight. Tambahkan di atas.</p>
        ) : (
          <div className="divide-y space-y-2 max-h-[500px] overflow-y-auto pr-2">
            {items.map((item) => (
              <div key={item.id} className="pt-2 flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-lg">{item.icon}</span>
                    <span className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded">#{item.display_order}</span>
                    <span className="text-sm font-bold">{item.title_id}</span>
                    <span className="text-xs text-gray-500">({item.title_en})</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      item.is_active ? "bg-[#DBEAFE] text-[#1565C0]" : "bg-gray-200 text-gray-500"
                    }`}>
                      {item.is_active ? "Tampil" : "Disembunyikan"}
                    </span>
                  </div>
                  <div 
                    className="text-xs text-gray-500 line-clamp-2 mt-0.5"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml((item.description_id || "").substring(0, 150) + "...") }}
                  />
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => moveUp(item.id, item.display_order)}
                    className="text-gray-500 hover:text-gray-600 text-sm"
                    title="Naik"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveDown(item.id, item.display_order)}
                    className="text-gray-500 hover:text-gray-600 text-sm"
                    title="Turun"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item.id, item.is_active)}
                    className={`text-xs font-bold hover:underline ${item.is_active ? "text-gray-500" : "text-[#1565C0]"}`}
                  >
                    {item.is_active ? "Sembunyikan" : "Tampilkan"}
                  </button>
                  <button type="button" onClick={() => handleEdit(item)} className="text-[#1565C0] text-xs font-bold hover:underline">Edit</button>
                  <button type="button" onClick={() => handleDelete(item.id)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-4">
        <h3 className="text-xs font-bold text-gray-700 mb-2">📌 Catatan</h3>
        <ul className="text-xs text-gray-500 space-y-1 list-disc pl-4">
          <li>Setiap highlight akan muncul sebagai card info pada halaman &ldquo;Wilayah Kerja&rdquo;.</li>
          <li>Gunakan emoji untuk icon yang menarik.</li>
          <li>Highlight yang <strong>Aktif</strong> akan ditampilkan, yang <strong>Non-aktif</strong> akan disembunyikan.</li>
          <li>Urutan tampil menentukan posisi card pada halaman.</li>
          <li>📝 <strong>Rich Text Editor</strong> mendukung bold, italic, heading, list, link, dan lainnya.</li>
          <li>🌐 Klik tombol translate untuk otomatis menerjemahkan konten ID↔EN.</li>
        </ul>
      </div>
    </div>
  );
}
