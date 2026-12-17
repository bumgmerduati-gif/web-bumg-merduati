import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";

export { default } from "@/app/about/program/page";

// Segment /program adalah rute kanonik; /about/program hanya alias lama.
export const metadata: Metadata = staticPageMetadata(
  "Program Kami",
  "Program pemberdayaan masyarakat, rehabilitasi pasca bencana, dan pendampingan yang dijalankan BUMG Taman Siswa Merduati di Aceh.",
  "/program/"
);

