"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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

export default function AboutPage() {
  const router = useRouter();
  const { language } = useLanguage();
  const [, setItems] = useState<AboutItem[]>([]);
  const [loading, setLoading] = useState(true);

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
    } else if (data && data.length > 0) {
      setItems(data);
      router.push(`/about/${data[0].key}`);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchItems();
  }, []);

  if (loading) {
    return (
      <section className="py-12 bg-white min-h-[60vh]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#F8FAFC] p-8 rounded-2xl animate-pulse">
            <div className="h-10 w-64 bg-gray-200 rounded mb-6"></div>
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

  return (
    <section className="py-12 bg-white min-h-[60vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="text-gray-500">{language === "id" ? "Mengalihkan ke halaman tentang..." : "Redirecting to about page..."}</p>
      </div>
    </section>
  );
}