"use client";

import React from "react";
import type { CompanyInfo } from "@/types";

interface Props {
  info: CompanyInfo;
  setInfo: (info: CompanyInfo) => void;
  loading: boolean;
  handleUpdateInfo: (e: React.FormEvent) => Promise<void>;
}

export default function InfoManager({
  info,
  setInfo,
  loading,
  handleUpdateInfo,
}: Props) {
  return (
    <form onSubmit={handleUpdateInfo} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 max-w-3xl mx-auto">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Informasi Kontak & Alamat Lembaga</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-gray-700 mb-1">Alamat Kantor</label>
          <textarea
            rows={3}
            value={info.address || ""}
            onChange={(e) => setInfo({ ...info, address: e.target.value })}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="Nama jalan, gampong, kecamatan, kabupaten"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Email Resmi</label>
          <input
            type="email"
            value={info.email || ""}
            onChange={(e) => setInfo({ ...info, email: e.target.value })}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="info@bumgmerduati.com"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Nomor Telepon / WhatsApp</label>
          <input
            type="text"
            value={info.phone || ""}
            onChange={(e) => setInfo({ ...info, phone: e.target.value })}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="+62 8xx xxxx xxxx"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-gray-700 mb-1">Jam Operasional</label>
          <input
            type="text"
            value={info.hours || ""}
            onChange={(e) => setInfo({ ...info, hours: e.target.value })}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="Senin – Jumat, 08.00 – 16.00 WITA"
          />
        </div>
      </div>

      <div className="border-t border-gray-200 pt-4">
        <h3 className="text-sm font-bold text-gray-700 mb-3">Media Sosial</h3>
        <p className="text-xs text-gray-500 mb-3">Masukkan username atau URL dari akun media sosial Anda.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Facebook (username)</label>
            <input
              type="text"
              value={info.facebook || ""}
              onChange={(e) => setInfo({ ...info, facebook: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="bumgmerduati"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Instagram (@username)</label>
            <input
              type="text"
              value={info.instagram || ""}
              onChange={(e) => setInfo({ ...info, instagram: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="@bumgmerduati"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">YouTube (channel ID atau username)</label>
            <input
              type="text"
              value={info.youtube || ""}
              onChange={(e) => setInfo({ ...info, youtube: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="bumgmerduati"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">LinkedIn (nama halaman perusahaan)</label>
            <input
              type="text"
              value={info.linkedin || ""}
              onChange={(e) => setInfo({ ...info, linkedin: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="bumgmerduati"
            />
            <p className="text-[10px] text-gray-500 mt-1">
              Isi nama halaman perusahaannya saja (mis. <span className="font-mono">bumgmerduati</span>) —
              otomatis menjadi https://www.linkedin.com/company/bumgmerduati/. URL lengkap juga boleh ditempel.
            </p>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Twitter/X (@username)</label>
            <input
              type="text"
              value={info.twitter || ""}
              onChange={(e) => setInfo({ ...info, twitter: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="@bumgmerduati"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">WhatsApp (nomor dengan kode negara)</label>
            <input
              type="text"
              value={info.whatsapp || ""}
              onChange={(e) => setInfo({ ...info, whatsapp: e.target.value })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="+62 8xx xxxx xxxx"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-4">
        <h3 className="text-sm font-bold text-gray-700 mb-3">Lokasi Map (Koordinat)</h3>
        <p className="text-xs text-gray-500 mb-3">Dapatkan koordinat dari Google Maps (klik kanan pada lokasi → &ldquo;What&apos;s here?&rdquo;).</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Latitude</label>
            <input
              type="number"
              step="any"
              value={info.map_lat ?? ""}
              onChange={(e) => setInfo({ ...info, map_lat: parseFloat(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="5.5483"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Longitude</label>
            <input
              type="number"
              step="any"
              value={info.map_lng ?? ""}
              onChange={(e) => setInfo({ ...info, map_lng: parseFloat(e.target.value) || 0 })}
              className="w-full border rounded-lg p-2 text-sm"
              placeholder="95.3238"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="bg-[#1565C0] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#142D4E] disabled:opacity-50 transition-colors w-full md:w-auto"
      >
        {loading ? "Menyimpan..." : "Simpan Informasi Kontak"}
      </button>
    </form>
  );
}