import React from "react";
import type { MediaItem } from "@/lib/newsAutomation";

interface MediaGalleryProps {
  items: MediaItem[];
  alt: string;
  className?: string;
}

/**
 * Galeri media berita (gambar + video). Dipakai halaman detail `/berita` dan
 * `/news`. Data lama tanpa `media` tetap menampilkan `image_url` lewat
 * `mediaFromPost()` di pemanggil.
 */
export default function MediaGallery({ items, alt, className = "" }: MediaGalleryProps) {
  if (!items || items.length === 0) return null;

  const multiple = items.length > 1;

  return (
    <div
      className={`grid grid-cols-1 ${
        multiple ? "md:grid-cols-2" : ""
      } gap-2 bg-gray-900 ${className}`}
    >
      {items.map((item, index) =>
        item.type === "video" ? (
          <div
            key={`${item.url}-${index}`}
            className={`relative w-full bg-black ${multiple ? "md:col-span-2" : ""}`}
            style={{ aspectRatio: "16/9" }}
          >
            <video
              src={item.url}
              controls
              playsInline
              preload="metadata"
              className="h-full w-full object-contain"
            >
              Browser Anda tidak mendukung pemutar video.
            </video>
          </div>
        ) : (
          <div
            key={`${item.url}-${index}`}
            className="relative w-full bg-black"
            style={{ aspectRatio: "16/9" }}
          >
            <img
              src={item.url}
              alt={multiple ? `${alt} — gambar ${index + 1}` : alt}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
            />
          </div>
        )
      )}
    </div>
  );
}
