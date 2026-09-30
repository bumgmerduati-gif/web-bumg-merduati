"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { translateText } from "@/lib/translate";
import RichTextEditor from "./RichTextEditor";

interface AboutItem {
  id: number;
  key: string;
  title_id: string;
  title_en: string;
  content_id: string;
  content_en: string;
  display_order: number;
  is_active: boolean;
  updated_at?: string;
}

export default function AboutManager() {
  const [items, setItems] = useState<AboutItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [translating, setTranslating] = useState<"id2en" | "en2id" | "id2en_title" | "en2id_title" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    key: "",
    title_id: "",
    title_en: "",
    content_id: "",
    content_en: "",
    display_order: 0,
    is_active: true,
  });
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const handleTranslateTitle = async (direction: "id2en" | "en2id") => {
    const sourceText = direction === "id2en" ? formData.title_id : formData.title_en;
    if (!sourceText.trim()) return;
    setTranslating(direction);
    try {
      const translated = await translateText(sourceText, direction === "id2en" ? "en" : "id");
      setFormData(prev => ({
        ...prev,
        [direction === "id2en" ? "title_en" : "title_id"]: translated
      }));
      setMessage({ type: 'success', text: 'Judul berhasil diterjemahkan!' });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setTranslating(null);
    }
  };

  const handleTranslateContent = async (direction: "id2en" | "en2id") => {
    const sourceText = direction === "id2en" ? formData.content_id : formData.content_en;
    if (!sourceText.trim()) return;
    setTranslating(direction);
    try {
      const translated = await translateText(sourceText, direction === "id2en" ? "en" : "id");
      setFormData(prev => ({
        ...prev,
        [direction === "id2en" ? "content_en" : "content_id"]: translated
      }));
      setMessage({ type: 'success', text: 'Konten berhasil diterjemahkan!' });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setTranslating(null);
    }
  };

  const keyGuide = [
    { key: "tentang", label_id: "Tentang Timang", label_en: "About Timang" },
    { key: "visi_misi", label_id: "Visi & Misi", label_en: "Vision & Mission" },
    { key: "legal_status", label_id: "Status Hukum & Tata Kelola", label_en: "Legal Status & Governance" },
    { key: "nilai", label_id: "Empat Prinsip Panduan Kami", label_en: "Our Four Guiding Principles" },
    { key: "geography", label_id: "Wilayah Kerja", label_en: "Geographic Areas of Work" },
    { key: "summary", label_id: "Ringkasan Pengalaman Lapangan", label_en: "Summary of Field Experience" },
    { key: "experiences", label_id: "Pengalaman Terpilih", label_en: "Selected Experience" },
    { key: "leadership", label_id: "Kepemimpinan & Kapasitas Teknis", label_en: "Leadership & Technical Capacity" },
    { key: "partnership", label_id: "Kemitraan Lokal Kami", label_en: "Our Local Partnerships" },
    { key: "direction", label_id: "Arah Strategis Kami", label_en: "Our Strategic Direction" },
    { key: "relevance", label_id: "Mengapa Timang Relevan", label_en: "Why Timang Is Relevant" },
    { key: "contact", label_id: "Kontak & Referensi", label_en: "Contact & References" },
  ];

  const generateKey = (title: string) => {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  };

  async function fetchItems() {
    const { data, error } = await supabase
      .from("about_content")
      .select("*")
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Gagal mengambil konten:", error);
      setMessage({ type: 'error', text: 'Gagal memuat data' });
    } else if (data) {
      setItems(data);
    }
  }

  useEffect(() => {
    fetchItems();

    const channel = supabase
      .channel("about_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "about_content" }, fetchItems)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    let key = formData.key.trim();
    if (!key) {
      key = generateKey(formData.title_id || formData.title_en || "section");
    }

    if (!editingId) {
      const existing = items.find(item => item.key === key);
      if (existing) {
        setMessage({ type: 'error', text: `Key "${key}" sudah digunakan. Gunakan key yang berbeda.` });
        setLoading(false);
        return;
      }
    } else {
      const existing = items.find(item => item.key === key && item.id !== editingId);
      if (existing) {
        setMessage({ type: 'error', text: `Key "${key}" sudah digunakan. Gunakan key yang berbeda.` });
        setLoading(false);
        return;
      }
    }

    const payload = {
      key,
      title_id: formData.title_id,
      title_en: formData.title_en,
      content_id: formData.content_id,
      content_en: formData.content_en,
      display_order: formData.display_order,
      is_active: formData.is_active,
      updated_at: new Date().toISOString(),
    };

    let error;
    if (editingId) {
      const result = await supabase
        .from("about_content")
        .update(payload)
        .eq("id", editingId);
      error = result.error;
    } else {
      const result = await supabase.from("about_content").insert([payload]);
      error = result.error;
    }

    if (error) {
      setMessage({ type: 'error', text: 'Gagal menyimpan: ' + error.message });
    } else {
      setMessage({ type: 'success', text: editingId ? 'Konten berhasil diperbarui!' : 'Konten berhasil ditambahkan!' });
      resetForm();
      fetchItems();
    }
    setLoading(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      key: "",
      title_id: "",
      title_en: "",
      content_id: "",
      content_en: "",
      display_order: items.length + 1,
      is_active: true,
    });
  };

  const handleEdit = (item: AboutItem) => {
    setEditingId(item.id);
    setFormData({
      key: item.key,
      title_id: item.title_id || "",
      title_en: item.title_en || "",
      content_id: item.content_id || "",
      content_en: item.content_en || "",
      display_order: item.display_order || 0,
      is_active: item.is_active !== undefined ? item.is_active : true,
    });
  };

  const handleCancel = () => {
    resetForm();
  };

  const handleToggleActive = async (id: number, current: boolean) => {
    const { error } = await supabase
      .from("about_content")
      .update({ is_active: !current })
      .eq("id", id);
    if (error) {
      alert("Gagal mengubah status: " + error.message);
    } else {
      fetchItems();
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus konten ini?")) return;
    const { error } = await supabase.from("about_content").delete().eq("id", id);
    if (error) {
      alert("Gagal menghapus: " + error.message);
    } else {
      fetchItems();
    }
  };

  const moveUp = async (id: number, currentOrder: number) => {
    const prevItem = items.find(item => item.display_order === currentOrder - 1);
    if (!prevItem) return;
    
    await supabase
      .from("about_content")
      .update({ display_order: currentOrder })
      .eq("id", prevItem.id);
    
    await supabase
      .from("about_content")
      .update({ display_order: currentOrder - 1 })
      .eq("id", id);
    
    fetchItems();
  };

  const moveDown = async (id: number, currentOrder: number) => {
    const nextItem = items.find(item => item.display_order === currentOrder + 1);
    if (!nextItem) return;
    
    await supabase
      .from("about_content")
      .update({ display_order: currentOrder })
      .eq("id", nextItem.id);
    
    await supabase
      .from("about_content")
      .update({ display_order: currentOrder + 1 })
      .eq("id", id);
    
    fetchItems();
  };

  const existingKeys = items.map(item => item.key);
  const missingKeys = keyGuide.filter(guide => !existingKeys.includes(guide.key));

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Kelola Konten &ldquo;Tentang Kami&rdquo;</h2>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <p className="font-bold text-blue-800 mb-2">📌 Key yang Direkomendasikan untuk Menu Tentang:</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {keyGuide.map((guide) => (
            <div key={guide.key} className="flex items-center gap-2 text-xs">
              <span className={`px-2 py-0.5 rounded ${existingKeys.includes(guide.key) ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'}`}>
                {guide.key}
              </span>
              <span className="text-gray-600">{guide.label_id}</span>
              {existingKeys.includes(guide.key) && <span className="text-green-500">✓</span>}
            </div>
          ))}
        </div>
        {missingKeys.length > 0 && (
          <p className="text-xs text-blue-600 mt-2">
            💡 Belum ada data untuk: {missingKeys.map(k => k.key).join(', ')}. Silakan tambahkan.
          </p>
        )}
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-green-100 text-green-700' : message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 border-b pb-4">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold text-gray-700">
            {editingId ? "Edit Konten" : "TAMBAH KONTEN BARU"}
          </h3>
          {editingId && (
            <button type="button" onClick={handleCancel} className="text-xs text-gray-500 underline hover:text-gray-700">
              Batal Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Key (identifier)</label>
            <input
              type="text"
              value={formData.key}
              onChange={(e) => setFormData({ ...formData, key: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="tentang, sejarah, visi_misi, nilai, struktur, penghargaan"
              disabled={!!editingId}
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Gunakan key yang direkomendasikan di atas. Jika kosong, akan otomatis dibuat dari judul.
            </p>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Urutan Tampil</label>
            <input
              type="number"
              value={formData.display_order}
              onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
            />
            <p className="text-[10px] text-gray-400 mt-1">Semakin kecil angka, semakin atas tampilannya.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Judul (Indonesia)</label>
            <input
              type="text"
              required
              value={formData.title_id}
              onChange={(e) => {
                const val = e.target.value;
                setFormData({ ...formData, title_id: val });
                if (!formData.key && !editingId) {
                  setFormData(prev => ({ ...prev, key: generateKey(val) }));
                }
              }}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="Sejarah Kami"
            />
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => handleTranslateTitle("id2en")}
                disabled={translating === "id2en" || translating === "id2en_title" || !formData.title_id.trim()}
                className="text-xs px-3 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50 transition"
              >
                {translating === "id2en" ? "Menerjemahkan..." : "🇮🇩 → 🇺🇸 Terjemahkan ke EN"}
              </button>
              <button
                type="button"
                onClick={() => handleTranslateTitle("en2id")}
                disabled={translating === "en2id" || translating === "en2id_title" || !formData.title_en.trim()}
                className="text-xs px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 disabled:opacity-50 transition"
              >
                {translating === "en2id" ? "Menerjemahkan..." : "🇺🇸 → 🇮🇩 Terjemahkan ke ID"}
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
              placeholder="Our History"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Konten (Indonesia)</label>
            <RichTextEditor
              value={formData.content_id}
              onChange={(value) => setFormData({ ...formData, content_id: value })}
              placeholder="Tulis konten dalam bahasa Indonesia..."
              height={250}
            />
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => handleTranslateContent("id2en")}
                disabled={translating === "id2en" || !formData.content_id.trim()}
                className="text-xs px-3 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200 disabled:opacity-50 transition"
              >
                {translating === "id2en" ? "Menerjemahkan..." : "🇮🇩 → 🇺🇸 Terjemahkan ke EN"}
              </button>
              <button
                type="button"
                onClick={() => handleTranslateContent("en2id")}
                disabled={translating === "en2id" || !formData.content_en.trim()}
                className="text-xs px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 disabled:opacity-50 transition"
              >
                {translating === "en2id" ? "Menerjemahkan..." : "🇺🇸 → 🇮🇩 Terjemahkan ke ID"}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Konten (Inggris)</label>
            <RichTextEditor
              value={formData.content_en}
              onChange={(value) => setFormData({ ...formData, content_en: value })}
              placeholder="Write content in English..."
              height={250}
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={formData.is_active}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
            className="w-4 h-4"
          />
          <label className="text-sm text-gray-700">Aktif (ditampilkan di halaman depan dan menu tentang)</label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-[#1d4e89] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#153a66] disabled:opacity-50 transition-colors"
        >
          {loading ? 'Menyimpan...' : editingId ? 'Update Konten' : 'Tambah Konten'}
        </button>
      </form>

      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Konten</h3>
        {items.length === 0 ? (
          <p className="text-gray-500 text-sm">Belum ada konten.</p>
        ) : (
          <div className="divide-y space-y-2 max-h-[500px] overflow-y-auto pr-2">
            {items.map((item) => {
              const guide = keyGuide.find(g => g.key === item.key);
              return (
                <div key={item.id} className="pt-2 flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded">{item.key}</span>
                      {guide && (
                        <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                          {guide.label_id}
                        </span>
                      )}
                      <span className="text-sm font-bold">{item.title_id}</span>
                      <span className="text-xs text-gray-400">({item.title_en})</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        item.is_active ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-500"
                      }`}>
                        {item.is_active ? "Tampil" : "Disembunyikan"}
                      </span>
                    </div>
                    <div 
                      className="text-xs text-gray-500 line-clamp-2 mt-0.5"
                      dangerouslySetInnerHTML={{ __html: item.content_id?.substring(0, 150) + '...' }}
                    />
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => moveUp(item.id, item.display_order)}
                      className="text-gray-400 hover:text-gray-600 text-sm"
                      title="Naik"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => moveDown(item.id, item.display_order)}
                      className="text-gray-400 hover:text-gray-600 text-sm"
                      title="Turun"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => handleToggleActive(item.id, item.is_active)}
                      className={`text-xs font-bold hover:underline ${
                        item.is_active ? "text-gray-500" : "text-green-600"
                      }`}
                    >
                        {item.is_active ? "Sembunyikan" : "Tampilkan"}
                    </button>
                    <button onClick={() => handleEdit(item)} className="text-amber-600 text-xs font-bold hover:underline">Edit</button>
                    <button onClick={() => handleDelete(item.id)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 pt-4">
        <h3 className="text-xs font-bold text-gray-700 mb-2">📌 Catatan</h3>
        <ul className="text-xs text-gray-500 space-y-1 list-disc pl-4">
          <li>Setiap konten membutuhkan <strong>Key</strong> yang unik sebagai identifier.</li>
          <li>Key digunakan untuk menentukan halaman mana yang akan menampilkan konten tersebut.</li>
          <li>Untuk menu &ldquo;Profil Timang&rdquo; di halaman /tentang, gunakan key: <strong>tentang, visi_misi, legal_status, nilai, geography, summary, experiences, leadership, partnership, direction, relevance, contact</strong>.</li>
          <li>Konten akan muncul di halaman <code>/about/[key]</code> (contoh: <code>/about/visi_misi</code>).</li>
          <li>Konten yang <strong>Aktif</strong> akan muncul di halaman depan dan menu tentang.</li>
          <li>Urutan tampil menentukan posisi tab di halaman tentang.</li>
          <li>📝 <strong>Rich Text Editor</strong> mendukung bold, italic, heading, list, link, image, dan lainnya.</li>
        </ul>
      </div>
    </div>
  );
}