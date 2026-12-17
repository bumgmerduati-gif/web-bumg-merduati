import type { Metadata } from "next";
import UnitUsahaDetailClient from "./UnitUsahaDetailClient";
import { collectColumnValues } from "@/lib/staticParams";
import { buildRowMetadata } from "@/lib/seo";

// Id diambil dari remote Supabase DAN salinan lokal /public/recovery-data —
// lihat src/lib/staticParams.ts. Tanpa fallback lokal, semua tautan
// /unit-usaha/<id> dari halaman daftar mati 404 karena `dynamicParams = false`.
export async function generateStaticParams() {
  const ids = await collectColumnValues("business_units");
  return ids.map((id) => ({ id }));
}

export const dynamicParams = false;

// Metadata detail unit usaha untuk hasil pencarian & tautan yang dibagikan.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildRowMetadata({
    table: "business_units",
    column: "id",
    value: id,
    path: `/unit-usaha/${id}/`,
    titleFields: ["name"],
    descriptionFields: ["description"],
    imageField: "logo_url",
    fallbackTitle: "Unit Usaha Tidak Ditemukan",
  });
}

export default async function UnitUsahaDetailPage({
  params,
}: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <UnitUsahaDetailClient id={resolvedParams.id} />;
}
