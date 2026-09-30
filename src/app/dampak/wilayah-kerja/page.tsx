import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakWilayahKerjaPageClient from "./DampakWilayahKerjaPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Wilayah Kerja",
  "Sebaran wilayah kerja dan intervensi LSM Timang di berbagai kabupaten di Aceh.",
  "/dampak/wilayah-kerja/"
);

export default function DampakWilayahKerjaPage() {
  return <DampakWilayahKerjaPageClient />;
}
