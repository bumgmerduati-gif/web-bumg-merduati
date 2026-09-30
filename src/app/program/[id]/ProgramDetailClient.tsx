"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Program {
  id: number;
  title: string;
  category: string;
  description: string;
  image_url: string;
  status?: string;
  credit?: string;
}

interface ProgramDetailProps {
  id: string | string[] | undefined;
}

export default function ProgramDetailClient({ id }: ProgramDetailProps) {
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const numId = Number(id);
      if (!Number.isInteger(numId)) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("programs")
        .select("*")
        .eq("id", numId)
        .eq("is_active", true)
        .single();

      if (error || !data) {
        console.error("Gagal mengambil detail program:", error);
      } else {
        setProgram(data as Program);
      }
      setLoading(false);
    };

    load();
  }, [id]);

  if (loading) {
    return <main className="min-h-[70vh] p-8"><div className="max-w-4xl mx-auto h-96 rounded-2xl bg-gray-200 animate-pulse" /></main>;
  }

  if (!program) {
    return (
      <main className="min-h-[70vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-gray-600">Program tidak ditemukan atau sedang disembunyikan.</p>
        <Link href="/program" className="font-bold text-[#1d4e89] hover:underline">Kembali ke Program Kami</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-50/50 via-white to-purple-50/40 py-16">
      <section className="max-w-4xl mx-auto px-4 sm:px-6">
        <Link href="/program" className="font-bold text-[#1d4e89] hover:underline">← Kembali ke Program Kami</Link>
        <article className="mt-6 overflow-hidden rounded-3xl bg-white border border-gray-100 shadow-lg">
          {program.image_url ? (
            <img src={program.image_url} alt={program.title} className="w-full max-h-[28rem] object-cover" loading="lazy" decoding="async" />
          ) : (
            <div className="h-72 bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center text-[#1d4e89] text-8xl font-black">{program.title.charAt(0)}</div>
          )}
          <div className="p-6 sm:p-10">
            <div className="flex flex-wrap gap-2 items-center">
              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-[#1d4e89]">{program.category}</span>
              {program.status && <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">{program.status === "berjalan" ? "Sedang Berjalan" : "Sudah Selesai"}</span>}
            </div>
            <h1 className="mt-4 text-3xl sm:text-4xl font-black text-[#1d4e89]">{program.title}</h1>
            <div className="mt-8 whitespace-pre-line text-base leading-relaxed text-gray-700">{program.description || "Narasi program belum tersedia."}</div>
            {program.credit && <p className="mt-8 text-xs text-gray-400">📷 {program.credit}</p>}
          </div>
        </article>
      </section>
    </main>
  );
}
