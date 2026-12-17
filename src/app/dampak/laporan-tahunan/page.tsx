import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakLaporanTahunanPageClient from "./DampakLaporanTahunanPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Laporan Tahunan",
  "Laporan tahunan BUMG Taman Siswa Merduati yang memuat ringkasan kegiatan dan capaian setiap tahun.",
  "/dampak/laporan-tahunan/"
);

export default function DampakLaporanTahunanPage() {
  return <DampakLaporanTahunanPageClient />;
}
