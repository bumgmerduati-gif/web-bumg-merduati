import type { Metadata } from "next";
import UmkmDirectoryClient from "./UmkmDirectoryClient";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Direktori UMKM Gampong Merduati",
  "Direktori usaha mikro, kecil, dan menengah (UMKM) Gampong Merduati. Temukan produk lokal dan daftarkan usaha Anda bersama BUMG Taman Siswa Merduati.",
  "/umkm/"
);

export default function UmkmPage() {
  return <UmkmDirectoryClient />;
}
