import type { Metadata } from "next";
import ProfilBumgClient from "./ProfilBumgClient";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Profil BUMG Taman Siswa Merduati",
  "Profil kelembagaan BUMG Taman Siswa Merduati: identitas, visi & misi, legalitas, susunan pengurus, dan dokumen publik.",
  "/profil-bumg/"
);

export default function ProfilBumgPage() {
  return <ProfilBumgClient />;
}
