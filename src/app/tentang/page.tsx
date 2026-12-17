import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import TentangPageClient from "./TentangPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Profil BUMG Taman Siswa Merduati",
  "Profil lengkap BUMG Taman Siswa Merduati: sejarah, visi & misi, status hukum, wilayah kerja, pengalaman lapangan, dan kemitraan.",
  "/tentang/"
);

export default function TentangPage() {
  return <TentangPageClient />;
}
