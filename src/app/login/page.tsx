"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FaSignInAlt, FaInfoCircle } from "react-icons/fa";
import { getSession, loginWithCredentials, type LoginResult } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LoginResult | null>(null);

  // Sudah login? Langsung ke panel.
  useEffect(() => {
    if (getSession()) router.replace("/admin");
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    const res = await loginWithCredentials(email, password);
    if (res.ok) {
      router.replace("/admin");
      return;
    }
    setResult(res);
    setBusy(false);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#1a2940] via-[#1d4e89] to-[#2a5fa8] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl shadow-2xl p-8 space-y-6">
          <div className="text-center space-y-1">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1d4e89] text-white flex items-center justify-center text-2xl font-black">
              T
            </div>
            <h1 className="text-xl font-black text-gray-900 mt-3">LSM TIMANG</h1>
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
                className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d4e89]/40"
                placeholder="nama@timang.local"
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
                  className="w-full border border-gray-300 rounded-lg p-2.5 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d4e89]/40"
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
              className="w-full bg-[#1d4e89] hover:bg-[#153a66] text-white font-bold text-sm px-4 py-3 rounded-lg disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <FaSignInAlt />
              {busy ? "Memeriksa…" : "Masuk"}
            </button>
          </form>

          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 space-y-1.5">
            <p className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
              <FaInfoCircle /> Akun bawaan (login pertama)
            </p>
            <p className="text-[11px] text-blue-800">
              Email: <code className="bg-white px-1 rounded">admin@timang.local</code> · Kata sandi:{" "}
              <code className="bg-white px-1 rounded">admin123</code>
            </p>
            <p className="text-[11px] text-blue-700">
              <b>Wajib ganti sandi</b> setelah masuk: menu <b>Pengguna &amp; Hak Akses → Pengguna</b> → tombol{" "}
              <b>Password</b>. Pengguna baru juga dibuat di menu tersebut.
            </p>
          </div>
        </div>
        <p className="text-center text-[11px] text-white/60 mt-4">
          Akses panel dilindungi sesi lokal. Kelola peran &amp; izin di menu RBAC.
        </p>
      </div>
    </main>
  );
}
