"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaSignInAlt } from "react-icons/fa";

export default function AdminFloatingButton() {
  const pathname = usePathname();

  // Sembunyikan tombol di halaman admin & login
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/login")) {
    return null;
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