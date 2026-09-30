"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { GalleryItem } from "@/types";

type GalleryProgram = { id: number; title: string };

export default function GalleryPage() {
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [programs, setPrograms] = useState<GalleryProgram[]>([]);
  const [selectedProgram, setSelectedProgram] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchGallery = async () => {
    const [{ data: galleryData, error: galleryError }, { data: programData }] = await Promise.all([
      supabase.from("gallery").select("*").order("id", { ascending: false }),
      supabase.from("programs").select("id, title").eq("is_active", true).order("title", { ascending: true }),
    ]);

    if (galleryError) {
      console.error("[GalleryPage] Gagal mengambil galeri:", galleryError);
      setGallery([]);
    } else {
      const programMap = new Map((programData || []).map((program) => [program.id, program]));
      const validItems = ((galleryData || []) as GalleryItem[]).filter(
        (item) => Boolean(item.title && item.image_url)
      ).map((item) => ({
        ...item,
        program: item.program_id ? programMap.get(item.program_id) || null : null,
      }));
      setGallery(validItems);
    }

    setPrograms(programData || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchGallery();
    const channel = supabase
      .channel("public_gallery_page")
      .on("postgres_changes", { event: "*", schema: "public", table: "gallery" }, fetchGallery)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredGallery = useMemo(
    () => gallery.filter((item) => selectedProgram === null || item.program_id === selectedProgram),
    [gallery, selectedProgram]
  );

  return (
    <main className="min-h-screen bg-gradient-to-b from-pink-50/50 via-white to-rose-50/40 py-16">
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full" />
          <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">Galeri Foto</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-[#1d4e89] mb-4">Galeri Kegiatan</h1>
        <p className="text-gray-600 mb-8 max-w-2xl">
          Dokumentasi kegiatan yang dikelola langsung melalui Admin Panel Galeri.
        </p>

        {programs.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              onClick={() => setSelectedProgram(null)}
              className={`px-4 py-2 rounded-full text-xs font-bold ${selectedProgram === null ? "bg-[#1d4e89] text-white" : "bg-white text-[#1d4e89] border"}`}
            >
              Semua Program
            </button>
            {programs.map((program) => (
              <button
                key={program.id}
                onClick={() => setSelectedProgram(program.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold ${selectedProgram === program.id ? "bg-[#1d4e89] text-white" : "bg-white text-[#1d4e89] border"}`}
              >
                {program.title}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-64 rounded-2xl bg-gray-200 animate-pulse" />)}
          </div>
        ) : filteredGallery.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center text-gray-500">
            Belum ada foto galeri yang dipublikasikan.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {filteredGallery.map((item) => (
              <figure key={item.id} className="group overflow-hidden rounded-2xl bg-white shadow-sm border border-gray-100">
                <div className="aspect-square overflow-hidden bg-gray-100">
                  <img src={item.image_url} alt={item.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" decoding="async" />
                </div>
                <figcaption className="p-4">
                  <h2 className="font-bold text-sm text-gray-900 line-clamp-2">{item.title}</h2>
                  <p className="mt-1 text-xs text-gray-500">{item.category || "Kegiatan"}{item.program?.title ? ` · ${item.program.title}` : ""}</p>
                  {item.credit && <p className="mt-2 text-[10px] text-gray-400">📷 {item.credit}</p>}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}