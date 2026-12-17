"use client";
import React from "react";
import type { DonationInfo } from "@/types";

interface Props {
  donation: DonationInfo;
  setDonation: React.Dispatch<React.SetStateAction<DonationInfo>>;
  qrisFile: File | null;
  setQrisFile: (f: File | null) => void;
  loading: boolean;
  handleUpdateDonation: (e: React.FormEvent) => Promise<void>;
}

export default function DonationManager({
  donation,
  setDonation,
  qrisFile,
  setQrisFile,
  loading,
  handleUpdateDonation,
}: Props) {
  return (
    <form onSubmit={handleUpdateDonation} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 max-w-xl mx-auto">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Rekening Donasi & Gambar QRIS</h2>
      <div>
        <label className="block text-xs font-bold text-gray-700 mb-1">Nama Bank</label>
        <input type="text" value={donation.bank_name} onChange={(e) => setDonation({ ...donation, bank_name: e.target.value })} className="w-full border rounded-lg p-2 text-xs" placeholder="Bank Syariah Indonesia (BSI)" />
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-700 mb-1">Nomor Rekening</label>
        <input type="text" value={donation.account_number} onChange={(e) => setDonation({ ...donation, account_number: e.target.value })} className="w-full border rounded-lg p-2 text-xs" placeholder="777-888-999" />
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-700 mb-1">Atas Nama Rekening</label>
        <input type="text" value={donation.account_holder} onChange={(e) => setDonation({ ...donation, account_holder: e.target.value })} className="w-full border rounded-lg p-2 text-xs" placeholder="BUMG Taman Siswa Merduati" />
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-700 mb-1">Gambar QRIS (Opsional)</label>
        <input type="file" accept="image/*" onChange={(e) => setQrisFile(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
      </div>
      {donation.qris_image_url && (
        <div className="mt-2">
          <p className="text-[10px] text-gray-500 mb-1">Gambar QRIS Saat Ini:</p>
          <img src={donation.qris_image_url} alt="QRIS" className="w-32 h-32 object-contain border rounded-lg" />
        </div>
      )}
      <button type="submit" disabled={loading} className="bg-[#1565C0] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#142D4E]">
        {loading ? "Menyimpan..." : "Simpan Pengaturan Donasi"}
      </button>
    </form>
  );
}