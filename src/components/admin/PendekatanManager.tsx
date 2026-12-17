"use client";

import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";
import { translateText } from "@/lib/translate";
import { APPROACH_ICONS, APPROACH_ICON_OPTIONS } from "@/lib/approachIcons";
import { approachGradient } from "@/lib/approachGradient";

interface ApproachItem {
  id: number;
  title_id: string;
  title_en: string;
  desc_id: string;
  desc_en: string;
  icon: string;
  icon_type?: string;
  icon_url?: string;
  color: string;
  bg: string;
  display_order: number;
}

const THEMES: Record<string, { color: string; bg: string }> = {
  blue: { color: "from-[#1565C0] to-[#142D4E]", bg: "bg-[#DBEAFE]" },
  emerald: { color: "from-[#10B981] to-[#1565C0]", bg: "bg-[#DBEAFE]" },
  purple: { color: "from-[#142D4E] to-[#1565C0]", bg: "bg-[#DBEAFE]" },
  amber: { color: "from-[#1565C0] to-[#10B981]", bg: "bg-[#DBEAFE]" },
};

function themeFromColor(color: string): string {
  if (color.includes("emerald")) return "emerald";
  if (color.includes("purple")) return "purple";
  if (color.includes("amber")) return "amber";
  return "blue";
}

function payloadFromItem(item: ApproachItem): Record<string, unknown> {
  const titleId = (item.title_id || item.title_en || "").trim();
  return {
    title_id: titleId || "Item Pendekatan",
    title_en: item.title_en || titleId,
    desc_id: item.desc_id || "",
    desc_en: item.desc_en || "",
    icon: item.icon || "hands",
    icon_type: item.icon_type === "custom" ? "custom" : "builtin",
    icon_url: item.icon_url || "",
    color: item.color || "from-[#1565C0] to-[#1565C0]",
    bg: item.bg || "bg-[#DBEAFE]",
    display_order: Number(item.display_order) || 0,
  };
}

async function remoteApproachIds(): Promise<Set<number>> {
  const { realClient } = await import("@/lib/clientBase");
  const { data, error } = await realClient.from("approach_items").select("id").limit(1000);
  if (error) throw error;
  return new Set(((data || []) as { id: number }[]).map((row) => Number(row.id)));
}

async function translateBestEffort(text: string, fallback = ""): Promise<string> {
  if (!text.trim()) return "";
  try {
    const translated = (await translateText(text.trim(), "en")).trim();
    return translated || fallback || text.trim();
  } catch (error) {
    console.warn("Terjemahan otomatis dilewati; simpan data tetap dijalankan.", error);
    return fallback || text.trim();
  }
}

export default function PendekatanManager() {
  const [items, setItems] = useState<ApproachItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [sectionTitleId, setSectionTitleId] = useState("Pendekatan Kami");
  const [formData, setFormData] = useState({
    title_id: "",
    desc_id: "",
    icon: "hands",
    theme: "blue",
    display_order: 0,
  });
  const [iconType, setIconType] = useState<"builtin" | "custom">("builtin");
  const [customIconUrl, setCustomIconUrl] = useState("");
  const [customIconFile, setCustomIconFile] = useState<File | null>(null);
  /**
   * Setelah pengguna mengubah/menambah/menghapus di sesi ini, jangan tampilkan
   * recovered-data lagi kalau remote kosong. (Recovered-data hanya untuk
   * menawarkan migrasi awal; pengguna yang sengaja menghapus item terakhir
   * tidak ingin item recovered muncul ulang.)
   */
  const recoveredSuppressedRef = useRef(false);

  async function fetchItems() {
    // Sudah ada mutasi di sesi ini → tampilkan kebenaran remote saja.
    if (recoveredSuppressedRef.current) {
      try {
        const { realClient, isRemoteConfigured } = await import("@/lib/clientBase");
        const { isLocalOnly } = await import("@/lib/clientFlags");
        if (isRemoteConfigured() && !(await isLocalOnly())) {
          const { data, error } = await realClient
            .from("approach_items")
            .select("*")
            .order("display_order", { ascending: true })
            .order("id", { ascending: true });
          if (!error && data) { setItems(data as ApproachItem[]); return; }
        }
      } catch { /* fallback hybrid di bawah */ }
    }

    const { data, error } = await supabase
      .from("approach_items")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      console.error("Gagal mengambil pendekatan:", error);
      setMessage({ type: "error", text: "Gagal memuat data pendekatan: " + error.message });
    } else if (data) {
      setItems(data);
    }
  }

  async function fetchSectionTitle() {
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .in("key", ["approach_title_id", "approach_title_en"]);

    if (error) {
      console.error("Gagal mengambil judul pendekatan:", error);
      return;
    }

    data?.forEach((row: { key: string; value: string }) => {
      if (row.key === "approach_title_id" && row.value) setSectionTitleId(row.value);
    });
  }

  useEffect(() => {
    fetchItems();
    fetchSectionTitle();

    const channel = supabase
      .channel("approach_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "approach_items" }, fetchItems)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      title_id: "",
      desc_id: "",
      icon: "hands",
      theme: "blue",
      display_order: 0,
    });
    setIconType("builtin");
    setCustomIconUrl("");
    setCustomIconFile(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (!formData.title_id.trim()) {
      setMessage({ type: "error", text: "Judul (Indonesia) wajib diisi." });
      setLoading(false);
      return;
    }

    try {
      const theme = THEMES[formData.theme] || THEMES.blue;
      const titleId = formData.title_id.trim();
      const descId = formData.desc_id.trim();
      const currentItem = editingId ? items.find((item) => item.id === editingId) : undefined;
      const [titleEn, descEn] = await Promise.all([
        translateBestEffort(titleId, currentItem?.title_en || titleId),
        translateBestEffort(descId, currentItem?.desc_en || descId),
      ]);

      const iconTypeToSave = iconType;
      let iconUrlToSave = customIconUrl;

      if (iconType === "custom") {
        if (customIconFile) {
          iconUrlToSave = await uploadMedia(customIconFile);
        }
        if (!iconUrlToSave) {
          throw new Error("Ikon kustom membutuhkan file atau URL.");
        }
      }

      const payload = {
        title_id: titleId,
        title_en: titleEn,
        desc_id: descId,
        desc_en: descEn,
        icon: iconTypeToSave === "builtin" ? formData.icon : "custom",
        icon_type: iconTypeToSave,
        icon_url: iconUrlToSave,
        color: theme.color,
        bg: theme.bg,
        display_order: Number(formData.display_order) || 0,
        updated_at: new Date().toISOString(),
      };

      // --- Sumber data: remote kosong? items yang tampil = recovered-data. ---
      // Kalau remote `approach_items` kosong, UPDATE/DELETE/INSERT per id
      // no-op. Salin dulu item recovered (id recovered TIDAK dikirim; remote
      // memberi id baru), dengan item ini diganti / ditambahkan.
      let remoteIds: Set<number>;
      try {
        remoteIds = await remoteApproachIds();
      } catch {
        remoteIds = new Set();
      }
      const remoteEmpty = remoteIds.size === 0;
      let result;

      if (editingId && remoteIds.has(editingId)) {
        result = await supabase.from("approach_items").update(payload).eq("id", editingId);
      } else if (editingId && remoteEmpty) {
        // Recovered-data item belum punya baris remote. Salin/migrasi semua
        // recovered item, item ini diganti payload baru; id recovered tidak dikirim.
        const recoveredInserts = items
          .filter((item) => item.id !== editingId)
          .map(payloadFromItem);
        recoveredInserts.push(payload);
        result = await supabase.from("approach_items").insert(recoveredInserts);
      } else if (!editingId && remoteEmpty) {
        // Pertahankan item recovered-data kalau remote kosong + tambahkan baru.
        const inserts = [...items.map(payloadFromItem), payload];
        result = await supabase.from("approach_items").insert(inserts);
      } else {
        result = await supabase.from("approach_items").insert([payload]);
      }

      if (result.error) throw result.error;

      recoveredSuppressedRef.current = true;
      setMessage({ type: "success", text: editingId ? "Item pendekatan diperbarui!" : "Item pendekatan ditambahkan!" });
      resetForm();
      await fetchItems();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : typeof err === "object" && err !== null && "message" in err ? String(err.message) : "Terjadi kesalahan yang tidak diketahui.";
      setMessage({ type: "error", text: "Gagal menyimpan: " + errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item: ApproachItem) => {
    setEditingId(item.id);
    setFormData({
      title_id: item.title_id,
      desc_id: item.desc_id,
      icon: item.icon,
      theme: themeFromColor(item.color),
      display_order: item.display_order,
    });
    const type = item.icon_type === "custom" ? "custom" : "builtin";
    setIconType(type);
    setCustomIconUrl(item.icon_url || "");
    setCustomIconFile(null);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Yakin ingin menghapus item pendekatan ini?")) return;
    try {
      recoveredSuppressedRef.current = true;
      let remoteIds: Set<number>;
      try {
        remoteIds = await remoteApproachIds();
      } catch {
        remoteIds = new Set();
      }

      if (remoteIds.has(id)) {
        // Item ada di remote: hapus baris nyata.
        const { error } = await supabase.from("approach_items").delete().eq("id", id);
        if (error) throw error;
        await fetchItems();
      } else if (remoteIds.size === 0) {
        // Remote kosong: items yang tampil = recovered-data. Agar penghapusan
        // persisten, salin item recovered lainnya ke remote MINUS item ini.
        const keep = items.filter((item) => item.id !== id).map(payloadFromItem);
        if (keep.length > 0) {
          const { error } = await supabase.from("approach_items").insert(keep);
          if (error) throw error;
          await fetchItems();
        } else {
          // Item recovered terakhir dihapus; kosongkan tampilan. (File
          // recovered-data bawaan tidak disentuh; remote kosong + recovered
          // akan muncul lagi hanya bila halaman dimuat ulang.)
          setItems([]);
        }
      } else {
        // Remote punya data tetapi id ini tidak ada di remote (id recovered
        // lama). Cukup refresh supaya tampilan mengikuti remote.
        await fetchItems();
      }

      if (editingId === id) resetForm();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : typeof err === "object" && err !== null && "message" in err ? String(err.message) : "Gagal menghapus.";
      alert("Gagal menghapus: " + errorMessage);
    }
  };

  const handleSaveTitle = async () => {
    setLoading(true);
    setMessage(null);

    const titleId = sectionTitleId.trim();
    if (!titleId) {
      setMessage({ type: "error", text: "Judul section (Indonesia) wajib diisi." });
      setLoading(false);
      return;
    }

    try {
      const translatedTitle = await translateText(titleId, "en");
      const updates = [
        { key: "approach_title_id", value: titleId },
        { key: "approach_title_en", value: translatedTitle },
      ];

      for (const item of updates) {
        const { error } = await supabase
          .from("site_settings")
          .upsert({ key: item.key, value: item.value, updated_at: new Date().toISOString() }, { onConflict: "key" });
        if (error) throw error;
      }
      setMessage({ type: "success", text: "Judul section berhasil disimpan!" });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan yang tidak diketahui.";
      setMessage({ type: "error", text: "Gagal menyimpan judul: " + errorMessage });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.type === "success" ? "bg-[#DBEAFE] text-[#1565C0]" : message.type === "error" ? "bg-red-100 text-red-700" : "bg-[#DBEAFE] text-[#1565C0]"}`}>
          {message.text}
        </div>
      )}

      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Judul Section</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Judul (Indonesia)</label>
            <input type="text" value={sectionTitleId} onChange={(e) => setSectionTitleId(e.target.value)} className="w-full border rounded-lg p-2 text-sm" />
          </div>
          <div>
            <p className="text-xs text-gray-500 mt-2">Versi English diterjemahkan otomatis saat disimpan.</p>
          </div>
        </div>
        <button type="button" onClick={handleSaveTitle} disabled={loading} className="bg-[#1565C0] text-white font-bold text-xs px-4 py-2 rounded-lg hover:bg-[#142D4E] disabled:opacity-50">
          {loading ? "Menyimpan..." : "Simpan Judul"}
        </button>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Kelola Item Pendekatan</h2>

        <form onSubmit={handleSubmit} className="space-y-4 border-b pb-5">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-gray-700">
              {editingId ? "Edit Item" : "TAMBAH ITEM BARU"}
            </h3>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-gray-500 underline hover:text-gray-700">
                Batal Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Judul Item (Indonesia)</label>
              <input type="text" required value={formData.title_id} onChange={(e) => setFormData({ ...formData, title_id: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Deskripsi (Indonesia)</label>
              <textarea rows={3} value={formData.desc_id} onChange={(e) => setFormData({ ...formData, desc_id: e.target.value })} className="w-full border rounded-lg p-2 text-sm" />
              <p className="text-[10px] text-gray-500 mt-1">Judul dan deskripsi English diterjemahkan otomatis saat disimpan.</p>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1">Ikon</label>

              <div className="flex gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => setIconType("builtin")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${iconType === "builtin" ? "border-[#1565C0] bg-[#1565C0]/10 text-[#1565C0]" : "border-gray-200 text-gray-500"}`}
                >
                  Ikon Bawaan
                </button>
                <button
                  type="button"
                  onClick={() => setIconType("custom")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${iconType === "custom" ? "border-[#1565C0] bg-[#1565C0]/10 text-[#1565C0]" : "border-gray-200 text-gray-500"}`}
                >
                  Ikon Kustom (Upload / URL)
                </button>
              </div>

              {iconType === "builtin" ? (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {APPROACH_ICON_OPTIONS.map((opt) => {
                    const Icon = opt.Icon;
                    const active = formData.icon === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setFormData({ ...formData, icon: opt.key })}
                        title={opt.label}
                        className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors ${active ? "border-[#1565C0] bg-[#1565C0]/10 text-[#1565C0]" : "border-gray-200 text-gray-500 hover:border-gray-300"}`}
                      >
                        <Icon className="text-lg" />
                        <span className="text-[9px] leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 mb-1">Upload File Ikon (SVG/PNG/JPG)</label>
                    <input
                      type="file"
                      accept="image/*,.svg"
                      onChange={(e) => setCustomIconFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-gray-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-600 mb-1">Atau tempel URL Ikon</label>
                    <input
                      type="url"
                      value={customIconUrl}
                      onChange={(e) => setCustomIconUrl(e.target.value)}
                      className="w-full border rounded-lg p-2 text-sm"
                      placeholder="https://example.com/icon.svg"
                    />
                  </div>
                  {(customIconFile || customIconUrl) && (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span>Preview:</span>
                      {customIconFile ? (
                        <img src={URL.createObjectURL(customIconFile)} alt="preview" className="w-8 h-8 object-contain rounded" />
                      ) : (
                        <img src={customIconUrl} alt="preview" className="w-8 h-8 object-contain rounded" />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Warna</label>
              <select value={formData.theme} onChange={(e) => setFormData({ ...formData, theme: e.target.value })} className="w-full border rounded-lg p-2 text-sm">
                <option value="blue">Biru</option>
                <option value="emerald">Hijau Emerald</option>
                <option value="purple">Ungu</option>
                <option value="amber">Kuning Amber</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Urutan Tampil</label>
              <input type="number" value={formData.display_order} onChange={(e) => setFormData({ ...formData, display_order: Number(e.target.value) })} className="w-full border rounded-lg p-2 text-sm" />
            </div>
          </div>

          <button type="submit" disabled={loading} className={`font-bold text-sm px-6 py-2 rounded-lg text-white ${editingId ? "bg-[#1565C0] hover:bg-[#142D4E]" : "bg-[#1565C0] hover:bg-[#142D4E]"} disabled:opacity-50`}>
            {loading ? "Menyimpan..." : editingId ? "Update Item" : "Tambah Item"}
          </button>
        </form>

        <div>
          <h3 className="text-sm font-bold text-gray-700 mb-2">Daftar Item</h3>
          {items.length === 0 ? (
            <p className="text-gray-500 text-sm">Belum ada item pendekatan.</p>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const Icon = APPROACH_ICONS[item.icon] || APPROACH_ICON_OPTIONS[0].Icon;
                const isCustom = item.icon_type === "custom" && item.icon_url;
                return (
                  <div key={item.id} className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${approachGradient(item.color)} text-white flex items-center justify-center text-lg flex-shrink-0 overflow-hidden`}>
                      {isCustom ? (
                        <img src={item.icon_url} alt="icon" className="w-6 h-6 object-contain" />
                      ) : (
                        <Icon />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-gray-800">{item.title_id}</span>
                        <span className="text-[10px] text-gray-500">#{item.display_order}</span>
                      </div>
                      <p className="text-xs text-gray-500 line-clamp-1">{item.title_en}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <button type="button" onClick={() => handleEdit(item)} className="text-[#1565C0] text-xs font-bold hover:underline">Edit</button>
                      <button type="button" onClick={() => handleDelete(item.id)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 pt-3">
          <p className="text-xs text-gray-500">
            💡 Item ini tampil pada section <b>Pendekatan Kami</b> di halaman beranda.
          </p>
        </div>
      </div>
    </div>
  );
}