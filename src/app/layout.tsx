import type { Metadata } from "next";
import { LanguageProvider } from "@/context/LanguageContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import AdminFloatingButton from "@/components/AdminFloatingButton";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://lsmtimang.org";
const description =
  "LSM Timang mendukung pemulihan pasca bencana di Aceh (Pidie Jaya & sekitarnya) melalui rehabilitasi air bersih, pemberdayaan masyarakat (terutama perempuan), dan kehutanan restoratif. Kolaborasi - Berkelanjutan - Inklusi - Resiliensi.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
     default: "LSM Timang",
    template: "%s | LSM Timang",
  },
  description,
  authors: [{ name: "Yayasan Timang" }],
  creator: "Yayasan Timang",
  publisher: "Yayasan Timang",
  openGraph: {
    type: "website",
    locale: "id_ID",
    alternateLocale: ["en_US"],
    url: siteUrl,
    siteName: "LSM Timang",
     title: "LSM Timang",
    description,
    images: [
      {
        url: "/LogoTimang.svg",
        width: 1280,
        height: 410,
        alt: "Logo Timang",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: "@lsmtimang",
    creator: "@lsmtimang",
     title: "LSM Timang",
    description,
    images: ["/LogoTimang.svg"],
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
  icons: [
    { rel: "icon", url: "/timangsimbol.png", type: "image/png" },
    { rel: "shortcut icon", url: "/timangsimbol.png", type: "image/png" },
    { rel: "apple-touch-icon", url: "/logo-timang.png", type: "image/png" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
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