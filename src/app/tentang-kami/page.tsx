import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import TentangKamiPageClient from "./TentangKamiPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Tentang Kami & Profil Yayasan",
  "Mengenal lebih dekat BUMG Taman Siswa Merduati: sebaran wilayah intervensi, struktur pengurus, dan tim kerja organisasi.",
  "/tentang-kami/"
);

export default function TentangKamiPage() {
  return <TentangKamiPageClient />;
}
