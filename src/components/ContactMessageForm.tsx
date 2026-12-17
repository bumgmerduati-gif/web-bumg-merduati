"use client";

import React, { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

const EMPTY = { name: "", email: "", subject: "", message: "" };

/**
 * Formulir kontak publik → `public.contact_messages`.
 * Halaman ini hanya boleh insert; admin membaca/hapus sesi terautentikasi.
 */
export default function ContactMessageForm() {
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setResult(null);

    const sender_name = form.name.trim().slice(0, 120);
    const email = form.email.trim().slice(0, 160);
    const subject = form.subject.trim().slice(0, 180);
    const message = form.message.trim().slice(0, 5000);

    if (!sender_name || !email || !subject || !message) {
      setResult({ ok: false, text: "Nama, email, subjek, dan pesan wajib diisi." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setResult({ ok: false, text: "Format email tidak valid." });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from("contact_messages").insert([{ sender_name, email, subject, message }]);
      if (error) throw error;
      setResult({ ok: true, text: "Pesan Anda berhasil dikirim. Admin BUMG akan menindaklanjuti." });
      setForm(EMPTY);
    } catch (err) {
      setResult({
        ok: false,
        text: `Gagal mengirim pesan: ${err instanceof Error ? err.message : typeof err === "object" && err !== null && "message" in err ? String(err.message) : "kesalahan tidak diketahui"}`,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-md sm:p-6" aria-labelledby="kirim-pesan">
      <div className="mb-4 border-b border-gray-100 pb-3">
        <h2 id="kirim-pesan" className="text-base font-bold text-[#026FA8]">Kirim Pesan</h2>
        <p className="mt-1 text-xs text-gray-500">Atau hubungi kami lewat kontak resmi di atas. Pesan ini diteruskan ke panel Admin.</p>
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold text-gray-700">
            Nama
            <input
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"
              placeholder="Nama Anda"
              autoComplete="name"
            />
          </label>
          <label className="block text-xs font-bold text-gray-700">
            Email
            <input
              required
              type="email"
              maxLength={160}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"
              placeholder="nama@email.com"
              autoComplete="email"
            />
          </label>
        </div>

        <label className="block text-xs font-bold text-gray-700">
          Subjek
          <input
            required
            maxLength={180}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"
            placeholder="Subjek pesan"
          />
        </label>

        <label className="block text-xs font-bold text-gray-700">
          Pesan
          <textarea
            required
            rows={5}
            maxLength={5000}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 p-3 text-sm"
            placeholder="Tulis pertanyaan, masukan, atau aspirasi Anda…"
          />
        </label>

        {result && (
          <p
            role="status"
            className={`rounded-lg px-3 py-2.5 text-sm ${result.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}
          >
            {result.text}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-[#026FA8] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D3B66] disabled:opacity-50"
        >
          {loading ? "Mengirim…" : "Kirim Pesan"}
        </button>
      </form>
    </section>
  );
}
