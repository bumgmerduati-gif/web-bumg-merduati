import { notFound } from "next/navigation";

interface PageProps {
  params: { slug: string };
}

export default async function DampakSlugPage({ params }: PageProps) {
  const { slug } = await params;

  const content: Record<string, { title_id: string; title_en: string; description_id: string; description_en: string }> = {
    cerita: {
      title_id: "Cerita dari Masyarakat",
      title_en: "Community Stories",
      description_id: "Kisah-kisah inspiratif dari masyarakat yang telah merasakan dampak program LSM Timang.",
      description_en: "Inspiring stories from communities that have experienced the impact of LSM Timang programs.",
    },
    laporan: {
      title_id: "Laporan & Publikasi",
      title_en: "Reports & Publications",
      description_id: "Kumpulan laporan dan publikasi tentang kegiatan dan dampak LSM Timang.",
      description_en: "Collection of reports and publications on LSM Timang activities and impact.",
    },
    dokumentasi: {
      title_id: "Dokumentasi",
      title_en: "Documentation",
      description_id: "Dokumentasi foto dan video kegiatan LSM Timang di berbagai wilayah.",
      description_en: "Photo and video documentation of LSM Timang activities in various regions.",
    },
    "laporan-tahunan": {
      title_id: "Laporan Tahunan",
      title_en: "Annual Reports",
      description_id: "Laporan tahunan LSM Timang yang memuat ringkasan kegiatan dan capaian setiap tahun.",
      description_en: "Annual reports of LSM Timang summarizing activities and achievements each year.",
    },
  };

  const data = content[slug];
  if (!data) return notFound();

  return (
    <section className="py-12 bg-white min-h-[60vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#f8f9fa] p-6 sm:p-8 rounded-2xl border border-[#1d4e89]/15">
          <h1 className="text-3xl font-bold text-[#1d4e89] mb-4">{data.title_id}</h1>
          <p className="text-sm text-gray-700 leading-relaxed">{data.description_id}</p>
        </div>
      </div>
    </section>
  );
}