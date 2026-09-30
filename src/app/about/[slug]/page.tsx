import type { Metadata } from "next";
import AboutSlugClient from "./AboutSlugClient";
import { collectColumnValues } from "@/lib/staticParams";
import { buildRowMetadata } from "@/lib/seo";

// Key halaman tentang: remote (`about_content.key`) + salinan lokal
// (public/recovery-data/about_content.json → "tentang").
export async function generateStaticParams() {
  const keys = await collectColumnValues("about_content", "key");
  return keys.map((slug) => ({ slug }));
}

export const dynamicParams = false;

// Metadata per-bagian profil (judul ID/EN dari kolom about_content).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildRowMetadata({
    table: "about_content",
    column: "key",
    value: slug,
    path: `/about/${slug}/`,
    titleFields: ["title_id", "title_en"],
    descriptionFields: ["content_id", "content_en"],
    fallbackTitle: "Profil Tidak Ditemukan",
  });
}


export default async function AboutSlugPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  return <AboutSlugClient slug={resolvedParams.slug} />;
}