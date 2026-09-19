"use client";

import React from "react";
import type { Partner } from "@/types";

interface Props {
  partners: Partner[];
  editingPartnerId: number | null;
  partnerName: string;
  setPartnerName: (v: string) => void;
  partnerLogoUrl: string;
  setPartnerLogoUrl: (v: string) => void;
  partnerLogoFile: File | null;
  setPartnerLogoFile: (f: File | null) => void;
  partnerCredit: string;
  setPartnerCredit: (v: string) => void;
  loading: boolean;
  handleStartEditPartner: (partner: Partner) => void;
  handleCancelEditPartner: () => void;
  handleSavePartner: (e: React.FormEvent) => Promise<void>;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchPartners: () => void;
  handleToggleVisibility: (partner: Partner) => Promise<void>;
}

export default function PartnersManager({
  partners,
  editingPartnerId,
  partnerName,
  setPartnerName,
  partnerLogoUrl,
  setPartnerLogoUrl,
  partnerLogoFile,
  setPartnerLogoFile,
  partnerCredit,
  setPartnerCredit,
  loading,
  handleStartEditPartner,
  handleCancelEditPartner,
  handleSavePartner,
  handleDelete,
  fetchPartners,
  handleToggleVisibility,
}: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form onSubmit={handleSavePartner} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
        <div className="flex justify-between items-center border-b pb-2">
          <h2 className="text-sm font-bold text-gray-900">
            {editingPartnerId ? "Edit Partner" : "Tambah Partner Baru"}
          </h2>
          {editingPartnerId && (
            <button type="button" onClick={handleCancelEditPartner} className="text-[10px] text-gray-500 underline font-bold">
              Batal Edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Nama Partner / Instansi</label>
          <input
            type="text"
            required
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: UN OCHA"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Upload File Logo</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setPartnerLogoFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Atau Gunakan URL Gambar</label>
          <input
            type="url"
            value={partnerLogoUrl}
            onChange={(e) => setPartnerLogoUrl(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="https://..."
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Sumber / Kredit Gambar</label>
          <input
            type="text"
            value={partnerCredit}
            onChange={(e) => setPartnerCredit(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Contoh: Logo resmi partner"
          />
          <p className="text-[10px] text-gray-400 mt-1">Akan ditampilkan di sisi kiri gambar.</p>
        </div>

        {(partnerLogoUrl || partnerLogoFile) && (
          <div className="mt-2 p-2 border rounded-lg bg-gray-50 text-center">
            <p className="text-[10px] text-gray-500 mb-1">Preview Logo:</p>
            <img
              src={partnerLogoFile ? URL.createObjectURL(partnerLogoFile) : partnerLogoUrl}
              alt="Preview"
              className="h-12 object-contain mx-auto"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-xs px-4 py-2.5 rounded-lg w-full text-white transition-colors ${
            editingPartnerId ? "bg-amber-600 hover:bg-amber-700" : "bg-[#1d4e89] hover:bg-[#153a66]"
          }`}
        >
          {loading ? "Menyimpan..." : editingPartnerId ? "Update Partner" : "Simpan Partner"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Mitra / Partners</h2>
        {partners.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">Belum ada partner terdaftar.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {partners.map((item) => (
              <div key={item.id} className="p-3 border rounded-xl bg-gray-50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-16 h-12 bg-white border rounded-lg p-1 flex items-center justify-center">
                    <img src={item.logo_url} alt={item.name} className="max-h-full max-w-full object-contain" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-800">{item.name}</span>
                    {item.credit && (
                      <p className="text-[10px] text-gray-400">📷 {item.credit}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleVisibility(item)}
                    className={`text-xs font-bold hover:underline ${item.is_visible === false ? "text-green-600" : "text-amber-600"}`}
                  >
                    {item.is_visible === false ? "Tampilkan" : "Sembunyikan"}
                  </button>
                  <button onClick={() => handleStartEditPartner(item)} className="text-amber-600 text-xs font-bold hover:underline">Edit</button>
                  <button onClick={() => handleDelete("partners", item.id, fetchPartners)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}