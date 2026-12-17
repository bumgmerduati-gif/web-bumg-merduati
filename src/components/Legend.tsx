"use client";

import React from "react";
import type { InterventionArea } from "@/types";
import { getProgramColor } from "@/lib/programColors";

interface LegendProps {
  areas: InterventionArea[];
  filteredAreas: InterventionArea[];
  showGeoJSON: boolean;
  showKabupaten: boolean;
}

export default function Legend({ filteredAreas, showGeoJSON, showKabupaten }: LegendProps) {
  const programTypes = Array.from(new Set(filteredAreas.map((area) => area.program_type).filter(Boolean))).sort();

  const rows = [
    { key: "gampong-merduati", label: "Batas Gampong Merduati", color: "#10B981" },
    ...(showGeoJSON ? [{ key: "batas-wilayah", label: "Batas Wilayah", color: "#10B981" }] : []),
    ...(showKabupaten ? [{ key: "batas-kabupaten", label: "Batas Kabupaten", color: "#026FA8" }] : []),
    ...programTypes.map((type) => ({ key: `program-${type}`, label: type, color: getProgramColor(type) })),
  ];

  return (
    <section aria-label="Legenda peta" className="border-t border-gray-200 pt-2">
      <h4 className="mb-2 text-xs font-bold text-[#0D3B66]">Legenda</h4>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.key} className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
            <span className="h-3 w-3 flex-shrink-0 rounded-full" style={{ backgroundColor: row.color }} aria-hidden="true" />
            <span className="truncate" title={row.label}>{row.label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Batas Gampong Merduati · OpenStreetMap · ODbL</p>
    </section>
  );
}
