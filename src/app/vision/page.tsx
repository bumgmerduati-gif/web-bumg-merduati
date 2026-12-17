import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import VisionPageClient from "./VisionPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Visi & Misi",
  "Visi dan misi BUMG Taman Siswa Merduati Aceh: masyarakat tangguh, mandiri, inklusif, dan berkeadilan melalui kolaborasi berkelanjutan.",
  "/vision/"
);

export default function VisionPage() {
  return <VisionPageClient />;
}
