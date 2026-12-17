import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata(
  "Wilayah Kerja Program",
  "Sebaran program dan wilayah intervensi BUMG Taman Siswa Merduati di berbagai kabupaten di Aceh.",
  "/about/program/wilayah/"
);

export default function WilayahPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold text-[#026FA8] mb-4 uppercase">Wilayah Kerja</h1>
        <p className="text-gray-600 max-w-2xl leading-relaxed">
          BUMG Taman Siswa Merduati bekerja di berbagai wilayah di Aceh. Sebaran wilayah intervensi dapat dilihat pada peta interaktif.
        </p>
      </div>
    </div>
  );
}
