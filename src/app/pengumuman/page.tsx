import type { Metadata } from "next";
import PengumumanClient from "./PengumumanClient";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Pengumuman BUMG Taman Siswa Merduati",
  "Pengumuman resmi, agenda, dan informasi terbaru dari BUMG Taman Siswa Merduati.",
  "/pengumuman/"
);

export default function PengumumanPage() {
  return <PengumumanClient />;
}
