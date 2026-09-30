import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakLaporanPageClient from "./DampakLaporanPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Laporan & Publikasi",
  "Kumpulan laporan dan publikasi tentang kegiatan serta dampak LSM Timang.",
  "/dampak/laporan/"
);

export default function DampakLaporanPage() {
  return <DampakLaporanPageClient />;
}
