import type { Metadata } from "next";
import NewsDetailClient from "./NewsDetailClient";
import { collectColumnValues } from "@/lib/staticParams";
import { buildRowMetadata } from "@/lib/seo";

// Remote + salinan lokal (src/lib/staticParams.ts) agar tautan /news/<id> dari
// halaman daftar tidak 404 saat situs berjalan dari data lokal.
export async function generateStaticParams() {
  const ids = await collectColumnValues("posts");
  return ids.map((id) => ({ id }));
}

export const dynamicParams = false;

// Metadata per-artikel (rute kembar /berita; keduanya diindeks mandiri).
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
    path: `/news/${id}/`,
    titleFields: ["title"],
    descriptionFields: ["content"],
    imageField: "image_url",
    fallbackTitle: "Berita Tidak Ditemukan",
  });
}


export default async function NewsDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <NewsDetailClient id={resolvedParams.id} />;
}