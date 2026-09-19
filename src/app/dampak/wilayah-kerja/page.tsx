"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useLanguage } from "@/context/LanguageContext";

// Load Peta Interaktif secara dinamis agar tidak error saat render di server (SSR)
const InterventionMap = dynamic(() => import("@/components/InterventionMap"), {
  ssr: false,
  loading: () => (
    <div className="py-20 px-4 max-w-6xl mx-auto bg-gray-50/50">
      <div className="h-96 bg-gray-200 animate-pulse rounded-3xl" />
    </div>
  ),
});

export default function WilayahKerjaPage() {
  const { language } = useLanguage();

  return (
    <main className="min-h-screen bg-white">
      {/* Header Section */}
      <section className="py-12 px-4 max-w-6xl mx-auto border-b border-gray-200">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">
            {language === "id" ? "Lokasi Kerja" : "Work Location"}
          </span>
        </div>
        <h1 className="text-4xl font-bold text-[#1d4e89] mb-4">
          {language === "id" ? "Wilayah Kerja Kami" : "Our Work Areas"}
        </h1>
        <p className="text-gray-600 max-w-2xl leading-relaxed">
          {language === "id"
            ? "LSM Timang bekerja di berbagai wilayah di Aceh. Sebaran wilayah intervensi pendampingan masyarakat dapat dilihat pada peta interaktif di bawah ini."
            : "LSM Timang works in various areas across Aceh. The distribution of community assistance intervention areas can be seen on the interactive map below."}
        </p>
      </section>

      {/* Map Section */}
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="bg-gradient-to-br from-emerald-50/40 via-white to-teal-50/30 rounded-3xl p-6 border border-gray-100 shadow-sm">
          <InterventionMap />
        </div>
      </section>

      {/* Info Section */}
      <section className="py-12 px-4 max-w-6xl mx-auto bg-blue-50/30 rounded-3xl">
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-[#1d4e89]">
            {language === "id" ? "Informasi Wilayah Kerja" : "Work Area Information"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
              <div className="text-3xl mb-3">🗺️</div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                {language === "id" ? "Jangkauan Luas" : "Wide Coverage"}
              </h3>
              <p className="text-sm text-gray-600">
                {language === "id"
                  ? "Kami melayani berbagai desa dan komunitas di seluruh Provinsi Aceh"
                  : "We serve various villages and communities throughout Aceh Province"}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
              <div className="text-3xl mb-3">👥</div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                {language === "id" ? "Komunitas Aktif" : "Active Communities"}
              </h3>
              <p className="text-sm text-gray-600">
                {language === "id"
                  ? "Ribuan keluarga dan kelompok masyarakat terlibat dalam program kami"
                  : "Thousands of families and community groups are involved in our programs"}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm">
              <div className="text-3xl mb-3">📊</div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                {language === "id" ? "Data Real-time" : "Real-time Data"}
              </h3>
              <p className="text-sm text-gray-600">
                {language === "id"
                  ? "Peta diperbarui secara berkala dengan data terbaru dari lapangan"
                  : "Map is regularly updated with the latest field data"}
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
