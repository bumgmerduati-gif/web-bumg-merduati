"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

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

function TentangContent() {
  const { language } = useLanguage();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState("about");
  const [sections, setSections] = useState<AboutItem[]>([]);
  const [loading, setLoading] = useState(true);

  const tabKeyMap: Record<string, string> = {
    about: "tentang",
    vision: "visi_misi",
    legal: "legal_status",
    principles: "nilai",
    geography: "geography",
    summary: "summary",
    experiences: "experiences",
    leadership: "leadership",
    partnership: "partnership",
    direction: "direction",
    relevance: "relevance",
    contact: "contact",
  };

  const menuItems = [
    { id: "about", label: "TENTANG BUMG" },
    { id: "vision", label: "VISI DAN MISI" },
    { id: "legal", label: "STATUS HUKUM & TATA KELOLA" },
    { id: "principles", label: "EMPAT PRINSIP PANDUAN KAMI" },
    { id: "geography", label: "WILAYAH KERJA" },
    { id: "summary", label: "RINGKASAN PENGALAMAN LAPANGAN TERDOKUMENTASI" },
    { id: "experiences", label: "PENGALAMAN TERPILIH" },
    { id: "leadership", label: "KEPEMIMPINAN DAN KAPASITAS TEKNIS ORGANISASI" },
    { id: "partnership", label: "KEMITRAAN LOKAL KAMI" },
    { id: "direction", label: "ARAH STRATEGIS KAMI" },
    { id: "relevance", label: "MENGAPA BUMG RELEVAN UNTUK AKSI LINGKUNGAN BERBASIS MASYARAKAT" },
    { id: "contact", label: "KONTAK & REFERENSI" },
  ];

  // Filter menuItems to only show those with active content
  const availableMenuItems = menuItems.filter((item) => {
    const key = tabKeyMap[item.id];
    return sections.some((s) => s.key === key);
  });

  useEffect(() => {
    if (tabParam && availableMenuItems.some((m) => m.id === tabParam)) {
      setActiveTab(tabParam);
    }
    // If current activeTab is not in available items, reset to first available
    if (!availableMenuItems.some((m) => m.id === activeTab) && availableMenuItems.length > 0) {
      setActiveTab(availableMenuItems[0].id);
    }
  }, [tabParam, availableMenuItems, activeTab]);

  useEffect(() => {
    async function fetchSections() {
      const { data, error } = await supabase
        .from("about_content")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (error) {
        console.error("Gagal mengambil konten profil:", error);
        setSections([]);
      } else if (data) {
        setSections(data as AboutItem[]);
      }
      setLoading(false);
    }

    fetchSections();

    const channel = supabase
      .channel("about_content_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "about_content" }, fetchSections)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const getActiveSection = () => {
    const key = tabKeyMap[activeTab];
    return sections.find((s) => s.key === key) || null;
  };

  const activeSection = getActiveSection();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#F8FAFC] p-8 rounded-2xl animate-pulse">
            <div className="h-10 w-48 bg-gray-200 rounded mb-6"></div>
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-gray-200 rounded" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-12 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <Link
          href="/"
          className="inline-flex items-center text-sm font-semibold text-[#026FA8] hover:underline mb-8 uppercase tracking-wider"
        >
          &larr; KEMBALI KE BERANDA
        </Link>

        <div className="border-b border-[#026FA8]/10 pb-6 mb-10">
          <span className="text-[#026FA8] font-bold text-xs uppercase tracking-widest bg-[#026FA8]/10 px-3 py-1 rounded-full">
            PROFIL RESMI ORGANISASI
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#026FA8] mt-3 uppercase">
            PROFIL LENGKAP BUMG GAMPONG MERDUATI
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          <div className="lg:col-span-4 bg-white p-3 rounded-2xl border border-[#026FA8]/10 shadow-sm sticky top-24">
            <h2 className="text-xs font-bold text-[#026FA8] uppercase tracking-wider px-3 py-2 border-b border-[#026FA8]/10 mb-2">
              DAFTAR SUB-JUDUL PROFIL
            </h2>
            <nav className="space-y-1">
              {availableMenuItems.map((item) => {
                const key = tabKeyMap[item.id];
                const section = sections.find((s) => s.key === key);
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm transition-all flex items-center justify-between uppercase tracking-wide ${
                      isActive
                        ? "bg-[#026FA8] text-white shadow-sm font-extrabold"
                        : "text-[#1E293B]/80 font-bold hover:bg-[#0D3B66]/5 hover:text-[#026FA8]"
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && <span className="ml-2 font-bold">&rarr;</span>}
                  </button>
                );
              })}
              {availableMenuItems.length === 0 && (
                <div className="text-center py-4 text-gray-500 text-xs">
                  Belum ada konten profil yang dipublikasikan.
                </div>
              )}
            </nav>
          </div>

          <div className="lg:col-span-8 bg-white p-6 sm:p-10 rounded-2xl border border-[#026FA8]/10 shadow-sm min-h-[500px]">
            {activeSection ? (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-[#026FA8] border-b pb-3 uppercase">
                  {language === "id" ? activeSection.title_id : activeSection.title_en}
                </h2>
                <div
                  className="prose prose-sm max-w-none text-[#1E293B]/80 leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeHtml(language === "id" ? activeSection.content_id : activeSection.content_en)
                  }}
                />
              </div>
) : (
              <div className="text-center py-12 text-gray-500">
                <p className="text-sm">Konten untuk tab ini belum tersedia.</p>
                <p className="text-xs mt-1">Silakan tambahkan melalui admin panel: &ldquo;Tentang Kami&rdquo; &rarr; key: <code className="bg-gray-100 px-1 rounded">{tabKeyMap[activeTab]}</code></p>
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}

export default function TentangPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm font-bold">LOADING PROFIL BUMG...</div>}>
      <TentangContent />
    </Suspense>
  );
}