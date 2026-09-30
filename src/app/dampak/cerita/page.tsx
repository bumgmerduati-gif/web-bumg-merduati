import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakCeritaPageClient from "./DampakCeritaPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Cerita dari Masyarakat",
  "Kisah-kisah inspiratif dari masyarakat yang telah merasakan dampak program LSM Timang.",
  "/dampak/cerita/"
);

export default function DampakCeritaPage() {
  return <DampakCeritaPageClient />;
}
