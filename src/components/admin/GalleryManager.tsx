"use client";
import React, { useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { GalleryCategory, GalleryItem, Program } from "@/types";

type Props = {
  gallery: GalleryItem[]; programs: Program[]; galleryCategories: GalleryCategory[];
  setGalleryCategories: React.Dispatch<React.SetStateAction<GalleryCategory[]>>;
  galTitle: string; setGalTitle: (v: string) => void; galCategory: string; setGalCategory: (v: string) => void;
  galCategoryId: number | null; setGalCategoryId: (v: number | null) => void; galProgramId: number | null; setGalProgramId: (v: number | null) => void;
  galImage: File | null; setGalImage: (f: File | null) => void; galImages: File[]; setGalImages: (f: File[]) => void;
  galCredit: string; setGalCredit: (v: string) => void; loading: boolean; editingGalleryId: number | null;
  handleAddGallery: (e: React.FormEvent) => Promise<void>; handleUpdateGallery: (e: React.FormEvent) => Promise<void>;
  handleClearGalleryPhoto: () => Promise<void>;
  handleStartEditGallery: (item: GalleryItem) => void; handleCancelEditGallery: () => void;
  handleDelete: (table: string, id: number, callback: () => void) => void; fetchGallery: () => void;
};

export default function GalleryManager(p: Props) {
  const editing = p.editingGalleryId !== null;
  const [filter, setFilter] = useState<number | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const visible = filter === null ? p.gallery : p.gallery.filter((x) => x.program_id === filter);
  const addCategory = async () => {
    const name = newCategory.trim(); if (!name) return;
    const { data, error } = await supabase.from("gallery_categories").insert({ name }).select().single();
    if (error) {
      alert(`${error.message}\n\nJalankan migration: supabase/gallery_program_categories.sql`);
    } else if (data) {
      p.setGalleryCategories((old) => [...old, data]);
      p.setGalCategory(data.name);
      p.setGalCategoryId(data.id);
      setNewCategory("");
    }
  };
  const renameCategory = async (cat: GalleryCategory) => {
    const name = prompt("Nama kategori baru", cat.name)?.trim(); if (!name || name === cat.name) return;
    const { data, error } = await supabase.from("gallery_categories").update({ name }).eq("id", cat.id).select().single();
    if (error) { alert(error.message); return; }
    const { error: galleryError } = await supabase.from("gallery").update({ category: name }).eq("category_id", cat.id);
    if (galleryError) alert(galleryError.message);
    if (data) p.setGalleryCategories((old) => old.map((x) => x.id === cat.id ? data : x));
  };
  const removeCategory = async (cat: GalleryCategory) => {
    if (!confirm(`Hapus kategori ${cat.name}?`)) return;
    const { error: clearGalleryError } = await supabase
      .from("gallery")
      .update({ category: "Kegiatan", category_id: null })
      .eq("category_id", cat.id);
    if (clearGalleryError) { alert(clearGalleryError.message); return; }
    const { error } = await supabase.from("gallery_categories").delete().eq("id", cat.id);
    if (error) alert(error.message); else p.setGalleryCategories((old) => old.filter((x) => x.id !== cat.id));
  };
  return <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
    <form onSubmit={editing ? p.handleUpdateGallery : p.handleAddGallery} className="bg-white p-6 rounded-2xl border shadow-sm space-y-4 h-fit">
      <div className="flex justify-between border-b pb-2"><h2 className="text-sm font-bold">{editing ? "Edit Foto Galeri" : "Tambah Foto Galeri"}</h2>{editing && <button type="button" onClick={p.handleCancelEditGallery} className="text-xs">Batal</button>}</div>
      <label className="block text-xs font-bold">Judul / Keterangan<input value={p.galTitle} onChange={(e) => p.setGalTitle(e.target.value)} className="w-full border rounded-lg p-2 mt-1 text-xs" placeholder="Kosongkan untuk memakai nama file" /></label>
      <label className="block text-xs font-bold">Program<select value={p.galProgramId ?? ""} onChange={(e) => p.setGalProgramId(e.target.value ? Number(e.target.value) : null)} className="w-full border rounded-lg p-2 mt-1 text-xs"><option value="">Tanpa program</option>{p.programs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <label className="block text-xs font-bold">Kategori<select value={p.galCategoryId ?? ""} onChange={(e) => { const c = p.galleryCategories.find((x) => x.id === Number(e.target.value)); p.setGalCategoryId(c?.id ?? null); p.setGalCategory(c?.name || "Kegiatan"); }} className="w-full border rounded-lg p-2 mt-1 text-xs"><option value="">Kategori lama / umum</option>{p.galleryCategories.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>{p.galleryCategories.length === 0 && <span className="block mt-1 text-[10px] font-normal text-[#1565C0]">Kategori belum tersedia. Jalankan migration gallery_program_categories.sql.</span>}</label>
      <div className="flex gap-2"><input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="min-w-0 flex-1 border rounded-lg p-2 text-xs" placeholder="Kategori baru" /><button type="button" onClick={addCategory} className="bg-[#1565C0] text-white rounded-lg px-3 text-xs">Tambah</button></div>
      <div className="flex flex-wrap gap-1">{p.galleryCategories.map((x) => <span key={x.id} className="text-[10px] bg-gray-100 px-2 py-1 rounded">{x.name} <button type="button" onClick={() => renameCategory(x)}>✎</button> <button type="button" onClick={() => removeCategory(x)} className="text-red-600">×</button></span>)}</div>
      <label className="block text-xs font-bold">Foto {editing ? "(opsional)" : "atau folder"}<input type="file" accept="image/*" required={!editing && !p.galImages.length} onChange={(e) => p.setGalImage(e.target.files?.[0] || null)} className="w-full text-xs mt-1" />{!editing && <input type="file" accept="image/*" multiple {...({ webkitdirectory: "true" } as React.InputHTMLAttributes<HTMLInputElement> & { webkitdirectory: string })} onChange={(e) => p.setGalImages(Array.from(e.target.files || []).filter((f) => f.type.startsWith("image/")))} className="w-full text-xs mt-2" />}<span className="block text-[10px] text-gray-500">Folder tersimpan sebagai file individual tanpa kompresi.</span></label>
      <label className="block text-xs font-bold">Kredit<input value={p.galCredit} onChange={(e) => p.setGalCredit(e.target.value)} className="w-full border rounded-lg p-2 mt-1 text-xs" /></label>
      {editing && p.gallery.find((x) => x.id === p.editingGalleryId)?.image_url && (
        <button type="button" disabled={p.loading} onClick={() => void p.handleClearGalleryPhoto()} className="text-red-600 text-[11px] font-bold hover:underline disabled:opacity-50">Kosongkan Foto</button>
      )}
      <button disabled={p.loading} className="bg-[#1565C0] text-white font-bold text-xs px-4 py-2 rounded-lg w-full">{p.loading ? "Mengunggah..." : editing ? "Simpan Perubahan" : "Simpan Foto Galeri"}</button>
    </form>
    <div className="md:col-span-2 bg-white p-6 rounded-2xl border shadow-sm space-y-4"><div className="flex gap-2"><h2 className="text-sm font-bold mr-auto">Foto Galeri ({visible.length})</h2><select value={filter ?? ""} onChange={(e) => setFilter(e.target.value ? Number(e.target.value) : null)} className="border rounded p-1 text-xs"><option value="">Semua program</option>{p.programs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></div>{visible.length === 0 ? <p className="text-xs text-gray-500 text-center">Belum ada foto galeri.</p> : <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">{visible.map((x) => <div key={x.id} className="border rounded-xl p-2 space-y-2 bg-gray-50"><img src={x.image_url} alt={x.title} className="w-full h-24 object-cover rounded-lg" /><p className="text-[10px] font-bold truncate">{x.title}</p><p className="text-[10px] text-[#1565C0] truncate">{x.program?.title || "Tanpa program"} · {x.category}</p><button type="button" onClick={() => p.handleStartEditGallery(x)} className="text-[#1565C0] text-[10px] mr-2">Edit</button><button type="button" onClick={() => p.handleDelete("gallery", x.id, p.fetchGallery)} className="text-red-600 text-[10px]">Hapus</button></div>)}</div>}</div>
  </div>;
}
