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

function pathOnly(href: string): string {
  return href.split(/[?#]/)[0] || "/";
}

const FALLBACK_LOGO = "/bumg-merduati-logo.png";

/**
 * Logo berasal dari tabel site_settings dan bisa saja berisi nilai rusak
 * (mis. `blob:` hasil upload admin yang belum tersimpan). Hanya terima path
 * lokal atau URL http(s); selain itu pakai logo bawaan di /public.
 */
function resolveLogo(value?: string | null): string {
  if (!value) return FALLBACK_LOGO;
  if (value.startsWith("/") || /^https?:\/\//i.test(value)) return value;
  return FALLBACK_LOGO;
}

export default function Navbar() {
  const { language, setLanguage } = useLanguage();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [logoSimbol, setLogoSimbol] = useState<string>(FALLBACK_LOGO);
  const [timestamp, setTimestamp] = useState<number>(0);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Menu structure
  const menuData: { id: MenuGroup[]; en: MenuGroup[] } = {
     id: [
      {
        label: "Seuramô",
        submenu: [
          { label: "Profil BUMG Taman Siswa Merduati", href: "/profil-bumg" },
          { label: "Susunan Pengurus", href: "/struktur-organisasi" },
          { label: "Pengumuman", href: "/pengumuman" },
          { label: "Agenda", href: "/pengumuman#agenda" },
          { label: "Dokumen Kelembagaan", href: "/profil-bumg#dokumen-publik" },
          { label: "Unit Usaha", href: "/unit-usaha" },
          { label: "Monitoring & Evaluasi", href: "/monitoring" },
          { label: "Donasi", href: "/donasi" },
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
        label: "Layanan & UMKM",
        submenu: [
          { label: "Layanan Masyarakat", href: "/layanan" },
          { label: "Direktori UMKM", href: "/umkm" },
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
          { label: "Profil BUMG Taman Siswa Merduati", href: "/profil-bumg" },
          { label: "Susunan Pengurus", href: "/struktur-organisasi" },
          { label: "Announcements", href: "/pengumuman" },
          { label: "Agenda", href: "/pengumuman#agenda" },
          { label: "Institutional Documents", href: "/profil-bumg#dokumen-publik" },
          { label: "Unit Usaha", href: "/unit-usaha" },
          { label: "Monitoring & Evaluation", href: "/monitoring" },
          { label: "Donate", href: "/donasi" },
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
        label: "Services & UMKM",
        submenu: [
          { label: "Community Services", href: "/layanan" },
          { label: "UMKM Directory", href: "/umkm" },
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
        .in("key", ["logo_symbol"]);

      if (error) {
        console.error("Gagal mengambil setting:", error);
        return;
      }

      let newSimbol = FALLBACK_LOGO;

      data?.forEach((item: SiteSetting) => {
        if (item.key === "logo_symbol" && item.value) newSimbol = resolveLogo(item.value);
      });

      setLogoSimbol(newSimbol);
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

  const closeMobileMenu = () => {
    setIsMenuOpen(false);
    setOpenDropdown(null);
  };

  const toggleMobileMenu = () => {
    if (isMenuOpen) {
      closeMobileMenu();
    } else {
      setIsMenuOpen(true);
    }
  };

  // Close dropdown when clicking outside (desktop maupun menu mobile).
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideDesktop = dropdownRef.current?.contains(target) ?? false;
      const insideMobile = mobileMenuRef.current?.contains(target) ?? false;
      if (!insideDesktop && !insideMobile) {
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
      const hasActiveSub = item.submenu.some((sub) => pathname === pathOnly(sub.href) || pathname.startsWith(pathOnly(sub.href)));

      return (
        <div
          key={index}
          className="relative group"
          onMouseEnter={!isMobile ? () => handleDropdownEnter(item.label) : undefined}
          onMouseLeave={!isMobile ? handleDropdownLeave : undefined}
        >
          <button
            type="button"
            onClick={() => isMobile && toggleDropdown(item.label)}
            aria-expanded={isMobile ? isOpen : undefined}
            className={
              isMobile
                ? `flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                    hasActiveSub
                      ? "bg-[#E6F2FB] font-semibold text-[#0A2540]"
                      : "text-slate-700 hover:bg-slate-50 hover:text-[#0A2540]"
                  }`
                : `flex items-center gap-1 whitespace-nowrap text-xs xl:text-sm font-medium transition-colors ${
                    hasActiveSub || (pathname && item.submenu.some((s) => pathname === pathOnly(s.href)))
                      ? "text-[#0A2540] font-semibold"
                      : "text-slate-600 hover:text-[#0A2540]"
                  }`
            }
          >
            {item.label}
            <svg
              className={`${isMobile ? "h-4 w-4" : "h-3 w-3"} transition-transform ${isOpen ? "rotate-180" : ""}`}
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
              className={
                isMobile
                  ? "relative ml-3 mt-1 space-y-0.5 border-l-2 border-slate-200 pl-2"
                  : "absolute left-0 mt-2 w-56 bg-[#0A2540] rounded-lg shadow-lg border border-white/10 py-2 z-50"
              }
            >
              {item.submenu.map((sub, idx) => {
                const isActive = pathname === pathOnly(sub.href);
                return (
                  <Link
                    key={idx}
                    href={sub.href}
                    className={`block rounded-md px-3 py-2 text-sm transition-colors ${
                      isMobile
                        ? isActive
                          ? "bg-[#E6F2FB] font-semibold text-[#0A2540]"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#0A2540]"
                        : isActive
                          ? "bg-white/10 text-white font-medium"
                          : "text-white/85 hover:bg-white/10 hover:text-white"
                    }`}
                    onClick={() => {
                      if (isMobile) closeMobileMenu();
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
    const isActive = pathname === pathOnly(item.href || "") || pathname === item.href;
    if (isMobile) {
      return (
        <Link
          key={index}
          href={item.href || "#"}
          className={`block w-full rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            isActive
              ? "bg-[#E6F2FB] font-semibold text-[#0A2540]"
              : "text-slate-700 hover:bg-slate-50 hover:text-[#0A2540]"
          }`}
          onClick={closeMobileMenu}
        >
          {item.label}
        </Link>
      );
    }
    return (
      <Link
        key={index}
        href={item.href || "#"}
        className={`whitespace-nowrap text-xs xl:text-sm font-medium transition-colors ${
          isActive ? "text-[#0A2540] font-semibold" : "text-slate-600 hover:text-[#0A2540]"
        }`}
      >
        {item.label}
      </Link>
    );
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 shadow-[0_8px_30px_-26px_rgba(13,59,102,0.45)] backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
         <div className="flex justify-between items-center min-h-[76px] gap-3 py-2">
           {/* Logo Section */}
            <div className="flex flex-col flex-shrink-0 mr-2">
              <Link href="/" className="flex items-center gap-2.5">
               <img
                 src={timestamp ? `${logoSimbol}?t=${timestamp}` : logoSimbol}
                 alt="Logo BUMG Taman Siswa Merduati"
                 className="h-11 w-11 shrink-0 object-contain"
                 onError={(e) => {
                   const img = e.currentTarget;
                   // Hindari loop jika logo bawaan sendiri gagal dimuat
                   if (!img.src.includes(FALLBACK_LOGO)) img.src = FALLBACK_LOGO;
                 }}
               />
               <span className="leading-tight">
                 <span className="block whitespace-nowrap text-[15px] font-extrabold tracking-tight text-[#0A2540] xl:text-base">
                   BUMG Taman Siswa Merduati
                 </span>
                 <span className="hidden text-[10.5px] font-medium text-slate-500 sm:block">
                   Kec. Kutaraja, Banda Aceh
                 </span>
               </span>
             </Link>
           </div>

           {/* Desktop Menu */}
          <div className="hidden lg:flex min-w-0 flex-1 items-center justify-end gap-2 xl:gap-3" ref={dropdownRef}>
            {currentMenu.map((item, index) => renderMenuItem(item, index, false))}
            <Link
              href="/kontak"
              className="ml-3 flex-shrink-0 rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0A2540] xl:text-[13px]"
            >
              {language === "id" ? "Hubungi Kami" : "Contact Us"}
            </Link>
            <div className="flex flex-shrink-0 items-center gap-1 ml-1">
              <button
                onClick={() => setLanguage("id")}
                className={`text-xs font-bold px-2.5 py-1 rounded-full transition-colors ${
                  language === "id"
                    ? "bg-[#E6F2FB] text-[#0A2540]"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                ID
              </button>
              <button
                onClick={() => setLanguage("en")}
                className={`text-xs font-bold px-2.5 py-1 rounded-full transition-colors ${
                  language === "en"
                    ? "bg-[#E6F2FB] text-[#0A2540]"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={toggleMobileMenu}
            aria-label={isMenuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={isMenuOpen}
            className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-[#0A2540] transition hover:bg-slate-50 lg:hidden"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
          <div
            ref={mobileMenuRef}
            className="lg:hidden max-h-[calc(100dvh-86px)] overflow-y-auto overscroll-contain py-4 border-t border-slate-200 space-y-3"
          >
            {currentMenu.map((item, index) => renderMenuItem(item, index, true))}
            <Link
              href="/kontak"
              className="block w-full text-center bg-[#0284C7] text-white hover:bg-[#0A2540] font-semibold py-2.5 px-4 rounded-lg text-sm mb-3"
              onClick={closeMobileMenu}
            >
              {language === "id" ? "Hubungi Kami" : "Contact Us"}
            </Link>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setLanguage("id");
                  closeMobileMenu();
                }}
                className={`text-xs font-bold px-4 py-1 rounded-full transition-colors ${
                  language === "id"
                    ? "bg-[#E6F2FB] text-[#0A2540]"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage("en");
                  closeMobileMenu();
                }}
                className={`text-xs font-bold px-4 py-1 rounded-full transition-colors ${
                  language === "en"
                    ? "bg-[#E6F2FB] text-[#0A2540]"
                    : "text-slate-500 hover:bg-slate-100"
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