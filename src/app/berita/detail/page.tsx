import type { Metadata } from "next";
import { Suspense } from "react";
import BeritaDetailQuery from "./BeritaDetailQuery";

// Halaman detail berbasis query (`/berita/detail/?id=14`) untuk berita yang
// dibuat SETELAH build terakhir. Static export tidak bisa membuat rute
// `/berita/<id>/` baru tanpa rebuild, jadi tautan berita baru diarahkan ke sini.
export const metadata: Metadata = {
  title: "Berita BUMG Merduati",
  description: "Kabar dan kegiatan BUMG Merduati.",
};

export default function BeritaDetailQueryPage() {
  return (
    <Suspense
      fallback={
        <section className="py-12 px-4 max-w-4xl mx-auto">
          <div className="h-96 bg-gray-200 rounded-2xl animate-pulse" />
        </section>
      }
    >
      <BeritaDetailQuery />
    </Suspense>
  );
}
