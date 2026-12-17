"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { TranslatedText } from "@/components/TranslatedText";

interface DocItem {
  id: number;
  title: string;
  image_url: string;
  credit?: string;
}

export default function DokumentasiPage() {
  const { language } = useLanguage();
  const [items, setItems] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("gallery")
      .select("*")
      .eq("category", "Dokumentasi")
      .order("id", { ascending: false })
      .then(({ data }) => {
        if (data) setItems(data);
        setLoading(false);
      });
  }, []);

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8 text-[#026FA8]">
        {language === "id" ? "Dokumentasi" : "Documentation"}
      </h1>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-gray-200 h-40 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-center text-gray-500">
          {language === "id" ? "Belum ada dokumentasi." : "No documentation yet."}
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {items.map((item) => (
            <figure key={item.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <img src={item.image_url} alt={item.title} className="w-full h-40 object-cover" />
              <figcaption className="p-3">
                <p className="text-sm font-bold text-gray-800 line-clamp-2"><TranslatedText text={item.title} /></p>
                {item.credit && <p className="text-[10px] text-gray-500 mt-1">📷 {item.credit}</p>}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}