"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FaSignInAlt } from "react-icons/fa";
import { getSession, loginWithCredentials, validateSession, type LoginResult } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LoginResult | null>(null);

  // Sudah login? Langsung ke panel — tetapi validasi token dulu agar sesi
  // kedaluwarsa tidak memantul bolak-balik /admin ↔ /login.
  useEffect(() => {
    let active = true;
    (async () => {
      if (!getSession()) return;
      const valid = await validateSession();
      if (active && valid) router.replace("/admin");
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await loginWithCredentials(email, password);
      if (res.ok) {
        router.replace("/admin");
        return;
      }
      setResult(res);
    } catch (err) {
      setResult({
        ok: false,
        error: "Gagal masuk: " + (err instanceof Error ? err.message : "jaringan bermasalah"),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0D3B66] via-[#026FA8] to-[#026FA8] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl p-8 space-y-6">
          <div className="text-center space-y-1">
            <div className="w-20 h-20 mx-auto flex items-center justify-center drop-shadow-sm">
              <img
                src="/bumg-merduati-logo.png"
                alt="Logo BUMG Taman Siswa Merduati"
                className="w-full h-full object-contain"
              />
            </div>
            <h1 className="text-xl font-black text-gray-900 mt-3">BUMG GAMPONG MERDUATI</h1>
            <p className="text-xs text-gray-500">Masuk ke Panel Admin</p>
          </div>

          {result && !result.ok && (
            <div className="p-3 rounded-lg bg-red-100 text-red-700 text-sm" role="alert">
              {result.error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 mb-1">Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#026FA8]/40"
                placeholder="nama@bumgmerduati.local"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-bold text-gray-700 mb-1">Kata Sandi</span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg p-2.5 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-[#026FA8]/40"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? "Sembunyi" : "Lihat"}
                </button>
              </div>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#026FA8] hover:bg-[#0D3B66] text-white font-bold text-sm px-4 py-3 rounded-lg disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <FaSignInAlt />
              {busy ? "Memeriksa…" : "Masuk"}
            </button>
          </form>
        </div>
        <p className="text-center text-[11px] text-white/60 mt-4">
          Akses panel dilindungi sesi lokal. Kelola peran &amp; izin di menu RBAC.
        </p>
      </div>
    </div>
  );
}
