"use client";

import dynamic from "next/dynamic";
import React from "react";

const MapSection = dynamic(() => import("./MapSection").then((m) => m.default), {
  ssr: false,
  loading: () => (
    <div className="py-20 px-4 max-w-6xl mx-auto bg-gray-50/50">
      <div className="h-96 bg-gray-200 animate-pulse rounded-3xl" />
    </div>
  ),
});

export default function MapWrapper() {
  return (
    <section className="py-20 px-4 max-w-6xl mx-auto bg-gradient-to-br from-emerald-50/40 via-white to-teal-50/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
        <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">Lokasi</span>
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-[#1d4e89] mb-8">Wilayah Kerja</h2>
      <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-sm p-4 border border-gray-100 hover:shadow-md transition-all duration-500">
        <MapSection />
      </div>
    </section>
  );
}