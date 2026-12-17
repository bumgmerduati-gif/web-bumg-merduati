import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import ExperiencePageClient from "./ExperiencePageClient";

export const metadata: Metadata = staticPageMetadata(
  "Pengalaman Kami",
  "Pengalaman terpilih BUMG Taman Siswa Merduati dalam pendampingan pasca bencana dan pemberdayaan masyarakat di Aceh.",
  "/experience/"
);

export default function ExperiencePage() {
  return <ExperiencePageClient />;
}
