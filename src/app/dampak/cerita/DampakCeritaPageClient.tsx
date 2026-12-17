"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { TranslatedText, TranslatedHTML } from "@/components/TranslatedText";

interface Story {
  id: number;
  title: string;
  location?: string;
  author_name?: string;
  content?: string;
  image_url?: string;
  credit?: string;
}

export default function CeritaPage() {
  const { language } = useLanguage();
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("stories")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true })
      .order("id", { ascending: true })
      .then(({ data }) => {
        if (data) setStories(data);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="bg-gray-200 h-64 rounded-2xl animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8 text-[#026FA8]">
        {language === "id" ? "Cerita dari Masyarakat" : "Community Stories"}
      </h1>

      {stories.length === 0 ? (
        <p className="text-center text-gray-500">
          {language === "id" ? "Belum ada cerita." : "No stories yet."}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {stories.map((story) => (
            <article key={story.id} className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100 flex flex-col">
              {story.image_url && (
                <div className="relative w-full aspect-video overflow-hidden bg-gray-100">
                  <img src={story.image_url} alt={story.title} className="w-full h-full object-cover" />
                  {story.credit && (
                    <span className="absolute bottom-2 left-2 text-[10px] text-white/80 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                      📷 {story.credit}
                    </span>
                  )}
                </div>
              )}
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  {story.location && (
                    <span className="text-[10px] bg-[#E6F2FB] text-[#026FA8] font-bold px-2 py-1 rounded-full">
                      📍 <TranslatedText text={story.location} />
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-gray-900"><TranslatedText text={story.title} /></h2>
                {story.author_name && (
                  <p className="text-sm text-gray-500 mt-1">
                    {language === "id" ? "oleh" : "by"} <TranslatedText text={story.author_name} />
                  </p>
                )}
                {story.content && (
                  <TranslatedHTML
                    className="prose prose-sm max-w-none text-gray-700 mt-4 flex-1"
                    html={story.content}
                  />
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}