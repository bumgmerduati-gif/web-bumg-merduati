"use client";

/**
 * Direktori UMKM publik.
 *
 * Data pribadi (NIK) TIDAK pernah diambil/ditampilkan di sini — query hanya
 * memilih kolom aman dan hanya baris `is_public = true`. Form pendaftaran
 * mengirim data ke tabel `umkm` dengan status kemitraan awal "Belum Mitra".
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface PublicUmkm {
  id: number;
  owner_name: string;
  business_name: string;
  phone?: string | null;
  address?: string | null;
  dusun?: string | null;
  business_type?: string | null;
  products?: string | null;
  photo_url?: string | null;
  legal_status?: string | null;
  partnership_status?: string | null;
}

const inputClass =
  "mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-[#026FA8] focus:outline-none";
const labelClass = "block text-xs font-bold text-gray-700";

const EMPTY_FORM = {
  owner_name: "",
  business_name: "",
  phone: "",
  address: "",
  dusun: "",
  business_type: "",
  products: "",
};

export default function UmkmDirectoryClient() {
  const [items, setItems] = useState<PublicUmkm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const [form, setForm] = useState(EMPTY_FORM);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from("umkm")
      .select("id, owner_name, business_name, phone, address, dusun, business_type, products, photo_url, legal_status, partnership_status")
      .eq("is_public", true)
      .order("business_name");
    if (fetchError) setError("Direktori UMKM belum dapat dimuat.");
    else setItems((data || []) as PublicUmkm[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const types = useMemo(
    () => Array.from(new Set(items.map((i) => (i.business_type || "").trim()).filter(Boolean))).sort(),
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (typeFilter && (i.business_type || "") !== typeFilter) return false;
      if (!q) return true;
      return [i.business_name, i.owner_name, i.products, i.dusun, i.business_type]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [items, query, typeFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    if (!consent) {
      setResult({ ok: false, text: "Mohon setujui pernyataan bahwa data boleh ditampilkan di direktori publik." });
      return;
    }
    setSubmitting(true);
    try {
      const { error: insertError } = await supabase.from("umkm").insert([
        {
          owner_name: form.owner_name.trim(),
          business_name: form.business_name.trim(),
          phone: form.phone.trim() || null,
          address: form.address.trim() || null,
          dusun: form.dusun.trim() || null,
          business_type: form.business_type.trim() || null,
          products: form.products.trim() || null,
          legal_status: "Belum Terdaftar",
          partnership_status: "Belum Mitra",
          is_public: true,
        },
      ]);
      if (insertError) throw insertError;
      setResult({ ok: true, text: "Pendaftaran terkirim. Tim BUMG akan menghubungi Anda untuk verifikasi." });
      setForm(EMPTY_FORM);
      setConsent(false);
      await load();
    } catch (err) {
      setResult({
        ok: false,
        text: "Gagal mengirim pendaftaran: " + (err instanceof Error ? err.message : "kesalahan jaringan"),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-gradient-to-r from-[#0D3B66] via-[#026FA8] to-[#026FA8] px-4 py-14 text-white">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">BUMG Taman Siswa Merduati</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">Direktori UMKM Gampong Merduati</h1>
          <p className="mt-3 max-w-2xl text-sm text-white/80">
            Kenali produk dan usaha warga gampong. Data pribadi seperti NIK tidak ditampilkan.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Cari UMKM</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama usaha, produk, atau dusun…"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm"
            />
          </label>
          <label>
            <span className="sr-only">Filter jenis usaha</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm sm:w-56"
            >
              <option value="">Semua jenis usaha</option>
              {types.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        </div>

        {error && <p className="mb-4 rounded-xl border border-[#E6F2FB] bg-[#E6F2FB] px-4 py-3 text-sm text-[#026FA8]">{error}</p>}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-gray-200" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
            <p className="text-sm font-bold text-gray-500">
              {items.length === 0 ? "Belum ada UMKM terdaftar." : "Tidak ada UMKM yang cocok dengan pencarian."}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((u) => (
              <article key={u.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {u.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.photo_url} alt={u.business_name} className="h-40 w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-40 w-full items-center justify-center bg-[#026FA8]/10 text-4xl" aria-hidden="true">🏪</div>
                )}
                <div className="space-y-1 p-4">
                  <h2 className="font-bold text-gray-900">{u.business_name}</h2>
                  <p className="text-xs text-gray-500">{u.owner_name}</p>
                  {u.business_type && <p className="text-xs font-semibold text-[#026FA8]">{u.business_type}</p>}
                  {u.products && <p className="text-xs text-gray-600">{u.products}</p>}
                  {(u.address || u.dusun) && (
                    <p className="text-xs text-gray-500">{u.dusun ? `Dusun ${u.dusun}` : u.address}</p>
                  )}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {u.legal_status && u.legal_status !== "Belum Terdaftar" && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{u.legal_status}</span>
                    )}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${u.partnership_status === "Mitra" ? "bg-[#026FA8]/10 text-[#026FA8]" : "bg-gray-100 text-gray-600"}`}>
                      {u.partnership_status || "Belum Mitra"}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="daftar" className="border-t border-gray-200 bg-white px-4 py-12">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-black text-[#026FA8]">Daftarkan Usaha Anda</h2>
          <p className="mt-2 text-sm text-gray-600">
            Isi data usaha di bawah ini. NIK tidak diminta di formulir publik; verifikasi dilakukan petugas BUMG.
          </p>

          {result && (
            <p
              role="status"
              className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${result.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-red-200 bg-red-50 text-red-700"}`}
            >
              {result.text}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Nama Pemilik<input required value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Nama Usaha<input required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Telepon/WhatsApp<input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Jenis Usaha<input value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Dusun<input value={form.dusun} onChange={(e) => setForm({ ...form, dusun: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Alamat Usaha<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} /></label>
            <label className={`${labelClass} sm:col-span-2`}>Produk<input value={form.products} onChange={(e) => setForm({ ...form, products: e.target.value })} className={inputClass} /></label>
            <label className="flex items-start gap-2 text-xs text-gray-600 sm:col-span-2">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
              Saya setuju nama usaha, nama pemilik, kontak, dan produk ditampilkan di direktori publik.
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-[#026FA8] px-5 py-3 text-sm font-bold text-white disabled:opacity-60 sm:col-span-2"
            >
              {submitting ? "Mengirim…" : "Kirim Pendaftaran"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
