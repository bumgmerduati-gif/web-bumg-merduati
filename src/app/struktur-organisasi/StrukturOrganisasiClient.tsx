"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { mergePengurus, groupPengurus, type PengurusMember } from "@/lib/pengurus";
import { buildOrgChart } from "@/lib/orgChart";
import OrganisasiChart from "@/components/OrganisasiChart";

/**
 * Halaman struktur organisasi dengan dua tampilan dari SATU sumber data:
 *
 *  - "bagan": bagan organisasi otomatis (`buildOrgChart`) yang menurunkan
 *    hierarki dari jabatan pengurus;
 *  - "daftar": kartu anggota dikelompokkan per kategori peran.
 *
 * Susunan, foto, dan tautan profil berasal dari `mergePengurus` (lib/pengurus)
 * — logika yang sama dengan section "Susunan Pengurus" di `/profil-bumg`.
 */

const CARD_CLASS =
  "bg-white rounded-2xl p-5 border border-gray-200 shadow-sm flex flex-col items-center text-center space-y-3";

function MemberCard({ member }: { member: PengurusMember }) {
  const content = (
    <>
      <div className="w-24 h-24 rounded-full overflow-hidden bg-gray-100 border-2 border-[#0284C7]/20 flex-shrink-0">
        {member.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={member.photo}
            alt={member.name}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-2xl">
            {member.name.charAt(0)}
          </div>
        )}
      </div>
      <div>
        <h3 className="text-sm font-bold text-gray-900">{member.name}</h3>
        <p className="text-xs font-semibold text-[#0284C7] mt-0.5">{member.position}</p>
      </div>
      {member.bio && (
        <p className="text-[11px] text-gray-500 line-clamp-3 leading-relaxed">{member.bio}</p>
      )}
    </>
  );

  // Kartu hanya menjadi tautan bila orang tersebut punya halaman profil
  // (/team/<id>); selain itu tetap div agar tidak ada tautan mati.
  return member.profileId != null ? (
    <Link
      href={`/team/${member.profileId}`}
      className={`${CARD_CLASS} hover:shadow-lg hover:-translate-y-1 transition-all`}
    >
      {content}
    </Link>
  ) : (
    <div className={CARD_CLASS}>{content}</div>
  );
}

export default function StrukturOrganisasiClient() {
  const { language } = useLanguage();
  const [members, setMembers] = useState<PengurusMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"bagan" | "daftar">("bagan");

  useEffect(() => {
    let cancelled = false;

    async function fetchTeam() {
      // Dua sumber dibaca SEKALIGUS (bukan else-if): pengurus BUMG sebagai
      // daftar utama, tim lama untuk foto + tautan profil (dipadukan berdasarkan
      // nama oleh mergePengurus) dan sebagai isi bila pengurus belum diisi.
      const [bumgResult, teamResult] = await Promise.all([
        supabase.from("bumg_management").select("*").order("display_order", { ascending: true }),
        supabase.from("team_members").select("*").order("display_order", { ascending: true }),
      ]);

      if (cancelled) return;

      if (bumgResult.error || teamResult.error) {
        console.error("Gagal mengambil data struktur organisasi:", bumgResult.error || teamResult.error);
      }

      setMembers(mergePengurus(bumgResult.data, teamResult.data));
      setLoading(false);
    }

    fetchTeam();
    return () => {
      cancelled = true;
    };
  }, []);

  // Kelompokkan per kategori peran (logika bersama: lib/pengurus#groupPengurus).
  const groups = groupPengurus(members);
  // Bagan diturunkan dari jabatan; tidak dihitung ulang saat toggle berganti.
  const chart = useMemo(() => buildOrgChart(members), [members]);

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
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex rounded-xl border border-gray-200 bg-white p-1 shadow-sm"
              role="group"
              aria-label="Pilih tampilan struktur organisasi"
            >
              {(
                [
                  { key: "bagan", label: language === "id" ? "Bagan" : "Chart" },
                  { key: "daftar", label: language === "id" ? "Daftar" : "List" },
                ] as const
              ).map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setView(option.key)}
                  aria-pressed={view === option.key}
                  className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                    view === option.key
                      ? "bg-[#0284C7] text-white"
                      : "text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              {language === "id"
                ? `${members.length} orang · diperbarui dari Panel Admin`
                : `${members.length} people · synced from the Admin Panel`}
            </p>
          </div>

          {view === "bagan" ? (
            <OrganisasiChart chart={chart} />
          ) : (
            <div className="space-y-10">
              {groups.map(({ category, members: list }) => (
                <div key={category}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-1 bg-[#0284C7]/60 rounded-full" />
                    <h2 className="text-lg sm:text-xl font-bold text-[#0284C7] uppercase tracking-wide">
                      {category}
                    </h2>
                    <span className="text-[11px] font-bold text-gray-500">
                      {list.length} {language === "id" ? "anggota" : "members"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                    {list.map((member) => (
                      <MemberCard
                        key={`${member.source}-${member.id}`}
                        member={member}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
