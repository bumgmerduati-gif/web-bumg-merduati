"use client";

import { useSearchParams } from "next/navigation";
import NewsDetailClient from "../[id]/NewsDetailClient";

export default function NewsDetailQuery() {
  const searchParams = useSearchParams();
  const rawId = searchParams.get("id") || "";
  const id = rawId.trim();

  if (!/^\d+$/.test(id)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-gray-600">Berita tidak ditemukan.</p>
        <a href="/news/" className="text-xs font-bold text-[#026FA8] hover:underline">
          ← Kembali ke Kabar &amp; Kegiatan
        </a>
      </div>
    );
  }

  return <NewsDetailClient id={id} />;
}
