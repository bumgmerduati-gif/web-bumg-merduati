"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  NEWS_MAX_IMAGE_COUNT,
  NEWS_MAX_MEDIA_COUNT,
  NEWS_MAX_VIDEO_COUNT,
  classifyNewsMedia,
  formatFileSize,
  validateNewsMediaFile,
  type MediaItem,
} from "@/lib/newsAutomation";

interface MediaPickerProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  /** Media yang sudah tersimpan (mode edit). */
  existing?: MediaItem[];
  onExistingChange?: (items: MediaItem[]) => void;
  disabled?: boolean;
  label?: string;
}

function fileNameFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname;
    const last = path.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : url;
  } catch {
    return url;
  }
}

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export default function MediaPicker({
  files,
  onFilesChange,
  existing = [],
  onExistingChange,
  disabled = false,
  label = "Media Berita (Gambar & Video)",
}: MediaPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const previews = useMemo(
    () => files.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [previews]);

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (selected.length === 0) return;

    const errors: string[] = [];
    const next = [...files];
    const keys = new Set(next.map(fileKey));
    let imageCount = existing.filter((m) => m.type === "image").length + next.filter((f) => classifyNewsMedia(f) === "image").length;
    let videoCount = existing.filter((m) => m.type === "video").length + next.filter((f) => classifyNewsMedia(f) === "video").length;

    for (const file of selected) {
      const validationError = validateNewsMediaFile(file);
      if (validationError) {
        errors.push(validationError);
        continue;
      }
      const kind = classifyNewsMedia(file);
      if (!kind) continue;
      if (keys.has(fileKey(file))) {
        errors.push(`${file.name}: sudah ada di daftar.`);
        continue;
      }
      if (existing.length + next.length >= NEWS_MAX_MEDIA_COUNT) {
        errors.push(`Maksimal ${NEWS_MAX_MEDIA_COUNT} media per berita.`);
        break;
      }
      if (kind === "image" && imageCount >= NEWS_MAX_IMAGE_COUNT) {
        errors.push(`Maksimal ${NEWS_MAX_IMAGE_COUNT} gambar per berita.`);
        continue;
      }
      if (kind === "video" && videoCount >= NEWS_MAX_VIDEO_COUNT) {
        errors.push(`Maksimal ${NEWS_MAX_VIDEO_COUNT} video per berita.`);
        continue;
      }
      next.push(file);
      keys.add(fileKey(file));
      if (kind === "image") imageCount += 1;
      else videoCount += 1;
    }

    if (next.length !== files.length) onFilesChange(next);
    setError(errors.length > 0 ? errors.join(" ") : null);
  }

  function removeFile(index: number) {
    onFilesChange(files.filter((_, i) => i !== index));
    setError(null);
  }

  function removeExisting(index: number) {
    onExistingChange?.(existing.filter((_, i) => i !== index));
  }

  const totalItems = existing.length + files.length;

  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-gray-700 mb-1">
        {label} <span className="font-normal text-red-600">*</span>
      </label>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.mp4,.webm,image/jpeg,image/png,image/webp,video/mp4,video/webm"
        disabled={disabled}
        onChange={handleSelect}
        className="w-full text-sm text-gray-500 border rounded-lg p-3 disabled:opacity-50"
      />
      <p className="text-[10px] text-gray-500">
        Bisa pilih banyak file sekaligus: gambar JPG/PNG/WebP (maks {NEWS_MAX_IMAGE_COUNT}, dikompres
        otomatis hingga 2 MB) dan video MP4/WebM (maks {NEWS_MAX_VIDEO_COUNT}, masing-masing 50 MB).
        Gunakan tombol × untuk menghapus item sebelum dikirim.
      </p>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
          {error}
        </div>
      )}

      {totalItems > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
            Daftar Media ({totalItems})
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {existing.map((item, index) => (
              <div
                key={`existing-${item.url}`}
                className="flex gap-3 rounded-lg border border-gray-200 bg-gray-50 p-2"
              >
                <div className="h-20 w-24 flex-shrink-0 overflow-hidden rounded-md bg-black">
                  {item.type === "video" ? (
                    <video src={item.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                  ) : (
                    <img src={item.url} alt={fileNameFromUrl(item.url)} className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                      item.type === "video"
                        ? "bg-purple-100 text-purple-700"
                        : "bg-[#DBEAFE] text-[#1565C0]"
                    }`}
                  >
                    {item.type === "video" ? "🎬 Video" : "🖼️ Gambar"}
                  </span>
                  <p className="mt-1 truncate text-[11px] font-semibold text-gray-700" title={item.url}>
                    {fileNameFromUrl(item.url)}
                  </p>
                  <p className="text-[10px] text-gray-500">Tersimpan di hosting</p>
                  {onExistingChange && (
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeExisting(index)}
                      className="mt-1 text-[10px] font-bold text-red-600 hover:underline disabled:opacity-50"
                    >
                      × Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}

            {previews.map(({ file, url }, index) => {
              const kind = classifyNewsMedia(file) || "image";
              return (
                <div
                  key={`new-${fileKey(file)}`}
                  className="flex gap-3 rounded-lg border border-[#DBEAFE] bg-white p-2"
                >
                  <div className="h-20 w-24 flex-shrink-0 overflow-hidden rounded-md bg-black">
                    {kind === "video" ? (
                      <video src={url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    ) : (
                      <img src={url} alt={file.name} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                        kind === "video"
                          ? "bg-purple-100 text-purple-700"
                          : "bg-[#DBEAFE] text-[#1565C0]"
                      }`}
                    >
                      {kind === "video" ? "🎬 Video" : "🖼️ Gambar"}
                    </span>
                    <p className="mt-1 truncate text-[11px] font-semibold text-gray-700" title={file.name}>
                      {file.name}
                    </p>
                    <p className="text-[10px] text-gray-500">{formatFileSize(file.size)} · siap diunggah</p>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeFile(index)}
                      className="mt-1 text-[10px] font-bold text-red-600 hover:underline disabled:opacity-50"
                    >
                      × Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
