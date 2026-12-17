"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { FaArrowRight } from "react-icons/fa";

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

export default function AboutSection() {
  const [items, setItems] = useState<AboutItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { language } = useLanguage();

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from("about_content")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .limit(1);

    if (error) {
      console.error("Gagal mengambil konten tentang:", error);
      setItems([]);
    } else if (data) {
      setItems(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchItems();

    const channel = supabase
      .channel("about_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "about_content" }, fetchItems)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <section className="py-16 sm:py-24 px-4 bg-gray-50/50">
        <div className="max-w-6xl mx-auto">
          <div className="bg-white/80 backdrop-blur-sm p-8 rounded-3xl shadow-sm border border-gray-100 animate-pulse">
            <div className="h-8 w-48 bg-gray-200 rounded mb-4"></div>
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

  if (items.length === 0) {
    return null;
  }

  const item = items[0];
  const title = language === "id" ? item.title_id : item.title_en;
  const content = language === "id" ? item.content_id : item.content_en;

  const stripHtml = (html: string) => {
    if (!html) return "";
    const temp = document.createElement("div");
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || "";
  };

  const plainText = stripHtml(content);
  const preview = plainText.substring(0, 200) + (plainText.length > 200 ? "..." : "");

  return (
    <section className="py-20 px-4 bg-gradient-to-br from-slate-50/80 via-white to-[#E6F2FB]/60">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-sm border border-gray-100 p-8 md:p-12 hover:shadow-md transition-all duration-500 group">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
            <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">
              {language === "id" ? "Tentang Kami" : "About Us"}
            </span>
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-[#0284C7] mb-4">{title}</h2>
          <p className="text-base text-gray-600 leading-relaxed max-w-3xl">{preview}</p>
          <Link
            href="/about"
            className="inline-flex items-center gap-2 mt-6 text-[#0284C7] font-bold hover:gap-3 transition-all duration-300 group-hover:text-[#0A2540]"
          >
            {language === "id" ? "Baca selengkapnya" : "Read more"}
            <FaArrowRight className="text-sm transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}