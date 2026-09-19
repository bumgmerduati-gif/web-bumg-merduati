"use client";

import React, { useState, useEffect } from "react";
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

export default function About() {
  const [items, setItems] = useState<AboutItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { language } = useLanguage();

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from("about_content")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true });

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
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#f8f9fa] p-8 rounded-2xl animate-pulse">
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
    return (
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#f8f9fa] p-8 rounded-2xl text-center">
            <p className="text-gray-500">Belum ada konten tentang kami. Silakan tambahkan melalui admin panel.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 bg-white min-h-[60vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#f8f9fa] p-6 sm:p-8 rounded-2xl border border-[#1d4e89]/15 space-y-6">
          {items.map((item) => {
            const title = language === "id" ? item.title_id : item.title_en;
            const content = language === "id" ? item.content_id : item.content_en;

            if (!title || !content) return null;

            const paragraphs = content.split('\n').filter(p => p.trim());

            return (
              <div key={item.id} className="border-b border-[#1d4e89]/10 last:border-0 pb-4 last:pb-0">
                <h3 className="text-lg font-bold text-[#1d4e89] mb-2">{title}</h3>
                <div className="space-y-3 text-sm text-gray-700 leading-relaxed">
                  {paragraphs.map((p, idx) => (
                    <p key={idx}>{p.trim()}</p>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}