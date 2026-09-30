"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";

interface Post {
  id: number;
  title: string;
  content: string;
  image_url: string;
  created_at: string;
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
    <main className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl p-6 sm:p-10 border border-gray-200 shadow-sm space-y-6">
        <Link href="/news" className="text-xs font-bold text-[#1d4e89] hover:underline inline-block">&larr; Kembali ke Kabar & Kegiatan</Link>
        
        <div className="space-y-2">
          <span className="text-xs text-[#ff5722] font-bold">
            {new Date(post.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 leading-tight">{post.title}</h1>
        </div>

        {post.image_url && (
          <img src={post.image_url} alt={post.title} className="w-full h-80 object-cover rounded-xl" loading="lazy" decoding="async" />
        )}

        <div className="prose max-w-none text-sm text-gray-700 leading-relaxed whitespace-pre-line border-t pt-6">
          {post.content}
        </div>
      </div>
    </main>
  );
}
