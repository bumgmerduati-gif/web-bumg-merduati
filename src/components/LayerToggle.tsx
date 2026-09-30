"use client";

import React from "react";

interface LayerToggleProps {
  showGeoJSON: boolean;
  setShowGeoJSON: (v: boolean) => void;
  showKabupaten: boolean;
  setShowKabupaten: (v: boolean) => void;
}

export default function LayerToggle({
  showGeoJSON,
  setShowGeoJSON,
  showKabupaten,
  setShowKabupaten,
}: LayerToggleProps) {
  return (
    <div>
      <p className="font-medium text-gray-700 mb-1">Layer</p>
      <label className="flex items-center gap-2 cursor-pointer py-0.5">
        <input
          type="checkbox"
          checked={showGeoJSON}
          onChange={(e) => setShowGeoJSON(e.target.checked)}
          className="w-3 h-3 rounded text-[#1d4e89]"
        />
        <span
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: "#f59e0b" }}
        />
        Batas Wilayah
      </label>
      <label className="flex items-center gap-2 cursor-pointer py-0.5">
        <input
          type="checkbox"
          checked={showKabupaten}
          onChange={(e) => setShowKabupaten(e.target.checked)}
          className="w-3 h-3 rounded text-[#1d4e89]"
        />
        <span
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: "#fbbf24" }}
        />
        Batas Kabupaten
      </label>
    </div>
  );
}