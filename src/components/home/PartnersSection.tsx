"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { Partner } from "@/types";

export default function PartnersSection() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchPartners() {
    setLoading(true);
    const { data, error } = await supabase
      .from("partners")
      .select("*")
      .order("id", { ascending: true });

    if (error) {
      console.error("Gagal mengambil partner:", error);
    } else {
      setPartners((data || []).filter((partner) => partner.is_visible !== false));
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchPartners();

    const channel = supabase
      .channel("partners_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "partners" }, fetchPartners)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <section className="py-16 sm:py-24 px-4 max-w-6xl mx-auto bg-gray-50/50">
        <div className="flex flex-wrap justify-center gap-8">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="w-32 h-20 bg-gray-200 rounded-lg animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (partners.length === 0) {
    return (
      <section className="py-20 px-4 max-w-6xl mx-auto text-center bg-gradient-to-br from-gray-50/80 via-white to-gray-100/50">
        <div className="flex items-center gap-3 mb-4 justify-center">
          <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">Kemitraan</span>
          <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-[#0284C7]">Mitra Kami</h2>
        <p className="text-gray-500 mt-4">Belum ada mitra yang terdaftar.</p>
      </section>
    );
  }

  return (
    <section className="py-20 px-4 max-w-6xl mx-auto bg-gradient-to-br from-gray-50/80 via-white to-gray-100/50">
      <div className="flex items-center gap-3 mb-4 justify-center">
        <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
        <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">Kemitraan</span>
        <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-center text-[#0284C7] mb-12">Mitra Kami</h2>

      <div className="relative overflow-hidden -mx-4 px-4">
        <div className="partner-marquee-track flex w-max items-center gap-8 hover:[animation-play-state:paused]">
        {[...partners, ...partners].map((partner, index) => (
          <div
            key={`${partner.id}-${index}`}
            className="group w-32 h-20 flex flex-shrink-0 items-center justify-center bg-white/90 backdrop-blur-sm rounded-xl shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 p-3 border border-gray-100"
          >
            <img
              src={partner.logo_url}
              alt={partner.name}
              className="max-w-full max-h-full object-contain filter grayscale group-hover:grayscale-0 transition-all duration-500 group-hover:scale-105"
              loading="lazy"
              decoding="async"
            />
          </div>
        ))}
        </div>
      </div>
    </section>
  );
}