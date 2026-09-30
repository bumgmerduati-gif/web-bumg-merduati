"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { optimizeImage } from "@/lib/optimizeImage";
import type { Initiative } from "@/types";

export default function InitiativesManager() {
  const [items, setItems] = useState<Initiative[]>([]);
  const [form, setForm] = useState({ title: "", description: "", credit: "", is_active: true });
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = async () => {
    const { data, error } = await supabase.from("initiatives").select("*").order("created_at", { ascending: false });
    if (error) {
      console.error("Gagal memuat inisiatif di admin:", {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
      setMessage(`${error.message} (jalankan migration supabase/initiatives.sql)`);
    } else {
      setItems(data || []);
    }
  };
  useEffect(() => { load(); }, []);

  const reset = () => { setForm({ title: "", description: "", credit: "", is_active: true }); setFile(null); setEditing(null); };
  const upload = async (f: File) => {
    // Kompresi di klien sebelum upload; nama file memakai hasil optimasi
    // agar ekstensi selalu cocok dengan isi file.
    const file = await optimizeImage(f);
    const name = `${Date.now()}_${file.name.replace(/\s+/g, "_")}`;
    const { error } = await supabase.storage.from("media").upload(name, file);
    if (error) throw error;
    return supabase.storage.from("media").getPublicUrl(name).data.publicUrl;
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) return setMessage("Judul dan deskripsi wajib diisi.");
    setBusy(true); setMessage("");
    try {
      const current = items.find((x) => x.id === editing);
      const image_url = file ? await upload(file) : current?.image_url || null;
      const payload = { title: form.title.trim(), description: form.description.trim(), credit: form.credit.trim() || null, image_url, is_active: form.is_active, updated_at: new Date().toISOString() };
      const result = editing ? await supabase.from("initiatives").update(payload).eq("id", editing) : await supabase.from("initiatives").insert([{ ...payload, created_at: new Date().toISOString() }]);
      if (result.error) throw result.error;
      reset(); await load(); setMessage("Inisiatif berhasil disimpan.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Gagal menyimpan inisiatif."); }
    finally { setBusy(false); }
  };
  const edit = (item: Initiative) => { setEditing(item.id); setForm({ title: item.title, description: item.description, credit: item.credit || "", is_active: item.is_active !== false }); setFile(null); };
  const remove = async (id: number) => { if (!confirm("Hapus inisiatif ini?")) return; const { error } = await supabase.from("initiatives").delete().eq("id", id); if (error) setMessage(error.message); else load(); };

  return <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
    <form onSubmit={save} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
      <h2 className="text-sm font-bold border-b pb-2">{editing ? "Edit Inisiatif" : "Tambah Inisiatif"}</h2>
      <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border rounded-lg p-2 text-sm" placeholder="Judul inisiatif" />
      <textarea required rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border rounded-lg p-2 text-sm" placeholder="Deskripsi inisiatif" />
      <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full text-xs" />
      <input value={form.credit} onChange={(e) => setForm({ ...form, credit: e.target.value })} className="w-full border rounded-lg p-2 text-sm" placeholder="Kredit gambar" />
      <label className="flex gap-2 text-xs font-bold"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Tampilkan di website</label>
      <div className="flex gap-2"><button disabled={busy} className="flex-1 bg-[#1d4e89] text-white font-bold text-sm py-2 rounded-lg">{busy ? "Menyimpan..." : editing ? "Update" : "Simpan"}</button>{editing && <button type="button" onClick={reset} className="px-3 border rounded-lg text-sm">Batal</button>}</div>
      {message && <p className="text-xs text-gray-600">{message}</p>}
    </form>
    <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm"><h2 className="text-sm font-bold border-b pb-2 mb-4">Daftar Inisiatif</h2>{items.length === 0 ? <p className="text-sm text-gray-400">Belum ada inisiatif.</p> : <div className="space-y-3">{items.map((item) => <div key={item.id} className="border rounded-xl p-3 flex gap-3 items-start">{item.image_url && <img src={item.image_url} alt={item.title} className="w-20 h-20 object-cover rounded-lg" />}<div className="flex-1"><p className="font-bold text-sm">{item.title}</p><p className="text-xs text-gray-500 line-clamp-2">{item.description}</p><span className="text-[10px] text-gray-500">{item.is_active === false ? "Disembunyikan" : "Tampil"}</span></div><div className="flex gap-3"><button onClick={() => edit(item)} className="text-amber-600 text-xs font-bold">Edit</button><button onClick={() => remove(item.id)} className="text-red-600 text-xs font-bold">Hapus</button></div></div>)}</div>}</div>
  </div>;
}
