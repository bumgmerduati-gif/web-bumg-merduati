"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabaseClient";

/** Nilai fallback (hardcoded) bila `bumg_profile` belum diisi atau remote tidak tersedia. */
const FALLBACK = {
  id: {
    vision: "Terwujudnya masyarakat Aceh yang tangguh, mandiri, inklusif, dan berkeadilan melalui kolaborasi berkelanjutan.",
    mission: [
      "Meningkatkan akses masyarakat terhadap kebutuhan dasar, khususnya air bersih dan sanitasi (WASH) pascabencana.",
      "Mendorong partisipasi inklusif dengan melibatkan kelompok perempuan, penyandang disabilitas, dan masyarakat marginal.",
      "Membangun kemitraan strategis dengan pemerintah gampong, pemangku kepentingan, dan mitra lokal untuk keberlanjutan program.",
      "Memperkuat kapasitas dan resiliensi masyarakat dalam menghadapi tantangan bencana serta perubahan iklim.",
    ],
  },
  en: {
    vision: "Achieving a resilient, independent, inclusive, and equitable Acehnese society through sustainable collaboration.",
    mission: [
      "Improving community access to basic needs, particularly post-disaster clean water and sanitation (WASH).",
      "Promoting inclusive participation by involving women, persons with disabilities, and marginalized groups.",
      "Building strategic partnerships with village governance, stakeholders, and local partners for program sustainability.",
      "Strengthening community capacity and resilience in coping with disaster shocks and climate change challenges.",
    ],
  },
};

export default function VisionPage() {
  const { language } = useLanguage();
  const [vision, setVision] = useState<string | null>(null);
  const [mission, setMission] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { data } = await supabase
          .from("bumg_profile")
          .select("vision, mission")
          .eq("id", 1)
          .maybeSingle();

        const row = data as { vision?: string | null; mission?: string | null } | null;

        // `bumg_profile` menyimpan satu nilai untuk kedua bahasa (tidak bilingual).
        // Gunakan nilai database bila tersedia, selain itu fallback per bahasa.
        const langKey = language === "en" ? "en" : "id";
        setVision(
          row?.vision?.trim()
            ? row.vision.trim()
            : FALLBACK[langKey].vision
        );
        setMission(
          row?.mission?.trim()
            ? String(row.mission)
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean)
            : FALLBACK[langKey].mission
        );
      } catch {
        const langKey = language === "en" ? "en" : "id";
        setVision(FALLBACK[langKey].vision);
        setMission(FALLBACK[langKey].mission);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [language]);

  const visiText = vision ?? FALLBACK[language === "en" ? "en" : "id"].vision;
  const misiItems = mission ?? FALLBACK[language === "en" ? "en" : "id"].mission;

  return (
    <div className="min-h-screen py-12 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

        {/* Header */}
        <div className="border-b pb-4">
          <h1 className="text-2xl sm:text-3xl font-black text-[#026FA8] uppercase tracking-wide">
            {language === "id" ? "VISI & MISI ORGANISASI" : "VISION & MISSION"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            {language === "id"
              ? "Landasan komitmen BUMG Taman Siswa Merduati Aceh dalam pemberdayaan dan ketangguhan masyarakat."
              : "The foundational commitment of BUMG Taman Siswa Merduati Aceh Foundation towards community empowerment and resilience."}
          </p>
        </div>

        {/* Section Visi */}
        <div className="bg-[#F8FAFC] border border-[#026FA8]/15 rounded-2xl p-6 sm:p-8 space-y-3">
          <span className="bg-[#026FA8] text-white text-[10px] sm:text-xs font-black px-3 py-1 rounded-md uppercase tracking-wider">
            {language === "id" ? "VISI KAMI" : "OUR VISION"}
          </span>
          <p className="text-base sm:text-xl font-bold text-[#026FA8] leading-relaxed pt-2">
            {visiText}
          </p>
        </div>

        {/* Section Misi */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-black text-[#026FA8] uppercase tracking-wide">
            {language === "id" ? "MISI KAMI" : "OUR MISSION"}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {misiItems.map((item, index) => (
              <div
                key={index}
                className="p-5 bg-[#F8FAFC] border border-[#026FA8]/15 rounded-xl space-y-2"
              >
                <span className="text-sm font-black text-[#026FA8]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="text-xs sm:text-sm text-gray-700 font-medium">
                  {item}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}