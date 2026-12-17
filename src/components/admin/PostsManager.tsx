"use client";

import React, { useState, useEffect } from "react";
import type { Post } from "@/types";
import RichTextEditor from "./RichTextEditor";
import NewsAiForm from "./NewsAiForm";
import MediaPicker from "./MediaPicker";
import { supabase } from "@/lib/supabaseClient";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import type { MediaItem } from "@/lib/newsAutomation";

interface Props {
  posts: Post[];
  editingPostId: number | null;
  postTitle: string;
  setPostTitle: (v: string) => void;
  postContent: string;
  setPostContent: (v: string) => void;
  postMediaFiles: File[];
  setPostMediaFiles: React.Dispatch<React.SetStateAction<File[]>>;
  existingPostMedia: MediaItem[];
  setExistingPostMedia: React.Dispatch<React.SetStateAction<MediaItem[]>>;
  postCredit: string;
  setPostCredit: (v: string) => void;
  currentPostCredit: string;
  postCategoryId: number | null;
  setPostCategoryId: (v: number | null) => void;
  postProgramId: number | null;
  setPostProgramId: (v: number | null) => void;
  postTagIds: number[];
  setPostTagIds: React.Dispatch<React.SetStateAction<number[]>>;
  loading: boolean;
  handleStartEditPost: (post: Post) => void;
  handleCancelEditPost: () => void;
  handleSavePost: (e: React.FormEvent) => Promise<void>;
  handleClearPostPhoto: () => Promise<void>;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchPosts: () => void;
  onAutoTagAllPosts?: () => Promise<void>;
}

interface Category {
  id: number;
  name: string;
}

interface MainProgram {
  id: number;
  title: string;
  status?: string;
  is_active?: boolean;
}

interface Tag {
  id: number;
  name: string;
}

export default function PostsManager({
  posts,
  editingPostId,
  postTitle,
  setPostTitle,
  postContent,
  setPostContent,
  postMediaFiles,
  setPostMediaFiles,
  existingPostMedia,
  setExistingPostMedia,
  postCredit,
  setPostCredit,
  currentPostCredit,
  postCategoryId,
  setPostCategoryId,
  postProgramId,
  setPostProgramId,
  postTagIds,
  setPostTagIds,
  loading,
  handleStartEditPost,
  handleCancelEditPost,
  handleSavePost,
  handleClearPostPhoto,
  handleDelete,
  fetchPosts,
  onAutoTagAllPosts,
}: Props) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [programs, setPrograms] = useState<MainProgram[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [tagsPerPost, setTagsPerPost] = useState<{ [postId: number]: Tag[] }>({});
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingPrograms, setLoadingPrograms] = useState(false);
  const [loadingTags, setLoadingTags] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [showNewCategoryInput, setShowNewCategoryInput] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [categoryToDeleteName, setCategoryToDeleteName] = useState<string>("");
  const [categoryToDeleteCount, setCategoryToDeleteCount] = useState<number>(0);
  const [newTagName, setNewTagName] = useState("");
  const [showNewTagInput, setShowNewTagInput] = useState(false);

  async function fetchCategories() {
    setLoadingCategories(true);
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      console.error("Gagal mengambil kategori:", error);
    } else if (data) {
      setCategories(data);
    }
    setLoadingCategories(false);
  }

  async function fetchPrograms() {
    setLoadingPrograms(true);
    const { data, error } = await supabase
      .from("programs")
      .select("id, title, status, is_active")
      .eq("is_active", true)
      .order("title", { ascending: true });

    if (error) {
      console.error("Gagal mengambil program:", error);
    } else if (data) {
      setPrograms(data);
    }
    setLoadingPrograms(false);
  }

  async function fetchTags() {
    setLoadingTags(true);
    const { data, error } = await supabase
      .from("tags")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      console.error("Gagal mengambil tag:", error);
    } else if (data) {
      setTags(data);
    }
    setLoadingTags(false);
  }

  async function fetchTagsForPosts(postList: Post[]) {
    const tagsMap: { [postId: number]: Tag[] } = {};
    for (const post of postList) {
      const { data, error } = await supabase
        .from("post_tags")
        .select("tag_id, tags(*)")
        .eq("post_id", post.id);
      if (error) {
        console.error(`Gagal mengambil tag untuk post ${post.id}:`, error);
        tagsMap[post.id] = [];
      } else if (data) {
        const tagList: Tag[] = [];
        for (const item of data) {
          if (item.tags) tagList.push(item.tags as unknown as Tag);
        }
        tagsMap[post.id] = tagList;
      }
    }
    setTagsPerPost(tagsMap);
  }

  useEffect(() => {
    fetchCategories();
    fetchPrograms();
    fetchTags();

    const channel = supabase
      .channel("posts_manager_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, fetchCategories)
      .on("postgres_changes", { event: "*", schema: "public", table: "programs" }, fetchPrograms)
      .on("postgres_changes", { event: "*", schema: "public", table: "tags" }, fetchTags)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Fetch tags for posts when posts change
  useEffect(() => {
    if (posts.length > 0) {
      fetchTagsForPosts(posts);
    }
  }, [posts]);

  const handleEditClick = (post: Post) => {
    handleStartEditPost(post);
    setPostCategoryId(post.category_id || null);
    setPostProgramId(post.program_id || null);
    fetchPostTags(post.id);
  };

  const fetchPostTags = async (postId: number) => {
    const { data, error } = await supabase
      .from("post_tags")
      .select("tag_id")
      .eq("post_id", postId);

    if (error) {
      console.error("Gagal mengambil tag:", error);
    } else if (data) {
      setPostTagIds(data.map((item) => item.tag_id));
    }
  };

  const handleCancelEdit = () => {
    handleCancelEditPost();
    setPostCategoryId(null);
    setPostProgramId(null);
    setPostTagIds([]);
  };

  const handleAddNewCategory = async () => {
    if (!newCategoryName.trim()) {
      alert("Masukkan nama kategori.");
      return;
    }
    setLoadingCategories(true);
    const { data, error } = await supabase
      .from("categories")
      .insert([{ name: newCategoryName.trim() }])
      .select()
      .single();

    if (error) {
      alert("Gagal menambahkan kategori: " + error.message);
    } else if (data) {
      setCategories((prev) => [...prev, data]);
      setPostCategoryId(data.id);
      setNewCategoryName("");
      setShowNewCategoryInput(false);
    }
    setLoadingCategories(false);
  };

  const confirmDeleteCategory = async (id: number) => {
    const category = categories.find((c) => c.id === id);
    if (!category) return;

    const { count, error: countError } = await supabase
      .from("posts")
      .select("*", { count: "exact", head: true })
      .eq("category_id", id);

    if (countError) {
      alert("Gagal mengecek penggunaan kategori: " + countError.message);
      return;
    }

    setCategoryToDeleteName(category.name);
    setDeletingCategoryId(id);
    setCategoryToDeleteCount(count || 0);
    setShowDeleteConfirm(true);
  };

  const cancelDeleteCategory = () => {
    setShowDeleteConfirm(false);
    setDeletingCategoryId(null);
    setCategoryToDeleteName("");
    setCategoryToDeleteCount(0);
  };

  const handleDeleteCategory = async () => {
    if (deletingCategoryId === null) return;
    const categoryName = categoryToDeleteName || "Kategori ini";

    try {
      if (categoryToDeleteCount > 0) {
        const confirmMessage =
          `Kategori "${categoryName}" masih digunakan oleh ${categoryToDeleteCount} berita.\n\n` +
          `Jika Anda tetap menghapus, semua berita yang menggunakan kategori ini akan kehilangan kategori (di-set NULL).\n\n` +
          `Apakah Anda yakin ingin melanjutkan?`;
        if (!confirm(confirmMessage)) {
          setShowDeleteConfirm(false);
          setDeletingCategoryId(null);
          setCategoryToDeleteName("");
          setCategoryToDeleteCount(0);
          return;
        }
      }

      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", deletingCategoryId);

      if (error) throw error;

      // Set category_id menjadi NULL pada berita yang menggunakan kategori ini
      await supabase
        .from("posts")
        .update({ category_id: null })
        .eq("category_id", deletingCategoryId);

      if (postCategoryId === deletingCategoryId) {
        setPostCategoryId(null);
      }

      setCategories((prev) => prev.filter((c) => c.id !== deletingCategoryId));
      setShowDeleteConfirm(false);
      setDeletingCategoryId(null);
      setCategoryToDeleteName("");
      setCategoryToDeleteCount(0);
      alert(`Kategori "${categoryName}" berhasil dihapus.`);
      fetchPosts();
    } catch (err: any) {
      alert("Gagal menghapus kategori: " + err.message);
    }
  };

  // ===== handleAddNewTag - tidak otomatis menambahkan ke postTagIds =====
  const handleAddNewTag = async (tagInput?: string) => {
    const input = tagInput || newTagName;
    if (!input.trim()) {
      alert("Masukkan nama tag.");
      return;
    }

    const tagNames = input.split(',').map(t => t.trim()).filter(t => t);
    
    if (tagNames.length === 0) {
      alert("Masukkan nama tag yang valid.");
      return;
    }

    setLoadingTags(true);
    let addedCount = 0;
    let failedCount = 0;

    for (const name of tagNames) {
      try {
        const { data: existingTag } = await supabase
          .from("tags")
          .select("id, name")
          .eq("name", name)
          .single();

        let tagId: number;
        let newTag: Tag | null = null;

        if (existingTag) {
          tagId = existingTag.id;
          newTag = existingTag;
        } else {
          const { data: insertedTag, error: insertError } = await supabase
            .from("tags")
            .insert([{ name: name }])
            .select()
            .single();

          if (insertError) throw insertError;
          tagId = insertedTag.id;
          newTag = insertedTag;
        }

        if (!tags.find(t => t.id === tagId)) {
          setTags((prev) => [...prev, newTag!]);
        }

        // ===== PERUBAHAN: JANGAN OTOMATIS TAMBAHKAN KE postTagIds =====
        // Tag baru hanya akan muncul di dropdown, tidak otomatis terpilih

        addedCount++;
      } catch (err: any) {
        console.error(`Gagal menambahkan tag "${name}":`, err);
        failedCount++;
      }
    }

    setLoadingTags(false);
    setNewTagName("");
    setShowNewTagInput(false);

    if (addedCount > 0 && failedCount === 0) {
      alert(`Berhasil menambahkan ${addedCount} tag. Tag baru dapat dipilih dari dropdown.`);
    } else if (addedCount > 0 && failedCount > 0) {
      alert(`Berhasil menambahkan ${addedCount} tag, namun ${failedCount} tag gagal ditambahkan.`);
    } else {
      alert(`Gagal menambahkan semua tag.`);
    }
  };

  const handleToggleTag = (tagId: number) => {
    setPostTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  // Helper untuk mendapatkan tag dari post
  const getPostTags = (postId: number): Tag[] => {
    return tagsPerPost[postId] || [];
  };

  return (
    <>
    <NewsAiForm fetchPosts={fetchPosts} />
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-6">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">
        {editingPostId !== null ? "Edit Berita" : "Tambah Berita Baru"}
        {editingPostId !== null && (
          <span className="text-xs text-gray-500 ml-2">(ID: {editingPostId})</span>
        )}
      </h2>

      <form id="post-form" onSubmit={handleSavePost} className="space-y-4">
        <div className="flex justify-between items-center">
          {editingPostId !== null && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="text-[10px] text-gray-500 underline font-bold hover:text-gray-700"
            >
              Batal Edit
            </button>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Judul Berita</label>
          <input
            type="text"
            required
            value={postTitle}
            onChange={(e) => setPostTitle(e.target.value)}
            className="w-full border rounded-lg p-3 text-sm"
            placeholder="Masukkan judul berita..."
          />
        </div>

        {/* KATEGORI */}
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Kategori</label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={postCategoryId || ""}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "__new") {
                  setShowNewCategoryInput(true);
                  setPostCategoryId(null);
                } else {
                  setPostCategoryId(val ? parseInt(val) : null);
                  setShowNewCategoryInput(false);
                }
              }}
              className="flex-1 border rounded-lg p-3 text-sm"
              disabled={loadingCategories}
            >
              <option value="">Pilih Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
              <option value="__new">+ Tambah Kategori Baru</option>
            </select>
            {showNewCategoryInput && (
              <div className="flex items-center gap-2 w-full mt-1">
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Nama kategori baru"
                  className="flex-1 border rounded-lg p-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddNewCategory}
                  disabled={loadingCategories}
                  className="text-xs bg-[#1565C0] text-white px-3 py-2 rounded hover:bg-[#142D4E] disabled:opacity-50"
                >
                  {loadingCategories ? "Menyimpan..." : "Tambah"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewCategoryInput(false);
                    setNewCategoryName("");
                  }}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
          <p className="text-[10px] text-gray-500 mt-1">Kategori digunakan untuk mengelompokkan berita.</p>
        </div>

        {/* PROGRAM */}
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Program</label>
          <select
            value={postProgramId || ""}
            onChange={(e) => setPostProgramId(e.target.value ? parseInt(e.target.value) : null)}
            className="w-full border rounded-lg p-3 text-sm"
            disabled={loadingPrograms}
          >
            <option value="">Pilih Program (Opsional)</option>
            {programs.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.title} {prog.status === "selesai" ? "(Selesai)" : ""}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-gray-500 mt-1">Program digunakan untuk menghubungkan berita dengan fokus program di website.</p>
        </div>

        {/* TAG */}
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Tag</label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 w-full mb-1">
              {postTagIds.map((tagId) => {
                const tag = tags.find((t) => t.id === tagId);
                return tag ? (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1 bg-[#DBEAFE] text-[#1565C0] text-xs px-2 py-1 rounded-full"
                  >
                    {tag.name}
                    <button
                      type="button"
                      onClick={() => handleToggleTag(tag.id)}
                      className="text-[#1565C0] hover:text-[#1565C0]"
                    >
                      ×
                    </button>
                  </span>
                ) : null;
              })}
            </div>
            <select
              value=""
              onChange={(e) => {
                const val = e.target.value;
                if (val === "__new") {
                  setShowNewTagInput(true);
                } else if (val) {
                  const tagId = parseInt(val);
                  if (!postTagIds.includes(tagId)) {
                    setPostTagIds((prev) => [...prev, tagId]);
                  }
                }
                e.target.value = "";
              }}
              className="flex-1 border rounded-lg p-3 text-sm"
              disabled={loadingTags}
            >
              <option value="">Pilih Tag</option>
              {tags
                .filter((tag) => !postTagIds.includes(tag.id))
                .map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name}
                  </option>
                ))}
              <option value="__new">+ Tambah Tag Baru</option>
            </select>
            {showNewTagInput && (
              <div className="flex items-center gap-2 w-full mt-1">
                <input
                  type="text"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="Pisahkan dengan koma, contoh: Pendidikan, Kesehatan, Lingkungan"
                  className="flex-1 border rounded-lg p-2 text-sm"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddNewTag();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleAddNewTag()}
                  disabled={loadingTags}
                  className="text-xs bg-[#1565C0] text-white px-3 py-2 rounded hover:bg-[#142D4E] disabled:opacity-50"
                >
                  {loadingTags ? "Menyimpan..." : "Tambah"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNewTagInput(false);
                    setNewTagName("");
                  }}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
          <p className="text-[10px] text-gray-500 mt-1">
            💡 Gunakan koma (,) untuk menambahkan beberapa tag sekaligus. Tag baru akan muncul di dropdown untuk dipilih.
          </p>
        </div>

        {/* Daftar Kategori dengan Tombol Hapus */}
        {categories.length > 0 && (
          <div className="border-t border-gray-100 pt-3 mt-2">
            <p className="text-xs font-bold text-gray-700 mb-2">Daftar Kategori yang Tersedia:</p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <span
                  key={cat.id}
                  className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded-full"
                >
                  {cat.name}
                  <button
                    type="button"
                    onClick={() => confirmDeleteCategory(cat.id)}
                    className="text-red-500 hover:text-red-700 ml-1"
                    title="Hapus kategori"
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Isi Artikel</label>
          <RichTextEditor
            value={postContent}
            onChange={setPostContent}
            placeholder="Tulis berita di sini... Gunakan toolbar untuk memformat teks."
            height={350}
          />
        </div>

        <div>
          <MediaPicker
            files={postMediaFiles}
            onFilesChange={setPostMediaFiles}
            existing={existingPostMedia}
            onExistingChange={setExistingPostMedia}
            disabled={loading}
            label={editingPostId !== null ? "Media Berita (Tambah / Hapus)" : "Media Berita"}
          />
          {editingPostId !== null && (existingPostMedia.length > 0 || postMediaFiles.length > 0) && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleClearPostPhoto()}
              className="mt-2 text-[11px] font-bold text-red-600 hover:underline disabled:opacity-50"
            >
              Kosongkan Semua Media
            </button>
          )}
          {editingPostId !== null && (
            <p className="text-[10px] text-gray-500 mt-1">
              Media lama tetap tersimpan; tambahkan file baru atau hapus item untuk mengganti.
              Gambar pertama dipakai sebagai gambar utama (`image_url`).
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Sumber / Kredit Gambar</label>
          <input
            type="text"
            value={postCredit}
            onChange={(e) => setPostCredit(e.target.value)}
            className="w-full border rounded-lg p-3 text-sm"
            placeholder="Contoh: Dokumentasi BUMG Taman Siswa Merduati"
          />
          <p className="text-[10px] text-gray-500 mt-1">Akan ditampilkan di sisi kiri gambar.</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-sm px-6 py-3 rounded-lg w-full transition-colors ${
            editingPostId !== null
              ? "bg-[#1565C0] hover:bg-[#142D4E]"
              : "bg-[#1565C0] hover:bg-[#142D4E]"
          } text-white disabled:opacity-50`}
        >
          {loading ? "Menyimpan..." : editingPostId !== null ? "Update Berita" : "Terbitkan Berita"}
        </button>
      </form>

      {/* Modal Konfirmasi Hapus Kategori */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Konfirmasi Hapus Kategori</h3>
            <p className="text-sm text-gray-600 mb-4">
              Kategori <strong>&ldquo;{categoryToDeleteName}&rdquo;</strong> masih digunakan oleh <strong>{categoryToDeleteCount}</strong> berita.
              {categoryToDeleteCount > 0 && (
                <span className="block mt-2 text-[#1565C0]">
                  Jika Anda tetap menghapus, semua berita yang menggunakan kategori ini akan kehilangan kategori (di-set NULL).
                </span>
              )}
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={cancelDeleteCategory}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteCategory}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                {categoryToDeleteCount > 0 ? "Hapus Paksa" : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="border-t border-gray-200 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-bold text-gray-900">Daftar Berita Terpublikasi</h3>
          {onAutoTagAllPosts && (
            <button
              onClick={async () => { await onAutoTagAllPosts(); }}
              disabled={loading}
              className="bg-[#DBEAFE] text-[#1565C0] hover:bg-[#DBEAFE] text-xs font-bold px-3 py-1.5 rounded-lg border border-[#DBEAFE] disabled:opacity-50"
            >
              ⚡ Auto-tag Semua Berita
            </button>
          )}
        </div>
        {posts.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">Belum ada artikel berita.</p>
        ) : (
          <div className="divide-y space-y-3">
            {posts.map((item) => {
              const category = categories.find((c) => c.id === item.category_id);
              const program = programs.find((p) => p.id === item.program_id);
              const postTags = getPostTags(item.id);
              return (
                <div key={item.id} className="pt-3 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {category && (
                        <span className="text-[10px] bg-[#DBEAFE] text-[#1565C0] font-bold px-2 py-0.5 rounded-full">
                          {category.name}
                        </span>
                      )}
                      {program && (
                        <span className="text-[10px] bg-[#DBEAFE] text-[#1565C0] font-bold px-2 py-0.5 rounded-full">
                          {program.title}
                        </span>
                      )}
                      <span className="text-[10px] text-gray-500">
                        {new Date(item.created_at).toLocaleDateString("id-ID")}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-gray-800 mt-1">{item.title}</h3>
                    <div
                      className="text-xs text-gray-500 line-clamp-2 mt-0.5"
                      dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content) }}
                    />
                    {item.credit && (
                      <p className="text-[10px] text-gray-500 mt-1">📷 {item.credit}</p>
                    )}
                    {/* ===== TAMPILKAN TAG DI DAFTAR BERITA ===== */}
                    {postTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {postTags.map((tag) => (
                          <span
                            key={tag.id}
                            className="text-[10px] bg-[#DBEAFE] text-[#1565C0] px-2 py-0.5 rounded-full"
                          >
                            {tag.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <button
                      onClick={() => handleEditClick(item)}
                      className="text-[#1565C0] text-xs font-bold hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete("posts", item.id, fetchPosts)}
                      className="text-red-600 text-xs font-bold hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
    </>
  );
}