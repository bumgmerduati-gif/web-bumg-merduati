import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import DonasiPageClient from "./DonasiPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Donasi & Kemitraan",
  "Cara berdonasi dan bermitra dengan Yayasan Timang: transfer bank resmi, QRIS, dan konfirmasi bukti transfer.",
  "/donasi/"
);

export default function DonasiPage() {
  return <DonasiPageClient />;
}
