import type { Metadata } from "next";
import LayananPageClient from "./LayananPageClient";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Layanan & Pengaduan Masyarakat",
  "Ajukan permohonan layanan, kerja sama, atau sampaikan pengaduan kepada BUMG Taman Siswa Merduati secara online.",
  "/layanan/"
);

export default function LayananPage() {
  return <LayananPageClient />;
}
