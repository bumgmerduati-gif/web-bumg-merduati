"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FaSignInAlt, FaSignOutAlt, FaUserShield } from "react-icons/fa";
import { clearSession, getSession, type AdminSession } from "@/lib/auth";

export default function AdminFloatingButton() {
  const pathname = usePathname();
  const router = useRouter();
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

  // Sudah login: tampilkan status + tombol Panel Admin + Keluar (logout di mana saja)
  if (session) {
    return (
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
        <button
          onClick={() => {
            clearSession();
            setSession(null);
            router.replace("/login");
          }}
          className="flex items-center gap-2 bg-white/95 hover:bg-red-50 text-red-700 border border-red-200 px-3 py-1.5 rounded-full shadow-md transition-all duration-300 text-[11px] font-bold"
          aria-label="Keluar dari sesi admin"
        >
          <FaSignOutAlt className="text-xs" />
          Keluar
        </button>
        <Link
          href="/admin"
          className="flex items-center gap-2 bg-[#1d4e89] hover:bg-[#153a66] text-white px-4 py-3 rounded-full shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group"
          aria-label="Buka Panel Admin"
        >
          <FaUserShield className="text-sm" />
          <span className="text-sm font-bold tracking-wide">Panel Admin</span>
        </Link>
      </div>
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