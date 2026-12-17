"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { TeamMember } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import Link from "next/link";

export default function TeamSection() {
  const { language } = useLanguage();
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchTeam() {
    setLoading(true);
    const { data, error } = await supabase
      .from("team_members")
      .select("*")
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Gagal mengambil tim:", error);
    } else {
      setTeam((data || []).filter((member) => member.is_visible !== false));
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchTeam();

    const channel = supabase
      .channel("team_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "team_members" }, fetchTeam)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <section className="py-16 sm:py-24 px-4 max-w-6xl mx-auto bg-gray-50/50">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-gray-200 rounded-2xl h-48 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (team.length === 0) {
    return null;
  }

  return (
    <section id="tim" className="py-20 px-4 max-w-6xl mx-auto bg-gradient-to-br from-[#E6F2FB]/40 via-white to-pink-50/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
        <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">Tim</span>
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-[#0284C7] mb-12">Tim Kami</h2>

      <div className="relative overflow-hidden -mx-4 px-4">
        <div className="team-marquee-track flex w-max gap-6 hover:[animation-play-state:paused]">
          {[...team, ...team].map((member, index) => (
          <Link
            key={`${member.id}-${index}`}
            href={`/team/${member.id}`}
            className="group w-64 sm:w-72 flex-shrink-0 bg-white/90 backdrop-blur-sm rounded-2xl shadow-sm hover:shadow-md overflow-hidden transition-all duration-500 hover:-translate-y-2 border border-gray-100 text-center"
          >
            <div className="relative">
              {member.image_url ? (
                <img
                  src={member.image_url}
                  alt={member.name}
                  className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="w-full h-48 bg-gradient-to-br from-[#E6F2FB] to-pink-100 flex items-center justify-center text-[#0284C7] text-6xl font-black">
                  {member.name.charAt(0)}
                </div>
              )}
              {member.credit && (
                <div className="absolute bottom-2 left-2">
                  <span className="text-[10px] text-white/80 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                    📷 {member.credit}
                  </span>
                </div>
              )}
            </div>
            <div className="p-4">
              <h3 className="font-bold text-gray-800 text-sm group-hover:text-[#0284C7] transition-colors">{member.name}</h3>
              <p className="text-xs text-gray-500">{member.position}</p>
            </div>
          </Link>
        ))}
        </div>
      </div>
    </section>
  );
}