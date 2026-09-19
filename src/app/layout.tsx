import type { Metadata } from "next";
import { LanguageProvider } from "@/context/LanguageContext";
import Navbar from "@/components/Navbar";
import AdminFloatingButton from "@/components/AdminFloatingButton";
import "./globals.css";

export const metadata: Metadata = {
  title: "LSM Timang",
  description: "LSM Timang - Organisasi Nirlaba berbasis di Aceh",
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
          <AdminFloatingButton />
        </LanguageProvider>
      </body>
    </html>
  );
}