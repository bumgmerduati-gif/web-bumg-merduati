import type { Metadata } from "next";
import { HomePageClient } from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return <HomePageClient />;
}
