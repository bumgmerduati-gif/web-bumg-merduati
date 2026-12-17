"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import dynamic from "next/dynamic";

// Load Peta Interaktif secara dinamis agar tidak error saat render di server (SSR)
const InterventionMap = dynamic(() => import("@/components/InterventionMap"), {
  ssr: false,
  loading: () => (
    <div className="h-96 w-full bg-gray-100 rounded-2xl animate-pulse flex items-center justify-center text-xs text-gray-500">
      Memuat Peta Interaktif...
    </div>
  ),
});

interface TeamMember {
  id: number;
  name: string;
  position: string;
  role_category: string;
  bio: string;
  image_url: string;
  display_order: number;
}

export default function TentangKamiPage() {
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchTeamMembers() {
    try {
      const { data, error } = await supabase
        .from("team_members")
        .select("*")
        .order("display_order", { ascending: true });

      if (error) {
        console.error("Gagal mengambil data tim:", error.message);
      } else if (data) {
        setTeamMembers(data);
      }
    } catch (err) {
      console.error("Error:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTeamMembers();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-12">
        
        {/* HEADER */}
        <section className="text-center space-y-4 max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-4xl font-black text-gray-900">
            Tentang Kami & Profil Yayasan
          </h1>
          <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
            Mengenal lebih dekat BUMG Taman Siswa Merduati, sebaran wilayah intervensi pendampingan masyarakat, serta struktur pengurus dan tim kerja organisasi.
          </p>
        </section>

        {/* PETA INTERAKTIF WILAYAH INTERVENSI */}
        <section className="space-y-4">
          <InterventionMap />
        </section>

        {/* DAFTAR TIM ORGANISASI */}
        <section className="space-y-6 pt-6">
          <h2 className="text-xl font-bold text-gray-800 border-b pb-3">
            Struktur Organisasi & Tim Pengurus
          </h2>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white p-6 rounded-2xl border border-gray-200 animate-pulse space-y-4">
                  <div className="w-24 h-24 bg-gray-200 rounded-full mx-auto" />
                  <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto" />
                  <div className="h-3 bg-gray-200 rounded w-1/2 mx-auto" />
                </div>
              ))}
            </div>
          ) : teamMembers.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl text-center text-gray-500 border border-gray-200">
              Belum ada data anggota tim yang ditambahkan dari Panel Admin.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {teamMembers.map((member) => (
                <div
                  key={member.id}
                  className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col items-center text-center space-y-3 hover:shadow-md transition-shadow"
                >
                  <div className="w-28 h-28 rounded-full overflow-hidden bg-gray-100 border-2 border-[#026FA8]/20 flex-shrink-0">
                    {member.image_url ? (
                      <img
                        src={member.image_url}
                        alt={member.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-3xl">
                        {member.name.charAt(0)}
                      </div>
                    )}
                  </div>

                  {member.role_category && (
                    <span className="text-[10px] bg-[#E6F2FB] text-[#026FA8] font-bold px-2.5 py-1 rounded-full">
                      {member.role_category}
                    </span>
                  )}

                  <div>
                    <h3 className="text-base font-bold text-gray-900">{member.name}</h3>
                    <p className="text-xs font-semibold text-[#026FA8]">{member.position}</p>
                  </div>

                  {member.bio && (
                    <p className="text-xs text-gray-500 line-clamp-3 leading-relaxed">
                      {member.bio}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}