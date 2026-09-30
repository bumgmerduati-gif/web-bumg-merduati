import type { Metadata } from "next";
import HeroSection from "@/components/home/HeroSection";
import AboutSection from "@/components/home/AboutSection";
import Stats from "@/components/home/Stats";
import PendekatanSection from "@/components/home/PendekatanSection";
import ApaYangKamiLakukan from "@/components/home/ApaYangKamiLakukan";
import ProgramsSection from "@/components/home/ProgramsSection";
import NewsSection from "@/components/home/NewsSection";
import TeamSection from "@/components/home/TeamSection";
import PartnersSection from "@/components/home/PartnersSection";
import ContactSection from "@/components/home/ContactSection";

// Kanonikal beranda. Halaman lain memakainya lewat helper src/lib/seo.ts
// (staticPageMetadata/buildRowMetadata); beranda belum punya, sehingga
// `out/index.html` tampil tanpa <link rel="canonical"> dan berpotensi
// dianggap duplikat dengan varian URL lain (mis. /index.html).
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <main className="overflow-x-hidden">
      <HeroSection />
      <AboutSection />
      <Stats />
      <PendekatanSection />
      <ApaYangKamiLakukan />
      <ProgramsSection />
      <NewsSection />
      <TeamSection />
      <PartnersSection />
      <ContactSection />
    </main>
  );
}