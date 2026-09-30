"use client";

import React from "react";
import type { InterventionArea } from "@/types";

interface LegendProps {
  areas: InterventionArea[];
  filteredAreas: InterventionArea[];
  showGeoJSON: boolean;
  showKabupaten: boolean;
}

export default function Legend({
  areas,
  filteredAreas,
  showGeoJSON,
  showKabupaten,
}: LegendProps) {
  const programTypesInMap = Array.from(
    new Set(filteredAreas.map((a) => a.program_type))
  ).sort();

  return (
    <div>
      <p className="font-medium text-gray-700 mb-1">Legenda</p>
      <div className="space-y-1">
        {programTypesInMap.length === 0 ? (
          <p className="text-gray-500 text-xs">Tidak ada marker di peta</p>
        ) : (
          programTypesInMap.map((pt) => (
            <div key={pt} className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: getProgramColor(pt) }}
              />
              <span className="truncate text-xs">{pt}</span>
            </div>
          ))
        )}

        {showGeoJSON && (
          <div className="flex items-center gap-2 pt-0.5">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: "#f59e0b" }}
            />
            <span className="text-xs">Batas Wilayah</span>
          </div>
        )}

        {showKabupaten && (
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: "#fbbf24" }}
            />
            <span className="text-xs">Batas Kabupaten</span>
          </div>
        )}
      </div>
    </div>
  );
}

function getProgramColor(type: string): string {
  const colors: Record<string, string> = {
    "Pendampingan Sosial": "#3b82f6",
    "Edukasi & Pelatihan": "#10b981",
    "Advokasi Hak": "#f59e0b",
    "Kesehatan & Gizi": "#ef4444",
    "Pemberdayaan Ekonomi": "#8b5cf6",
    "Mitigasi Bencana": "#ec4899",
  };
  return colors[type] || "#64748b";
}