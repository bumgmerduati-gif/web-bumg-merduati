import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakDokumentasiPageClient from "./DampakDokumentasiPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Dokumentasi Kegiatan",
  "Dokumentasi foto dan video kegiatan BUMG Taman Siswa Merduati di berbagai wilayah kerja.",
  "/dampak/dokumentasi/"
);

export default function DampakDokumentasiPage() {
  return <DampakDokumentasiPageClient />;
}
