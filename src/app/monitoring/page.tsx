import type { Metadata } from "next";
import MonitoringClient from "./MonitoringClient";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Monitoring & Evaluasi",
  "Target, realisasi, capaian, dan evaluasi kinerja BUMG Taman Siswa Merduati.",
  "/monitoring/"
);

export default function MonitoringPage() {
  return <MonitoringClient />;
}
