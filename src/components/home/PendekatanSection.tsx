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
  { id: 1, title_id: "Kolaboratif dan Kemitraan", title_en: "Collaborative & Partnership", desc_id: "Kami bekerja bersama masyarakat, pemerintah, dan mitra untuk menciptakan solusi yang berkelanjutan.", desc_en: "We work with communities, governments, and partners to create sustainable solutions.", icon: "hands", color: "from-blue-400 to-blue-500", bg: "bg-blue-50", display_order: 1 },
  { id: 2, title_id: "Pengelolaan dan Penguatan Ketahanan", title_en: "Sustainability & Resilience", desc_id: "Membangun ketahanan masyarakat melalui pengelolaan sumber daya yang bijak dan berkelanjutan.", desc_en: "Building community resilience through wise and sustainable resource management.", icon: "leaf", color: "from-emerald-400 to-emerald-500", bg: "bg-emerald-50", display_order: 2 },
  { id: 3, title_id: "Berbasis Aspek Sosial", title_en: "Community-Led", desc_id: "Setiap program berakar pada kebutuhan dan potensi sosial masyarakat setempat.", desc_en: "Every program is rooted in the social needs and potential of local communities.", icon: "users", color: "from-purple-400 to-purple-500", bg: "bg-purple-50", display_order: 3 },
  { id: 4, title_id: "Berbasis Data dan Pengetahuan", title_en: "Data & Knowledge-Based", desc_id: "Keputusan dan kebijakan didasarkan pada data, riset, dan kearifan lokal.", desc_en: "Decisions and policies are based on data, research, and local wisdom.", icon: "book", color: "from-amber-400 to-amber-500", bg: "bg-amber-50", display_order: 4 },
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
    <section className="py-20 px-4 bg-gradient-to-br from-teal-50/50 via-white to-blue-50/40">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">
            {language === "id" ? "Pendekatan" : "Approach"}
          </span>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-[#1d4e89] mb-12">{sectionTitle}</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item) => {
            const Icon = ICON_MAP[item.icon] || FaHandsHelping;
            const isCustom = item.icon_type === "custom" && item.icon_url;
            const itemTitle = language === "id" ? item.title_id : item.title_en;
            const itemDesc = language === "id" ? item.desc_id : item.desc_en;
            return (
              <div
                key={item.id}
                className={`group bg-white/90 backdrop-blur-sm rounded-2xl p-8 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-3 border border-gray-100 text-center ${item.bg}/30`}
              >
                <div
                  className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br ${item.color} text-white text-3xl mb-4 group-hover:scale-110 transition-transform duration-300 shadow-sm overflow-hidden`}
                >
                  {isCustom ? (
                    <img src={item.icon_url} alt={itemTitle} className="w-8 h-8 object-contain" loading="lazy" decoding="async" />
                  ) : (
                    <Icon />
                  )}
                </div>
                <h3 className="text-lg font-bold text-gray-800 group-hover:text-[#1d4e89] transition-colors">
                  {itemTitle}
                </h3>
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">{itemDesc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}