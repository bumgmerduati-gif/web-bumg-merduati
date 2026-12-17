import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Catatan: "wilayah-intervensi" (rute lama, folder page.tsx-nya sudah dihapus)
// sengaja TIDAK didaftarkan. `redirect()` tidak didukung pada `output: export`
// sehingga rute itu dulu ter-export sebagai halaman error `__next_error__`
// berstatus 200. Rute penggantinya `/dampak/wilayah-kerja` punya halaman sendiri.
export async function generateStaticParams() {
  return [
    { slug: "cerita" },
    { slug: "laporan" },
    { slug: "dokumentasi" },
    { slug: "laporan-tahunan" },
    { slug: "wilayah-kerja" },
  ];
}

export const dynamicParams = false;

type DampakContent = { title_id: string; title_en: string; description_id: string; description_en: string };

const content: Record<string, DampakContent> = {
  cerita: {
    title_id: "Cerita dari Masyarakat",
    title_en: "Community Stories",
    description_id: "Kisah-kisah inspiratif dari masyarakat yang telah merasakan dampak program BUMG Gampong Merduati.",
    description_en: "Inspiring stories from communities that have experienced the impact of BUMG Gampong Merduati programs.",
  },
  laporan: {
    title_id: "Laporan & Publikasi",
    title_en: "Reports & Publications",
    description_id: "Kumpulan laporan dan publikasi tentang kegiatan dan dampak BUMG Gampong Merduati.",
    description_en: "Collection of reports and publications on BUMG Gampong Merduati activities and impact.",
  },
  dokumentasi: {
    title_id: "Dokumentasi",
    title_en: "Documentation",
    description_id: "Dokumentasi foto dan video kegiatan BUMG Gampong Merduati di berbagai wilayah.",
    description_en: "Photo and video documentation of BUMG Gampong Merduati activities in various regions.",
  },
  "laporan-tahunan": {
    title_id: "Laporan Tahunan",
    title_en: "Annual Reports",
    description_id: "Laporan tahunan BUMG Gampong Merduati yang memuat ringkasan kegiatan dan capaian setiap tahun.",
    description_en: "Annual reports of BUMG Gampong Merduati summarizing activities and achievements each year.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = content[slug];
  if (!data) return { title: "Halaman Tidak Ditemukan" };
  const path = `/dampak/${slug}/`;
  return {
    title: data.title_id,
    description: data.description_id,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      title: data.title_id,
      description: data.description_id,
    },
    twitter: { card: "summary", title: data.title_id, description: data.description_id },
  };
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default async function DampakSlugPage({ params }: PageProps) {
  const { slug } = await params;

  const data = content[slug];
  if (!data) return notFound();

  return (
    <section className="py-12 bg-white min-h-[60vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#F8FAFC] p-6 sm:p-8 rounded-2xl border border-[#026FA8]/15">
          <h1 className="text-3xl font-bold text-[#026FA8] mb-4">{data.title_id}</h1>
          <p className="text-sm text-gray-700 leading-relaxed">{data.description_id}</p>
        </div>
      </div>
    </section>
  );
}