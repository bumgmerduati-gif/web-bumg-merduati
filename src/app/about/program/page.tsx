import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import AboutProgramPageClient from "./AboutProgramPageClient";

export const metadata: Metadata = staticPageMetadata(
  "Program Kami",
  "Program pemberdayaan masyarakat, rehabilitasi pasca bencana, dan pendampingan yang dijalankan LSM Timang di Aceh.",
  "/about/program/"
);

export default function AboutProgramPage() {
  return <AboutProgramPageClient />;
}
