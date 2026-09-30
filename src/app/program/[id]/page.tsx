import type { Metadata } from "next";
import ProgramDetailClient from "./ProgramDetailClient";
import { collectColumnValues } from "@/lib/staticParams";
import { buildRowMetadata } from "@/lib/seo";

// Remote + salinan lokal (src/lib/staticParams.ts) agar tautan /program/<id>
// dari halaman daftar tidak 404 saat situs berjalan dari data lokal.
export async function generateStaticParams() {
  const ids = await collectColumnValues("programs");
  return ids.map((id) => ({ id }));
}

export const dynamicParams = false;

// Metadata detail program untuk hasil pencarian & tautan yang dibagikan.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildRowMetadata({
    table: "programs",
    column: "id",
    value: id,
    path: `/program/${id}/`,
    titleFields: ["title"],
    descriptionFields: ["description"],
    imageField: "image_url",
    fallbackTitle: "Program Tidak Ditemukan",
  });
}


export default async function ProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <ProgramDetailClient id={resolvedParams.id} />;
}