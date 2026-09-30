import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import KontakPageClient from "./KontakPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Hubungi Kami",
  "Alamat, nomor telepon, email, media sosial, dan lokasi peta kantor Yayasan Timang / LSM Timang di Aceh.",
  "/kontak/"
);

export default function KontakPage() {
  return <KontakPageClient />;
}
