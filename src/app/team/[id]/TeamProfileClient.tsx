"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { TeamMember } from "@/types";

interface TeamProfileProps {
  id: string | string[] | undefined;
}

export default function TeamProfileClient({ id }: TeamProfileProps) {
  const [member, setMember] = useState<TeamMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchMember = async () => {
      const numId = Number(id);
      if (!Number.isInteger(numId)) {
        setError("Profil anggota tidak valid.");
        setLoading(false);
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("team_members")
        .select("*")
        .eq("id", numId)
        .single();

      if (fetchError || !data) {
        console.error("Gagal mengambil profil anggota:", fetchError);
        setError("Profil anggota tidak ditemukan.");
      } else {
        setMember(data as TeamMember);
      }
      setLoading(false);
    };

    fetchMember();
  }, [id]);

  if (loading) {
    return <main className="min-h-[70vh] p-8"><div className="max-w-3xl mx-auto h-80 rounded-2xl bg-gray-200 animate-pulse" /></main>;
  }

  if (error || !member) {
    return (
      <main className="min-h-[70vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-gray-600">{error || "Profil anggota tidak ditemukan."}</p>
        <Link href="/" className="text-[#1d4e89] font-bold hover:underline">Kembali ke halaman utama</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-purple-50/50 via-white to-pink-50/40 py-16">
      <section className="max-w-3xl mx-auto px-4 sm:px-6">
        <Link href="/#tim" className="text-sm font-bold text-[#1d4e89] hover:underline">← Kembali ke Tim Kami</Link>
        <article className="mt-6 overflow-hidden rounded-3xl bg-white border border-gray-100 shadow-lg">
          {member.image_url ? (
            <img src={member.image_url} alt={member.name} className="w-full max-h-[28rem] object-cover" loading="lazy" decoding="async" />
          ) : (
            <div className="h-72 bg-gradient-to-br from-purple-100 to-pink-100 flex items-center justify-center text-purple-600 text-8xl font-black">{member.name.charAt(0)}</div>
          )}
          <div className="p-6 sm:p-10">
            <span className="inline-block rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-700">{member.role_category}</span>
            <h1 className="mt-4 text-3xl font-black text-[#1d4e89]">{member.name}</h1>
            <p className="mt-2 text-lg font-semibold text-gray-500">{member.position}</p>
            {member.bio && <p className="mt-8 whitespace-pre-line leading-relaxed text-gray-700">{member.bio}</p>}
            {member.credit && <p className="mt-8 text-xs text-gray-400">📷 {member.credit}</p>}
          </div>
        </article>
      </section>
    </main>
  );
}
