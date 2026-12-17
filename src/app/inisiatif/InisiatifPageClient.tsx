"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import type { Initiative } from "@/types";

export default function InitiativesPage() {
  const { language } = useLanguage();
  const [items, setItems] = useState<Initiative[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const response = await supabase
        .from("initiatives")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (response.error) {
        const errorDetails = {
          message: response.error.message,
          details: response.error.details,
          hint: response.error.hint,
          code: response.error.code,
        };
        console.error("Gagal mengambil inisiatif:", errorDetails);

        // Fallback untuk database lama yang belum memiliki is_active/created_at.
        const fallback = await supabase
          .from("initiatives")
          .select("id, title, description, image_url, credit")
          .order("id", { ascending: false });

        if (fallback.error) {
          console.error("Fallback inisiatif juga gagal:", {
            message: fallback.error.message,
            details: fallback.error.details,
            hint: fallback.error.hint,
            code: fallback.error.code,
          });
          setItems([]);
        } else {
          setItems((fallback.data || []) as Initiative[]);
        }
      } else {
        setItems((response.data || []) as Initiative[]);
      }
      setLoading(false);
    };

    load();
    const channel = supabase
      .channel("public_initiatives_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "initiatives" }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <div className="text-center mb-10">
        <p className="text-xs font-bold text-[#026FA8] uppercase tracking-wider mb-2">
          {language === "id" ? "Program & Inisiatif" : "Programs & Initiatives"}
        </p>
        <h1 className="text-3xl md:text-4xl font-bold text-[#026FA8]">
          {language === "id" ? "Inisiatif Kami" : "Our Initiatives"}
        </h1>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((item) => <div key={item} className="h-64 rounded-2xl bg-gray-200 animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <p className="text-center text-gray-500">
          {language === "id" ? "Belum ada inisiatif yang ditampilkan." : "No initiatives available yet."}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article key={item.id} className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-lg transition-shadow">
              {item.image_url && <img src={item.image_url} alt={item.title} className="w-full h-48 object-cover" loading="lazy" decoding="async" />}
              <div className="p-5">
                <h2 className="text-lg font-bold text-gray-900">{item.title}</h2>
                <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">{item.description}</p>
                {item.credit && <p className="text-[10px] text-gray-500 mt-4">📷 {item.credit}</p>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
