import type { Metadata } from "next";
import { LanguageProvider } from "@/context/LanguageContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import AdminFloatingButton from "@/components/AdminFloatingButton";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bumgmerduati.com";
const description =
  "BUMG Taman Siswa Merduati mendukung pemulihan pasca bencana di Aceh (Pidie Jaya & sekitarnya) melalui rehabilitasi air bersih, pemberdayaan masyarakat (terutama perempuan), dan kehutanan restoratif. Kolaborasi - Berkelanjutan - Inklusi - Resiliensi.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
     default: "BUMG Taman Siswa Merduati",
    template: "%s | BUMG Taman Siswa Merduati",
  },
  description,
  authors: [{ name: "BUMG Taman Siswa Merduati" }],
  creator: "BUMG Taman Siswa Merduati",
  publisher: "BUMG Taman Siswa Merduati",
  openGraph: {
    type: "website",
    locale: "id_ID",
    alternateLocale: ["en_US"],
    url: siteUrl,
    siteName: "BUMG Taman Siswa Merduati",
     title: "BUMG Taman Siswa Merduati",
    description,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "BUMG Taman Siswa Merduati",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@bumgmerduati",
    creator: "@bumgmerduati",
     title: "BUMG Taman Siswa Merduati",
    description,
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-video-preview": -1,
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [{ url: "/bumg-merduati-symbol.png", type: "image/png", sizes: "256x256" }],
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <LanguageProvider>
          <Navbar />
          <main>{children}</main>
          <Footer />
          <AdminFloatingButton />
          <BackToTop />
        </LanguageProvider>
      </body>
    </html>
  );
}