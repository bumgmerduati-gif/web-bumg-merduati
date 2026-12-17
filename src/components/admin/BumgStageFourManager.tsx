"use client";

/**
 * Tahap 4 — Smart Waste Management.
 *
 * Satu komponen untuk lima sub-modul:
 *   customers  : pelanggan rumah tangga (kepala keluarga, dusun, iuran)
 *   officers   : petugas pengangkut
 *   schedules  : jadwal & rute pengangkutan
 *   payments   : iuran bulanan, status, bukti bayar, generate tagihan
 *   bank       : bank sampah + sampah masuk/terpilah/penjualan
 *
 * Semua mutasi tercatat di audit log.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";
import { logAudit } from "@/lib/audit";
import { downloadTextFile, exportToExcel, exportToPdf, type ExportRow } from "@/lib/exportData";

export type StageFourSection =
  | "waste_customers"
  | "waste_officers"
  | "waste_schedules"
  | "waste_payments"
  | "waste_bank";

interface WasteCustomer {
  id: number;
  name: string;
  head_of_family?: string | null;
  nik?: string | null;
  phone?: string | null;
  address?: string | null;
  dusun?: string | null;
  household_size?: number | null;
  monthly_fee?: number | string | null;
  status?: string | null;
}

interface Officer {
  id: number;
  name: string;
  phone?: string | null;
  vehicle?: string | null;
  area?: string | null;
  is_active?: boolean | null;
}

interface Schedule {
  id: number;
  officer_id?: number | null;
  day_of_week: number;
  route: string;
  start_time?: string | null;
  end_time?: string | null;
  notes?: string | null;
  is_active?: boolean | null;
}

interface Payment {
  id: number;
  customer_id?: number | null;
  period: string;
  amount: number | string;
  status: string;
  paid_at?: string | null;
  proof_url?: string | null;
  collected_by?: number | null;
  note?: string | null;
  waste_customers?: { name: string } | null;
}

interface WasteBank {
  id: number;
  name: string;
  address?: string | null;
  manager_name?: string | null;
  phone?: string | null;
  is_active?: boolean | null;
}

interface BankRecord {
  id: number;
  bank_id: number;
  record_date: string;
  kind: "masuk" | "terpilah" | "jual";
  waste_type: string;
  weight_kg: number | string;
  price_per_kg: number | string;
  total_amount: number | string;
  buyer?: string | null;
  note?: string | null;
}

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const currentPeriod = () => new Date().toISOString().slice(0, 7);
const today = () => new Date().toISOString().slice(0, 10);

function maskNik(nik?: string | null): string {
  if (!nik) return "—";
  const clean = String(nik).replace(/\s+/g, "");
  if (clean.length <= 4) return "••••";
  return `${clean.slice(0, 4)}••••${clean.slice(-2)}`;
}

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal focus:border-[#1565C0] focus:outline-none";
const labelClass = "block text-xs font-bold text-slate-600";
const primaryBtn = "w-full rounded-xl bg-[#1565C0] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60";
const secondaryBtn = "w-full rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600";

const EMPTY_CUSTOMER = {
  name: "",
  head_of_family: "",
  nik: "",
  phone: "",
  address: "",
  dusun: "",
  household_size: "1",
  monthly_fee: "0",
  status: "Aktif",
};
const EMPTY_OFFICER = { name: "", phone: "", vehicle: "", area: "", is_active: true };
const EMPTY_SCHEDULE = {
  officer_id: "",
  day_of_week: "1",
  route: "",
  start_time: "",
  end_time: "",
  notes: "",
  is_active: true,
};
const EMPTY_PAYMENT = {
  customer_id: "",
  period: currentPeriod(),
  amount: "0",
  status: "Belum Lunas",
  paid_at: "",
  collected_by: "",
  note: "",
};
const EMPTY_BANK = { name: "", address: "", manager_name: "", phone: "", is_active: true };
const EMPTY_RECORD = {
  bank_id: "",
  record_date: today(),
  kind: "masuk" as "masuk" | "terpilah" | "jual",
  waste_type: "Campuran",
  weight_kg: "",
  price_per_kg: "0",
  buyer: "",
  note: "",
};

export default function BumgStageFourManager({ section }: { section: StageFourSection }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [customers, setCustomers] = useState<WasteCustomer[]>([]);
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [banks, setBanks] = useState<WasteBank[]>([]);
  const [records, setRecords] = useState<BankRecord[]>([]);

  const [customerForm, setCustomerForm] = useState(EMPTY_CUSTOMER);
  const [editingCustomer, setEditingCustomer] = useState<number | null>(null);
  const [officerForm, setOfficerForm] = useState(EMPTY_OFFICER);
  const [editingOfficer, setEditingOfficer] = useState<number | null>(null);
  const [scheduleForm, setScheduleForm] = useState(EMPTY_SCHEDULE);
  const [editingSchedule, setEditingSchedule] = useState<number | null>(null);
  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT);
  const [editingPayment, setEditingPayment] = useState<number | null>(null);
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [periodFilter, setPeriodFilter] = useState(currentPeriod());
  const [bankForm, setBankForm] = useState(EMPTY_BANK);
  const [editingBank, setEditingBank] = useState<number | null>(null);
  const [recordForm, setRecordForm] = useState(EMPTY_RECORD);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [c, o, s, p, b, r] = await Promise.all([
      supabase.from("waste_customers").select("*").order("name"),
      supabase.from("waste_officers").select("*").order("name"),
      supabase.from("waste_schedules").select("*").order("day_of_week"),
      supabase.from("waste_transactions").select("*, waste_customers(name)").order("period", { ascending: false }).limit(400),
      supabase.from("waste_bank").select("*").order("name"),
      supabase.from("waste_bank_records").select("*").order("record_date", { ascending: false }).limit(400),
    ]);
    if (c.data) setCustomers(c.data as WasteCustomer[]);
    if (o.data) setOfficers(o.data as Officer[]);
    if (s.data) setSchedules(s.data as Schedule[]);
    if (p.data) setPayments(p.data as Payment[]);
    if (b.data) setBanks(b.data as WasteBank[]);
    if (r.data) setRecords(r.data as BankRecord[]);
    const firstError = c.error || o.error || s.error || p.error || b.error || r.error;
    if (firstError) setMessage(`Gagal memuat data: ${firstError.message}`);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData, section]);

  const notice = message ? (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</div>
  ) : null;

  async function removeRow(table: string, id: number, label: string) {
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
      head_of_family: customerForm.head_of_family.trim() || null,
      nik: customerForm.nik.trim() || null,
      phone: customerForm.phone.trim() || null,
      address: customerForm.address.trim() || null,
      dusun: customerForm.dusun.trim() || null,
      household_size: Number(customerForm.household_size || 1),
      monthly_fee: Number(customerForm.monthly_fee || 0),
      status: customerForm.status,
    };
    const { error } = editingCustomer
      ? await supabase.from("waste_customers").update(payload).eq("id", editingCustomer)
      : await supabase.from("waste_customers").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan pelanggan: ${error.message}`);
    else {
      await logAudit({
        action: editingCustomer ? "update" : "create",
        entity: "waste_customers",
        entityId: editingCustomer,
        summary: `Pelanggan sampah ${payload.name}`,
      });
      setMessage(editingCustomer ? "Pelanggan diperbarui." : "Pelanggan ditambahkan.");
      setCustomerForm(EMPTY_CUSTOMER);
      setEditingCustomer(null);
      await fetchData();
    }
    setLoading(false);
  }

  function editCustomer(c: WasteCustomer) {
    setEditingCustomer(c.id);
    setCustomerForm({
      name: c.name,
      head_of_family: c.head_of_family || "",
      nik: c.nik || "",
      phone: c.phone || "",
      address: c.address || "",
      dusun: c.dusun || "",
      household_size: String(c.household_size ?? 1),
      monthly_fee: String(c.monthly_fee ?? 0),
      status: c.status || "Aktif",
    });
    setMessage("");
  }

  // ===== PETUGAS =====
  async function saveOfficer(e: React.FormEvent) {
    e.preventDefault();
    if (!officerForm.name.trim()) return setMessage("Nama petugas wajib diisi.");
    setLoading(true);
    const payload = {
      name: officerForm.name.trim(),
      phone: officerForm.phone.trim() || null,
      vehicle: officerForm.vehicle.trim() || null,
      area: officerForm.area.trim() || null,
      is_active: officerForm.is_active,
    };
    const { error } = editingOfficer
      ? await supabase.from("waste_officers").update(payload).eq("id", editingOfficer)
      : await supabase.from("waste_officers").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan petugas: ${error.message}`);
    else {
      await logAudit({ action: editingOfficer ? "update" : "create", entity: "waste_officers", summary: `Petugas ${payload.name}` });
      setMessage(editingOfficer ? "Petugas diperbarui." : "Petugas ditambahkan.");
      setOfficerForm(EMPTY_OFFICER);
      setEditingOfficer(null);
      await fetchData();
    }
    setLoading(false);
  }

  function editOfficer(o: Officer) {
    setEditingOfficer(o.id);
    setOfficerForm({
      name: o.name,
      phone: o.phone || "",
      vehicle: o.vehicle || "",
      area: o.area || "",
      is_active: o.is_active !== false,
    });
    setMessage("");
  }

  // ===== JADWAL =====
  async function saveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!scheduleForm.route.trim()) return setMessage("Rute pengangkutan wajib diisi.");
    setLoading(true);
    const payload = {
      officer_id: scheduleForm.officer_id ? Number(scheduleForm.officer_id) : null,
      day_of_week: Number(scheduleForm.day_of_week),
      route: scheduleForm.route.trim(),
      start_time: scheduleForm.start_time || null,
      end_time: scheduleForm.end_time || null,
      notes: scheduleForm.notes.trim() || null,
      is_active: scheduleForm.is_active,
    };
    const { error } = editingSchedule
      ? await supabase.from("waste_schedules").update(payload).eq("id", editingSchedule)
      : await supabase.from("waste_schedules").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan jadwal: ${error.message}`);
    else {
      await logAudit({ action: editingSchedule ? "update" : "create", entity: "waste_schedules", summary: `Jadwal ${DAYS[payload.day_of_week - 1]} — ${payload.route}` });
      setMessage(editingSchedule ? "Jadwal diperbarui." : "Jadwal ditambahkan.");
      setScheduleForm(EMPTY_SCHEDULE);
      setEditingSchedule(null);
      await fetchData();
    }
    setLoading(false);
  }

  function editSchedule(s: Schedule) {
    setEditingSchedule(s.id);
    setScheduleForm({
      officer_id: s.officer_id ? String(s.officer_id) : "",
      day_of_week: String(s.day_of_week),
      route: s.route,
      start_time: (s.start_time || "").slice(0, 5),
      end_time: (s.end_time || "").slice(0, 5),
      notes: s.notes || "",
      is_active: s.is_active !== false,
    });
    setMessage("");
  }

  // ===== IURAN =====
  async function savePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentForm.customer_id) return setMessage("Pilih pelanggan.");
    if (!/^\d{4}-\d{2}$/.test(paymentForm.period)) return setMessage("Periode harus format YYYY-MM.");
    setLoading(true);
    try {
      const proofUrl = paymentProof ? await uploadMedia(paymentProof, "media") : undefined;
      const payload = {
        customer_id: Number(paymentForm.customer_id),
        period: paymentForm.period,
        amount: Number(paymentForm.amount || 0),
        status: paymentForm.status,
        paid_at:
          paymentForm.status === "Lunas"
            ? paymentForm.paid_at || new Date().toISOString()
            : null,
        collected_by: paymentForm.collected_by ? Number(paymentForm.collected_by) : null,
        note: paymentForm.note.trim() || null,
        ...(proofUrl ? { proof_url: proofUrl } : {}),
      };
      const { error } = editingPayment
        ? await supabase.from("waste_transactions").update(payload).eq("id", editingPayment)
        : await supabase.from("waste_transactions").insert({ ...payload });
      if (error) throw error;
      await logAudit({
        action: editingPayment ? "update" : "create",
        entity: "waste_transactions",
        entityId: editingPayment,
        summary: `Iuran sampah ${payload.period} — ${payload.status}`,
      });
      setMessage(editingPayment ? "Iuran diperbarui." : "Iuran dicatat.");
      setPaymentForm({ ...EMPTY_PAYMENT, period: currentPeriod() });
      setPaymentProof(null);
      setEditingPayment(null);
      await fetchData();
    } catch (err) {
      setMessage(`Gagal menyimpan iuran: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
    } finally {
      setLoading(false);
    }
  }

  function editPayment(p: Payment) {
    setEditingPayment(p.id);
    setPaymentForm({
      customer_id: p.customer_id ? String(p.customer_id) : "",
      period: p.period,
      amount: String(p.amount ?? 0),
      status: p.status,
      paid_at: p.paid_at ? p.paid_at.slice(0, 10) : "",
      collected_by: p.collected_by ? String(p.collected_by) : "",
      note: p.note || "",
    });
    setPaymentProof(null);
    setMessage("");
  }

  async function generateBills() {
    const active = customers.filter((c) => c.status !== "Nonaktif");
    if (!active.length) return setMessage("Belum ada pelanggan aktif.");
    const existing = new Set(
      payments.filter((p) => p.period === periodFilter).map((p) => String(p.customer_id))
    );
    const missing = active.filter((c) => !existing.has(String(c.id)));
    if (!missing.length) return setMessage(`Semua pelanggan aktif sudah punya tagihan periode ${periodFilter}.`);
    setLoading(true);
    const rows = missing.map((c) => ({
      customer_id: c.id,
      period: periodFilter,
      amount: Number(c.monthly_fee || 0),
      status: "Belum Lunas",
    }));
    const { error } = await supabase.from("waste_transactions").insert(rows);
    if (error) setMessage(`Gagal membuat tagihan: ${error.message}`);
    else {
      await logAudit({ action: "create", entity: "waste_transactions", summary: `Generate ${rows.length} tagihan periode ${periodFilter}` });
      setMessage(`${rows.length} tagihan periode ${periodFilter} dibuat.`);
      await fetchData();
    }
    setLoading(false);
  }

  function paymentExportRows(): ExportRow[] {
    return payments
      .filter((p) => !periodFilter || p.period === periodFilter)
      .map((p) => ({
        Periode: p.period,
        Pelanggan: p.waste_customers?.name || customers.find((c) => c.id === p.customer_id)?.name || "-",
        Dusun: customers.find((c) => c.id === p.customer_id)?.dusun || "-",
        Jumlah: Number(p.amount || 0),
        Status: p.status,
        "Tanggal Bayar": p.paid_at ? p.paid_at.slice(0, 10) : "-",
        Catatan: p.note || "",
      }));
  }

  function exportPayments() {
    const rows = paymentExportRows();
    const headers = ["Periode", "Pelanggan", "Dusun", "Jumlah", "Status", "Tanggal Bayar", "Catatan"];
    const lines = [headers.join(";")];
    for (const row of rows) {
      lines.push(headers.map((h) => String(row[h] ?? "").replace(/;/g, ",")).join(";"));
    }
    downloadTextFile(lines.join("\r\n"), `iuran-sampah-${periodFilter}.csv`, "text/csv;charset=utf-8");
    void logAudit({ action: "export", entity: "waste_transactions", summary: `Ekspor CSV iuran ${periodFilter}` });
  }

  async function exportPaymentsExcel() {
    try {
      await exportToExcel(paymentExportRows(), `iuran-sampah-${periodFilter}`, "Iuran Sampah");
      void logAudit({ action: "export", entity: "waste_transactions", summary: `Ekspor Excel iuran ${periodFilter}` });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor Excel.");
    }
  }

  async function exportPaymentsPdf() {
    try {
      const rows = paymentExportRows();
      const lunas = rows.filter((r) => String(r.Status) === "Lunas").reduce((a, r) => a + Number(r.Jumlah || 0), 0);
      const outstanding = rows.filter((r) => String(r.Status) !== "Lunas").reduce((a, r) => a + Number(r.Jumlah || 0), 0);
      await exportToPdf({
        title: "Laporan Iuran Sampah",
        subtitle: `BUMG Taman Siswa Merduati · Periode ${periodFilter} · Terbayar ${rupiah(lunas)} · Tunggakan ${rupiah(outstanding)}`,
        columns: ["Periode", "Pelanggan", "Dusun", "Jumlah", "Status", "Tanggal Bayar"],
        rows: rows.map((r) => [
          String(r.Periode),
          String(r.Pelanggan),
          String(r.Dusun),
          rupiah(Number(r.Jumlah)),
          String(r.Status),
          String(r["Tanggal Bayar"]),
        ]),
        filename: `iuran-sampah-${periodFilter}`,
      });
      void logAudit({ action: "export", entity: "waste_transactions", summary: `Ekspor PDF iuran ${periodFilter}` });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor PDF.");
    }
  }

  // ===== BANK SAMPAH =====
  async function saveBank(e: React.FormEvent) {
    e.preventDefault();
    if (!bankForm.name.trim()) return setMessage("Nama bank sampah wajib diisi.");
    setLoading(true);
    const payload = {
      name: bankForm.name.trim(),
      address: bankForm.address.trim() || null,
      manager_name: bankForm.manager_name.trim() || null,
      phone: bankForm.phone.trim() || null,
      is_active: bankForm.is_active,
    };
    const { error } = editingBank
      ? await supabase.from("waste_bank").update(payload).eq("id", editingBank)
      : await supabase.from("waste_bank").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan bank sampah: ${error.message}`);
    else {
      await logAudit({ action: editingBank ? "update" : "create", entity: "waste_bank", summary: `Bank sampah ${payload.name}` });
      setMessage(editingBank ? "Bank sampah diperbarui." : "Bank sampah ditambahkan.");
      setBankForm(EMPTY_BANK);
      setEditingBank(null);
      await fetchData();
    }
    setLoading(false);
  }

  function editBank(b: WasteBank) {
    setEditingBank(b.id);
    setBankForm({
      name: b.name,
      address: b.address || "",
      manager_name: b.manager_name || "",
      phone: b.phone || "",
      is_active: b.is_active !== false,
    });
    setMessage("");
  }

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!recordForm.bank_id) return setMessage("Pilih bank sampah.");
    const weight = Number(recordForm.weight_kg || 0);
    const price = Number(recordForm.price_per_kg || 0);
    if (weight <= 0) return setMessage("Berat sampah harus lebih dari nol.");
    setLoading(true);
    const payload = {
      bank_id: Number(recordForm.bank_id),
      record_date: recordForm.record_date,
      kind: recordForm.kind,
      waste_type: recordForm.waste_type.trim() || "Campuran",
      weight_kg: weight,
      price_per_kg: recordForm.kind === "jual" ? price : 0,
      total_amount: recordForm.kind === "jual" ? weight * price : 0,
      buyer: recordForm.buyer.trim() || null,
      note: recordForm.note.trim() || null,
    };
    const { error } = await supabase.from("waste_bank_records").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan catatan sampah: ${error.message}`);
    else {
      await logAudit({ action: "create", entity: "waste_bank_records", summary: `Sampah ${payload.kind} ${weight} kg` });
      setMessage("Catatan sampah disimpan.");
      setRecordForm({ ...EMPTY_RECORD, bank_id: recordForm.bank_id });
      await fetchData();
    }
    setLoading(false);
  }

  const bankSummary = useMemo(() => {
    let masuk = 0;
    let terpilah = 0;
    let pendapatan = 0;
    for (const r of records) {
      const kg = Number(r.weight_kg || 0);
      if (r.kind === "masuk") masuk += kg;
      else if (r.kind === "terpilah") terpilah += kg;
      else if (r.kind === "jual") pendapatan += Number(r.total_amount || 0);
    }
    return { masuk, terpilah, pendapatan };
  }, [records]);

  const paymentSummary = useMemo(() => {
    const rows = payments.filter((p) => p.period === periodFilter);
    let lunas = 0;
    let outstanding = 0;
    for (const p of rows) {
      if (p.status === "Lunas") lunas += Number(p.amount || 0);
      else outstanding += Number(p.amount || 0);
    }
    return { lunas, outstanding, count: rows.length };
  }, [payments, periodFilter]);

  // ===== RENDER =====
  if (section === "waste_customers") {
    return (
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {notice}
        <form onSubmit={saveCustomer} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{editingCustomer ? "Edit Pelanggan" : "Tambah Pelanggan Sampah"}</h3>
          <label className={labelClass}>Nama<input required value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Kepala Keluarga<input value={customerForm.head_of_family} onChange={(e) => setCustomerForm({ ...customerForm, head_of_family: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>NIK<input value={customerForm.nik} onChange={(e) => setCustomerForm({ ...customerForm, nik: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Telepon<input value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Alamat<input value={customerForm.address} onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Dusun<input value={customerForm.dusun} onChange={(e) => setCustomerForm({ ...customerForm, dusun: e.target.value })} className={inputClass} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className={labelClass}>Jml Anggota<input type="number" min="0" value={customerForm.household_size} onChange={(e) => setCustomerForm({ ...customerForm, household_size: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Iuran/bulan<input type="number" min="0" value={customerForm.monthly_fee} onChange={(e) => setCustomerForm({ ...customerForm, monthly_fee: e.target.value })} className={inputClass} /></label>
          </div>
          <label className={labelClass}>Status
            <select value={customerForm.status} onChange={(e) => setCustomerForm({ ...customerForm, status: e.target.value })} className={inputClass}>
              <option>Aktif</option><option>Nonaktif</option>
            </select>
          </label>
          <button disabled={loading} className={primaryBtn}>{editingCustomer ? "Simpan Perubahan" : "Simpan Pelanggan"}</button>
          {editingCustomer && <button type="button" onClick={() => { setEditingCustomer(null); setCustomerForm(EMPTY_CUSTOMER); }} className={secondaryBtn}>Batal Edit</button>}
        </form>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Pelanggan Sampah ({customers.length})</div>
          {customers.map((c) => (
            <div key={c.id} className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="font-bold">{c.name}</p>
                <p className="text-xs text-slate-500">
                  KK {c.head_of_family || "—"} · {maskNik(c.nik)} · Dusun {c.dusun || "—"} · {rupiah(Number(c.monthly_fee || 0))}/bln · {c.status || "Aktif"}
                </p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => editCustomer(c)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("waste_customers", c.id, `pelanggan ${c.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}
          {!customers.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada pelanggan sampah.</p>}
        </div>
      </div>
    );
  }

  if (section === "waste_officers") {
    return (
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {notice}
        <form onSubmit={saveOfficer} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{editingOfficer ? "Edit Petugas" : "Tambah Petugas"}</h3>
          <label className={labelClass}>Nama<input required value={officerForm.name} onChange={(e) => setOfficerForm({ ...officerForm, name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Telepon<input value={officerForm.phone} onChange={(e) => setOfficerForm({ ...officerForm, phone: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Kendaraan<input value={officerForm.vehicle} onChange={(e) => setOfficerForm({ ...officerForm, vehicle: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Wilayah/Area<input value={officerForm.area} onChange={(e) => setOfficerForm({ ...officerForm, area: e.target.value })} className={inputClass} /></label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={officerForm.is_active} onChange={(e) => setOfficerForm({ ...officerForm, is_active: e.target.checked })} /> Aktif
          </label>
          <button disabled={loading} className={primaryBtn}>{editingOfficer ? "Simpan Perubahan" : "Simpan Petugas"}</button>
          {editingOfficer && <button type="button" onClick={() => { setEditingOfficer(null); setOfficerForm(EMPTY_OFFICER); }} className={secondaryBtn}>Batal Edit</button>}
        </form>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Petugas Pengangkut</div>
          {officers.map((o) => (
            <div key={o.id} className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="font-bold">{o.name}</p>
                <p className="text-xs text-slate-500">{o.vehicle || "—"} · {o.area || "Semua area"} · {o.phone || "-"} · {o.is_active === false ? "Nonaktif" : "Aktif"}</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => editOfficer(o)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("waste_officers", o.id, `petugas ${o.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}
          {!officers.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada petugas.</p>}
        </div>
      </div>
    );
  }

  if (section === "waste_schedules") {
    return (
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {notice}
        <form onSubmit={saveSchedule} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{editingSchedule ? "Edit Jadwal" : "Tambah Jadwal"}</h3>
          <label className={labelClass}>Petugas
            <select value={scheduleForm.officer_id} onChange={(e) => setScheduleForm({ ...scheduleForm, officer_id: e.target.value })} className={inputClass}>
              <option value="">— pilih petugas —</option>
              {officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <label className={labelClass}>Hari
            <select value={scheduleForm.day_of_week} onChange={(e) => setScheduleForm({ ...scheduleForm, day_of_week: e.target.value })} className={inputClass}>
              {DAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
            </select>
          </label>
          <label className={labelClass}>Rute<input required value={scheduleForm.route} onChange={(e) => setScheduleForm({ ...scheduleForm, route: e.target.value })} className={inputClass} /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className={labelClass}>Mulai<input type="time" value={scheduleForm.start_time} onChange={(e) => setScheduleForm({ ...scheduleForm, start_time: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Selesai<input type="time" value={scheduleForm.end_time} onChange={(e) => setScheduleForm({ ...scheduleForm, end_time: e.target.value })} className={inputClass} /></label>
          </div>
          <label className={labelClass}>Catatan<input value={scheduleForm.notes} onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })} className={inputClass} /></label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={scheduleForm.is_active} onChange={(e) => setScheduleForm({ ...scheduleForm, is_active: e.target.checked })} /> Aktif
          </label>
          <button disabled={loading} className={primaryBtn}>{editingSchedule ? "Simpan Perubahan" : "Simpan Jadwal"}</button>
          {editingSchedule && <button type="button" onClick={() => { setEditingSchedule(null); setScheduleForm(EMPTY_SCHEDULE); }} className={secondaryBtn}>Batal Edit</button>}
        </form>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Jadwal &amp; Rute Pengangkutan</div>
          {[...schedules].sort((a, b) => a.day_of_week - b.day_of_week).map((s) => (
            <div key={s.id} className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="font-bold">{DAYS[s.day_of_week - 1]} · {s.route}</p>
                <p className="text-xs text-slate-500">
                  {officers.find((o) => o.id === s.officer_id)?.name || "Tanpa petugas"} ·{" "}
                  {s.start_time ? s.start_time.slice(0, 5) : "—"}–{s.end_time ? s.end_time.slice(0, 5) : "—"} · {s.is_active === false ? "Nonaktif" : "Aktif"}
                </p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => editSchedule(s)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("waste_schedules", s.id, "jadwal")} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}
          {!schedules.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada jadwal.</p>}
        </div>
      </div>
    );
  }

  if (section === "waste_payments") {
    return (
      <div className="space-y-4">
        {notice}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <label className={labelClass}>Periode
              <input type="month" value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className={inputClass} />
            </label>
            <p className="mt-2 text-[11px] text-slate-500">{paymentSummary.count} tagihan</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-700">Terbayar</p><p className="mt-1 text-xl font-black text-emerald-800">{rupiah(paymentSummary.lunas)}</p></div>
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4"><p className="text-xs font-bold text-red-700">Tunggakan</p><p className="mt-1 text-xl font-black text-red-800">{rupiah(paymentSummary.outstanding)}</p></div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={generateBills} disabled={loading} className="rounded-xl bg-[#1565C0] px-4 py-2 text-xs font-bold text-white disabled:opacity-60">Generate Tagihan {periodFilter}</button>
          <button type="button" onClick={exportPayments} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#1565C0]">CSV</button>
          <button type="button" onClick={exportPaymentsExcel} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#1565C0]">Excel</button>
          <button type="button" onClick={exportPaymentsPdf} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#1565C0]">PDF</button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={savePayment} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold">{editingPayment ? "Edit Iuran" : "Catat Iuran"}</h3>
            <label className={labelClass}>Pelanggan
              <select required value={paymentForm.customer_id} onChange={(e) => setPaymentForm({ ...paymentForm, customer_id: e.target.value })} className={inputClass}>
                <option value="">— pilih pelanggan —</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.dusun || "-"}</option>)}
              </select>
            </label>
            <label className={labelClass}>Periode<input type="month" required value={paymentForm.period} onChange={(e) => setPaymentForm({ ...paymentForm, period: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Jumlah<input type="number" min="0" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Status
              <select value={paymentForm.status} onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value })} className={inputClass}>
                <option>Belum Lunas</option><option>Lunas</option>
              </select>
            </label>
            {paymentForm.status === "Lunas" && (
              <label className={labelClass}>Tanggal Bayar<input type="date" value={paymentForm.paid_at} onChange={(e) => setPaymentForm({ ...paymentForm, paid_at: e.target.value })} className={inputClass} /></label>
            )}
            <label className={labelClass}>Ditagih Oleh
              <select value={paymentForm.collected_by} onChange={(e) => setPaymentForm({ ...paymentForm, collected_by: e.target.value })} className={inputClass}>
                <option value="">—</option>
                {officers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </label>
            <label className={labelClass}>Bukti Bayar
              <input type="file" accept="image/*,application/pdf" onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
            </label>
            <label className={labelClass}>Catatan<input value={paymentForm.note} onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })} className={inputClass} /></label>
            <button disabled={loading} className={primaryBtn}>{editingPayment ? "Simpan Perubahan" : "Simpan Iuran"}</button>
            {editingPayment && <button type="button" onClick={() => { setEditingPayment(null); setPaymentForm({ ...EMPTY_PAYMENT, period: currentPeriod() }); }} className={secondaryBtn}>Batal Edit</button>}
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b px-5 py-4 font-bold">Iuran Periode {periodFilter}</div>
            {payments.filter((p) => p.period === periodFilter).map((p) => (
              <div key={p.id} className="flex items-center justify-between border-b px-5 py-4">
                <div>
                  <p className="font-bold">{p.waste_customers?.name || customers.find((c) => c.id === p.customer_id)?.name || "Pelanggan"}</p>
                  <p className="text-xs text-slate-500">
                    {rupiah(Number(p.amount || 0))} ·{" "}
                    <span className={p.status === "Lunas" ? "font-bold text-emerald-700" : "font-bold text-red-600"}>{p.status}</span>
                    {p.paid_at ? ` · ${p.paid_at.slice(0, 10)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {p.proof_url && <a href={p.proof_url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#1565C0]">Bukti</a>}
                  <button onClick={() => editPayment(p)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                  <button onClick={() => removeRow("waste_transactions", p.id, "iuran")} className="text-xs font-bold text-red-600">Hapus</button>
                </div>
              </div>
            ))}
            {!payments.some((p) => p.period === periodFilter) && (
              <p className="p-8 text-center text-sm text-slate-500">Belum ada tagihan periode ini. Gunakan tombol Generate Tagihan.</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // waste_bank
  return (
    <div className="space-y-4">
      {notice}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold text-slate-500">Sampah Masuk</p><p className="mt-1 text-xl font-black text-[#1565C0]">{bankSummary.masuk.toLocaleString("id-ID")} kg</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold text-slate-500">Sampah Terpilah</p><p className="mt-1 text-xl font-black text-[#1565C0]">{bankSummary.terpilah.toLocaleString("id-ID")} kg</p></div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs font-bold text-emerald-700">Pendapatan Penjualan</p><p className="mt-1 text-xl font-black text-emerald-800">{rupiah(bankSummary.pendapatan)}</p></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={saveBank} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">{editingBank ? "Edit Bank Sampah" : "Tambah Bank Sampah"}</h3>
          <label className={labelClass}>Nama<input required value={bankForm.name} onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Alamat<input value={bankForm.address} onChange={(e) => setBankForm({ ...bankForm, address: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Pengelola<input value={bankForm.manager_name} onChange={(e) => setBankForm({ ...bankForm, manager_name: e.target.value })} className={inputClass} /></label>
          <label className={labelClass}>Telepon<input value={bankForm.phone} onChange={(e) => setBankForm({ ...bankForm, phone: e.target.value })} className={inputClass} /></label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input type="checkbox" checked={bankForm.is_active} onChange={(e) => setBankForm({ ...bankForm, is_active: e.target.checked })} /> Aktif
          </label>
          <button disabled={loading} className={primaryBtn}>{editingBank ? "Simpan Perubahan" : "Simpan Bank Sampah"}</button>
          {editingBank && <button type="button" onClick={() => { setEditingBank(null); setBankForm(EMPTY_BANK); }} className={secondaryBtn}>Batal Edit</button>}
        </form>

        <form onSubmit={saveRecord} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="font-bold">Catat Sampah</h3>
          <label className={labelClass}>Bank Sampah
            <select required value={recordForm.bank_id} onChange={(e) => setRecordForm({ ...recordForm, bank_id: e.target.value })} className={inputClass}>
              <option value="">— pilih bank sampah —</option>
              {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className={labelClass}>Tanggal<input type="date" value={recordForm.record_date} onChange={(e) => setRecordForm({ ...recordForm, record_date: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Jenis
              <select value={recordForm.kind} onChange={(e) => setRecordForm({ ...recordForm, kind: e.target.value as "masuk" | "terpilah" | "jual" })} className={inputClass}>
                <option value="masuk">Sampah Masuk</option>
                <option value="terpilah">Terpilah</option>
                <option value="jual">Penjualan</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className={labelClass}>Jenis Sampah<input value={recordForm.waste_type} onChange={(e) => setRecordForm({ ...recordForm, waste_type: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Berat (kg)<input type="number" min="0" step="0.1" value={recordForm.weight_kg} onChange={(e) => setRecordForm({ ...recordForm, weight_kg: e.target.value })} className={inputClass} /></label>
          </div>
          {recordForm.kind === "jual" && (
            <div className="grid grid-cols-2 gap-2">
              <label className={labelClass}>Harga/kg<input type="number" min="0" value={recordForm.price_per_kg} onChange={(e) => setRecordForm({ ...recordForm, price_per_kg: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Pembeli<input value={recordForm.buyer} onChange={(e) => setRecordForm({ ...recordForm, buyer: e.target.value })} className={inputClass} /></label>
            </div>
          )}
          <label className={labelClass}>Catatan<input value={recordForm.note} onChange={(e) => setRecordForm({ ...recordForm, note: e.target.value })} className={inputClass} /></label>
          <button disabled={loading} className={primaryBtn}>Simpan Catatan</button>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Daftar Bank Sampah</div>
          {banks.map((b) => (
            <div key={b.id} className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="font-bold">{b.name}</p>
                <p className="text-xs text-slate-500">{b.manager_name || "—"} · {b.phone || "-"} · {b.is_active === false ? "Nonaktif" : "Aktif"}</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => editBank(b)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                <button onClick={() => removeRow("waste_bank", b.id, `bank sampah ${b.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
              </div>
            </div>
          ))}
          {!banks.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada bank sampah.</p>}
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b px-5 py-4 font-bold">Riwayat Sampah</div>
          {records.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b px-5 py-3">
              <div>
                <p className="text-sm font-bold">{r.waste_type} · {Number(r.weight_kg).toLocaleString("id-ID")} kg</p>
                <p className="text-xs text-slate-500">
                  {r.record_date} · {r.kind} · {banks.find((b) => b.id === r.bank_id)?.name || "-"}
                  {r.kind === "jual" ? ` · ${rupiah(Number(r.total_amount || 0))}` : ""}
                </p>
              </div>
              <button onClick={() => removeRow("waste_bank_records", r.id, "catatan sampah")} className="text-xs font-bold text-red-600">Hapus</button>
            </div>
          ))}
          {!records.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada catatan sampah.</p>}
        </div>
      </div>
    </div>
  );
}
