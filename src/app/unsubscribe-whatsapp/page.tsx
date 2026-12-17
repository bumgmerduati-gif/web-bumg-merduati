"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { realClient } from "@/lib/clientBase";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "failed">("idle");
  const [message, setMessage] = useState("");

  async function unsubscribe(event: React.FormEvent) {
    event.preventDefault();
    if (status === "loading") return;
    setStatus("loading"); setMessage("");
    if (!token) { setStatus("failed"); setMessage("Tautan berhenti berlangganan tidak memiliki token. Hubungi penyelenggara."); return; }
    try {
      const { data, error } = await realClient.rpc("announcement_whatsapp_unsubscribe", { p_token: token });
      if (error) throw error;
      if (data !== true) { setStatus("failed"); setMessage("Token tidak ditemukan atau sudah tidak berlaku. Anda juga dapat menyatakan berhenti langsung kepada penyelenggara."); return; }
      setStatus("success"); setMessage("Anda berhasil berhenti berlangganan pengumuman + agenda WhatsApp. Tidak ada pesan promosi lanjutan dari sistem ini.");
    } catch (error) {
      setStatus("failed"); setMessage(`Gagal memperbarui persetujuan: ${error instanceof Error ? error.message : "kesalahan tidak diketahui"}`);
    }
  }

  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-bold uppercase tracking-wider text-[#026FA8]">BUMG Taman Siswa Merduati</p>
      <h1 className="mt-2 text-2xl font-black text-[#0D3B66]">Berhenti berlangganan WhatsApp</h1>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">Anda dapat menghentikan pengiriman pengumuman resmi + agenda. Data layanan lain tidak diubah.</p>
      {status === "success" ? <p role="status" className="mt-5 rounded-xl bg-[#10B981]/10 p-4 text-sm font-semibold text-[#0D3B66]">{message}</p> : (
        <form onSubmit={unsubscribe} className="mt-5 space-y-4">
          {message && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{message}</p>}
          <button type="submit" disabled={status === "loading" || !token} className="w-full rounded-xl bg-[#026FA8] px-4 py-3 text-sm font-bold text-white hover:bg-[#0D3B66] disabled:opacity-50">{status === "loading" ? "Memproses..." : "Berhenti berlangganan"}</button>
        </form>
      )}
      <a href="/pengumuman/" className="mt-5 inline-block text-xs font-semibold text-[#026FA8] hover:underline">Kembali ke Pengumuman + Agenda</a>
    </section>
  );
}

export default function UnsubscribeWhatsAppPage() {
  return <div className="min-h-screen bg-[#F8FAFC] px-4 py-12"><Suspense fallback={<p className="mx-auto max-w-xl rounded-2xl bg-white p-8 text-sm">Memuat...</p>}><UnsubscribeContent /></Suspense></div>;
}
