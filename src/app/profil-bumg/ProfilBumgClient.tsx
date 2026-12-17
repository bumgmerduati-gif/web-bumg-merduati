"use client";

/**
 * Profil BUMG publik — membaca tabel `bumg_profile`, `bumg_management`,
 * `team_members` (untuk foto/tautan profil susunan pengurus), dan
 * `documents` (is_public) yang dikelola dari panel admin. Sebelumnya data ini
 * hanya tersimpan di database dan tidak pernah tampil ke masyarakat.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { mergePengurus, groupPengurus, type PengurusMember } from "@/lib/pengurus";

interface Profile {
  name?: string | null;
  tagline?: string | null;
  legal_name?: string | null;
  sk_number?: string | null;
  sk_date?: string | null;
  address?: string | null;
  village?: string | null;
  district?: string | null;
  regency?: string | null;
  phone?: string | null;
  email?: string | null;
  vision?: string | null;
  mission?: string | null;
  description?: string | null;
  management_period?: string | null;
  established_year?: number | null;
  logo_url?: string | null;
}

interface DocumentRow {
  id: number;
  title: string;
  category?: string | null;
  document_number?: string | null;
  document_date?: string | null;
  file_url?: string | null;
  description?: string | null;
}

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("id-ID", { dateStyle: "long" }) : null;

export default function ProfilBumgClient() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [members, setMembers] = useState<PengurusMember[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      const [profileRes, memberRes, teamRes, docRes] = await Promise.all([
        supabase.from("bumg_profile").select("*").eq("id", 1).maybeSingle(),
        supabase.from("bumg_management").select("*").order("display_order", { ascending: true }),
        supabase.from("team_members").select("*").order("display_order", { ascending: true }),
        supabase.from("documents").select("*").eq("is_public", true).order("document_date", { ascending: false }).limit(30),
      ]);
      if (!active) return;
      if (profileRes.data) setProfile(profileRes.data as Profile);
      // Susunan, foto, dan tautan profil digabung lewat mergePengurus — logika
      // yang sama dengan halaman /struktur-organisasi agar keduanya identik.
      setMembers(mergePengurus(memberRes.data, teamRes.data));
      if (docRes.data) setDocuments(docRes.data as DocumentRow[]);
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-16">
        <div className="h-40 animate-pulse rounded-3xl bg-gray-200" />
        <div className="h-56 animate-pulse rounded-2xl bg-gray-200" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
          <p className="text-sm font-bold text-gray-500">Profil BUMG belum tersedia.</p>
          <p className="mt-2 text-xs text-gray-500">Silakan hubungi pengurus BUMG Taman Siswa Merduati.</p>
        </div>
      </div>
    );
  }

  const groups = groupPengurus(members);

  const identity = [
    ["Nama Badan Usaha", profile.legal_name || profile.name],
    ["Nomor SK", profile.sk_number],
    ["Tanggal SK", formatDate(profile.sk_date)],
    ["Tahun Berdiri", profile.established_year ? String(profile.established_year) : null],
    ["Masa Kepengurusan", profile.management_period],
    ["Gampong", profile.village],
    ["Kecamatan", profile.district],
    ["Kabupaten", profile.regency],
    ["Alamat", profile.address],
    ["Telepon", profile.phone],
    ["Email", profile.email],
  ].filter(([, value]) => Boolean(value)) as [string, string][];

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-gradient-to-r from-[#0D3B66] via-[#026FA8] to-[#026FA8] px-4 py-16 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-5 text-center">
          {profile.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.logo_url} alt={profile.name || "BUMG"} className="h-20 w-20 rounded-2xl bg-white/10 object-contain p-2" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/bumg-merduati-logo.png"
              alt={profile.name || "BUMG Taman Siswa Merduati"}
              className="h-24 w-24 object-contain drop-shadow"
            />
          )}
          <div>
            <h1 className="text-3xl font-black sm:text-4xl">{profile.name || "BUMG Taman Siswa Merduati"}</h1>
            {profile.tagline && <p className="mt-2 text-sm text-white/80">{profile.tagline}</p>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
        {profile.description && (
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{profile.description}</p>
          </section>
        )}

        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#026FA8]">Visi</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">
              {profile.vision || "Belum diisi."}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#026FA8]">Misi</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">
              {profile.mission || "Belum diisi."}
            </p>
          </div>
        </section>

        {identity.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <div className="border-b border-gray-200 px-6 py-4">
              <h2 className="text-lg font-bold text-[#026FA8]">Identitas &amp; Legalitas</h2>
            </div>
            <dl className="divide-y divide-gray-100">
              {identity.map(([label, value]) => (
                <div key={label} className="grid grid-cols-1 gap-1 px-6 py-3 sm:grid-cols-3">
                  <dt className="text-xs font-bold uppercase tracking-wide text-gray-500">{label}</dt>
                  <dd className="text-sm text-gray-800 sm:col-span-2">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {groups.length > 0 && (
          <section className="space-y-6">
            <h2 className="text-lg font-bold text-[#026FA8]">Susunan Pengurus</h2>
            {groups.map(({ category, members: list }) => (
              <div key={category}>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-gray-500">{category}</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((m) => {
                    const cardClass =
                      "flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4";
                    const card = (
                      <>
                        <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-full bg-gray-100">
                          {m.photo ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={m.photo} alt={m.name} className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-lg font-bold text-gray-500" aria-hidden="true">
                              {m.name.charAt(0)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-gray-900">{m.name}</p>
                          <p className="truncate text-xs font-semibold text-[#026FA8]">{m.position}</p>
                          {(m.period_start || m.period_end) && (
                            <p className="mt-0.5 truncate text-[11px] text-gray-500">
                              {m.period_start ? new Date(m.period_start).getFullYear() : "—"}–{m.period_end ? new Date(m.period_end).getFullYear() : "—"}
                            </p>
                          )}
                        </div>
                      </>
                    );

                    // Sama dengan /struktur-organisasi: kartu tertaut ke profil
                    // hanya bila orang tersebut punya halaman (/team/<id>).
                    return m.profileId != null ? (
                      <Link
                        key={`${m.source}-${m.id}`}
                        href={`/team/${m.profileId}`}
                        className={`${cardClass} hover:border-[#026FA8]/40 hover:shadow-md transition-all`}
                      >
                        {card}
                      </Link>
                    ) : (
                      <article key={`${m.source}-${m.id}`} className={cardClass}>
                        {card}
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        )}

        <section id="dokumen-publik" className="scroll-mt-24 overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="text-lg font-bold text-[#026FA8]">Dokumen Publik</h2>
          </div>
          {documents.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-gray-500">Belum ada dokumen publik.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-6 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-800">{d.title}</p>
                    <p className="text-[11px] text-gray-500">
                      {[d.category, d.document_number, formatDate(d.document_date)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {d.file_url && (
                    <a href={d.file_url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0 text-xs font-bold text-[#026FA8]">
                      Unduh
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
