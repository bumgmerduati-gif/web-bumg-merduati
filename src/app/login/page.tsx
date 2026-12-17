import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import LoginPageClient from "./LoginPageClient";

// Halaman masuk panel admin: jangan diindeks mesin pencari.
export const metadata: Metadata = {
  ...staticPageMetadata(
    "Masuk Admin",
    "Halaman masuk panel admin BUMG Taman Siswa Merduati.",
    "/login/"
  ),
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <LoginPageClient />;
}
