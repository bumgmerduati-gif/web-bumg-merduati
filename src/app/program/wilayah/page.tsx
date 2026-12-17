import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";

export { default } from "@/app/about/program/wilayah/page";

export const metadata: Metadata = staticPageMetadata(
  "Wilayah Kerja Program",
  "Sebaran program dan wilayah intervensi BUMG Taman Siswa Merduati di berbagai kabupaten di Aceh.",
  "/program/wilayah/"
);

