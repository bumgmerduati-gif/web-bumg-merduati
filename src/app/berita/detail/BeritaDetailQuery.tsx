"use client";

import { useSearchParams } from "next/navigation";
import BeritaDetailClient from "../[id]/BeritaDetailClient";

export default function BeritaDetailQuery() {
  const searchParams = useSearchParams();
  const rawId = searchParams.get("id") || "";
  const id = rawId.trim();

  if (!/^\d+$/.test(id)) {
    return (
      <section className="py-16 px-4 max-w-4xl mx-auto text-center">
        <h1 className="text-xl font-bold text-gray-900">Berita tidak ditemukan</h1>
        <p className="mt-2 text-sm text-gray-600">
          Tautan berita tidak lengkap. Kembali ke daftar berita untuk memilih artikel.
        </p>
        <a href="/berita/" className="mt-6 inline-block text-sm font-bold text-[#026FA8] hover:underline">
          ← Kembali ke daftar berita
        </a>
      </section>
    );
  }

  return <BeritaDetailClient id={id} />;
}
