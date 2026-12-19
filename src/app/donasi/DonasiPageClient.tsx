"use client";

import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface DonationInfo {
  bank_name?: string | null;
  account_number?: string | null;
  account_holder?: string | null;
  qris_image_url?: string | null;
  whatsapp?: string | null;
}

/**
 * Nilai contoh dari seed lama TIDAK boleh pernah tampil sebagai rekening resmi.
 * Kalau data remote/fallback masih berisi placeholder, anggap kosong.
 */
const PLACEHOLDER_PATTERN = /contoh|1234[- ]?5678|812[- ]?3456[- ]?7890|81234567890|timang/i;

function cleanText(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || PLACEHOLDER_PATTERN.test(text)) return "";
  return text;
}

function cleanUrl(value: unknown): string {
  const text = cleanText(value);
  if (!text) return "";
  if (text.startsWith("/") || /^https?:\/\//i.test(text)) return text;
  return "";
}

function cleanPhone(value: unknown): string {
  const digits = cleanText(value).replace(/[^0-9]/g, "");
  return digits.length >= 8 ? digits : "";
}

export default function DonasiPage() {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DonationInfo | null>(null);

  // Ringkasan publik + registrasi donatur (Tahap 5).
  const [summary, setSummary] = useState<{ total_received: number; paid_donors: number; total_allocated: number } | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", dusun: "", donor_type: "Individu", monthly_commitment: "", notes: "" });
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchSummary() {
      const { data: res } = await supabase
        .from("public_donation_summary")
        .select("*")
        .maybeSingle();
      if (active && res) {
        const row = res as { total_received?: number | string; paid_donors?: number | string; total_allocated?: number | string };
        setSummary({
          total_received: Number(row.total_received || 0),
          paid_donors: Number(row.paid_donors || 0),
          total_allocated: Number(row.total_allocated || 0),
        });
      }
    }
    void fetchSummary();
    return () => {
      active = false;
    };
  }, []);

  async function submitDonor(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    if (!consent) {
      setResult({ ok: false, text: "Mohon setujui pernyataan kesediaan sebelum mengirim." });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.from("donors").insert([
        {
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          dusun: form.dusun.trim() || null,
          donor_type: form.donor_type,
          monthly_commitment: Number(form.monthly_commitment || 0),
          status: "Aktif",
          notes: form.notes.trim() || null,
        },
      ]);
      if (error) throw error;
      setResult({ ok: true, text: "Terima kasih! Pendaftaran donatur terkirim dan akan diverifikasi pengurus BUMG." });
      setForm({ name: "", phone: "", dusun: "", donor_type: "Individu", monthly_commitment: "", notes: "" });
      setConsent(false);
    } catch (err) {
      setResult({
        ok: false,
        text: "Gagal mengirim pendaftaran: " + (err instanceof Error ? err.message : "kesalahan jaringan"),
      });
    } finally {
      setBusy(false);
    }
  }

  const rupiah = (n: number) =>
    new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

  useEffect(() => {
    let active = true;
    async function fetchDonationInfo() {
      try {
        const { data: res } = await supabase
          .from("donation_info")
          .select("*")
          .eq("id", 1)
          .maybeSingle();
        if (active) setData((res as DonationInfo | null) ?? null);
      } catch {
        if (active) setData(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchDonationInfo();
    return () => {
      active = false;
    };
  }, []);

  const bankName = cleanText(data?.bank_name);
  const accountNumber = cleanText(data?.account_number);
  const accountHolder = cleanText(data?.account_holder);
  const qrisUrl = cleanUrl(data?.qris_image_url);
  const whatsapp = cleanPhone(data?.whatsapp);
  const hasBank = Boolean(bankName && accountNumber && accountHolder);
  const hasAnyMethod = hasBank || Boolean(qrisUrl);

  const handleCopy = useCallback(async () => {
    if (!accountNumber) return;
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopyError("");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError("Gagal menyalin otomatis. Silakan salin nomor secara manual.");
    }
  }, [accountNumber]);

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <span className="bg-[#026FA8]/10 text-[#026FA8] text-xs font-bold px-3 py-1 rounded-full uppercase">
            Dukungan &amp; Kemitraan
          </span>
          <h1 className="text-3xl font-black text-gray-900">Dukung Program BUMG Taman Siswa Merduati</h1>
          <p className="text-sm text-gray-600 max-w-lg mx-auto leading-relaxed">
            Kontribusi Anda membantu keberlanjutan program pemberdayaan masyarakat di Gampong
            Merduati, Banda Aceh.
          </p>
        </div>

        {summary && (summary.total_received > 0 || summary.paid_donors > 0) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">Dana Terkumpul</p>
              <p className="mt-1 text-lg font-black text-emerald-800">{rupiah(summary.total_received)}</p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Donatur Terverifikasi</p>
              <p className="mt-1 text-lg font-black text-[#026FA8]">{summary.paid_donors.toLocaleString("id-ID")}</p>
            </div>
            <div className="rounded-2xl border border-gray-200 bg-white p-4 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Dana Dialokasikan</p>
              <p className="mt-1 text-lg font-black text-[#026FA8]">{rupiah(summary.total_allocated)}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="h-56 bg-white rounded-2xl border border-gray-200 shadow-sm animate-pulse" />
        ) : !hasAnyMethod ? (
          <div className="bg-white p-8 rounded-2xl border border-gray-200 shadow-sm text-center space-y-3">
            <h2 className="text-sm font-bold text-gray-900">Informasi donasi belum tersedia</h2>
            <p className="text-xs text-gray-600 max-w-md mx-auto leading-relaxed">
              Rekening dan QRIS resmi belum dipublikasikan. Demi keamanan, halaman ini tidak
              menampilkan nomor rekening sampai data diverifikasi oleh pengurus BUMG Gampong
              Merduati.
            </p>
            <a
              href="/kontak/"
              className="inline-block text-xs font-bold text-[#026FA8] hover:underline"
            >
              Hubungi pengurus untuk informasi donasi &rarr;
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Transfer Bank */}
            {hasBank && (
              <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3 border-b pb-3">
                  <h2 className="text-sm font-bold text-gray-900">Transfer Bank Resmi</h2>
                  <span className="text-xs font-bold text-[#026FA8] text-right">{bankName}</span>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Atas Nama</p>
                  <p className="text-xs font-bold text-gray-800 break-words">{accountHolder}</p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] text-gray-500 uppercase font-bold">Nomor Rekening</p>
                  <div className="flex items-center justify-between gap-2 bg-gray-50 p-2.5 rounded-xl border border-gray-200">
                    <span className="text-sm font-mono font-bold text-gray-900 break-all">
                      {accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="shrink-0 text-xs font-bold text-[#026FA8] hover:underline"
                    >
                      {copied ? "Tersalin!" : "Salin"}
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-500" role="status" aria-live="polite">
                    {copyError || (copied ? "Nomor rekening disalin." : "")}
                  </p>
                </div>
              </div>
            )}

            {/* QRIS Scan */}
            {qrisUrl && (
              <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 text-center">
                <h2 className="text-sm font-bold text-gray-900 border-b pb-3 text-left">
                  Scan QRIS BUMG Taman Siswa Merduati
                </h2>
                <div className="bg-gray-100 p-4 rounded-xl inline-block border border-gray-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrisUrl}
                    alt="QRIS resmi BUMG Taman Siswa Merduati"
                    className="w-36 h-36 mx-auto object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <p className="text-[11px] text-gray-500">
                  Dapat dipindai menggunakan seluruh aplikasi M-Banking &amp; E-Wallet.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Konfirmasi Donasi */}
        {whatsapp && (
          <div className="bg-[#026FA8]/5 border border-[#026FA8]/20 p-6 rounded-2xl text-center space-y-3">
            <h3 className="text-xs font-bold text-[#026FA8]">Sudah Melakukan Transfer?</h3>
            <p className="text-xs text-gray-600 max-w-md mx-auto">
              Silakan kirimkan bukti transfer melalui WhatsApp untuk pencatatan laporan keuangan
              dan transparansi akuntabilitas publik.
            </p>
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(
                "Halo Admin, saya ingin mengirimkan bukti donasi/kemitraan."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-[#026FA8] hover:bg-[#0D3B66] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow"
            >
              Konfirmasi Bukti Transfer via WA
            </a>
          </div>
        )}
        {/* Registrasi Donatur */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6">
          <h2 className="text-lg font-black text-[#026FA8]">Registrasi Donatur &amp; Kesediaan Iuran</h2>
          <p className="mt-1 text-xs text-gray-600">
            Daftarkan diri sebagai donatur tetap BUMG. NIK tidak diminta di formulir publik; verifikasi
            dilakukan pengurus.
          </p>

          {result && (
            <p
              role="status"
              className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${
                result.ok
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {result.text}
            </p>
          )}

          <form onSubmit={submitDonor} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold text-gray-700">
              Nama Lengkap
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none" />
            </label>
            <label className="block text-xs font-bold text-gray-700">
              Telepon/WhatsApp
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none" />
            </label>
            <label className="block text-xs font-bold text-gray-700">
              Dusun
              <input value={form.dusun} onChange={(e) => setForm({ ...form, dusun: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none" />
            </label>
            <label className="block text-xs font-bold text-gray-700">
              Jenis Donatur
              <select value={form.donor_type} onChange={(e) => setForm({ ...form, donor_type: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none">
                {["Individu", "Keluarga", "Lembaga", "Dunia Usaha"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-gray-700">
              Kesediaan Iuran per Bulan (Rp)
              <input type="number" min="0" value={form.monthly_commitment} onChange={(e) => setForm({ ...form, monthly_commitment: e.target.value })} placeholder="0 = sukarela" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none" />
            </label>
            <label className="block text-xs font-bold text-gray-700">
              Catatan
              <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none" />
            </label>
            <label className="flex items-start gap-2 text-xs text-gray-600 sm:col-span-2">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
              Saya bersedia dihubungi pengurus BUMG dan data saya digunakan untuk pencatatan donasi.
            </label>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#026FA8] px-5 py-3 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2">
              {busy ? "Mengirim…" : "Kirim Pendaftaran Donatur"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
