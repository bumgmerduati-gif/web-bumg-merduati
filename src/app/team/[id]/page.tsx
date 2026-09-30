import type { Metadata } from "next";
import TeamProfileClient from "./TeamProfileClient";
import { collectColumnValues } from "@/lib/staticParams";
import { buildRowMetadata } from "@/lib/seo";

// Remote + salinan lokal (src/lib/staticParams.ts) agar tautan /team/<id> dari
// bagian tim di beranda tidak 404 saat situs berjalan dari data lokal.
export async function generateStaticParams() {
  const ids = await collectColumnValues("team_members");
  return ids.map((id) => ({ id }));
}

export const dynamicParams = false;

// Metadata profil anggota tim (nama + jabatan + ringkasan bio).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return buildRowMetadata({
    table: "team_members",
    column: "id",
    value: id,
    path: `/team/${id}/`,
    titleFields: ["name"],
    descriptionFields: ["position", "bio"],
    imageField: "image_url",
    fallbackTitle: "Profil Tidak Ditemukan",
  });
}


export default async function TeamProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <TeamProfileClient id={resolvedParams.id} />;
}