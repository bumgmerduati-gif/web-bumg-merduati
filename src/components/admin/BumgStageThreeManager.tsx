"use client";

/**
 * Tahap 3 — Pelanggan, Permohonan Layanan, Pengaduan, dan Database UMKM.
 *
 * Perbaikan dari versi awal yang hanya bisa menghapus baris:
 * - pelanggan & UMKM bisa didaftarkan/diedit dari panel;
 * - permohonan layanan dan pengaduan bisa diubah statusnya + catatan tanggapan;
 * - NIK tidak pernah ditampilkan penuh di daftar;
 * - setiap mutasi tercatat di audit log.
 */

import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";
import { logAudit } from "@/lib/audit";

export type StageThreeSection = "customers" | "service_requests" | "complaints" | "umkm";

interface Customer {
  id: number;
  name: string;
  nik?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  dusun?: string | null;
  village?: string | null;
  status?: string | null;
  whatsapp_opt_in?: boolean;
  whatsapp_opt_in_at?: string | null;
  whatsapp_opt_out_at?: string | null;
}

interface ServiceRequest {
  id: number;
  service_type: string;
  description?: string | null;
  status: string;
  note?: string | null;
  submitted_at: string;
  customers?: { name: string } | null;
}

interface Complaint {
  id: number;
  subject: string;
  message: string;
  status: string;
  priority: string;
  response?: string | null;
  created_at: string;
  customers?: { name: string } | null;
}

interface Umkm {
  id: number;
  owner_name: string;
  business_name: string;
  nik?: string | null;
  phone?: string | null;
  address?: string | null;
  dusun?: string | null;
  business_type?: string | null;
  products?: string | null;
  photo_url?: string | null;
  location?: string | null;
  legal_status?: string | null;
  partnership_status?: string | null;
  is_public?: boolean | null;
}

/** NIK hanya boleh terlihat sebagian di daftar (perlindungan data pribadi). */
function maskNik(nik?: string | null): string {
  if (!nik) return "Tanpa NIK";
  const clean = String(nik).replace(/\s+/g, "");
  if (clean.length <= 4) return "••••";
  return `${clean.slice(0, 4)}••••${clean.slice(-2)}`;
}

const EMPTY_CUSTOMER = { name: "", nik: "", phone: "", email: "", address: "", dusun: "", status: "Aktif", whatsapp_opt_in: false };
const EMPTY_UMKM = {
  owner_name: "",
  business_name: "",
  nik: "",
  phone: "",
  address: "",
  dusun: "",
  business_type: "",
  products: "",
  location: "",
  legal_status: "Belum Terdaftar",
  partnership_status: "Belum Mitra",
  is_public: true,
};

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal focus:border-[#1565C0] focus:outline-none";
const labelClass = "block text-xs font-bold text-slate-600";
const primaryBtn = "w-full rounded-xl bg-[#1565C0] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60";

const REQUEST_STATUSES = ["Diajukan", "Diproses", "Selesai", "Ditolak"];
const COMPLAINT_STATUSES = ["Baru", "Diproses", "Selesai", "Ditutup"];

export default function BumgStageThreeManager({ section }: { section: StageThreeSection }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [umkm, setUmkm] = useState<Umkm[]>([]);

  const [customerForm, setCustomerForm] = useState(EMPTY_CUSTOMER);
  const [editingCustomer, setEditingCustomer] = useState<number | null>(null);
  const [umkmForm, setUmkmForm] = useState(EMPTY_UMKM);
  const [umkmPhoto, setUmkmPhoto] = useState<File | null>(null);
  const [editingUmkm, setEditingUmkm] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [c, r, cp, u] = await Promise.all([
      supabase.from("customers").select("*").order("name"),
      supabase.from("service_requests").select("*, customers(name)").order("submitted_at", { ascending: false }).limit(200),
      supabase.from("complaints").select("*, customers(name)").order("created_at", { ascending: false }).limit(200),
      supabase.from("umkm").select("*").order("business_name"),
    ]);
    if (c.data) setCustomers(c.data as Customer[]);
    if (r.data) setRequests(r.data as ServiceRequest[]);
    if (cp.data) setComplaints(cp.data as Complaint[]);
    if (u.data) setUmkm(u.data as Umkm[]);
    const firstError = c.error || r.error || cp.error || u.error;
    if (firstError) setMessage(`Gagal memuat data: ${firstError.message}`);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData, section]);

  const notice = message ? (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</div>
  ) : null;

  async function removeRow(
    table: "customers" | "service_requests" | "complaints" | "umkm",
    id: number,
    label: string
  ) {
    if (!confirm(`Hapus ${label}?`)) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) setMessage(`Gagal menghapus: ${error.message}`);
    else {
      await logAudit({ action: "delete", entity: table, entityId: id, summary: `Hapus ${label}` });
      setMessage("Data dihapus.");
    }
    await fetchData();
  }

  // ===== PELANGGAN =====
  async function saveCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!customerForm.name.trim()) return setMessage("Nama pelanggan wajib diisi.");
    setLoading(true);
    const payload = {
      name: customerForm.name.trim(),
      nik: customerForm.nik.trim() || null,
      phone: customerForm.phone.trim() || null,
      email: customerForm.email.trim() || null,
      address: customerForm.address.trim() || null,
      dusun: customerForm.dusun.trim() || null,
      status: customerForm.status,
      whatsapp_opt_in: customerForm.whatsapp_opt_in,
    };
    const { error } = editingCustomer
      ? await supabase.from("customers").update(payload).eq("id", editingCustomer)
      : await supabase.from("customers").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan pelanggan: ${error.message}`);
    else {
      await logAudit({
        action: editingCustomer ? "update" : "create",
        entity: "customers",
        entityId: editingCustomer,
        summary: `Pelanggan ${payload.name}`,
      });
      setMessage(editingCustomer ? "Pelanggan diperbarui." : "Pelanggan ditambahkan.");
      setCustomerForm(EMPTY_CUSTOMER);
      setEditingCustomer(null);
      await fetchData();
    }
    setLoading(false);
  }

  function editCustomer(c: Customer) {
    setEditingCustomer(c.id);
    setCustomerForm({
      name: c.name,
      nik: c.nik || "",
      phone: c.phone || "",
      email: c.email || "",
      address: c.address || "",
      dusun: c.dusun || "",
      status: c.status || "Aktif",
      whatsapp_opt_in: c.whatsapp_opt_in === true,
    });
    setMessage("");
  }

  // ===== UMKM =====
  async function saveUmkm(e: React.FormEvent) {
    e.preventDefault();
    if (!umkmForm.owner_name.trim() || !umkmForm.business_name.trim()) {
      return setMessage("Nama pemilik dan nama usaha wajib diisi.");
    }
    setLoading(true);
    try {
      const photoUrl = umkmPhoto ? await uploadMedia(umkmPhoto, "media") : undefined;
      const payload = {
        owner_name: umkmForm.owner_name.trim(),
        business_name: umkmForm.business_name.trim(),
        nik: umkmForm.nik.trim() || null,
        phone: umkmForm.phone.trim() || null,
        address: umkmForm.address.trim() || null,
        dusun: umkmForm.dusun.trim() || null,
        business_type: umkmForm.business_type.trim() || null,
        products: umkmForm.products.trim() || null,
        location: umkmForm.location.trim() || null,
        legal_status: umkmForm.legal_status,
        partnership_status: umkmForm.partnership_status,
        is_public: umkmForm.is_public,
        ...(photoUrl ? { photo_url: photoUrl } : {}),
      };
      const { error } = editingUmkm
        ? await supabase.from("umkm").update(payload).eq("id", editingUmkm)
        : await supabase.from("umkm").insert({ ...payload });
      if (error) throw error;
      await logAudit({
        action: editingUmkm ? "update" : "create",
        entity: "umkm",
        entityId: editingUmkm,
        summary: `UMKM ${payload.business_name}`,
      });
      setMessage(editingUmkm ? "Data UMKM diperbarui." : "UMKM didaftarkan.");
      setUmkmForm(EMPTY_UMKM);
      setUmkmPhoto(null);
      setEditingUmkm(null);
      await fetchData();
    } catch (err) {
      setMessage(`Gagal menyimpan UMKM: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
    } finally {
      setLoading(false);
    }
  }

  function editUmkm(u: Umkm) {
    setEditingUmkm(u.id);
    setUmkmForm({
      owner_name: u.owner_name,
      business_name: u.business_name,
      nik: u.nik || "",
      phone: u.phone || "",
      address: u.address || "",
      dusun: u.dusun || "",
      business_type: u.business_type || "",
      products: u.products || "",
      location: u.location || "",
      legal_status: u.legal_status || "Belum Terdaftar",
      partnership_status: u.partnership_status || "Belum Mitra",
      is_public: u.is_public !== false,
    });
    setUmkmPhoto(null);
    setMessage("");
  }

  // ===== STATUS LAYANAN / PENGADUAN =====
  async function updateRequest(row: ServiceRequest, patch: Partial<ServiceRequest>) {
    const { error } = await supabase.from("service_requests").update(patch).eq("id", row.id);
    if (error) return setMessage(`Gagal memperbarui permohonan: ${error.message}`);
    await logAudit({
      action: "update",
      entity: "service_requests",
      entityId: row.id,
      summary: `Permohonan ${row.service_type} → ${patch.status ?? row.status}`,
    });
    setMessage("Status permohonan diperbarui.");
    await fetchData();
  }

  async function updateComplaint(row: Complaint, patch: Partial<Complaint>) {
    const { error } = await supabase.from("complaints").update(patch).eq("id", row.id);
    if (error) return setMessage(`Gagal memperbarui pengaduan: ${error.message}`);
    await logAudit({
      action: "update",
      entity: "complaints",
      entityId: row.id,
      summary: `Pengaduan ${row.subject} → ${patch.status ?? row.status}`,
    });
    setMessage("Status pengaduan diperbarui.");
    await fetchData();
  }

  // ===== RENDER =====
  if (section === "customers") {
    return (
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {notice}
        <form onSubmit={saveCustomer} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{editingCustomer ? "Edit Pelanggan" : "Tambah Pelanggan"}</h3>
          <label className={labelClass}>Nama<input required value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>NIK<input value={customerForm.nik} onChange={(e) => setCustomerForm({ ...customerForm, nik: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Telepon<input value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Email<input type="email" value={customerForm.email} onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Alamat<input value={customerForm.address} onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Dusun<input value={customerForm.dusun} onChange={(e) => setCustomerForm({ ...customerForm, dusun: e.target.value })} className={inputClass} /></label>
          <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs font-semibold text-slate-600">
            <input type="checkbox" checked={customerForm.whatsapp_opt_in} onChange={(e) => setCustomerForm({ ...customerForm, whatsapp_opt_in: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#1565C0]" />
            Warga menyetujui menerima pengumuman resmi + agenda via WhatsApp. Bisa dicabut kapan saja.
          </label>
          <label className={labelClass}>Status
            <select value={customerForm.status} onChange={(e) => setCustomerForm({ ...customerForm, status: e.target.value })} className={inputClass}>
              <option>Aktif</option><option>Nonaktif</option>
            </select>
          </label>
          <button disabled={loading} className={primaryBtn}>{editingCustomer ? "Simpan Perubahan" : "Simpan Pelanggan"}</button>
          {editingCustomer && (
            <button type="button" onClick={() => { setEditingCustomer(null); setCustomerForm(EMPTY_CUSTOMER); }} className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">Batal Edit</button>
          )}
        </form>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Daftar Pelanggan</div>
          {customers.map((c) => (
            <div key={c.id} className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="font-bold">{c.name}</p>
                <p className="mt-1 text-xs text-slate-500">{maskNik(c.nik)} · {c.phone || "-"} · {c.dusun || "—"}</p>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => editCustomer(c)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("customers", c.id, `pelanggan ${c.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}
          {!customers.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada pelanggan.</p>}
        </div>
      </div>
    );
  }

  if (section === "service_requests") {
    return (
      <div className="space-y-4">
        {notice}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Permohonan Layanan</div>
          {requests.map((r) => (
            <div key={r.id} className="border-b px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{r.service_type}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {r.customers?.name || "Tanpa pelanggan"} ·{" "}
                    {new Date(r.submitted_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={r.status}
                    onChange={(e) => void updateRequest(r, { status: e.target.value })}
                    className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold"
                  >
                    {REQUEST_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <button onClick={() => removeRow("service_requests", r.id, "permohonan")} className="text-xs font-bold text-red-600">Hapus</button>
                </div>
              </div>
              {r.description && <p className="mt-2 text-xs text-slate-600">{r.description}</p>}
              <input
                defaultValue={r.note || ""}
                placeholder="Catatan tindak lanjut…"
                onBlur={(e) => {
                  if (e.target.value !== (r.note || "")) void updateRequest(r, { note: e.target.value });
                }}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
          ))}
          {!requests.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada permohonan layanan.</p>}
        </div>
      </div>
    );
  }

  if (section === "complaints") {
    return (
      <div className="space-y-4">
        {notice}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Pengaduan Masyarakat</div>
          {complaints.map((c) => (
            <div key={c.id} className="border-b px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{c.subject}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.customers?.name || "Umum"} · Prioritas {c.priority} ·{" "}
                    {new Date(c.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={c.status}
                    onChange={(e) => void updateComplaint(c, { status: e.target.value })}
                    className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold"
                  >
                    {COMPLAINT_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <button onClick={() => removeRow("complaints", c.id, "pengaduan")} className="text-xs font-bold text-red-600">Hapus</button>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-600">{c.message}</p>
              <input
                defaultValue={c.response || ""}
                placeholder="Tanggapan/penyelesaian…"
                onBlur={(e) => {
                  if (e.target.value !== (c.response || "")) void updateComplaint(c, { response: e.target.value });
                }}
                className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
          ))}
          {!complaints.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada pengaduan.</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      {notice}
      <form onSubmit={saveUmkm} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="font-bold">{editingUmkm ? "Edit UMKM" : "Daftarkan UMKM"}</h3>
        <label className={labelClass}>Nama Pemilik<input required value={umkmForm.owner_name} onChange={(e) => setUmkmForm({ ...umkmForm, owner_name: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Nama Usaha<input required value={umkmForm.business_name} onChange={(e) => setUmkmForm({ ...umkmForm, business_name: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>NIK<input value={umkmForm.nik} onChange={(e) => setUmkmForm({ ...umkmForm, nik: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Telepon<input value={umkmForm.phone} onChange={(e) => setUmkmForm({ ...umkmForm, phone: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Alamat Usaha<input value={umkmForm.address} onChange={(e) => setUmkmForm({ ...umkmForm, address: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Dusun<input value={umkmForm.dusun} onChange={(e) => setUmkmForm({ ...umkmForm, dusun: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Jenis Usaha<input value={umkmForm.business_type} onChange={(e) => setUmkmForm({ ...umkmForm, business_type: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Produk<input value={umkmForm.products} onChange={(e) => setUmkmForm({ ...umkmForm, products: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Koordinat / Lokasi<input value={umkmForm.location} onChange={(e) => setUmkmForm({ ...umkmForm, location: e.target.value })} className={inputClass} /></label>
        <label className={labelClass}>Status Legalitas
          <select value={umkmForm.legal_status} onChange={(e) => setUmkmForm({ ...umkmForm, legal_status: e.target.value })} className={inputClass}>
            {["Belum Terdaftar", "NIB", "Izin Usaha", "Halal", "Lainnya"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className={labelClass}>Kemitraan BUMG
          <select value={umkmForm.partnership_status} onChange={(e) => setUmkmForm({ ...umkmForm, partnership_status: e.target.value })} className={inputClass}>
            {["Belum Mitra", "Mitra", "Dalam Proses"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className={labelClass}>Foto Produk
          <input type="file" accept="image/*" onChange={(e) => setUmkmPhoto(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
        </label>
        <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
          <input type="checkbox" checked={umkmForm.is_public} onChange={(e) => setUmkmForm({ ...umkmForm, is_public: e.target.checked })} />
          Tampilkan di direktori publik
        </label>
        <button disabled={loading} className={primaryBtn}>{editingUmkm ? "Simpan Perubahan" : "Simpan UMKM"}</button>
        {editingUmkm && (
          <button type="button" onClick={() => { setEditingUmkm(null); setUmkmForm(EMPTY_UMKM); }} className="w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">Batal Edit</button>
        )}
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b px-5 py-4 font-bold">Database UMKM</div>
        {umkm.map((u) => (
          <div key={u.id} className="flex items-center justify-between border-b px-5 py-4">
            <div className="flex items-center gap-3">
              {u.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={u.photo_url} alt={u.business_name} className="h-10 w-10 rounded-lg object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-lg" aria-hidden="true">🏪</span>
              )}
              <div>
                <p className="font-bold">{u.business_name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {u.owner_name} · {u.business_type || "UMKM"} · {u.partnership_status || "Belum Mitra"}
                  {u.is_public === false ? " · 🔒 privat" : ""}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => editUmkm(u)} className="text-xs font-bold text-[#1565C0]">Edit</button>
              <button onClick={() => removeRow("umkm", u.id, `UMKM ${u.business_name}`)} className="text-xs font-bold text-red-600">Hapus</button>
            </div>
          </div>
        ))}
        {!umkm.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada UMKM terdaftar.</p>}
      </div>
    </div>
  );
}
