"use client";

import Link from "next/link";
import { FaGlobe } from "react-icons/fa";

function NavLink({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <Link
      href={href}
      className="text-xs font-medium text-slate-600 transition-colors hover:text-[#0A2540] whitespace-nowrap"
      replace
      passHref
    >
      {children}
    </Link>
  );
}

export default function NavbarMockup() {
  return (
    <nav className="border-b border-slate-200 bg-[#FFFFFF]/90 backdrop-blur-md sticky top-0 z-20">
      <div className="mx-auto max-w-[1160px] px-6 h-14 flex items-center justify-between">
        <Link
          href="/"
          className="flex items-center gap-3"
          replace
          passHref
        >
          <img
            src="/bumg-merduati-logo.png"
            alt="Logo BUMG Taman Siswa Merduati"
            className="h-10 w-10 object-contain"
            loading="lazy"
            decoding="async"
          />
          <div>
            <span className="block text-[15px] font-extrabold tracking-tight text-[#0A2540]">
              BUMG Merduati
            </span>
            <span className="block text-[10px] font-medium text-slate-500 leading-none">
              Kec. Kutaraja, Banda Aceh
            </span>
          </div>
        </Link>
        <div className="hidden md:flex items-center gap-6">
          <NavLink href="/">Beranda</NavLink>
          <NavLink href="/profil-bumg">Profil BUMG</NavLink>
          <NavLink href="/unit-usaha">Unit Usaha</NavLink>
          <NavLink href="/program">Program</NavLink>
          <NavLink href="/berita">Berita</NavLink>
          <NavLink href="/kontak">Kontak</NavLink>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#0284C7]/40 bg-[#0284C7]/5">
            <FaGlobe className="h-3.5 w-3.5 text-[#0284C7]" />
            <span className="text-[10.5px] font-bold text-[#0A2540]">ID</span>
          </div>
          <a
            href="/kontak"
            className="group inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_12px_24px_-14px_rgba(2,132,199,0.9)] hover:bg-[#0EA5E9] active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
          >
            Hubungi Kami{" "}
            <span className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5">
              →
            </span>
          </a>
        </div>
      </div>
    </nav>
  );
}