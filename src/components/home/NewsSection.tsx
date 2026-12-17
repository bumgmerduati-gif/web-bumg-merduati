"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import type { Post } from "@/types";
import { FaArrowRight } from "react-icons/fa";
import { TranslatedText } from "@/components/TranslatedText";
import { stripHtmlTags } from "@/lib/plainText";

interface Tag {
  id: number;
  name: string;
}

interface PostWithTags extends Post {
  tags?: Tag[];
}

export default function NewsSection() {
  const [posts, setPosts] = useState<PostWithTags[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchPosts() {
    setLoading(true);
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(4);

    if (error) {
      console.error("Gagal mengambil berita:", error);
    } else if (data) {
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
      .channel("posts_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, fetchPosts)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  if (loading) {
    return (
      <section className="py-16 sm:py-24 px-4 max-w-6xl mx-auto bg-gradient-to-br from-[#E6F2FB]/40 via-white to-[#E6F2FB]/30">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-gray-200 rounded-2xl h-64 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  if (posts.length === 0) {
    return (
      <section className="py-20 px-4 max-w-6xl mx-auto text-center bg-gradient-to-br from-[#E6F2FB]/40 via-white to-[#E6F2FB]/30">
        <div className="flex items-center gap-3 mb-4 justify-center">
          <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">Update</span>
          <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-[#0284C7]">Berita Terbaru</h2>
        <p className="text-gray-500 mt-4">Belum ada berita yang dipublikasikan.</p>
      </section>
    );
  }

  return (
    <section className="py-20 px-4 max-w-6xl mx-auto bg-gradient-to-br from-[#E6F2FB]/40 via-white to-[#E6F2FB]/30">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
        <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">Update</span>
      </div>
      <h2 className="text-3xl md:text-4xl font-bold text-[#0284C7] mb-12">Berita Terbaru</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {posts.map((post) => {
          const imageUrl = post.image_url && post.image_url.trim() !== "" ? post.image_url : null;
          const initial = post.title ? post.title.charAt(0).toUpperCase() : "?";
          const imageSrc = imageUrl ? imageUrl : null;
          return (
            <Link href={`/berita/detail/?id=${post.id}`} key={post.id}>
              <div className="group bg-white/90 backdrop-blur-sm rounded-2xl shadow-sm hover:shadow-md overflow-hidden transition-all duration-500 hover:-translate-y-3 border border-gray-100 cursor-pointer h-full flex flex-col">
                <div className="relative w-full h-44 overflow-hidden bg-gray-100">
                  {imageSrc ? (
                    <img
                      src={imageSrc}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                        const parent = (e.target as HTMLImageElement).parentNode as HTMLElement;
                        const fallback = document.createElement("div");
                        fallback.className =
                          "w-full h-full flex items-center justify-center bg-gradient-to-br from-[#E6F2FB] to-[#E6F2FB] text-[#0284C7] text-4xl font-bold";
                        fallback.textContent = initial;
                        parent.appendChild(fallback);
                      }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#E6F2FB] to-[#E6F2FB] text-[#0284C7] text-4xl font-bold">
                      {initial}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <span className="text-xs text-gray-500">
                    {new Date(post.created_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <h3 className="text-sm font-bold text-gray-800 mt-1 line-clamp-2 group-hover:text-[#0284C7] transition-colors">
                    {post.title}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2 flex-1">{stripHtmlTags(post.content)}</p>
                  
                  <div className="flex items-center gap-1 mt-3 text-[#0284C7] font-medium text-xs group-hover:gap-2 transition-all duration-300">
                    <span>Baca</span>
                    <FaArrowRight className="text-[10px] transition-transform duration-300 group-hover:translate-x-1" />
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}