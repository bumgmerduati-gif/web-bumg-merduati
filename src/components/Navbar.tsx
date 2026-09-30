"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";

interface SiteSetting {
  key: string;
  value: string;
}

interface MenuItem {
  label: string;
  href: string;
}

interface MenuGroup {
  label: string;
  href?: string;
  submenu?: MenuItem[];
}

export default function Navbar() {
  const { language, setLanguage } = useLanguage();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [logoSimbol, setLogoSimbol] = useState<string>("/timangsimbol.png");
  const [logoFont, setLogoFont] = useState<string>("/timangfont.png");
  const [tagline, setTagline] = useState<string>("Kolaborasi - Berkelanjutan - Inklusi - Resiliensi");
  const [timestamp, setTimestamp] = useState<number>(0);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Menu structure
  const menuData: { id: MenuGroup[]; en: MenuGroup[] } = {
     id: [
      {
        label: "Seuramô",
        submenu: [
          { label: "Profil Timang", href: "/tentang" },
        ],
      },
      {
        label: "Program & Inisiatif",
        submenu: [
          { label: "Program", href: "/program" },
          { label: "Inisiatif", href: "/inisiatif" },
        ],
      },
      {
        label: "Dampak & Publikasi",
        submenu: [
          { label: "Dampak Kami", href: "/dampak" },
          { label: "Cerita dari Masyarakat", href: "/dampak/cerita" },
          { label: "Laporan & Publikasi", href: "/dampak/laporan" },
          { label: "Dokumentasi", href: "/dampak/dokumentasi" },
          { label: "Laporan Tahunan", href: "/dampak/laporan-tahunan" },
          { label: "Wilayah Kerja", href: "/dampak/wilayah-kerja" },
        ],
      },
      {
        label: "Berita",
        href: "/berita",
      },
      {
        label: "Galeri Foto",
        href: "/galeri",
      },
      {
        label: "Kontak",
        href: "/kontak",
      },
    ],
     en: [
      {
        label: "Seuramô",
        submenu: [
          { label: "Timang Profile", href: "/tentang" },
        ],
      },
      {
         label: "Programs & Initiatives",
        submenu: [
          { label: "Programs", href: "/program" },
          { label: "Initiatives", href: "/inisiatif" },
        ],
      },
      {
        label: "Impact & Publications",
        submenu: [
          { label: "Our Impact", href: "/dampak" },
          { label: "Community Stories", href: "/dampak/cerita" },
          { label: "Reports & Publications", href: "/dampak/laporan" },
          { label: "Documentation", href: "/dampak/dokumentasi" },
          { label: "Annual Reports", href: "/dampak/laporan-tahunan" },
        ],
      },
      {
        label: "News",
        href: "/berita",
      },
      {
        label: "Photo Gallery",
        href: "/galeri",
      },
      {
        label: "Contact",
        href: "/kontak",
      },
    ],
  };

  const currentMenu = menuData[language as keyof typeof menuData] || menuData.id;

  // ===== Fetch Logo & Tagline =====
  async function fetchSettings() {
    try {
      const { data, error } = await supabase
        .from("site_settings")
        .select("*")
        .in("key", ["logo_symbol", "logo_font", "tagline"]);

      if (error) {
        console.error("Gagal mengambil setting:", error);
        return;
      }

      let newSimbol = "/timangsimbol.png";
      let newFont = "/timangfont.png";
      let newTagline = "Kolaborasi - Berkelanjutan - Inklusi - Resiliensi";

      data?.forEach((item: SiteSetting) => {
        if (item.key === "logo_symbol" && item.value) newSimbol = item.value;
        if (item.key === "logo_font" && item.value) newFont = item.value;
        if (item.key === "tagline" && item.value) newTagline = item.value;
      });

      setLogoSimbol(newSimbol);
      setLogoFont(newFont);
      setTagline(newTagline);
      setTimestamp(Date.now());
    } catch (err) {
      console.error("Error fetching settings:", err);
    }
  }

  useEffect(() => {
    // Set timestamp setelah mount (bukan-sinkron) untuk cache-busting logo
    const stampTimer = setTimeout(() => setTimestamp(Date.now()), 0);
    fetchSettings();

    const channel = supabase
      .channel("site_settings_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "site_settings" }, fetchSettings)
      .subscribe();

    return () => {
      clearTimeout(stampTimer);
      supabase.removeChannel(channel);
    };
  }, []);

  // ===== Dropdown handlers =====
  const handleDropdownEnter = (label: string) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setOpenDropdown(label);
  };

  const handleDropdownLeave = () => {
    timeoutRef.current = setTimeout(() => {
      setOpenDropdown(null);
    }, 150);
  };

  const toggleDropdown = (label: string) => {
    setOpenDropdown(openDropdown === label ? null : label);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ===== Render item with submenu =====
  const renderMenuItem = (item: MenuGroup, index: number, isMobile: boolean = false) => {
    if (item.submenu) {
      const isOpen = openDropdown === item.label;
      const hasActiveSub = item.submenu.some((sub) => pathname === sub.href || pathname.startsWith(sub.href.split("?")[0]));

      return (
        <div
          key={index}
          className="relative group"
          onMouseEnter={!isMobile ? () => handleDropdownEnter(item.label) : undefined}
          onMouseLeave={!isMobile ? handleDropdownLeave : undefined}
        >
          <button
            onClick={() => isMobile && toggleDropdown(item.label)}
            className={`flex items-center gap-1 whitespace-nowrap text-xs xl:text-sm font-medium transition-colors ${
              hasActiveSub || (pathname && item.submenu.some((s) => pathname === s.href))
                ? "text-[#1d4e89]"
                : "text-gray-700 hover:text-[#1d4e89]"
            }`}
          >
            {item.label}
            <svg
              className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {/* Dropdown */}
          {(isOpen || (!isMobile && openDropdown === item.label)) && (
            <div
              className={`${
                isMobile
                  ? "relative pl-4 mt-1 space-y-1"
                  : "absolute left-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-100 py-2 z-50"
              }`}
            >
              {item.submenu.map((sub, idx) => {
                const isActive = pathname === sub.href || pathname === sub.href.split("?")[0];
                return (
                  <Link
                    key={idx}
                    href={sub.href}
                    className={`block px-4 py-2 text-sm transition-colors ${
                      isActive
                        ? "bg-[#1d4e89]/10 text-[#1d4e89] font-medium"
                        : "text-gray-700 hover:bg-gray-50 hover:text-[#1d4e89]"
                    }`}
                    onClick={() => {
                      if (isMobile) setOpenDropdown(null);
                      setIsMenuOpen(false);
                    }}
                  >
                    {sub.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // Direct link
    const isActive = pathname === item.href || pathname === item.href?.split("?")[0];
    return (
      <Link
        key={index}
        href={item.href || "#"}
        className={`whitespace-nowrap text-xs xl:text-sm font-medium transition-colors ${
          isActive ? "text-[#1d4e89]" : "text-gray-700 hover:text-[#1d4e89]"
        }`}
        onClick={() => setIsMenuOpen(false)}
      >
        {item.label}
      </Link>
    );
  };

  return (
    <nav className="bg-white shadow-md border-b border-[#1d4e89]/10 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
         <div className="flex justify-between items-center min-h-16 py-2">
           {/* Logo Section */}
            <div className="flex flex-col flex-shrink-0 mr-3">
              <Link href="/" className="flex items-center gap-1">
               <img
                 src={timestamp ? `${logoSimbol}?t=${timestamp}` : logoSimbol}
                 alt="Logo Simbol"
                 className="h-8 w-auto object-contain"
                 onError={(e) => {
                   (e.target as HTMLImageElement).src = "/timangsimbol.png";
                 }}
               />
               <img
                 src={timestamp ? `${logoFont}?t=${timestamp}` : logoFont}
                 alt="Logo Font"
                 className="h-8 w-auto object-contain"
                 onError={(e) => {
                   (e.target as HTMLImageElement).src = "/timangfont.png";
                 }}
               />
             </Link>
             <p className="text-[8px] font-medium text-[#1d4e89] italic leading-tight mt-0.5">
               {tagline}
             </p>
           </div>

           {/* Desktop Menu */}
          <div className="hidden lg:flex min-w-0 flex-1 items-center justify-end gap-2 xl:gap-3" ref={dropdownRef}>
            {currentMenu.map((item, index) => renderMenuItem(item, index, false))}
            <Link
              href="/donasi"
              className="ml-3 flex-shrink-0 btn-outline-slide-fill font-medium py-2 px-4 rounded-full text-xs xl:text-sm"
            >
              Donasi Sekarang
            </Link>
            <div className="flex flex-shrink-0 items-center gap-1 ml-1">
              <button
                onClick={() => setLanguage("id")}
                className={`text-xs font-bold px-3 py-1 rounded-full transition-colors ${
                  language === "id"
                    ? "bg-[#1d4e89] text-white"
                    : "bg-gray-200 text-gray-600 hover:bg-gray-300"
                }`}
              >
                ID
              </button>
              <button
                onClick={() => setLanguage("en")}
                className={`text-xs font-bold px-3 py-1 rounded-full transition-colors ${
                  language === "en"
                    ? "bg-[#1d4e89] text-white"
                    : "bg-gray-200 text-gray-600 hover:bg-gray-300"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="lg:hidden text-gray-700 hover:text-[#1d4e89]"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="lg:hidden py-4 border-t border-gray-100 space-y-3">
            {currentMenu.map((item, index) => renderMenuItem(item, index, true))}
            <Link
              href="/donasi"
              className="block w-full text-center btn-outline-slide-fill font-medium py-2.5 px-4 rounded-full text-xs xl:text-sm mb-3"
              onClick={() => setIsMenuOpen(false)}
            >
              Donasi Sekarang
            </Link>
            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => {
                  setLanguage("id");
                  setIsMenuOpen(false);
                }}
                className={`text-xs font-bold px-4 py-1 rounded-full transition-colors ${
                  language === "id"
                    ? "bg-[#1d4e89] text-white"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                ID
              </button>
              <button
                onClick={() => {
                  setLanguage("en");
                  setIsMenuOpen(false);
                }}
                className={`text-xs font-bold px-4 py-1 rounded-full transition-colors ${
                  language === "en"
                    ? "bg-[#1d4e89] text-white"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                EN
              </button>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}