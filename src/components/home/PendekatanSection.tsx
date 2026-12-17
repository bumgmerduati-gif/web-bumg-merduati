"use client";

import React, { useState, useEffect } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabaseClient";
import { FaHandsHelping } from "react-icons/fa";
import { APPROACH_ICONS } from "@/lib/approachIcons";

interface ApproachItem {
  id: number;
  title_id: string;
  title_en: string;
  desc_id: string;
  desc_en: string;
  icon: string;
  icon_type?: string;
  icon_url?: string;
  color: string;
  bg: string;
  display_order: number;
}

const ICON_MAP: Record<string, React.ComponentType> = APPROACH_ICONS;

const fallbackItems: ApproachItem[] = [
  { id: 1, title_id: "Kolaboratif dan Kemitraan", title_en: "Collaborative & Partnership", desc_id: "Kami bekerja bersama masyarakat, pemerintah, dan mitra untuk menciptakan solusi yang berkelanjutan.", desc_en: "We work with communities, governments, and partners to create sustainable solutions.", icon: "hands", color: "from-[#026FA8] to-[#026FA8]", bg: "bg-[#E6F2FB]", display_order: 1 },
  { id: 2, title_id: "Pengelolaan dan Penguatan Ketahanan", title_en: "Sustainability & Resilience", desc_id: "Membangun ketahanan masyarakat melalui pengelolaan sumber daya yang bijak dan berkelanjutan.", desc_en: "Building community resilience through wise and sustainable resource management.", icon: "leaf", color: "from-emerald-400 to-emerald-500", bg: "bg-emerald-50", display_order: 2 },
  { id: 3, title_id: "Berbasis Aspek Sosial", title_en: "Community-Led", desc_id: "Setiap program berakar pada kebutuhan dan potensi sosial masyarakat setempat.", desc_en: "Every program is rooted in the social needs and potential of local communities.", icon: "users", color: "from-[#026FA8] to-[#026FA8]", bg: "bg-[#E6F2FB]", display_order: 3 },
  { id: 4, title_id: "Berbasis Data dan Pengetahuan", title_en: "Data & Knowledge-Based", desc_id: "Keputusan dan kebijakan didasarkan pada data, riset, dan kearifan lokal.", desc_en: "Decisions and policies are based on data, research, and local wisdom.", icon: "book", color: "from-[#026FA8] to-[#026FA8]", bg: "bg-[#E6F2FB]", display_order: 4 },
];

export default function PendekatanSection() {
  const { language } = useLanguage();
  const [items, setItems] = useState<ApproachItem[]>(fallbackItems);
  const [title, setTitle] = useState({ id: "Pendekatan Kami", en: "Our Approach" });

  useEffect(() => {
    supabase
      .from("approach_items")
      .select("*")
      .order("display_order", { ascending: true })
      .order("id", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) setItems(data as ApproachItem[]);
      });

    supabase
      .from("site_settings")
      .select("*")
      .in("key", ["approach_title_id", "approach_title_en"])
      .then(({ data }) => {
        if (!data) return;
        data.forEach((row: { key: string; value: string }) => {
          if (row.key === "approach_title_id" && row.value) setTitle((p) => ({ ...p, id: row.value }));
          if (row.key === "approach_title_en" && row.value) setTitle((p) => ({ ...p, en: row.value }));
        });
      });
  }, []);

  const sectionTitle = language === "id" ? title.id : title.en;

  return (
    <section className="px-4 pb-14 pt-14 sm:pb-16 sm:pt-16">
      <div className="mx-auto max-w-[1200px]">
        <div className="max-w-[640px]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0284C7]">
            {language === "id" ? "Cara Kami Bekerja" : "How We Work"}
          </p>
          <h2 className="mt-2 text-[27px] font-extrabold leading-tight tracking-tight text-[#0A2540] sm:text-[31px] md:text-[33px]">
            {sectionTitle}
          </h2>
          <p className="mt-2.5 text-[14px] leading-relaxed text-slate-600">
            {language === "id"
              ? "Pilar yang menjadi dasar setiap program dan unit usaha BUMG Taman Siswa Merduati."
              : "The pillars behind every BUMG Taman Siswa Merduati program and business unit."}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => {
            const Icon = ICON_MAP[item.icon] || FaHandsHelping;
            const isCustom = item.icon_type === "custom" && item.icon_url;
            const itemTitle = language === "id" ? item.title_id : item.title_en;
            const itemDesc = language === "id" ? item.desc_id : item.desc_en;
            return (
              <article
                key={item.id}
                className="group flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_12px_32px_-30px_rgba(13,59,102,0.55)] transition duration-300 hover:-translate-y-0.5 hover:border-[#0284C7]/30 hover:shadow-[0_18px_38px_-28px_rgba(13,59,102,0.5)]"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#E6F2FB] text-[#0284C7] text-lg transition group-hover:bg-[#0284C7] group-hover:text-white">
                  {isCustom ? (
                    <img
                      src={item.icon_url}
                      alt={itemTitle}
                      className="h-5 w-5 object-contain"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <Icon />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-[13.5px] font-bold leading-snug text-[#0A2540] line-clamp-2">
                    {itemTitle}
                  </h3>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500 line-clamp-2">
                    {itemDesc}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}