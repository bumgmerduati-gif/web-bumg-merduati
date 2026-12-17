"use client";

/**
 * Layanan masyarakat publik: permohonan layanan & pengaduan.
 *
 * Menulis ke `service_requests` dan `complaints` (keduanya punya policy
 * `insert` untuk publik). Karena skema belum punya kolom identitas
 * terpisah, nama & kontak pemohon disertakan di badan pesan agar petugas
 * dapat menindaklanjuti.
 */

import React, { useState } from "react";
import { supabase } from "@/lib/supabaseClient";

const inputClass =
  "mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none";
const labelClass = "block text-xs font-bold text-gray-700";

const SERVICE_TYPES = [
  "Permohonan Layanan Umum",
  "Pengajuan Kerja Sama",
  "Permohonan Fasilitas",
  "Pendaftaran Pelanggan",
  "Informasi Produk/Unit Usaha",
  "Lainnya",
];

export default function LayananPageClient() {
  const [tab, setTab] = useState<"layanan" | "pengaduan">("layanan");

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [serviceType, setServiceType] = useState(SERVICE_TYPES[0]);
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState("Sedang");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  function reset() {
    setName("");
    setContact("");
    setDescription("");
    setSubject("");
    setMessage("");
  }

  async function submitService(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    setBusy(true);
    try {
      const body = `Nama: ${name.trim()}\nKontak: ${contact.trim()}\n\n${description.trim()}`;
      const { error } = await supabase.from("service_requests").insert([
        { service_type: serviceType, description: body, status: "Diajukan" },
      ]);
      if (error) throw error;
      setResult({ ok: true, text: "Permohonan terkirim. Petugas BUMG akan menghubungi Anda melalui kontak yang dicantumkan." });
      reset();
    } catch (err) {
      setResult({ ok: false, text: "Gagal mengirim permohonan: " + (err instanceof Error ? err.message : "kesalahan jaringan") });
    } finally {
      setBusy(false);
    }
  }

  async function submitComplaint(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    setBusy(true);
    try {
      const body = `Nama: ${name.trim()}\nKontak: ${contact.trim()}\n\n${message.trim()}`;
      const { error } = await supabase.from("complaints").insert([
        { subject: subject.trim(), message: body, status: "Baru", priority },
      ]);
      if (error) throw error;
      setResult({ ok: true, text: "Pengaduan terkirim. Kami akan menindaklanjuti sesuai prioritas." });
      reset();
    } catch (err) {
      setResult({ ok: false, text: "Gagal mengirim pengaduan: " + (err instanceof Error ? err.message : "kesalahan jaringan") });
    } finally {
      setBusy(false);
    }
  }

  const tabClass = (key: "layanan" | "pengaduan") =>
    `flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
      tab === key ? "bg-[#026FA8] text-white" : "bg-white text-gray-600 border border-gray-200"
    }`;

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-gradient-to-r from-[#0D3B66] via-[#026FA8] to-[#026FA8] px-4 py-14 text-white">
        <div className="mx-auto max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">BUMG Taman Siswa Merduati</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">Layanan &amp; Pengaduan Masyarakat</h1>
          <p className="mt-3 text-sm text-white/80">
            Sampaikan permohonan layanan, pengajuan kerja sama, atau pengaduan Anda secara online.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex gap-2" role="tablist" aria-label="Jenis formulir">
          <button type="button" role="tab" aria-selected={tab === "layanan"} onClick={() => { setTab("layanan"); setResult(null); }} className={tabClass("layanan")}>
            Permohonan Layanan
          </button>
          <button type="button" role="tab" aria-selected={tab === "pengaduan"} onClick={() => { setTab("pengaduan"); setResult(null); }} className={tabClass("pengaduan")}>
            Pengaduan
          </button>
        </div>

        {result && (
          <p
            role="status"
            className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${result.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-red-200 bg-red-50 text-red-700"}`}
          >
            {result.text}
          </p>
        )}

        <form onSubmit={tab === "layanan" ? submitService : submitComplaint} className="mt-5 space-y-4 rounded-2xl border border-gray-200 bg-white p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Nama Lengkap<input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} /></label>
            <label className={labelClass}>Telepon/WhatsApp<input required value={contact} onChange={(e) => setContact(e.target.value)} className={inputClass} /></label>
          </div>

          {tab === "layanan" ? (
            <>
              <label className={labelClass}>Jenis Layanan
                <select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className={inputClass}>
                  {SERVICE_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label className={labelClass}>Uraian Permohonan
                <textarea required rows={5} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
              </label>
            </>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelClass}>Subjek Pengaduan<input required value={subject} onChange={(e) => setSubject(e.target.value)} className={inputClass} /></label>
                <label className={labelClass}>Prioritas
                  <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputClass}>
                    {["Rendah", "Sedang", "Tinggi"].map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
              </div>
              <label className={labelClass}>Isi Pengaduan
                <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={inputClass} />
              </label>
            </>
          )}

          <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#026FA8] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
            {busy ? "Mengirim…" : tab === "layanan" ? "Kirim Permohonan" : "Kirim Pengaduan"}
          </button>
          <p className="text-center text-xs text-gray-500">
            Data Anda hanya digunakan untuk menindaklanjuti permohonan/pengaduan ini.
          </p>
        </form>
      </section>
    </div>
  );
}
