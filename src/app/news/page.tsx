import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import NewsPageClient from "./NewsPageClient";

// Rute kembar /berita; dipertahankan agar tautan lama tidak 404.
export const metadata: Metadata = staticPageMetadata(
  "Kabar & Kegiatan",
  "Informasi publikasi, dokumentasi program pendampingan, dan kabar aksi sosial komunitas BUMG Taman Siswa Merduati.",
  "/news/"
);

export default function NewsPage() {
  return <NewsPageClient />;
}
