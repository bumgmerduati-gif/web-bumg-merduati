import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import AboutPageClient from "./AboutPageClient";

// Halaman perujuk: menampilkan pemuat lalu mengalihkan ke /about/<key>
// bagian profil yang pertama (lihat AboutPageClient).
export const metadata: Metadata = staticPageMetadata(
  "Tentang Kami",
  "Profil organisasi Yayasan Timang / LSM Timang — diarahkan ke bagian profil yang tersedia.",
  "/about/"
);

export default function AboutPage() {
  return <AboutPageClient />;
}
