import type { Metadata } from "next";
import BeritaDetailClient from "./BeritaDetailClient";
import { collectColumnValues } from "@/lib/staticParams";
import { buildRowMetadata } from "@/lib/seo";

// Id diambil dari remote Supabase DAN salinan lokal /public/recovery-data —
// lihat src/lib/staticParams.ts. Tanpa fallback lokal, semua tautan /berita/<id>
// dari halaman daftar mati 404 karena `dynamicParams = false` (lihat catatan di
// file helper tersebut).
export async function generateStaticParams() {
  const ids = await collectColumnValues("posts");
  return ids.map((id) => ({ id }));
}

export const dynamicParams = false;

// Judul + ringkasan artikel untuk hasil pencarian & tautan yang dibagikan.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildRowMetadata({
    table: "posts",
    column: "id",
    value: id,
    path: `/berita/${id}/`,
    titleFields: ["title"],
    descriptionFields: ["content"],
    imageField: "image_url",
    fallbackTitle: "Berita Tidak Ditemukan",
  });
}


export default async function BeritaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <BeritaDetailClient id={resolvedParams.id} />;
}
