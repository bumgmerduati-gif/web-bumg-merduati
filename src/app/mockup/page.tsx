import type { Metadata } from "next";
import BumgMockup from "@/components/mockup/BumgMockup";

export const metadata: Metadata = {
  title: "UI Mockup — BUMG Merduati",
  description: "Desktop web UI mockup of BUMG Merduati, Gampong Merduati, Kutaraja, Banda Aceh.",
};

export default function MockupPage() {
  return <BumgMockup />;
}