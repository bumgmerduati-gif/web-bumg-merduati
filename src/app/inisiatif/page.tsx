import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import InisiatifPageClient from "./InisiatifPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Inisiatif Kami",
  "Daftar inisiatif dan program pemberdayaan masyarakat yang dijalankan BUMG Taman Siswa Merduati di Aceh.",
  "/inisiatif/"
);

export default function InisiatifPage() {
  return <InisiatifPageClient />;
}
