"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaSignInAlt, FaUserShield } from "react-icons/fa";
import { getSession, type AdminSession } from "@/lib/auth";

/**
 * Tombol melayang halaman publik.
 * - Belum login  -> tombol "Login" ke /login.
 * - Sudah login  -> pintasan "Panel Admin" saja. TIDAK ada logout di sini:
 *   logout hanya di sidebar panel admin (/admin), sesuai keputusan desain.
 */
export default function AdminFloatingButton() {
  const pathname = usePathname();
  const [session, setSession] = useState<AdminSession | null>(null);

  // Cek sesi setelah mount (pola anti-hydration-mismatch: render pertama
  // selalu varian "Login", sama dengan server). Diverifikasi ulang tiap pindah halaman.
  useEffect(() => {
    setSession(getSession());
  }, [pathname]);

  // Sembunyikan tombol di halaman admin & login
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/login")) {
    return null;
  }

  if (session) {
    return (
      <Link
        href="/admin"
        className="fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-[#026FA8] px-3 py-2.5 text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-[#0D3B66] hover:shadow-xl group sm:bottom-6 sm:right-6 sm:px-4 sm:py-3"
        aria-label="Buka Panel Admin"
      >
        <FaUserShield className="shrink-0 text-sm" />
        <span className="truncate text-xs font-bold tracking-wide sm:text-sm">Panel Admin</span>
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-[#026FA8] px-3 py-2.5 text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-[#0D3B66] hover:shadow-xl group sm:bottom-6 sm:right-6 sm:px-4 sm:py-3"
      aria-label="Login Admin"
    >
      <FaSignInAlt className="shrink-0 text-sm transition-transform duration-300 group-hover:translate-x-0.5" />
      <span className="truncate text-xs font-bold tracking-wide sm:text-sm">Login</span>
    </Link>
  );
}
