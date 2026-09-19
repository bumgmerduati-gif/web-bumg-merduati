"use client";

import React, { useEffect, useState } from "react";
import type { Slide } from "@/types";
import RichTextEditor from "./RichTextEditor";

interface Props {
  slides: Slide[];
  slideTitle: string;
  setSlideTitle: (v: string) => void;
  slideImage: File | null;
  setSlideImage: (f: File | null) => void;
  slideCredit: string;
  setSlideCredit: (v: string) => void;
  slideSubtitle: string;
  setSlideSubtitle: (v: string) => void;
  slideDescription: string;
  setSlideDescription: (v: string) => void;
  slideButtonText: string;
  setSlideButtonText: (v: string) => void;
  slideButtonLink: string;
  setSlideButtonLink: (v: string) => void;
  slideTextColor: string;
  setSlideTextColor: (v: string) => void;
  slideTextSize: string;
  setSlideTextSize: (v: string) => void;
  slideTextAlignment: string;
  setSlideTextAlignment: (v: string) => void;
  slideIsActive: boolean;
  setSlideIsActive: (v: boolean) => void;
  slideDisplayOrder: number;
  setSlideDisplayOrder: (v: number) => void;
  loading: boolean;
  handleAddSlide: (e: React.FormEvent) => Promise<void>;
  handleDelete: (table: string, id: number, callback: () => void) => void;
  fetchSlides: () => void;
  editingSlideId: number | null;
  setEditingSlideId: (id: number | null) => void;
  handleUpdateSlide: (e: React.FormEvent) => Promise<void>;
}

export default function HeroSlidesManager({
  slides,
  slideTitle,
  setSlideTitle,
  slideImage,
  setSlideImage,
  slideCredit,
  setSlideCredit,
  slideSubtitle,
  setSlideSubtitle,
  slideDescription,
  setSlideDescription,
  slideButtonText,
  setSlideButtonText,
  slideButtonLink,
  setSlideButtonLink,
  slideTextColor,
  setSlideTextColor,
  slideTextSize,
  setSlideTextSize,
  slideTextAlignment,
  setSlideTextAlignment,
  slideIsActive,
  setSlideIsActive,
  slideDisplayOrder,
  setSlideDisplayOrder,
  loading,
  handleAddSlide,
  handleDelete,
  fetchSlides,
  editingSlideId,
  setEditingSlideId,
  handleUpdateSlide,
}: Props) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    if (!slideImage) {
      setImagePreview(null);
      return;
    }

    const previewUrl = URL.createObjectURL(slideImage);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [slideImage]);

  const currentSlide = editingSlideId !== null
    ? slides.find((slide) => slide.id === editingSlideId)
    : null;

  const handleEditClick = (slide: Slide) => {
    setEditingSlideId(slide.id);
    setSlideTitle(slide.title || "");
    setSlideSubtitle(slide.subtitle || "");
    setSlideDescription(slide.description || "");
    setSlideButtonText(slide.button_text || "Tentang Kami");
    setSlideButtonLink(slide.button_link || "/about");
    setSlideTextColor(slide.text_color || "#ffffff");
    setSlideTextSize(slide.text_size || "md");
    setSlideTextAlignment(slide.text_alignment || "center");
    setSlideIsActive(slide.is_active !== undefined ? slide.is_active : true);
    setSlideDisplayOrder(slide.display_order || 0);
    setSlideCredit(slide.credit || "");
    setSlideImage(null);
  };

  const handleCancelEdit = () => {
    setEditingSlideId(null);
    setSlideTitle("");
    setSlideSubtitle("");
    setSlideDescription("");
    setSlideButtonText("Tentang Kami");
    setSlideButtonLink("/about");
    setSlideTextColor("#ffffff");
    setSlideTextSize("md");
    setSlideTextAlignment("center");
    setSlideIsActive(true);
    setSlideDisplayOrder(0);
    setSlideCredit("");
    setSlideImage(null);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <form
        onSubmit={editingSlideId !== null ? handleUpdateSlide : handleAddSlide}
        className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 h-fit max-h-[80vh] overflow-y-auto"
      >
        <div className="flex justify-between items-center border-b pb-2 sticky top-0 bg-white z-10">
          <h2 className="text-sm font-bold text-gray-900">
            {editingSlideId !== null ? "Edit Slide" : "Tambah Slide Baru"}
          </h2>
          {editingSlideId !== null && (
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
          <label className="block text-xs font-bold text-gray-700 mb-1">Judul Slide</label>
          <input
            type="text"
            required
            value={slideTitle}
            onChange={(e) => setSlideTitle(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Seuramoe Timang"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Subjudul</label>
          <input
            type="text"
            value={slideSubtitle}
            onChange={(e) => setSlideSubtitle(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Kolaborasi - Berkelanjutan - Inklusi - Resiliensi"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Deskripsi</label>
          <RichTextEditor
            value={slideDescription}
            onChange={setSlideDescription}
            placeholder="Tulis deskripsi slide di sini..."
            height={150}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Teks Tombol</label>
            <input
              type="text"
              value={slideButtonText}
              onChange={(e) => setSlideButtonText(e.target.value)}
              className="w-full border rounded-lg p-2 text-xs"
              placeholder="Tentang Kami"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Link Tombol</label>
            <input
              type="text"
              value={slideButtonLink}
              onChange={(e) => setSlideButtonLink(e.target.value)}
              className="w-full border rounded-lg p-2 text-xs"
              placeholder="/about"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">File Gambar</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setSlideImage(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-500"
          />
          {(imagePreview || currentSlide?.image_url) && (
            <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-2">
              <p className="mb-2 text-[10px] font-bold text-gray-500">
                {imagePreview ? "Preview gambar baru" : "Gambar saat ini"}
              </p>
              <img
                src={imagePreview || currentSlide?.image_url || ""}
                alt="Preview slide"
                className="h-32 w-full rounded-md object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            </div>
          )}
          {editingSlideId !== null && (
            <p className="text-[10px] text-gray-400 mt-1">Biarkan kosong jika tidak ingin mengganti gambar.</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Sumber / Kredit Gambar</label>
          <input
            type="text"
            value={slideCredit}
            onChange={(e) => setSlideCredit(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
            placeholder="Dokumentasi Seuramoe Timang"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Warna Teks</label>
            <input
              type="color"
              value={slideTextColor}
              onChange={(e) => setSlideTextColor(e.target.value)}
              className="w-full border rounded-lg p-1 h-10"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Ukuran Teks</label>
            <select
              value={slideTextSize}
              onChange={(e) => setSlideTextSize(e.target.value)}
              className="w-full border rounded-lg p-2 text-xs"
            >
              <option value="sm">Kecil (Small)</option>
              <option value="md">Sedang (Medium)</option>
              <option value="lg">Besar (Large)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Alignment Teks</label>
          <select
            value={slideTextAlignment}
            onChange={(e) => setSlideTextAlignment(e.target.value)}
            className="w-full border rounded-lg p-2 text-xs"
          >
            <option value="left">Kiri</option>
            <option value="center">Tengah</option>
            <option value="right">Kanan</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Urutan Tampil</label>
            <input
              type="number"
              value={slideDisplayOrder}
              onChange={(e) => setSlideDisplayOrder(parseInt(e.target.value) || 0)}
              className="w-full border rounded-lg p-2 text-xs"
              min="0"
            />
          </div>
          <div className="flex items-center gap-2 mt-2">
            <input
              type="checkbox"
              checked={slideIsActive}
              onChange={(e) => setSlideIsActive(e.target.checked)}
              className="w-4 h-4"
            />
            <label className="text-xs font-bold text-gray-700">Aktif</label>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`font-bold text-xs px-4 py-2 rounded-lg w-full transition-colors ${
            editingSlideId !== null
              ? "bg-amber-600 hover:bg-amber-700"
              : "bg-[#1d4e89] hover:bg-[#153a66]"
          } text-white disabled:opacity-50`}
        >
          {loading ? "Menyimpan..." : editingSlideId !== null ? "Update Slide" : "Tambah Slide"}
        </button>
      </form>

      <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-gray-900 border-b pb-2">
          Daftar Slide ({slides.length})
        </h2>
        {slides.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">Belum ada slide. Tambahkan slide baru.</p>
        ) : (
          <div className="divide-y space-y-3 pt-2 max-h-[60vh] overflow-y-auto pr-2">
            {slides.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 border-b border-gray-100 py-3 last:border-b-0">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="h-16 w-24 flex-shrink-0 overflow-hidden rounded-lg bg-gray-100">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.title || "Slide"}
                        className="h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center px-1 text-center text-[9px] text-red-500">URL gambar kosong</div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-gray-800">
                      #{item.display_order || 0}
                    </span>
                    <span className="text-xs font-bold text-gray-800 truncate max-w-[150px]">
                      {item.title || "Tanpa Judul"}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      item.is_active !== false ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-500"
                    }`}>
                      {item.is_active !== false ? "Tampil" : "Disembunyikan"}
                    </span>
                  </div>
                  {item.subtitle && (
                    <p className="text-[10px] text-gray-400 truncate">{item.subtitle}</p>
                  )}
                  {item.credit && (
                    <p className="text-[10px] text-gray-400">📷 {item.credit}</p>
                  )}
                </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleEditClick(item)}
                    className="text-amber-600 text-xs font-bold hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete("hero_slides", item.id, fetchSlides)}
                    className="text-red-600 text-xs font-bold hover:underline"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}