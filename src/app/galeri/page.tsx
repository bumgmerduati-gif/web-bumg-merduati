import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import GalleryPageClient from "./GalleryPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Galeri Kegiatan",
  "Dokumentasi foto kegiatan dan program Yayasan Timang / LSM Timang yang dikelola melalui admin panel galeri.",
  "/galeri/"
);

export default function GalleryPage() {
  return <GalleryPageClient />;
}
