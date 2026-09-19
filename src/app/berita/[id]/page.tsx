"use client";

import React, { useState, useEffect } from "react";
import { useParams, notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { TranslatedText, TranslatedHTML } from "@/components/TranslatedText";
import type { Post } from "@/types";

interface Tag {
  id: number;
  name: string;
}

export default function BeritaDetailPage() {
  const { id } = useParams();
  const { language } = useLanguage();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [relatedPosts, setRelatedPosts] = useState<Post[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);

      // 1. Ambil data post
      const { data: postData, error } = await supabase
        .from("posts")
        .select("*")
        .eq("id", parseInt(id as string))
        .single();

      if (error || !postData) {
        console.error("Error fetching post:", error);
        setLoading(false);
        return;
      }

      setPost(postData);

      // 2. Ambil tag dari relasi many-to-many (jika ada)
      const { data: tagData } = await supabase
        .from("post_tags")
        .select("tag_id, tags(*)")
        .eq("post_id", postData.id);

      let tagList: Tag[] = [];

      if (tagData && tagData.length > 0) {
        // Jika ada relasi, ambil dari relasi
        for (const item of tagData) {
          if (item.tags) tagList.push(item.tags as unknown as Tag);
        }
        console.log("Tags from relation:", tagList);
      } else {
        // Jika tidak ada relasi, ambil dari kolom tags dan split dengan koma
        const tagsString = (postData as any).tags || '';
        if (tagsString) {
          const tagNames = tagsString.split(',').map((t: string) => t.trim()).filter((t: string) => t);
          tagList = tagNames.map((name: string, index: number) => ({
            id: index + 1,
            name: name
          }));
          console.log("Tags from string column:", tagList);
        }
      }

      setTags(tagList);

      // 3. Berita terkait (berdasarkan kategori atau program)
      let relatedQuery = supabase
        .from("posts")
        .select("*")
        .neq("id", postData.id)
        .order("created_at", { ascending: false })
        .limit(3);

      if (postData.category_id) {
        relatedQuery = relatedQuery.eq("category_id", postData.category_id);
      } else if (postData.program_id) {
        relatedQuery = relatedQuery.eq("program_id", postData.program_id);
      }

      const { data: related } = await relatedQuery;
      if (related) setRelatedPosts(related);

      setLoading(false);
    }

    if (id) fetchData();
  }, [id]);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-4xl mx-auto">
        <div className="h-96 bg-gray-200 rounded-2xl animate-pulse" />
      </section>
    );
  }

  if (!post) {
    return notFound();
  }

  return (
    <section className="py-12 px-4 max-w-4xl mx-auto">
      <Link
        href="/berita"
        className="inline-flex items-center gap-1 text-sm text-[#1d4e89] font-medium hover:underline mb-6"
      >
        ← {language === "id" ? "Kembali ke daftar berita" : "Back to news list"}
      </Link>

      <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100">
        {post.image_url && (
          <div className="relative w-full" style={{ aspectRatio: "16/9" }}>
            <img
              src={post.image_url}
              alt={post.title}
              className="w-full h-full object-cover"
            />
            {post.credit && (
              <div className="absolute bottom-2 left-2">
                <span className="text-[10px] text-white/80 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                  📷 {post.credit}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="p-6 md:p-8">
          <span className="text-xs text-gray-400">
            {new Date(post.created_at).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mt-3">
            <TranslatedText text={post.title} />
          </h1>

          <TranslatedHTML
            className="prose prose-sm max-w-none text-gray-700 leading-relaxed mt-4"
            html={post.content || ""}
          />

        </div>
      </div>

      {relatedPosts.length > 0 && (
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-[#1d4e89] mb-6">
            {language === "id" ? "Berita Terkait" : "Related News"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((item) => (
              <Link href={`/berita/${item.id}`} key={item.id}>
                <div className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-2 border border-gray-100 group">
                  {item.image_url && (
                    <div className="relative w-full" style={{ aspectRatio: "16/9" }}>
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  )}
                  <div className="p-3">
                    <h3 className="text-sm font-bold line-clamp-2 group-hover:text-[#1d4e89] transition-colors">
                      {item.title}
                    </h3>
                    <span className="text-xs text-gray-400">
                      {new Date(item.created_at).toLocaleDateString("id-ID")}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}