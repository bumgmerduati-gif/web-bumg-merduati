"use client";
import React from "react";
import type { InterventionArea } from "@/types";
import AdminInterventionMap from "./AdminInterventionMap";
import { JURONG_OPTIONS } from "@/lib/jurongs";

interface Props {
  areas: InterventionArea[];
  editingAreaId: number | null;
  kabupaten: string;
  setKabupaten: (v: string) => void;
  kecamatan: string;
  setKecamatan: (v: string) => void;
  desa: string;
  setDesa: (v: string) => void;
  lat: string;
  setLat: (v: string) => void;
  lng: string;
  setLng: (v: string) => void;
  progType: string;
  setProgType: (v: string) => void;
  beneficiaries: number;
  setBeneficiaries: (v: number) => void;
  areaStatus: string;
  setAreaStatus: (v: string) => void;
  loading: boolean;
  handleStartEditArea: (area: InterventionArea) => void;
  handleCancelEditArea: () => void;
  handleSaveIntervention: (e: React.FormEvent) => Promise<void>;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchInterventions: () => void;
}

export default function InterventionManager({
  areas,
  editingAreaId,
  kabupaten,
  setKabupaten,
  kecamatan,
  setKecamatan,
  desa,
  setDesa,
  lat,
  setLat,
  lng,
  setLng,
  progType,
  setProgType,
  beneficiaries,
  setBeneficiaries,
  areaStatus,
  setAreaStatus,
  loading,
  handleStartEditArea,
  handleCancelEditArea,
  handleSaveIntervention,
  handleDelete,
  fetchInterventions,
}: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form onSubmit={handleSaveIntervention} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-3 h-fit">
        <div className="flex justify-between items-center border-b pb-2">
          <h2 className="text-sm font-bold text-gray-900">{editingAreaId ? "Edit Titik Lokasi Intervensi" : "Tambah Titik Lokasi Intervensi"}</h2>
          {editingAreaId && (
            <button type="button" onClick={handleCancelEditArea} className="text-[10px] text-gray-500 underline font-bold">Batal Edit</button>
          )}
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Kabupaten / Kota</label>
          <input type="text" required value={kabupaten} onChange={(e) => setKabupaten(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Aceh Besar" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Kecamatan</label>
          <input type="text" required value={kecamatan} onChange={(e) => setKecamatan(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Ingin Jaya" />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Jurong</label>
          <select
            required
            value={desa}
            onChange={(e) => setDesa(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs bg-white"
          >
            <option value="">Pilih Jurong</option>
            {JURONG_OPTIONS.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
            {/* Data lama tidak dibuang; tetap bisa diedit kalau bukan satu dari lima Jurong. */}
            {desa && !(JURONG_OPTIONS as readonly string[]).includes(desa) && (
              <option value={desa}>{desa}</option>
            )}
          </select>
        </div>

        {/* Map Component untuk Search & Pick Location */}
        <AdminInterventionMap 
          lat={lat ? parseFloat(lat) : 0}
          lng={lng ? parseFloat(lng) : 0}
          onLocationChange={(newLat, newLng) => {
            setLat(newLat.toString());
            setLng(newLng.toString());
          }}
        />

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Latitude</label>
            <input type="number" step="any" required value={lat} onChange={(e) => setLat(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="5.5512" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Longitude</label>
            <input type="number" step="any" required value={lng} onChange={(e) => setLng(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="95.3211" />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-gray-700 mb-1">Fokus Program</label>
          <select value={progType} onChange={(e) => setProgType(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
            <option value="Pendampingan Sosial">Pendampingan Sosial</option>
            <option value="Edukasi & Pelatihan">Edukasi & Pelatihan</option>
            <option value="Advokasi Hak">Advokasi Hak</option>
            <option value="Kesehatan & Gizi">Kesehatan & Gizi</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Jumlah Penerima</label>
            <input type="number" value={beneficiaries} onChange={(e) => setBeneficiaries(parseInt(e.target.value) || 0)} className="w-full border rounded-lg p-2 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Status Intervensi</label>
            <select value={areaStatus} onChange={(e) => setAreaStatus(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
              <option value="Aktif">Aktif</option>
              <option value="Selesai">Selesai</option>
              <option value="Rencana">Rencana</option>
            </select>
          </div>
        </div>
        <button type="submit" disabled={loading} className={`font-bold text-xs px-4 py-2.5 rounded-lg w-full transition-colors mt-2 relative z-[2] ${editingAreaId ? "btn-outline-slide-fill-amber" : "btn-outline-slide-fill"}`}>
          {loading ? "Menyimpan..." : editingAreaId ? "Update Wilayah Intervensi" : "Tambah Titik Intervensi"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Wilayah Intervensi</h2>
        {areas.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">Belum ada titik wilayah intervensi.</p>
        ) : (
          <div className="divide-y space-y-3 pt-2 max-h-[500px] overflow-y-auto pr-2">
            {areas.map((a) => (
              <div key={a.id} className="pt-3 flex items-start justify-between gap-4">
                <div>
                  <div className="flex gap-2 items-center mb-1">
                    <span className="text-[10px] bg-[#DBEAFE] text-[#1565C0] font-bold px-2 py-0.5 rounded">{a.kabupaten}</span>
                    <span className="text-[10px] bg-[#DBEAFE] text-[#1565C0] font-bold px-2 py-0.5 rounded">{a.status}</span>
                  </div>
                  <h3 className="text-xs font-bold text-gray-800">Jurong {a.desa}, Kec. {a.kecamatan}</h3>
                  <p className="text-[11px] text-gray-500 mt-0.5">Program: {a.program_type} • {a.beneficiaries_count} Penerima Manfaat</p>
                  <p className="text-[10px] text-gray-500 font-mono">Lat: {a.latitude}, Lng: {a.longitude}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => handleStartEditArea(a)} className="text-[#1565C0] text-xs font-bold hover:underline">Edit</button>
                  <button onClick={() => handleDelete("intervention_areas", a.id, fetchInterventions)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}