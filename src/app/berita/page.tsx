import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import BeritaPageClient from "./BeritaPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Berita Terbaru",
  "Kabar dan kegiatan terbaru Yayasan Timang / LSM Timang: publikasi, dokumentasi program pendampingan, dan aksi sosial di Aceh.",
  "/berita/"
);

export default function BeritaPage() {
  return <BeritaPageClient />;
}
