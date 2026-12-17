import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakWilayahKerjaPageClient from "./DampakWilayahKerjaPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Wilayah Kerja",
  "Sebaran wilayah kerja dan intervensi BUMG Taman Siswa Merduati di 5 Jurong.",
  "/dampak/wilayah-kerja/"
);

export default function DampakWilayahKerjaPage() {
  return <DampakWilayahKerjaPageClient />;
}
