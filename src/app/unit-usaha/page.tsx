import type { Metadata } from "next";
import UnitUsahaClient from "./UnitUsahaClient";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Unit Usaha BUMG Taman Siswa Merduati",
  "Informasi unit usaha BUMG Taman Siswa Merduati beserta ringkasan pendapatan, pengeluaran, dan saldo sebagai bentuk transparansi.",
  "/unit-usaha/"
);

export default function UnitUsahaPage() {
  return <UnitUsahaClient />;
}
