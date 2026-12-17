"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import MediaGallery from "@/components/MediaGallery";
import { mediaFromPost } from "@/lib/newsAutomation";

interface Post {
  id: number;
  title: string;
  content: string;
  image_url: string;
  created_at: string;
  media?: unknown;
}

interface NewsDetailProps {
  id: string | string[] | undefined;
}

export default function NewsDetailClient({ id }: NewsDetailProps) {
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchPost() {
      if (!id) return;
      const { data } = await supabase.from("posts").select("*").eq("id", id).single();
      if (data) setPost(data);
      setLoading(false);
    }
    fetchPost();
  }, [id]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-xs text-gray-500">Memuat artikel...</div>;
  if (!post) return <div className="min-h-screen flex items-center justify-center text-xs text-gray-500">Berita tidak ditemukan.</div>;

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 sm:p-10 border border-gray-200 shadow-sm space-y-6">
        <Link href="/news" className="text-xs font-bold text-[#026FA8] hover:underline inline-block">&larr; Kembali ke Kabar & Kegiatan</Link>
        
        <div className="space-y-2">
          <span className="text-xs text-[#026FA8] font-bold">
            {new Date(post.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight">{post.title}</h1>
        </div>

        <MediaGallery
          items={mediaFromPost(post as { image_url?: unknown; media?: unknown })}
          alt={post.title}
          className="rounded-xl overflow-hidden"
        />

        <div className="prose max-w-none text-sm text-gray-700 leading-relaxed whitespace-pre-line border-t pt-6">
          {post.content}
        </div>
      </div>
    </div>
  );
}
