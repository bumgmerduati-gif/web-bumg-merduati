"use client";
import React from "react";
import type { Report } from "@/types";

interface Props {
  reports: Report[];
  reportTitle: string;
  setReportTitle: (v: string) => void;
  reportYear: string;
  setReportYear: (v: string) => void;
  reportCategory: string;
  setReportCategory: (v: string) => void;
  reportFile: File | null;
  setReportFile: (f: File | null) => void;
  loading: boolean;
  handleAddReport: (e: React.FormEvent) => Promise<void>;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchReports: () => void;
}

export default function ReportsManager({
  reports,
  reportTitle,
  setReportTitle,
  reportYear,
  setReportYear,
  reportCategory,
  setReportCategory,
  reportFile,
  setReportFile,
  loading,
  handleAddReport,
  handleDelete,
  fetchReports,
}: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form onSubmit={handleAddReport} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Upload Dokumen Laporan (PDF)</h2>
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Judul Laporan</label>
          <input type="text" required value={reportTitle} onChange={(e) => setReportTitle(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="Contoh: Laporan Tahunan 2024" />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
          <select value={reportCategory} onChange={(e) => setReportCategory(e.target.value)} className="w-full border rounded-lg p-2 text-xs">
            <option value="publikasi">Laporan & Publikasi</option>
            <option value="laporan_tahunan">Laporan Tahunan</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Tahun Publikasi</label>
          <input type="text" required value={reportYear} onChange={(e) => setReportYear(e.target.value)} className="w-full border rounded-lg p-2 text-xs" placeholder="2024" />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">File Dokumen PDF</label>
          <input type="file" required accept=".pdf" onChange={(e) => setReportFile(e.target.files?.[0] || null)} className="w-full text-xs text-gray-500" />
        </div>
        <button type="submit" disabled={loading} className="bg-[#1d4e89] text-white font-bold text-xs px-4 py-2 rounded-lg w-full hover:bg-[#153a66]">
          {loading ? "Mengunggah..." : "Upload Laporan"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Daftar Laporan Publikasi</h2>
        {reports.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">Belum ada berkas laporan.</p>
        ) : (
          <div className="divide-y space-y-3 pt-2">
            {reports.map((item) => (
              <div key={item.id} className="pt-3 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">Tahun {item.year}</span>
                  {item.category === "laporan_tahunan" && (
                    <span className="text-[10px] bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded ml-1">Laporan Tahunan</span>
                  )}
                  <h3 className="text-xs font-bold text-gray-800 mt-1">{item.title}</h3>
                </div>
                <div className="flex items-center gap-3">
                  <a href={item.file_url} target="_blank" rel="noreferrer" className="text-blue-600 text-xs font-bold hover:underline">Unduh PDF</a>
                  <button onClick={() => handleDelete("reports", item.id, fetchReports)} className="text-red-600 text-xs font-bold hover:underline">Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}