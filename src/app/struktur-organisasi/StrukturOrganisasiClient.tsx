"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";

interface TeamMember {
  id: number;
  name: string;
  position: string;
  role_category: string;
  bio: string;
  image_url: string;
  display_order: number;
}

/**
 * Daftar anggota tim dikelompokkan per `role_category` sehingga halaman
 * menampilkan struktur organisasi (pengurus > koordinator > pelaksana, dst.),
 * bukan sekadar salinan beranda seperti sebelumnya.
 */
export default function StrukturOrganisasiClient() {
  const { language } = useLanguage();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchTeam() {
      const { data, error } = await supabase
        .from("team_members")
        .select("*")
        .order("display_order", { ascending: true });

      if (cancelled) return;
      if (error) {
        console.error("Gagal mengambil data struktur organisasi:", error);
        setMembers([]);
      } else {
        setMembers((data || []) as TeamMember[]);
      }
      setLoading(false);
    }

    fetchTeam();
    return () => {
      cancelled = true;
    };
  }, []);

  // Kelompokkan per kategori peran, mempertahankan urutan display_order.
  const groups = members.reduce<Map<string, TeamMember[]>>((acc, member) => {
    const key = (member.role_category || "").trim() || "-";
    const list = acc.get(key);
    if (list) list.push(member);
    else acc.set(key, [member]);
    return acc;
  }, new Map());

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      {loading ? (
        <div className="space-y-6">
          {[1, 2].map((i) => (
            <div key={i} className="bg-gray-200 h-48 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : members.length === 0 ? (
        <div className="bg-white p-8 rounded-2xl text-center text-gray-500 border border-gray-200">
          {language === "id"
            ? "Belum ada data anggota tim yang ditambahkan dari Panel Admin."
            : "No team member data has been added from the Admin Panel yet."}
        </div>
      ) : (
        <div className="space-y-10">
          {[...groups.entries()].map(([category, list]) => (
            <div key={category}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-1 bg-[#1d4e89]/60 rounded-full" />
                <h2 className="text-lg sm:text-xl font-bold text-[#1d4e89] uppercase tracking-wide">
                  {category}
                </h2>
                <span className="text-[11px] font-bold text-gray-400">
                  {list.length} {language === "id" ? "anggota" : "members"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {list.map((member) => (
                  <Link
                    key={member.id}
                    href={`/team/${member.id}`}
                    className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col items-center text-center space-y-3 hover:shadow-lg hover:-translate-y-1 transition-all"
                  >
                    <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 border-2 border-[#1d4e89]/20 flex-shrink-0">
                      {member.image_url ? (
                        <img
                          src={member.image_url}
                          alt={member.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-bold text-gray-400 text-2xl">
                          {member.name.charAt(0)}
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">{member.name}</h3>
                      <p className="text-xs font-semibold text-[#1d4e89] mt-0.5">
                        {member.position}
                      </p>
                    </div>
                    {member.bio && (
                      <p className="text-[11px] text-gray-500 line-clamp-3 leading-relaxed">
                        {member.bio}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
