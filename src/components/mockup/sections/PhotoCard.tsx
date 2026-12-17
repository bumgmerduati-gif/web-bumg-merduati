"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import type { GalleryItem } from "@/types";

const FALLBACK_PHOTO =
  "https://images.unsplash.com/photo-1544015302-45253f743a62?q=80&w=1200&auto=format&fit=crop";

export default function PhotoCard() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [current, setCurrent] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("gallery")
      .select("*")
      .order("id", { ascending: false })
      .limit(6)
      .then(({ data, error }) => {
        if (!error && data) {
          const valid = (data as GalleryItem[]).filter((i) => Boolean(i.image_url));
          if (valid.length > 0) setItems(valid);
        }
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (items.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % items.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [items.length]);

  if (loading && items.length === 0) {
    return (
      <Link href="/galeri" className="block">
        <article className="flex-1 rounded-[16px] overflow-hidden border border-slate-200 bg-slate-200 shadow-sm relative group">
          <div className="h-56 md:h-72 bg-slate-300 animate-pulse" />
          <div className="absolute bottom-4 left-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0A2540] backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              Aktivitas BUMG
            </span>
          </div>
        </article>
      </Link>
    );
  }

  const image = items.length > 0 ? items[current] : null;
  const src = image?.image_url || FALLBACK_PHOTO;
  const alt = image?.title || "Aktivitas BUMG Merduati";

  return (
    <Link href="/galeri" className="block">
      <article className="bento-card group relative flex-1 overflow-hidden">
        <div className="relative h-56 overflow-hidden md:h-72">
          <img
            src={src}
            alt={alt}
            className="h-full w-full object-cover bento-photo transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            loading="lazy"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-transparent" />
          <div className="absolute bottom-4 left-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0A2540] backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              Aktivitas BUMG
            </span>
          </div>
          {/* Afordans halus: kartu ini membuka Galeri */}
          <span
            aria-hidden="true"
            className="absolute bottom-4 right-4 inline-flex translate-y-1 items-center gap-1.5 rounded-full bg-[#0A2540]/85 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white opacity-0 backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
          >
            Buka Galeri <span className="h-3 w-3">→</span>
          </span>
        </div>
      </article>
    </Link>
  );
}