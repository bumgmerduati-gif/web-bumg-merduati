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