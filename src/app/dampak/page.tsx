import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DampakPageClient from "./DampakPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Dampak Kami",
  "Statistik dampak program LSM Timang: total desa, desa aktif, kelompok, dan penerima manfaat di Aceh.",
  "/dampak/"
);

export default function DampakPage() {
  return <DampakPageClient />;
}
