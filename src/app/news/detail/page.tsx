import type { Metadata } from "next";
import { Suspense } from "react";
import NewsDetailQuery from "./NewsDetailQuery";

// Padanan `/news/detail/?id=...` untuk berita yang dibuat setelah build
// (static export tidak bisa menambah `/news/<id>/` tanpa rebuild).
export const metadata: Metadata = {
  title: "Kabar & Kegiatan BUMG Merduati",
  description: "Informasi publikasi dan kegiatan BUMG Merduati.",
};

export default function NewsDetailQueryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-gray-500">
          Memuat artikel...
        </div>
      }
    >
      <NewsDetailQuery />
    </Suspense>
  );
}
