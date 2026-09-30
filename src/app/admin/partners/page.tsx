"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminPartnersRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin");
  }, [router]);

  return (
    <main className="min-h-screen bg-gray-100 flex items-center justify-center">
      <p className="text-gray-500 text-sm animate-pulse">Mengarahkan ke panel admin utama...</p>
    </main>
  );
}