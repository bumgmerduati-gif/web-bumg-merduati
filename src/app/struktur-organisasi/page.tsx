import HeroSection from "@/components/home/HeroSection";
import AboutSection from "@/components/home/AboutSection";
import Stats from "@/components/home/Stats";
import PendekatanSection from "@/components/home/PendekatanSection";
import ApaYangKamiLakukan from "@/components/home/ApaYangKamiLakukan";
import ProgramsSection from "@/components/home/ProgramsSection";
import MapWrapper from "@/components/home/MapWrapper";
import NewsSection from "@/components/home/NewsSection";
import PartnersSection from "@/components/home/PartnersSection";
import ContactSection from "@/components/home/ContactSection";

export default function HomePage() {
  return (
    <main className="overflow-x-hidden">
      <HeroSection />
      <AboutSection />
      <Stats />
      <PendekatanSection />
      <ApaYangKamiLakukan />
      <ProgramsSection />
      <MapWrapper />
      <NewsSection />
      <PartnersSection />
      <ContactSection />
    </main>
  );
}