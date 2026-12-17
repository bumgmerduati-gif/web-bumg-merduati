"use client";

import React from "react";
import type { Program } from "@/types";

interface Props {
  programs: Program[];
  progTitle: string;
  setProgTitle: (v: string) => void;
  progCategory: string;
  setProgCategory: (v: string) => void;
  progDesc: string;
  setProgDesc: (v: string) => void;
  progImage: File | null;
  setProgImage: (f: File | null) => void;
  progCredit: string;
  setProgCredit: (v: string) => void;
  loading: boolean;
  handleAddProgram: (e: React.FormEvent) => Promise<void>;
  handleUpdateProgram: (e: React.FormEvent) => Promise<void>;
  handleStartEditProgram: (program: Program) => void;
  handleCancelEditProgram: () => void;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchPrograms: () => void;
  editingProgramId: number | null;
  programCategories: string[];
}

export default function ProgramsManager({
  programs,
  progTitle,
  setProgTitle,
  progCategory,
  setProgCategory,
  progDesc,
  setProgDesc,
  progImage,
  setProgImage,
  progCredit,
  setProgCredit,
  loading,
  handleAddProgram,
  handleUpdateProgram,
  handleStartEditProgram,
  handleCancelEditProgram,
  handleDelete,
  fetchPrograms,
  editingProgramId,
  programCategories,
}: Props) {
  const isEditing = editingProgramId !== null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form
        onSubmit={isEditing ? handleUpdateProgram : handleAddProgram}
        className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900 border-b pb-2">
            {isEditing ? "Edit Program Unggulan" : "Tambah Program Unggulan"}
          </h2>
          {isEditing && (
            <button
              type="button"
              onClick={handleCancelEditProgram}
              className="text-xs text-gray-500 underline hover:text-gray-700"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Judul Program</label>
          <input
            type="text"
            required
            value={progTitle}
            onChange={(e) => setProgTitle(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Pemberdayaan Masyarakat Pesisir"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
          <select
            required
            value={progCategory}
            onChange={(e) => setProgCategory(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs bg-white"
          >
            <option value="">Pilih program fokus</option>
            {Array.from(new Set([...programCategories, progCategory].filter(Boolean))).map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
          {programCategories.length === 0 && (
            <p className="text-[10px] text-[#1565C0] mt-1">Belum ada program fokus. Tambahkan terlebih dahulu pada menu Program Fokus.</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Deskripsi</label>
          <textarea
            rows={4}
            required
            value={progDesc}
            onChange={(e) => setProgDesc(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Deskripsi singkat program..."
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Foto Program</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setProgImage(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-500"
          />
          {isEditing && !progImage && (
            <p className="text-[10px] text-gray-500 mt-1">Kosongkan bila ingin mempertahankan foto saat ini.</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kredit / Sumber Gambar</label>
          <input
            type="text"
            value={progCredit}
            onChange={(e) => setProgCredit(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Dokumentasi BUMG Taman Siswa Merduati"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-xs px-4 py-2 rounded-lg w-full text-white ${
            isEditing ? "bg-[#1565C0] hover:bg-[#142D4E]" : "bg-[#1565C0] hover:bg-[#142D4E]"
          }`}
        >
          {loading ? "Menyimpan..." : isEditing ? "Update Program" : "Simpan Program"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Program Unggulan</h2>
        {programs.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">Belum ada program unggulan.</p>
        ) : (
          <div className="space-y-3">
            {programs.map((item) => (
              <div key={item.id} className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                {item.image_url && (
                  <img src={item.image_url} alt={item.title} className="w-20 h-20 object-cover rounded-lg flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-gray-800">{item.title}</span>
                    {item.category && (
                      <span className="text-[10px] bg-[#DBEAFE] text-[#1565C0] font-bold px-2 py-0.5 rounded-full">{item.category}</span>
                    )}
                  </div>
                  {item.description && <p className="text-xs text-gray-500 line-clamp-2 mt-1">{item.description}</p>}
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button onClick={() => handleStartEditProgram(item)} className="text-[#1565C0] text-xs font-bold hover:underline">Edit</button>
                  <button onClick={() => handleDelete("programs", item.id, fetchPrograms)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}