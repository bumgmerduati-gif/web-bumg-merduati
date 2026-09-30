import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import InisiatifPageClient from "./InisiatifPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Inisiatif Kami",
  "Daftar inisiatif dan program pemberdayaan masyarakat yang dijalankan LSM Timang di Aceh.",
  "/inisiatif/"
);

export default function InisiatifPage() {
  return <InisiatifPageClient />;
}
