"use client";

import React from "react";
import { getProgramColor } from "@/lib/programColors";
import type { InterventionArea } from "@/types";

interface ProgramFilterProps {
  areas: InterventionArea[];
  filteredAreas: InterventionArea[];
  setFilteredAreas: (areas: InterventionArea[]) => void;
}

export default function ProgramFilter({
  areas,
  filteredAreas,
  setFilteredAreas,
}: ProgramFilterProps) {
  const allProgramTypes = Array.from(
    new Set(areas.map((a) => a.program_type))
  ).sort();

  const isProgramTypeVisible = (type: string) =>
    filteredAreas.some((a) => a.program_type === type);

  return (
    <div>
      <p className="font-medium text-gray-700 mb-1">Filter Program</p>
      <div className="space-y-0.5">
        {allProgramTypes.map((pt) => {
          const visible = isProgramTypeVisible(pt);
          return (
            <label key={pt} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => {
                  if (!e.target.checked) {
                    setFilteredAreas(
                      filteredAreas.filter((a) => a.program_type !== pt)
                    );
                  } else {
                    setFilteredAreas([
                      ...filteredAreas,
                      ...areas.filter(
                        (a) =>
                          a.program_type === pt &&
                          !filteredAreas.some((fa) => fa.id === a.id)
                      ),
                    ]);
                  }
                }}
                className="w-3 h-3 rounded text-[#026FA8]"
              />
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: getProgramColor(pt) }}
              />
              <span className="truncate">{pt}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
