"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

const dampakPages = [
  { href: "/dampak", label_id: "Ringkasan Dampak", label_en: "Impact Summary", icon: "📊" },
  { href: "/dampak/cerita", label_id: "Cerita Masyarakat", label_en: "Community Stories", icon: "💬" },
  { href: "/dampak/dokumentasi", label_id: "Dokumentasi", label_en: "Documentation", icon: "📷" },
  { href: "/dampak/laporan", label_id: "Laporan & Publikasi", label_en: "Reports & Publications", icon: "📄" },
  { href: "/dampak/laporan-tahunan", label_id: "Laporan Tahunan", label_en: "Annual Reports", icon: "📋" },
  { href: "/dampak/wilayah-kerja", label_id: "Wilayah Kerja", label_en: "Work Areas", icon: "🗺️" },
  { href: "/dampak/wilayah-intervensi", label_id: "Wilayah Intervensi", label_en: "Intervention Areas", icon: "📍" },
];

export default function DampakNavigation() {
  const pathname = usePathname();
  const { language } = useLanguage();

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-16 z-40 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex gap-2 overflow-x-auto py-3 scrollbar-hide">
          {dampakPages.map((page) => {
            const isActive = pathname === page.href || (pathname.startsWith(page.href) && page.href !== "/dampak");
            const label = language === "id" ? page.label_id : page.label_en;

            return (
              <Link
                key={page.href}
                href={page.href}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap text-sm font-bold transition-all ${
                  isActive
                    ? "bg-[#1d4e89] text-white shadow-md"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                <span>{page.icon}</span>
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
