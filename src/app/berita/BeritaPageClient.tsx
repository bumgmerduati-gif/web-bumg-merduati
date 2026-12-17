"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { TranslatedText } from "@/components/TranslatedText";
import type { Post } from "@/types";
import { stripHtmlTags } from "@/lib/plainText";

interface Tag {
  id: number;
  name: string;
}

interface PostWithTags extends Post {
  tags?: Tag[];
}

export default function BeritaPage() {
  const { language } = useLanguage();
  const [posts, setPosts] = useState<PostWithTags[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchPosts() {
    setLoading(true);
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching posts:", error);
      setPosts([]);
    } else if (data) {
      // Ambil tag untuk setiap post
      const postsWithTags = await Promise.all(
        data.map(async (post) => {
          const { data: tagData } = await supabase
            .from("post_tags")
            .select("tag_id, tags(*)")
            .eq("post_id", post.id);

          const tags: Tag[] = [];
          if (tagData) {
            for (const item of tagData) {
              if (item.tags) tags.push(item.tags as unknown as Tag);
            }
          }
          return { ...post, tags };
        })
      );
      setPosts(postsWithTags);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchPosts();

    const channel = supabase
      .channel("berita_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, fetchPosts)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-200 h-64 rounded-2xl animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8 text-[#026FA8]">
        {language === "id" ? "Berita Terbaru" : "Latest News"}
      </h1>

      {posts.length === 0 ? (
        <p className="text-center text-gray-500">
          {language === "id" ? "Belum ada berita." : "No news yet."}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => {
            const imageUrl = post.image_url && post.image_url.trim() !== "" ? post.image_url : null;
            const initial = post.title ? post.title.charAt(0).toUpperCase() : "?";
            const imageSrc = imageUrl ? imageUrl : null;
            return (
              <Link href={`/berita/detail/?id=${post.id}`} key={post.id}>
                <div className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-2 border border-gray-100 group cursor-pointer h-full flex flex-col">
                  <div className="relative w-full overflow-hidden bg-gray-100" style={{ aspectRatio: "16/9" }}>
                    {imageSrc ? (
                      <img
                        src={imageSrc}
                        alt={post.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                          const parent = (e.target as HTMLImageElement).parentNode as HTMLElement;
                          const fallback = document.createElement("div");
                          fallback.className =
                            "w-full h-full flex items-center justify-center bg-gradient-to-br from-[#E6F2FB] to-[#E6F2FB] text-[#026FA8] text-4xl font-bold";
                          fallback.textContent = initial;
                          parent.appendChild(fallback);
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#E6F2FB] to-[#E6F2FB] text-[#026FA8] text-4xl font-bold">
                        {initial}
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <span className="text-xs text-gray-500">
                      {new Date(post.created_at).toLocaleDateString("id-ID")}
                    </span>
                    <h3 className="text-lg font-bold mt-1 line-clamp-2 group-hover:text-[#026FA8] transition-colors">
                      <TranslatedText text={post.title} />
                    </h3>
                    <p className="text-sm text-gray-600 mt-1 line-clamp-3 flex-1">{stripHtmlTags(post.content)}</p>
                    
                    <span className="inline-block mt-3 text-[#026FA8] font-medium text-sm group-hover:translate-x-1 transition-transform duration-300">
                      {language === "id" ? "Baca selengkapnya →" : "Read more →"}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}