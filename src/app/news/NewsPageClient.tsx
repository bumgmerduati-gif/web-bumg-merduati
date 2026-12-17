"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";

interface Post {
  id: number;
  title: string;
  content: string;
  image_url: string;
  created_at: string;
}

export default function NewsPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const postsPerPage = 6;

  useEffect(() => {
    async function fetchPosts() {
      const { data } = await supabase.from("posts").select("*").order("created_at", { ascending: false });
      if (data) setPosts(data);
    }
    fetchPosts();
  }, []);

  const filteredPosts = posts.filter(post => 
    post.title.toLowerCase().includes(search.toLowerCase()) || 
    post.content.toLowerCase().includes(search.toLowerCase())
  );

  const indexOfLastPost = currentPage * postsPerPage;
  const indexOfFirstPost = indexOfLastPost - postsPerPage;
  const currentPosts = filteredPosts.slice(indexOfFirstPost, indexOfLastPost);
  const totalPages = Math.ceil(filteredPosts.length / postsPerPage);

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">KABAR &amp; KEGIATAN BUMG</h1>
          <p className="text-sm text-gray-500 max-w-xl mx-auto">Informasi publikasi, dokumentasi program pendampingan, dan kabar aksi sosial komunitas.</p>
          
          <div className="pt-2 max-w-md mx-auto">
            <input
              type="text"
              placeholder="Cari berita atau artikel..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm shadow-sm focus:ring-2 focus:ring-[#026FA8] focus:outline-none bg-white"
            />
          </div>
        </div>

        {currentPosts.length === 0 ? (
          <div className="text-center py-12 text-sm text-gray-500">Tidak ada berita yang ditemukan.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {currentPosts.map((post) => (
              <article key={post.id} className="border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col bg-white">
                {post.image_url ? (
                  <img src={post.image_url} alt={post.title} className="w-full h-48 object-cover" loading="lazy" decoding="async" />
                ) : (
                  <div className="w-full h-48 bg-gray-100 flex items-center justify-center text-xs text-gray-500">Tanpa Foto</div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <span className="text-[10px] text-[#026FA8] font-bold uppercase">{new Date(post.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                    <h2 className="text-base font-bold text-gray-900 leading-snug mt-1 hover:text-[#026FA8]">
                      <Link href={`/news/detail/?id=${post.id}`}>{post.title}</Link>
                    </h2>
                    <p className="text-xs text-gray-600 mt-2 line-clamp-3 leading-relaxed">{post.content}</p>
                  </div>
                  <Link href={`/news/detail/?id=${post.id}`} className="inline-block text-xs font-bold text-[#026FA8] hover:underline">
                    Baca Selengkapnya &rarr;
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-2 pt-6">
            <button 
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(p => p - 1)}
              className="px-3 py-1.5 border rounded-lg text-xs font-bold disabled:opacity-40 bg-white"
            >
              Sebelumnya
            </button>
            <span className="text-xs text-gray-600 px-2 font-semibold">Halaman {currentPage} dari {totalPages}</span>
            <button 
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage(p => p + 1)}
              className="px-3 py-1.5 border rounded-lg text-xs font-bold disabled:opacity-40 bg-white"
            >
              Selanjutnya
            </button>
          </div>
        )}
      </div>
    </div>
  );
}