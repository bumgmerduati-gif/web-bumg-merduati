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
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[#1d4e89] hover:bg-[#153a66] text-white px-4 py-3 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group"
        aria-label="Buka Panel Admin"
      >
        <FaUserShield className="text-sm" />
        <span className="text-sm font-bold tracking-wide">Panel Admin</span>
      </Link>
    );
  }

  return (
    <Link
      href="/login"
      className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[#1d4e89] hover:bg-[#153a66] text-white px-4 py-3 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group"
      aria-label="Login Admin"
    >
      <FaSignInAlt className="text-sm group-hover:translate-x-0.5 transition-transform duration-300" />
      <span className="text-sm font-bold tracking-wide">Login</span>
    </Link>
  );
}
