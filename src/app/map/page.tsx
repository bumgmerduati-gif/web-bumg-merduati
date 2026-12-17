import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import MapPageClient from "./MapPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Peta Interaktif",
  "Peta interaktif sebaran wilayah intervensi dan program BUMG Taman Siswa Merduati di Aceh.",
  "/map/"
);

export default function MapPage() {
  return <MapPageClient />;
}
