"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";

interface AboutItem {
  id: number;
  key: string;
  title_id: string;
  title_en: string;
  content_id: string;
  content_en: string;
  display_order: number;
  is_active: boolean;
}

interface TeamMember {
  id: number;
  name: string;
  position: string;
  role_category: string;
  bio: string;
  image_url: string;
  display_order: number;
}

export default function AboutSlugPage() {
  const params = useParams();
  const slug = params.slug as string;
  const { language } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState<AboutItem | null>(null);
  const [aboutSections, setAboutSections] = useState<AboutItem[]>([]);
  const [selectedSection, setSelectedSection] = useState("tentang");
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);

      // Profil Timang menjadi satu halaman dengan pilihan konten internal.
      if (slug === "tentang") {
        const { data: sections, error: sectionsError } = await supabase
          .from("about_content")
          .select("*")
          .eq("is_active", true)
          .in("key", ["tentang", "visi_misi", "nilai", "penghargaan"])
          .order("display_order", { ascending: true });

        if (sectionsError || !sections || sections.length === 0) {
          console.error("Gagal mengambil konten profil Timang:", sectionsError);
          setError("Konten profil Timang tidak ditemukan.");
        } else {
          setAboutSections(sections as AboutItem[]);
          setContent((sections.find((section) => section.key === "tentang") || sections[0]) as AboutItem);
          setSelectedSection("tentang");
        }
        setLoading(false);
        return;
      }

      // ===== KHUSUS UNTUK STRUKTUR ORGANISASI =====
      if (slug === "struktur") {
        const { data: teamData, error: teamError } = await supabase
          .from("team_members")
          .select("*")
          .order("display_order", { ascending: true });

        if (teamError) {
          console.error("Gagal mengambil data tim:", teamError);
          setError("Gagal memuat data tim.");
        } else if (teamData) {
          setTeamMembers(teamData);
        }
        setLoading(false);
        return;
      }

      // ===== UNTUK SLUG LAINNYA =====
      const slugToKey: Record<string, string> = {
        tentang: "tentang",
        sejarah: "sejarah",
        visi_misi: "visi_misi",
        nilai: "nilai",
        penghargaan: "penghargaan",
      };

      const key = slugToKey[slug];
      if (!key) {
        setError("Halaman tidak ditemukan.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("about_content")
        .select("*")
        .eq("key", key)
        .eq("is_active", true)
        .single();

      if (error || !data) {
        setError("Konten tidak ditemukan.");
        setLoading(false);
        return;
      }

      setContent(data);
      setLoading(false);
    }

    fetchData();
  }, [slug]);

  // ===== RENDER UNTUK STRUKTUR ORGANISASI =====
  if (slug === "struktur") {
    if (loading) {
      return (
        <section className="py-12 bg-white min-h-[60vh]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-[#f8f9fa] p-8 rounded-2xl animate-pulse">
              <div className="h-10 w-48 bg-gray-200 rounded mb-6"></div>
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-gray-200 rounded" />
                ))}
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (error) {
      return (
        <section className="py-12 bg-white min-h-[60vh]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-red-50 p-8 rounded-2xl border border-red-200 text-red-700">
              {error}
            </div>
          </div>
        </section>
      );
    }

    // Kelompokkan berdasarkan role_category
    const grouped = teamMembers.reduce((acc: Record<string, TeamMember[]>, member) => {
      const category = member.role_category || "Lainnya";
      if (!acc[category]) acc[category] = [];
      acc[category].push(member);
      return acc;
    }, {});

    const title = language === "id" ? "Struktur Organisasi" : "Organizational Structure";

    return (
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#f8f9fa] p-6 sm:p-8 rounded-2xl border border-[#1d4e89]/15">
            <h1 className="text-3xl font-bold text-[#1d4e89] mb-6">{title}</h1>

            {Object.keys(grouped).length === 0 ? (
              <p className="text-gray-500 text-center">
                {language === "id" ? "Belum ada anggota tim." : "No team members yet."}
              </p>
            ) : (
              <div className="space-y-8">
                {Object.entries(grouped).map(([category, members]) => (
                  <div key={category}>
                    <h2 className="text-xl font-bold text-gray-800 border-b border-[#1d4e89]/20 pb-2 mb-4">
                      {category}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {members.map((member) => (
                        <div
                          key={member.id}
                          className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-start gap-3">
                            {member.image_url ? (
                              <img
                                src={member.image_url}
                                alt={member.name}
                                className="w-14 h-14 rounded-full object-cover border-2 border-[#1d4e89]/20 flex-shrink-0"
                              />
                            ) : (
                              <div className="w-14 h-14 rounded-full bg-[#1d4e89]/10 flex items-center justify-center text-[#1d4e89] font-bold text-xl flex-shrink-0">
                                {member.name.charAt(0)}
                              </div>
                            )}
                            <div>
                              <h3 className="font-bold text-gray-800 text-sm">{member.name}</h3>
                              <p className="text-xs text-gray-500">{member.position}</p>
                              {member.bio && (
                                <p className="text-xs text-gray-400 mt-1 line-clamp-2">{member.bio}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ===== RENDER PROFIL TIMANG + TAB INTERNAL =====
  if (slug === "tentang" && aboutSections.length > 0) {
    const activeSection = aboutSections.find((section) => section.key === selectedSection) || aboutSections[0];
    const title = language === "id" ? activeSection.title_id : activeSection.title_en;
    const body = language === "id" ? activeSection.content_id : activeSection.content_en;

    return (
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-[#1d4e89]">{language === "id" ? "Tentang Kami" : "About Us"}</h1>
            <p className="text-sm text-gray-500 mt-2">
              {language === "id" ? "Kenali profil, arah, nilai, dan penghargaan Timang." : "Learn about Timang&apos;s profile, direction, values, and recognition."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-4 mb-6">
            {aboutSections.map((section) => (
              <button
                key={section.key}
                type="button"
                onClick={() => setSelectedSection(section.key)}
                className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${selectedSection === section.key ? "bg-[#1d4e89] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
              >
                {language === "id" ? section.title_id : section.title_en}
              </button>
            ))}
          </div>

          <div className="bg-[#f8f9fa] p-6 sm:p-8 rounded-2xl border border-[#1d4e89]/15">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#1d4e89] mb-4">{title}</h2>
            <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed" dangerouslySetInnerHTML={{ __html: body || "" }} />
          </div>
        </div>
      </section>
    );
  }

  // ===== RENDER UNTUK KONTEN LAINNYA =====
  if (loading) {
    return (
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#f8f9fa] p-8 rounded-2xl animate-pulse">
            <div className="h-10 w-48 bg-gray-200 rounded mb-6"></div>
            <div className="space-y-3">
              <div className="h-4 bg-gray-200 rounded w-full"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
              <div className="h-4 bg-gray-200 rounded w-4/6"></div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (error || !content) {
    return (
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-red-50 p-8 rounded-2xl border border-red-200 text-red-700">
            {error || "Konten tidak ditemukan."}
          </div>
        </div>
      </section>
    );
  }

  // Pilih bahasa berdasarkan preferensi
  const title = language === "id" ? content.title_id : content.title_en;
  const body = language === "id" ? content.content_id : content.content_en;

  return (
    <section className="py-12 bg-white min-h-[60vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#f8f9fa] p-6 sm:p-8 rounded-2xl border border-[#1d4e89]/15">
          <h1 className="text-3xl font-bold text-[#1d4e89] mb-4">{title}</h1>
          <div
            className="prose prose-sm max-w-none text-gray-700 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: body || "" }}
          />
        </div>
      </div>
    </section>
  );
}