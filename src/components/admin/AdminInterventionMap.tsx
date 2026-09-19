"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";

const AdminInterventionMapCanvas = dynamic(() => import("./AdminInterventionMapCanvas"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-gray-200 animate-pulse rounded-lg" />,
});

interface Props {
  lat: number;
  lng: number;
  onLocationChange: (lat: number, lng: number) => void;
}

export default function AdminInterventionMap({ lat, lng, onLocationChange }: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);

  const searchLocation = async () => {
    if (!searchQuery.trim()) return;

    setSearching(true);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`
      );
      const data = await response.json();
      if (data.length > 0) {
        const newLat = parseFloat(data[0].lat);
        const newLng = parseFloat(data[0].lon);
        onLocationChange(newLat, newLng);
        alert("✅ Lokasi ditemukan: " + data[0].display_name);
        setSearchQuery("");
      } else {
        alert("❌ Lokasi tidak ditemukan. Coba nama lain atau klik di peta.");
      }
    } catch (err) {
      console.error("Search error:", err);
      alert("❌ Gagal mencari lokasi");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2 bg-blue-50 p-3 rounded-xl border-2 border-blue-200 overflow-hidden">
      <label className="block text-[11px] font-bold text-gray-700">
        🔍 Cari & Pilih Lokasi di Peta
      </label>

      {/* Search Bar */}
      <div className="flex gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && searchLocation()}
          placeholder="Ketik kota/kecamatan..."
          className="flex-1 border rounded-lg p-2 text-xs bg-white"
        />
        <button
          type="button"
          onClick={searchLocation}
          disabled={searching}
          className="bg-blue-600 text-white px-2 py-2 rounded-lg text-xs font-bold disabled:opacity-50 whitespace-nowrap"
        >
          {searching ? "..." : "Cari"}
        </button>
      </div>
      <div className="relative z-0 h-[200px] w-full overflow-hidden rounded-lg border bg-white shadow-md">
        <AdminInterventionMapCanvas
          lat={lat}
          lng={lng}
          onLocationChange={onLocationChange}
        />
      </div>

      <p className="text-[10px] text-gray-600 leading-tight">
        💡 <strong>Tips:</strong> Gunakan pencarian atau klik peta untuk memilih lokasi
      </p>
    </div>
  );
}



