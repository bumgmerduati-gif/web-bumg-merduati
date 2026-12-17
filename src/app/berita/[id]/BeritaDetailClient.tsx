"use client";

import React, { useState, useEffect } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import { TranslatedText, TranslatedHTML } from "@/components/TranslatedText";
import MediaGallery from "@/components/MediaGallery";
import { mediaFromPost } from "@/lib/newsAutomation";
import type { Post } from "@/types";

interface Tag {
  id: number;
  name: string;
}

interface BeritaDetailProps {
  id: string;
}

/** Baris posts dari Supabase; `slug` disiapkan untuk skema yang mungkin menambahkannya. */
type PostRow = Post & { slug?: string | null };

/**
 * Buang artikel aktif (berdasarkan id atau slug) dan duplikat dari daftar
 * berita terkait. Aman untuk data null/undefined maupun daftar kosong.
 */
function filterRelatedPosts(
  rows: unknown,
  current: { id: string; slug: string }
): PostRow[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  const result: PostRow[] = [];
  for (const raw of rows) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as PostRow;
    const itemId = item.id !== undefined && item.id !== null ? String(item.id) : "";
    const itemSlug = typeof item.slug === "string" ? item.slug.trim() : "";
    if (current.id && itemId && itemId === current.id) continue;
    if (current.slug && itemSlug && itemSlug === current.slug) continue;
    const key = itemId || itemSlug;
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    result.push(item);
  }
  return result;
}

/**
 * `posts.tags` ternyata tidak selalu string: data live menyimpan array JSON
 * (`["tag"]` — array TIDAK punya .split sehingga kode lama menimbulkan
 * TypeError), data lama memakai string koma, dan bisa juga null.
 * Normalisasi ketiganya menjadi daftar nama tag.
 */
function parseTagNames(raw: unknown): string[] {
  const clean = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  if (Array.isArray(raw)) return raw.map(clean).filter(Boolean);

  const text = clean(raw);
  if (!text) return [];
  if (text.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) return parsed.map(clean).filter(Boolean);
    } catch {
      // Bukan JSON valid — lanjutkan sebagai string koma biasa.
    }
  }
  return text.split(",").map(clean).filter(Boolean);
}

export default function BeritaDetailClient({ id }: BeritaDetailProps) {
  const { language } = useLanguage();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [relatedPosts, setRelatedPosts] = useState<Post[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);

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

      const { data: tagData } = await supabase
        .from("post_tags")
        .select("tag_id, tags(*)")
        .eq("post_id", postData.id);

      let tagList: Tag[] = [];

      if (tagData && tagData.length > 0) {
        for (const item of tagData) {
          if (item.tags) tagList.push(item.tags as unknown as Tag);
        }
      } else {
        tagList = parseTagNames((postData as { tags?: unknown }).tags).map(
          (name: string, index: number) => ({
            id: index + 1,
            name: name,
          })
        );
      }

      setTags(tagList);

      const postRow = postData as PostRow;
      const currentKey = {
        id: postRow.id !== undefined && postRow.id !== null ? String(postRow.id) : String(id),
        slug: typeof postRow.slug === "string" ? postRow.slug.trim() : "",
      };

      // Kecualikan artikel aktif (id/slug) — baik di query remote maupun
      // penyaringan lokal sebagai pengaman tambahan.
      const baseRelated = () =>
        supabase
          .from("posts")
          .select("*")
          .neq("id", postData.id)
          .order("created_at", { ascending: false });

      let relatedQuery = baseRelated().limit(3);
      if (postData.category_id) {
        relatedQuery = relatedQuery.eq("category_id", postData.category_id);
      } else if (postData.program_id) {
        relatedQuery = relatedQuery.eq("program_id", postData.program_id);
      }

      const { data: primaryRelated } = await relatedQuery;
      let relatedList = filterRelatedPosts(primaryRelated, currentKey);

      // Fallback aman bila berita sekategori/program sedikit atau kosong:
      // ambil berita terbaru lain (tetap mengecualikan artikel aktif),
      // gabung tanpa duplikat, batasi 3.
      if (relatedList.length < 3) {
        const { data: latestRelated } = await baseRelated().limit(3 + relatedList.length);
        relatedList = filterRelatedPosts(
          [...relatedList, ...(Array.isArray(latestRelated) ? latestRelated : [])],
          currentKey
        ).slice(0, 3);
      }

      setRelatedPosts(relatedList);

      setLoading(false);
    }

    fetchData();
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
        className="inline-flex items-center gap-1 text-sm text-[#026FA8] font-medium hover:underline mb-6"
      >
        ← {language === "id" ? "Kembali ke daftar berita" : "Back to news list"}
      </Link>

      <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100">
        {(() => {
          const mediaItems = mediaFromPost(post as { image_url?: unknown; media?: unknown });
          if (mediaItems.length === 0) return null;
          return (
            <>
              <div className="relative">
                <MediaGallery items={mediaItems} alt={post.title} />
              </div>
              {/* Atribusi dipindah dari overlay di atas foto menjadi caption
                  statis di bawah media agar tidak menutupi gambar. */}
              {post.credit && (
                <div className="border-b border-gray-100 bg-gray-50 px-4 py-2 md:px-8">
                  <p className="truncate text-[11px] leading-snug text-gray-500">
                    Dokumentasi: {post.credit}
                  </p>
                </div>
              )}
            </>
          );
        })()}

        <div className="p-6 md:p-8">
          <span className="text-xs text-gray-500">
            {new Date(post.created_at).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mt-3">
            <TranslatedText text={post.title} />
          </h1>

          {/* Rata kiri-kanan hanya untuk isi artikel (bukan judul/tanggal/
              tautan navigasi). overflow-wrap menjaga kata panjang tidak
              meluber keluar kontainer. */}
          <div className="mt-4 text-justify break-words [overflow-wrap:break-word]">
            <TranslatedHTML
              className="prose prose-sm max-w-none text-gray-700 leading-relaxed"
              html={post.content || ""}
            />
          </div>
        </div>
      </div>

      {relatedPosts.length > 0 && (
        <div className="mt-12">
          <h2 className="text-2xl font-bold text-[#026FA8] mb-6">
            {language === "id" ? "Berita Terkait" : "Related News"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedPosts.map((item) => (
              <Link href={`/berita/detail/?id=${item.id}`} key={item.id}>
                <div className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-2 border border-gray-100 group">
                  {item.image_url && (
                    <div className="relative w-full" style={{ aspectRatio: "16/9" }}>
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  )}
                  <div className="p-3">
                    <h3 className="text-sm font-bold line-clamp-2 group-hover:text-[#026FA8] transition-colors">
                      {item.title}
                    </h3>
                    {/* Catatan konsistensi data (jangan ubah otomatis): ada
                        judul yang menyebut tahun berbeda dari tanggal terbit,
                        mis. artikel ID 12 "Program Kerja Tahun 2024" terbit
                        2026. Tanggal di kartu mengikuti created_at apa adanya
                        sampai data faktual dikonfirmasi admin. */}
                    <span className="text-xs text-gray-500 line-clamp-1">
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
