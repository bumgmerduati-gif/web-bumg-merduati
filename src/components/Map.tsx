"use client";

import React from "react";
import dynamic from "next/dynamic";

const LeafletMap = dynamic(
  () => import("@/components/home/LeafletMap").then((m) => m.default),
  {
    ssr: false,
    loading: () => (
      <div className="h-[420px] w-full bg-gray-200 rounded-2xl animate-pulse" />
    ),
  }
);

export default function Map() {
  return (
    <div className="h-[420px] w-full overflow-hidden rounded-2xl">
      <LeafletMap
        lat={4.7}
        lng={96.85}
        title="Peta BUMG Taman Siswa Merduati"
        address="Aceh, Indonesia"
      />
    </div>
  );
}