"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { GalleryItem } from "@/types";

type GalleryProgram = { id: number; title: string };

export default function GallerySection() {
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [programs, setPrograms] = useState<GalleryProgram[]>([]);
  const [selectedProgram, setSelectedProgram] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchGallery() {
    setLoading(true);

    try {
      console.log("[GallerySection] Fetching gallery from Supabase...");
      
      // Ambil data galeri dari database - pastikan relasi program terambil
      const { data, error } = await supabase
        .from("gallery")
        .select("*")
        .order("id", { ascending: false });

      if (error) {
        console.error("[GallerySection] Error:", error);
        setGallery([]);
        return;
      }

      if (!data || data.length === 0) {
        console.info("[GallerySection] No gallery items found");
        setGallery([]);
        return;
      }

      // Filter valid gallery items
      const validGallery = data.filter(item => item.image_url && item.title);
      
      console.log("[GallerySection] Loaded:", validGallery.length, "items");
      setGallery(validGallery);
    } catch (err) {
      console.error("[GallerySection] Exception:", err);
      setGallery([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchGallery();
    
    // Ambil programs dengan error handling
    (async () => {
      try {
        const { data } = await supabase
          .from("programs")
          .select("id, title")
          .eq("is_active", true)
          .neq("category", "Program Utama")
          .order("title", { ascending: true });
        setPrograms(data || []);
      } catch (err) {
        console.error("Error fetching programs:", err);
      }
    })();

    // Setup real-time subscription dengan reconnect logic
    const channel = supabase
      .channel("gallery_changes_" + Date.now(), {
        config: {
          broadcast: { self: true },
          presence: { key: "gallery_section" },
        },
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "gallery" },
        (payload) => {
          console.log("Gallery change detected:", payload.eventType, payload);
          // Refresh data ketika ada perubahan
          setTimeout(() => fetchGallery(), 300);
        }
      )
      .subscribe((status) => {
        console.log("Gallery channel status:", status);
        if (status === "SUBSCRIBED") {
          console.log("Gallery real-time subscription aktif");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <section className="py-20 px-4 max-w-6xl mx-auto bg-gray-50/50">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-gray-200 rounded-2xl h-48 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (gallery.length === 0) {
    return null;
  }

  const filteredGallery = gallery.filter(
    (item) => selectedProgram === null || item.program_id === selectedProgram
  );

  return (
    <section className="py-20 px-4 max-w-6xl mx-auto bg-gradient-to-br from-pink-50/40 via-white to-rose-50/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
        <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">
          Galeri {filteredGallery.length > 0 && `(${filteredGallery.length})`}
        </span>
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-[#1d4e89] mb-6">Galeri Kegiatan</h2>
      
      {programs.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-8">
          <button
            onClick={() => setSelectedProgram(null)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
              selectedProgram === null
                ? "bg-[#1d4e89] text-white"
                : "bg-white text-[#1d4e89] border hover:border-[#1d4e89]"
            }`}
          >
            Semua Program
          </button>
          {programs.map((program) => (
            <button
              key={program.id}
              onClick={() => setSelectedProgram(program.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                selectedProgram === program.id
                  ? "bg-[#1d4e89] text-white"
                  : "bg-white text-[#1d4e89] border hover:border-[#1d4e89]"
              }`}
            >
              {program.title}
            </button>
          ))}
        </div>
      )}

      {filteredGallery.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Tidak ada galeri untuk program ini.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {filteredGallery.slice(0, 6).map((item) => (
            <div
              key={item.id}
              className="group relative overflow-hidden rounded-2xl shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2"
            >
              <img
                src={item.image_url}
                alt={item.title}
                className="w-full h-48 object-cover group-hover:scale-110 transition-transform duration-700"
                onError={(e) => {
                  console.warn("Failed to load image:", item.image_url);
                  e.currentTarget.style.display = "none";
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="absolute bottom-0 left-0 right-0 p-3 text-white transform translate-y-full group-hover:translate-y-0 transition-transform duration-500">
                <p className="text-sm font-bold">{item.title}</p>
                <p className="text-xs text-white/80">
                  {item.category}
                  {item.program?.title ? ` · ${item.program.title}` : ""}
                </p>
              </div>
              {item.credit && (
                <div className="absolute bottom-2 left-2">
                  <span className="text-[10px] text-white/80 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                    📷 {item.credit}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}