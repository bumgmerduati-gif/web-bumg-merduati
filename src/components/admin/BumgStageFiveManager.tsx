"use client";

/**
 * Tahap 5 — Dana & Sumbangan + Monitoring & Evaluasi.
 *
 * section = "bumg_donations"
 *   - donors            : registrasi donatur + kesediaan iuran bulanan
 *   - donation_payments : setoran per periode, status, bukti, tunggakan
 *   - donation_allocations : laporan penggunaan dana
 *
 * section = "bumg_performance"
 *   - performance_indicators   : indikator + target
 *   - performance_realizations : realisasi per periode
 *   - performance_evaluations  : evaluasi tahunan
 *
 * Semua mutasi tercatat di audit log. Ekspor CSV/Excel/PDF memakai data nyata.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";
import { logAudit } from "@/lib/audit";
import { downloadTextFile, exportToExcel, exportToPdf, type ExportRow } from "@/lib/exportData";

export type StageFiveSection = "bumg_donations" | "bumg_performance";

interface Donor {
  id: number;
  name: string;
  nik?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  dusun?: string | null;
  donor_type?: string | null;
  monthly_commitment?: number | string | null;
  pledge_date?: string | null;
  status?: string | null;
  notes?: string | null;
}

interface DonationPayment {
  id: number;
  donor_id?: number | null;
  period: string;
  amount: number | string;
  method?: string | null;
  status: string;
  paid_at?: string | null;
  proof_url?: string | null;
  received_by?: string | null;
  note?: string | null;
}

interface DonationAllocation {
  id: number;
  donation_payment_id?: number | null;
  allocation_date: string;
  program: string;
  amount: number | string;
  description?: string | null;
  proof_url?: string | null;
}

interface Indicator {
  id: number;
  name: string;
  category: string;
  unit: string;
  target: number | string;
  period_type: string;
  year: number;
  weight: number | string;
  description?: string | null;
  is_active?: boolean | null;
}

interface Realization {
  id: number;
  indicator_id: number;
  period: string;
  value: number | string;
  note?: string | null;
}

interface Evaluation {
  id: number;
  year: number;
  title: string;
  score?: number | string | null;
  summary?: string | null;
  status: string;
  evaluated_by?: string | null;
}

const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const currentPeriod = () => new Date().toISOString().slice(0, 7);
const currentYear = () => new Date().getFullYear();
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
const toolbarBtn = "rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#1565C0] disabled:opacity-60";

const EMPTY_DONOR = {
  name: "",
  nik: "",
  phone: "",
  email: "",
  address: "",
  dusun: "",
  donor_type: "Individu",
  monthly_commitment: "0",
  pledge_date: today(),
  status: "Aktif",
  notes: "",
};
const EMPTY_PAYMENT = {
  donor_id: "",
  period: currentPeriod(),
  amount: "0",
  method: "Transfer",
  status: "Belum Dibayar",
  paid_at: "",
  received_by: "",
  note: "",
};
const EMPTY_ALLOCATION = {
  donation_payment_id: "",
  allocation_date: today(),
  program: "",
  amount: "0",
  description: "",
};
const EMPTY_INDICATOR = {
  name: "",
  category: "Keuangan",
  unit: "%",
  target: "0",
  period_type: "Tahunan",
  year: String(currentYear()),
  weight: "1",
  description: "",
  is_active: true,
};
const EMPTY_REALIZATION = { period: "", value: "", note: "" };
const EMPTY_EVALUATION = {
  year: String(currentYear()),
  title: "Evaluasi Tahunan",
  score: "",
  summary: "",
  status: "Draft",
  evaluated_by: "",
};

const DONOR_TYPES = ["Individu", "Keluarga", "Lembaga", "Dunia Usaha"];
const METHODS = ["Transfer", "Tunai", "QRIS"];
const CATEGORIES = ["Keuangan", "Operasional", "Layanan", "Sosial", "Lingkungan"];

export default function BumgStageFiveManager({ section }: { section: StageFiveSection }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<string>(section === "bumg_donations" ? "donatur" : "indikator");

  // Donasi
  const [donors, setDonors] = useState<Donor[]>([]);
  const [payments, setPayments] = useState<DonationPayment[]>([]);
  const [allocations, setAllocations] = useState<DonationAllocation[]>([]);
  const [donorForm, setDonorForm] = useState(EMPTY_DONOR);
  const [editingDonor, setEditingDonor] = useState<number | null>(null);
  const [paymentForm, setPaymentForm] = useState(EMPTY_PAYMENT);
  const [editingPayment, setEditingPayment] = useState<number | null>(null);
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [allocationForm, setAllocationForm] = useState(EMPTY_ALLOCATION);
  const [editingAllocation, setEditingAllocation] = useState<number | null>(null);
  const [periodFilter, setPeriodFilter] = useState(currentPeriod());

  // M&E
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [realizations, setRealizations] = useState<Realization[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [indicatorForm, setIndicatorForm] = useState(EMPTY_INDICATOR);
  const [editingIndicator, setEditingIndicator] = useState<number | null>(null);
  const [realizationForm, setRealizationForm] = useState(EMPTY_REALIZATION);
  const [realizationIndicator, setRealizationIndicator] = useState<number | null>(null);
  const [editingRealizationId, setEditingRealizationId] = useState<number | null>(null);
  const [evaluationForm, setEvaluationForm] = useState(EMPTY_EVALUATION);
  const [editingEvaluation, setEditingEvaluation] = useState<number | null>(null);
  const [yearFilter, setYearFilter] = useState(String(currentYear()));

  useEffect(() => {
    setTab(section === "bumg_donations" ? "donatur" : "indikator");
    setMessage("");
  }, [section]);

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    const [d, p, a] = await Promise.all([
      supabase.from("donors").select("*").order("name"),
      supabase.from("donation_payments").select("*").order("period", { ascending: false }).limit(600),
      supabase.from("donation_allocations").select("*").order("allocation_date", { ascending: false }).limit(600),
    ]);
    if (d.data) setDonors(d.data as Donor[]);
    if (p.data) setPayments(p.data as DonationPayment[]);
    if (a.data) setAllocations(a.data as DonationAllocation[]);
    const firstError = d.error || p.error || a.error;
    if (firstError) setMessage(`Gagal memuat data: ${firstError.message}`);
    setLoading(false);
  }, []);

  const fetchPerformance = useCallback(async () => {
    setLoading(true);
    const [i, r, e] = await Promise.all([
      supabase.from("performance_indicators").select("*").order("category").order("name"),
      supabase.from("performance_realizations").select("*").order("period", { ascending: false }).limit(800),
      supabase.from("performance_evaluations").select("*").order("year", { ascending: false }),
    ]);
    if (i.data) setIndicators(i.data as Indicator[]);
    if (r.data) setRealizations(r.data as Realization[]);
    if (e.data) setEvaluations(e.data as Evaluation[]);
    const firstError = i.error || r.error || e.error;
    if (firstError) setMessage(`Gagal memuat data: ${firstError.message}`);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (section === "bumg_donations") void fetchDonations();
    else void fetchPerformance();
  }, [section, fetchDonations, fetchPerformance]);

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
    if (section === "bumg_donations") await fetchDonations();
    else await fetchPerformance();
  }

  // ===================== DONATUR =====================
  async function saveDonor(e: React.FormEvent) {
    e.preventDefault();
    if (!donorForm.name.trim()) return setMessage("Nama donatur wajib diisi.");
    setLoading(true);
    const payload = {
      name: donorForm.name.trim(),
      nik: donorForm.nik.trim() || null,
      phone: donorForm.phone.trim() || null,
      email: donorForm.email.trim() || null,
      address: donorForm.address.trim() || null,
      dusun: donorForm.dusun.trim() || null,
      donor_type: donorForm.donor_type,
      monthly_commitment: Number(donorForm.monthly_commitment || 0),
      pledge_date: donorForm.pledge_date || today(),
      status: donorForm.status,
      notes: donorForm.notes.trim() || null,
    };
    const { error } = editingDonor
      ? await supabase.from("donors").update(payload).eq("id", editingDonor)
      : await supabase.from("donors").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan donatur: ${error.message}`);
    else {
      await logAudit({
        action: editingDonor ? "update" : "create",
        entity: "donors",
        entityId: editingDonor,
        summary: `Donatur ${payload.name}`,
      });
      setMessage(editingDonor ? "Donatur diperbarui." : "Donatur ditambahkan.");
      setDonorForm(EMPTY_DONOR);
      setEditingDonor(null);
      await fetchDonations();
    }
    setLoading(false);
  }

  function editDonor(d: Donor) {
    setEditingDonor(d.id);
    setDonorForm({
      name: d.name,
      nik: d.nik || "",
      phone: d.phone || "",
      email: d.email || "",
      address: d.address || "",
      dusun: d.dusun || "",
      donor_type: d.donor_type || "Individu",
      monthly_commitment: String(d.monthly_commitment ?? 0),
      pledge_date: d.pledge_date ? d.pledge_date.slice(0, 10) : today(),
      status: d.status || "Aktif",
      notes: d.notes || "",
    });
    setMessage("");
  }

  // ===================== SETORAN =====================
  async function savePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentForm.donor_id) return setMessage("Pilih donatur.");
    if (!/^\d{4}-\d{2}$/.test(paymentForm.period)) return setMessage("Periode harus format YYYY-MM.");
    setLoading(true);
    try {
      const proofUrl = paymentProof ? await uploadMedia(paymentProof, "media") : undefined;
      const payload = {
        donor_id: Number(paymentForm.donor_id),
        period: paymentForm.period,
        amount: Number(paymentForm.amount || 0),
        method: paymentForm.method,
        status: paymentForm.status,
        paid_at:
          paymentForm.status === "Lunas"
            ? paymentForm.paid_at || new Date().toISOString()
            : null,
        received_by: paymentForm.received_by.trim() || null,
        note: paymentForm.note.trim() || null,
        ...(proofUrl ? { proof_url: proofUrl } : {}),
      };
      const { error } = editingPayment
        ? await supabase.from("donation_payments").update(payload).eq("id", editingPayment)
        : await supabase.from("donation_payments").insert({ ...payload });
      if (error) throw error;
      await logAudit({
        action: editingPayment ? "update" : "create",
        entity: "donation_payments",
        entityId: editingPayment,
        summary: `Setoran donasi ${payload.period} — ${payload.status}`,
      });
      setMessage(editingPayment ? "Setoran diperbarui." : "Setoran dicatat.");
      setPaymentForm({ ...EMPTY_PAYMENT, period: currentPeriod() });
      setPaymentProof(null);
      setEditingPayment(null);
      await fetchDonations();
    } catch (err) {
      setMessage(`Gagal menyimpan setoran: ${err instanceof Error ? err.message : "kesalahan tidak diketahui"}`);
    } finally {
      setLoading(false);
    }
  }

  function editPayment(p: DonationPayment) {
    setEditingPayment(p.id);
    setPaymentForm({
      donor_id: p.donor_id ? String(p.donor_id) : "",
      period: p.period,
      amount: String(p.amount ?? 0),
      method: p.method || "Transfer",
      status: p.status,
      paid_at: p.paid_at ? p.paid_at.slice(0, 10) : "",
      received_by: p.received_by || "",
      note: p.note || "",
    });
    setPaymentProof(null);
    setMessage("");
  }

  async function generateBills() {
    const active = donors.filter((d) => d.status !== "Nonaktif" && Number(d.monthly_commitment || 0) > 0);
    if (!active.length) return setMessage("Belum ada donatur aktif dengan komitmen bulanan.");
    const existing = new Set(
      payments.filter((p) => p.period === periodFilter).map((p) => String(p.donor_id))
    );
    const missing = active.filter((d) => !existing.has(String(d.id)));
    if (!missing.length) return setMessage(`Semua donatur aktif sudah punya tagihan periode ${periodFilter}.`);
    setLoading(true);
    const rows = missing.map((d) => ({
      donor_id: d.id,
      period: periodFilter,
      amount: Number(d.monthly_commitment || 0),
      status: "Belum Dibayar",
    }));
    const { error } = await supabase.from("donation_payments").insert(rows);
    if (error) setMessage(`Gagal membuat tagihan: ${error.message}`);
    else {
      await logAudit({
        action: "create",
        entity: "donation_payments",
        summary: `Generate ${rows.length} tagihan donasi periode ${periodFilter}`,
      });
      setMessage(`${rows.length} tagihan periode ${periodFilter} dibuat.`);
      await fetchDonations();
    }
    setLoading(false);
  }

  // ===================== ALOKASI =====================
  async function saveAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!allocationForm.program.trim()) return setMessage("Program penggunaan dana wajib diisi.");
    setLoading(true);
    const payload = {
      donation_payment_id: allocationForm.donation_payment_id ? Number(allocationForm.donation_payment_id) : null,
      allocation_date: allocationForm.allocation_date || today(),
      program: allocationForm.program.trim(),
      amount: Number(allocationForm.amount || 0),
      description: allocationForm.description.trim() || null,
    };
    const { error } = editingAllocation
      ? await supabase.from("donation_allocations").update(payload).eq("id", editingAllocation)
      : await supabase.from("donation_allocations").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan alokasi: ${error.message}`);
    else {
      await logAudit({
        action: editingAllocation ? "update" : "create",
        entity: "donation_allocations",
        entityId: editingAllocation,
        summary: `Alokasi dana ${payload.program}`,
      });
      setMessage(editingAllocation ? "Alokasi diperbarui." : "Alokasi dicatat.");
      setAllocationForm(EMPTY_ALLOCATION);
      setEditingAllocation(null);
      await fetchDonations();
    }
    setLoading(false);
  }

  function editAllocation(a: DonationAllocation) {
    setEditingAllocation(a.id);
    setAllocationForm({
      donation_payment_id: a.donation_payment_id ? String(a.donation_payment_id) : "",
      allocation_date: a.allocation_date ? a.allocation_date.slice(0, 10) : today(),
      program: a.program,
      amount: String(a.amount ?? 0),
      description: a.description || "",
    });
    setMessage("");
  }

  // ===================== INDIKATOR =====================
  async function saveIndicator(e: React.FormEvent) {
    e.preventDefault();
    if (!indicatorForm.name.trim()) return setMessage("Nama indikator wajib diisi.");
    setLoading(true);
    const payload = {
      name: indicatorForm.name.trim(),
      category: indicatorForm.category,
      unit: indicatorForm.unit.trim() || "%",
      target: Number(indicatorForm.target || 0),
      period_type: indicatorForm.period_type,
      year: Number(indicatorForm.year || currentYear()),
      weight: Number(indicatorForm.weight || 1),
      description: indicatorForm.description.trim() || null,
      is_active: indicatorForm.is_active,
    };
    const { error } = editingIndicator
      ? await supabase.from("performance_indicators").update(payload).eq("id", editingIndicator)
      : await supabase.from("performance_indicators").insert({ ...payload });
    if (error) setMessage(`Gagal menyimpan indikator: ${error.message}`);
    else {
      await logAudit({
        action: editingIndicator ? "update" : "create",
        entity: "performance_indicators",
        entityId: editingIndicator,
        summary: `Indikator ${payload.name}`,
      });
      setMessage(editingIndicator ? "Indikator diperbarui." : "Indikator ditambahkan.");
      setIndicatorForm({ ...EMPTY_INDICATOR, year: String(currentYear()) });
      setEditingIndicator(null);
      await fetchPerformance();
    }
    setLoading(false);
  }

  function editIndicator(i: Indicator) {
    setEditingIndicator(i.id);
    setIndicatorForm({
      name: i.name,
      category: i.category || "Keuangan",
      unit: i.unit || "%",
      target: String(i.target ?? 0),
      period_type: i.period_type || "Tahunan",
      year: String(i.year ?? currentYear()),
      weight: String(i.weight ?? 1),
      description: i.description || "",
      is_active: i.is_active !== false,
    });
    setMessage("");
  }

  // ===================== REALISASI =====================
  function editRealization(indicatorId: number, id: number, period: string, value?: number | string, note?: string | null) {
    setRealizationIndicator(indicatorId);
    setEditingRealizationId(id);
    setRealizationForm({ period, value: value === undefined ? "" : String(value), note: note || "" });
    setMessage("");
  }

  async function saveRealization(e: React.FormEvent) {
    e.preventDefault();
    if (!realizationIndicator) return setMessage("Pilih indikator.");
    if (!realizationForm.period.trim()) return setMessage("Periode realisasi wajib diisi.");
    setLoading(true);
    const payload = {
      indicator_id: realizationIndicator,
      period: realizationForm.period.trim(),
      value: Number(realizationForm.value || 0),
      note: realizationForm.note.trim() || null,
    };
    const { error } = editingRealizationId
      ? await supabase
          .from("performance_realizations")
          .update({
            period: payload.period,
            value: payload.value,
            note: payload.note,
          })
          .eq("id", editingRealizationId)
      : await supabase
          .from("performance_realizations")
          .upsert({ ...payload }, { onConflict: "indicator_id,period" });
    if (error) setMessage(`Gagal menyimpan realisasi: ${error.message}`);
    else {
      await logAudit({
        action: "update",
        entity: "performance_realizations",
        summary: `Realisasi indikator #${realizationIndicator} periode ${payload.period}`,
      });
      setMessage("Realisasi disimpan.");
      setRealizationForm(EMPTY_REALIZATION);
      setRealizationIndicator(null);
      setEditingRealizationId(null);
      await fetchPerformance();
    }
    setLoading(false);
  }

  // ===================== EVALUASI =====================
  async function saveEvaluation(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const payload = {
      year: Number(evaluationForm.year || currentYear()),
      title: evaluationForm.title.trim() || "Evaluasi Tahunan",
      score: evaluationForm.score ? Number(evaluationForm.score) : null,
      summary: evaluationForm.summary.trim() || null,
      status: evaluationForm.status,
      evaluated_by: evaluationForm.evaluated_by.trim() || null,
    };
    const { error } = editingEvaluation
      ? await supabase.from("performance_evaluations").update(payload).eq("id", editingEvaluation)
      : await supabase.from("performance_evaluations").upsert({ ...payload }, { onConflict: "year" });
    if (error) setMessage(`Gagal menyimpan evaluasi: ${error.message}`);
    else {
      await logAudit({
        action: editingEvaluation ? "update" : "create",
        entity: "performance_evaluations",
        entityId: editingEvaluation,
        summary: `Evaluasi tahun ${payload.year}`,
      });
      setMessage("Evaluasi disimpan.");
      setEvaluationForm({ ...EMPTY_EVALUATION, year: String(currentYear()) });
      setEditingEvaluation(null);
      await fetchPerformance();
    }
    setLoading(false);
  }

  function editEvaluation(ev: Evaluation) {
    setEditingEvaluation(ev.id);
    setEvaluationForm({
      year: String(ev.year),
      title: ev.title,
      score: ev.score === null || ev.score === undefined ? "" : String(ev.score),
      summary: ev.summary || "",
      status: ev.status || "Draft",
      evaluated_by: ev.evaluated_by || "",
    });
    setMessage("");
  }

  // ===================== RINGKASAN DONASI =====================
  const donationSummary = useMemo(() => {
    const rows = payments.filter((p) => p.period === periodFilter);
    let received = 0;
    let outstanding = 0;
    for (const p of rows) {
      if (p.status === "Lunas") received += Number(p.amount || 0);
      else outstanding += Number(p.amount || 0);
    }
    const totalAllocated = allocations.reduce((acc, a) => acc + Number(a.amount || 0), 0);
    return { received, outstanding, count: rows.length, totalAllocated };
  }, [payments, periodFilter, allocations]);

  // ===================== RINGKASAN M&E =====================
  const performanceRows = useMemo(() => {
    return indicators
      .filter((i) => String(i.year) === yearFilter)
      .map((i) => {
        const rows = realizations.filter((r) => r.indicator_id === i.id);
        const latest = [...rows].sort((a, b) => b.period.localeCompare(a.period))[0];
        const target = Number(i.target || 0);
        const value = Number(latest?.value ?? 0);
        const achievement = target > 0 ? (value / target) * 100 : 0;
        return { indicator: i, latest, value, achievement };
      });
  }, [indicators, realizations, yearFilter]);

  const averageAchievement = useMemo(() => {
    const active = performanceRows.filter((r) => r.indicator.is_active !== false);
    if (!active.length) return 0;
    const totalWeight = active.reduce((acc, r) => acc + Number(r.indicator.weight || 1), 0) || 1;
    const weighted = active.reduce(
      (acc, r) => acc + Math.min(r.achievement, 100) * Number(r.indicator.weight || 1),
      0
    );
    return weighted / totalWeight;
  }, [performanceRows]);

  // ===================== EKSPOR =====================
  function paymentRows(): ExportRow[] {
    return payments
      .filter((p) => !periodFilter || p.period === periodFilter)
      .map((p) => ({
        Periode: p.period,
        Donatur: donors.find((d) => d.id === p.donor_id)?.name || "-",
        Dusun: donors.find((d) => d.id === p.donor_id)?.dusun || "-",
        Jumlah: Number(p.amount || 0),
        Metode: p.method || "-",
        Status: p.status,
        "Tanggal Bayar": p.paid_at ? p.paid_at.slice(0, 10) : "-",
        Catatan: p.note || "",
      }));
  }

  function exportCsv() {
    const rows = paymentRows();
    if (!rows.length) return setMessage("Tidak ada data untuk diekspor.");
    const headers = Object.keys(rows[0]);
    const lines = [headers.join(";")];
    for (const row of rows) {
      lines.push(headers.map((h) => String(row[h] ?? "").replace(/;/g, ",")).join(";"));
    }
    downloadTextFile(lines.join("\r\n"), `setoran-donasi-${periodFilter}.csv`, "text/csv;charset=utf-8");
    void logAudit({ action: "export", entity: "donation_payments", summary: `Ekspor CSV donasi ${periodFilter}` });
  }

  async function exportExcel() {
    try {
      const rows = paymentRows();
      await exportToExcel(rows, `setoran-donasi-${periodFilter}`, "Donasi");
      void logAudit({ action: "export", entity: "donation_payments", summary: `Ekspor Excel donasi ${periodFilter}` });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor Excel.");
    }
  }

  async function exportPdf() {
    try {
      const rows = paymentRows();
      await exportToPdf({
        title: "Laporan Setoran Donasi",
        subtitle: `BUMG Taman Siswa Merduati · Periode ${periodFilter}`,
        columns: ["Periode", "Donatur", "Dusun", "Jumlah", "Status", "Tanggal Bayar"],
        rows: rows.map((r) => [
          String(r.Periode),
          String(r.Donatur),
          String(r.Dusun),
          rupiah(Number(r.Jumlah)),
          String(r.Status),
          String(r["Tanggal Bayar"]),
        ]),
        filename: `setoran-donasi-${periodFilter}`,
      });
      void logAudit({ action: "export", entity: "donation_payments", summary: `Ekspor PDF donasi ${periodFilter}` });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor PDF.");
    }
  }

  async function exportPerformanceExcel() {
    try {
      const rows: ExportRow[] = performanceRows.map((r) => ({
        Kategori: r.indicator.category,
        Indikator: r.indicator.name,
        Satuan: r.indicator.unit,
        Target: Number(r.indicator.target || 0),
        Realisasi: r.value,
        "Capaian (%)": Number(r.achievement.toFixed(2)),
        "Periode Terakhir": r.latest?.period || "-",
        Bobot: Number(r.indicator.weight || 1),
      }));
      await exportToExcel(rows, `evaluasi-kinerja-${yearFilter}`, "M&E");
      void logAudit({ action: "export", entity: "performance_indicators", summary: `Ekspor Excel M&E ${yearFilter}` });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor Excel.");
    }
  }

  async function exportPerformancePdf() {
    try {
      await exportToPdf({
        title: "Laporan Monitoring & Evaluasi",
        subtitle: `BUMG Taman Siswa Merduati · Tahun ${yearFilter} · Rata-rata capaian ${averageAchievement.toFixed(1)}%`,
        columns: ["Kategori", "Indikator", "Satuan", "Target", "Realisasi", "Capaian"],
        rows: performanceRows.map((r) => [
          r.indicator.category,
          r.indicator.name,
          r.indicator.unit,
          Number(r.indicator.target || 0).toLocaleString("id-ID"),
          r.value.toLocaleString("id-ID"),
          `${r.achievement.toFixed(1)}%`,
        ]),
        filename: `evaluasi-kinerja-${yearFilter}`,
      });
      void logAudit({ action: "export", entity: "performance_indicators", summary: `Ekspor PDF M&E ${yearFilter}` });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal mengekspor PDF.");
    }
  }

  const tabBtn = (key: string, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => {
        setTab(key);
        setMessage("");
      }}
      className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
        tab === key ? "bg-[#1565C0] text-white" : "border border-slate-200 bg-white text-slate-600"
      }`}
    >
      {label}
    </button>
  );

  // =====================================================================
  // RENDER: DONASI
  // =====================================================================
  if (section === "bumg_donations") {
    return (
      <div className="space-y-4">
        {notice}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <label className={labelClass}>
              Periode
              <input type="month" value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className={inputClass} />
            </label>
            <p className="mt-2 text-[11px] text-slate-500">{donationSummary.count} tagihan</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-bold text-emerald-700">Terkumpul (Lunas)</p>
            <p className="mt-1 text-xl font-black text-emerald-800">{rupiah(donationSummary.received)}</p>
          </div>
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-bold text-red-700">Tunggakan</p>
            <p className="mt-1 text-xl font-black text-red-800">{rupiah(donationSummary.outstanding)}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold text-slate-500">Dialokasikan</p>
            <p className="mt-1 text-xl font-black text-[#1565C0]">{rupiah(donationSummary.totalAllocated)}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabBtn("donatur", `Donatur (${donors.length})`)}
          {tabBtn("setoran", "Setoran")}
          {tabBtn("alokasi", `Alokasi (${allocations.length})`)}
          <span className="flex-1" />
          {tab === "setoran" && (
            <>
              <button type="button" onClick={generateBills} disabled={loading} className={toolbarBtn}>
                Generate Tagihan {periodFilter}
              </button>
              <button type="button" onClick={exportCsv} className={toolbarBtn}>CSV</button>
              <button type="button" onClick={exportExcel} className={toolbarBtn}>Excel</button>
              <button type="button" onClick={exportPdf} className={toolbarBtn}>PDF</button>
            </>
          )}
        </div>

        {tab === "donatur" && (
          <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
            <form onSubmit={saveDonor} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold">{editingDonor ? "Edit Donatur" : "Tambah Donatur"}</h3>
              <label className={labelClass}>Nama<input required value={donorForm.name} onChange={(e) => setDonorForm({ ...donorForm, name: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>NIK<input value={donorForm.nik} onChange={(e) => setDonorForm({ ...donorForm, nik: e.target.value })} className={inputClass} /></label>
              <div className="grid grid-cols-2 gap-2">
                <label className={labelClass}>Telepon<input value={donorForm.phone} onChange={(e) => setDonorForm({ ...donorForm, phone: e.target.value })} className={inputClass} /></label>
                <label className={labelClass}>Dusun<input value={donorForm.dusun} onChange={(e) => setDonorForm({ ...donorForm, dusun: e.target.value })} className={inputClass} /></label>
              </div>
              <label className={labelClass}>Email<input type="email" value={donorForm.email} onChange={(e) => setDonorForm({ ...donorForm, email: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Alamat<input value={donorForm.address} onChange={(e) => setDonorForm({ ...donorForm, address: e.target.value })} className={inputClass} /></label>
              <div className="grid grid-cols-2 gap-2">
                <label className={labelClass}>Jenis
                  <select value={donorForm.donor_type} onChange={(e) => setDonorForm({ ...donorForm, donor_type: e.target.value })} className={inputClass}>
                    {DONOR_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label className={labelClass}>Iuran/bln<input type="number" min="0" value={donorForm.monthly_commitment} onChange={(e) => setDonorForm({ ...donorForm, monthly_commitment: e.target.value })} className={inputClass} /></label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className={labelClass}>Tgl Kesediaan<input type="date" value={donorForm.pledge_date} onChange={(e) => setDonorForm({ ...donorForm, pledge_date: e.target.value })} className={inputClass} /></label>
                <label className={labelClass}>Status
                  <select value={donorForm.status} onChange={(e) => setDonorForm({ ...donorForm, status: e.target.value })} className={inputClass}>
                    <option>Aktif</option><option>Nonaktif</option>
                  </select>
                </label>
              </div>
              <label className={labelClass}>Catatan<input value={donorForm.notes} onChange={(e) => setDonorForm({ ...donorForm, notes: e.target.value })} className={inputClass} /></label>
              <button disabled={loading} className={primaryBtn}>{editingDonor ? "Simpan Perubahan" : "Simpan Donatur"}</button>
              {editingDonor && <button type="button" onClick={() => { setEditingDonor(null); setDonorForm(EMPTY_DONOR); }} className={secondaryBtn}>Batal Edit</button>}
            </form>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b px-5 py-4 font-bold">Daftar Donatur ({donors.length})</div>
              {donors.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 border-b px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{d.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {d.donor_type || "Individu"} · {maskNik(d.nik)} · Dusun {d.dusun || "—"} ·{" "}
                      {rupiah(Number(d.monthly_commitment || 0))}/bln · {d.status || "Aktif"}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 gap-3">
                    <button onClick={() => editDonor(d)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                    <button onClick={() => removeRow("donors", d.id, `donatur ${d.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
                  </div>
                </div>
              ))}
              {!donors.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada donatur.</p>}
            </div>
          </div>
        )}

        {tab === "setoran" && (
          <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
            <form onSubmit={savePayment} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold">{editingPayment ? "Edit Setoran" : "Catat Setoran"}</h3>
              <label className={labelClass}>Donatur
                <select required value={paymentForm.donor_id} onChange={(e) => {
                  const donor = donors.find((d) => String(d.id) === e.target.value);
                  setPaymentForm({
                    ...paymentForm,
                    donor_id: e.target.value,
                    amount: donor ? String(donor.monthly_commitment ?? 0) : paymentForm.amount,
                  });
                }} className={inputClass}>
                  <option value="">— pilih donatur —</option>
                  {donors.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.dusun || "-"}</option>)}
                </select>
              </label>
              <label className={labelClass}>Periode<input type="month" required value={paymentForm.period} onChange={(e) => setPaymentForm({ ...paymentForm, period: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Jumlah<input type="number" min="0" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} className={inputClass} /></label>
              <div className="grid grid-cols-2 gap-2">
                <label className={labelClass}>Metode
                  <select value={paymentForm.method} onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })} className={inputClass}>
                    {METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </label>
                <label className={labelClass}>Status
                  <select value={paymentForm.status} onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value })} className={inputClass}>
                    <option>Belum Dibayar</option><option>Lunas</option>
                  </select>
                </label>
              </div>
              {paymentForm.status === "Lunas" && (
                <label className={labelClass}>Tanggal Bayar<input type="date" value={paymentForm.paid_at} onChange={(e) => setPaymentForm({ ...paymentForm, paid_at: e.target.value })} className={inputClass} /></label>
              )}
              <label className={labelClass}>Diterima Oleh<input value={paymentForm.received_by} onChange={(e) => setPaymentForm({ ...paymentForm, received_by: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Bukti Bayar
                <input type="file" accept="image/*,application/pdf" onChange={(e) => setPaymentProof(e.target.files?.[0] ?? null)} className="mt-1 w-full text-xs" />
              </label>
              <label className={labelClass}>Catatan<input value={paymentForm.note} onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })} className={inputClass} /></label>
              <button disabled={loading} className={primaryBtn}>{editingPayment ? "Simpan Perubahan" : "Simpan Setoran"}</button>
              {editingPayment && <button type="button" onClick={() => { setEditingPayment(null); setPaymentForm({ ...EMPTY_PAYMENT, period: currentPeriod() }); }} className={secondaryBtn}>Batal Edit</button>}
            </form>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b px-5 py-4 font-bold">Setoran Periode {periodFilter}</div>
              {payments.filter((p) => p.period === periodFilter).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 border-b px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{donors.find((d) => d.id === p.donor_id)?.name || "Donatur"}</p>
                    <p className="truncate text-xs text-slate-500">
                      {rupiah(Number(p.amount || 0))} · {p.method || "Transfer"} ·{" "}
                      <span className={p.status === "Lunas" ? "font-bold text-emerald-700" : "font-bold text-red-600"}>{p.status}</span>
                      {p.paid_at ? ` · ${p.paid_at.slice(0, 10)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-3">
                    {p.proof_url && <a href={p.proof_url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#1565C0]">Bukti</a>}
                    <button onClick={() => editPayment(p)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                    <button onClick={() => removeRow("donation_payments", p.id, "setoran")} className="text-xs font-bold text-red-600">Hapus</button>
                  </div>
                </div>
              ))}
              {!payments.some((p) => p.period === periodFilter) && (
                <p className="p-8 text-center text-sm text-slate-500">Belum ada setoran periode ini. Gunakan Generate Tagihan.</p>
              )}
            </div>
          </div>
        )}

        {tab === "alokasi" && (
          <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
            <form onSubmit={saveAllocation} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold">{editingAllocation ? "Edit Alokasi" : "Catat Penggunaan Dana"}</h3>
              <label className={labelClass}>Terkait Setoran
                <select value={allocationForm.donation_payment_id} onChange={(e) => setAllocationForm({ ...allocationForm, donation_payment_id: e.target.value })} className={inputClass}>
                  <option value="">— tidak terkait —</option>
                  {payments.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.period} · {donors.find((d) => d.id === p.donor_id)?.name || "Donatur"} · {rupiah(Number(p.amount || 0))}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>Tanggal<input type="date" value={allocationForm.allocation_date} onChange={(e) => setAllocationForm({ ...allocationForm, allocation_date: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Program/Kegiatan<input required value={allocationForm.program} onChange={(e) => setAllocationForm({ ...allocationForm, program: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Jumlah<input type="number" min="0" value={allocationForm.amount} onChange={(e) => setAllocationForm({ ...allocationForm, amount: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Keterangan<input value={allocationForm.description} onChange={(e) => setAllocationForm({ ...allocationForm, description: e.target.value })} className={inputClass} /></label>
              <button disabled={loading} className={primaryBtn}>{editingAllocation ? "Simpan Perubahan" : "Simpan Alokasi"}</button>
              {editingAllocation && <button type="button" onClick={() => { setEditingAllocation(null); setAllocationForm(EMPTY_ALLOCATION); }} className={secondaryBtn}>Batal Edit</button>}
            </form>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b px-5 py-4 font-bold">Laporan Penggunaan Dana</div>
              {allocations.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 border-b px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-bold">{a.program}</p>
                    <p className="truncate text-xs text-slate-500">
                      {a.allocation_date?.slice(0, 10)} · {rupiah(Number(a.amount || 0))}
                      {a.description ? ` · ${a.description}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 gap-3">
                    <button onClick={() => editAllocation(a)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                    <button onClick={() => removeRow("donation_allocations", a.id, "alokasi")} className="text-xs font-bold text-red-600">Hapus</button>
                  </div>
                </div>
              ))}
              {!allocations.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada alokasi dana.</p>}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =====================================================================
  // RENDER: M&E
  // =====================================================================
  return (
    <div className="space-y-4">
      {notice}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <label className={labelClass}>Tahun
            <input type="number" min="2000" max="2100" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className={inputClass} />
          </label>
          <p className="mt-2 text-[11px] text-slate-500">{performanceRows.length} indikator</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold text-slate-500">Indikator Aktif</p>
          <p className="mt-1 text-xl font-black text-[#1565C0]">{performanceRows.filter((r) => r.indicator.is_active !== false).length}</p>
        </div>
        <div className="rounded-2xl border border-[#1565C0]/20 bg-[#1565C0]/5 p-4">
          <p className="text-xs font-bold text-[#1565C0]">Rata-rata Capaian</p>
          <p className="mt-1 text-xl font-black text-[#1565C0]">{averageAchievement.toFixed(1)}%</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold text-slate-500">Evaluasi Tersimpan</p>
          <p className="mt-1 text-xl font-black text-[#1565C0]">{evaluations.length}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabBtn("indikator", `Indikator (${indicators.length})`)}
        {tabBtn("realisasi", "Realisasi")}
        {tabBtn("evaluasi", `Evaluasi (${evaluations.length})`)}
        <span className="flex-1" />
        <button type="button" onClick={exportPerformanceExcel} className={toolbarBtn}>Excel</button>
        <button type="button" onClick={exportPerformancePdf} className={toolbarBtn}>PDF</button>
      </div>

      {tab === "indikator" && (
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={saveIndicator} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold">{editingIndicator ? "Edit Indikator" : "Tambah Indikator"}</h3>
            <label className={labelClass}>Nama Indikator<input required value={indicatorForm.name} onChange={(e) => setIndicatorForm({ ...indicatorForm, name: e.target.value })} className={inputClass} /></label>
            <div className="grid grid-cols-2 gap-2">
              <label className={labelClass}>Kategori
                <select value={indicatorForm.category} onChange={(e) => setIndicatorForm({ ...indicatorForm, category: e.target.value })} className={inputClass}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className={labelClass}>Satuan<input value={indicatorForm.unit} onChange={(e) => setIndicatorForm({ ...indicatorForm, unit: e.target.value })} className={inputClass} /></label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className={labelClass}>Target<input type="number" min="0" step="0.01" value={indicatorForm.target} onChange={(e) => setIndicatorForm({ ...indicatorForm, target: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Bobot<input type="number" min="0" step="0.1" value={indicatorForm.weight} onChange={(e) => setIndicatorForm({ ...indicatorForm, weight: e.target.value })} className={inputClass} /></label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className={labelClass}>Periode
                <select value={indicatorForm.period_type} onChange={(e) => setIndicatorForm({ ...indicatorForm, period_type: e.target.value })} className={inputClass}>
                  <option>Tahunan</option><option>Bulanan</option>
                </select>
              </label>
              <label className={labelClass}>Tahun<input type="number" value={indicatorForm.year} onChange={(e) => setIndicatorForm({ ...indicatorForm, year: e.target.value })} className={inputClass} /></label>
            </div>
            <label className={labelClass}>Deskripsi<input value={indicatorForm.description} onChange={(e) => setIndicatorForm({ ...indicatorForm, description: e.target.value })} className={inputClass} /></label>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
              <input type="checkbox" checked={indicatorForm.is_active} onChange={(e) => setIndicatorForm({ ...indicatorForm, is_active: e.target.checked })} /> Aktif
            </label>
            <button disabled={loading} className={primaryBtn}>{editingIndicator ? "Simpan Perubahan" : "Simpan Indikator"}</button>
            {editingIndicator && <button type="button" onClick={() => { setEditingIndicator(null); setIndicatorForm({ ...EMPTY_INDICATOR, year: String(currentYear()) }); }} className={secondaryBtn}>Batal Edit</button>}
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b px-5 py-4 font-bold">Indikator Kinerja {yearFilter}</div>
            {performanceRows.map(({ indicator: i, latest, achievement }) => (
              <div key={i.id} className="flex items-center justify-between gap-3 border-b px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-bold">{i.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {i.category} · target {Number(i.target || 0).toLocaleString("id-ID")} {i.unit} · bobot {Number(i.weight || 1)}
                    {latest ? ` · realisasi ${latest.period}: ${Number(latest.value || 0).toLocaleString("id-ID")}` : " · belum ada realisasi"}
                  </p>
                  <div className="mt-1 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full ${achievement >= 100 ? "bg-emerald-500" : achievement >= 70 ? "bg-[#1565C0]" : "bg-[#1565C0]"}`}
                      style={{ width: `${Math.min(Math.max(achievement, 0), 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex flex-shrink-0 items-center gap-3">
                  <span className="text-xs font-black text-[#1565C0]">{achievement.toFixed(0)}%</span>
                  <button onClick={() => { editIndicator(i); setTab("indikator"); }} className="text-xs font-bold text-[#1565C0]">Edit</button>
                  <button onClick={() => removeRow("performance_indicators", i.id, `indikator ${i.name}`)} className="text-xs font-bold text-red-600">Hapus</button>
                </div>
              </div>
            ))}
            {!performanceRows.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada indikator untuk tahun ini.</p>}
          </div>
        </div>
      )}

      {tab === "realisasi" && (
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={saveRealization} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold">{editingRealizationId ? "Edit Realisasi" : "Catat Realisasi"}</h3>
            <label className={labelClass}>Indikator
              <select required value={realizationIndicator ?? ""} onChange={(e) => setRealizationIndicator(Number(e.target.value) || null)} className={inputClass}>
                <option value="">— pilih indikator —</option>
                {indicators.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.year})</option>)}
              </select>
            </label>
            <label className={labelClass}>Periode (YYYY atau YYYY-MM)
              <input required value={realizationForm.period} onChange={(e) => setRealizationForm({ ...realizationForm, period: e.target.value })} placeholder={yearFilter} className={inputClass} />
            </label>
            <label className={labelClass}>Nilai Realisasi
              <input type="number" step="0.01" value={realizationForm.value} onChange={(e) => setRealizationForm({ ...realizationForm, value: e.target.value })} className={inputClass} />
            </label>
            <label className={labelClass}>Catatan<input value={realizationForm.note} onChange={(e) => setRealizationForm({ ...realizationForm, note: e.target.value })} className={inputClass} /></label>
            <button disabled={loading} className={primaryBtn}>Simpan Realisasi</button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b px-5 py-4 font-bold">Realisasi per Indikator</div>
            {indicators
              .filter((i) => String(i.year) === yearFilter)
              .map((i) => {
                const rows = realizations
                  .filter((r) => r.indicator_id === i.id)
                  .sort((a, b) => b.period.localeCompare(a.period));
                return (
                  <div key={i.id} className="border-b px-5 py-4">
                    <p className="font-bold">{i.name}</p>
                    <p className="text-xs text-slate-500">Target {Number(i.target || 0).toLocaleString("id-ID")} {i.unit} · {i.category}</p>
                    <div className="mt-2 space-y-1">
                      {rows.map((r) => (
                        <div key={r.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600">{r.period} · {Number(r.value || 0).toLocaleString("id-ID")} {i.unit}{r.note ? ` · ${r.note}` : ""}</span>
                          <span className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => editRealization(i.id, r.id, r.period, r.value, r.note)}
                              className="font-bold text-[#1565C0]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow("performance_realizations", r.id, "realisasi")}
                              className="font-bold text-red-600"
                            >
                              Hapus
                            </button>
                          </span>
                        </div>
                      ))}
                      {!rows.length && <p className="text-xs text-slate-500">Belum ada realisasi.</p>}
                    </div>
                  </div>
                );
              })}
            {!indicators.some((i) => String(i.year) === yearFilter) && (
              <p className="p-8 text-center text-sm text-slate-500">Belum ada indikator untuk tahun ini.</p>
            )}
          </div>
        </div>
      )}

      {tab === "evaluasi" && (
        <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
          <form onSubmit={saveEvaluation} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-bold">{editingEvaluation ? "Edit Evaluasi" : "Susun Evaluasi Tahunan"}</h3>
            <div className="grid grid-cols-2 gap-2">
              <label className={labelClass}>Tahun<input type="number" value={evaluationForm.year} onChange={(e) => setEvaluationForm({ ...evaluationForm, year: e.target.value })} className={inputClass} /></label>
              <label className={labelClass}>Nilai<input type="number" step="0.01" value={evaluationForm.score} onChange={(e) => setEvaluationForm({ ...evaluationForm, score: e.target.value })} className={inputClass} /></label>
            </div>
            <label className={labelClass}>Judul<input value={evaluationForm.title} onChange={(e) => setEvaluationForm({ ...evaluationForm, title: e.target.value })} className={inputClass} /></label>
            <label className={labelClass}>Ringkasan Hasil
              <textarea rows={5} value={evaluationForm.summary} onChange={(e) => setEvaluationForm({ ...evaluationForm, summary: e.target.value })} className={inputClass} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className={labelClass}>Status
                <select value={evaluationForm.status} onChange={(e) => setEvaluationForm({ ...evaluationForm, status: e.target.value })} className={inputClass}>
                  <option>Draft</option><option>Final</option>
                </select>
              </label>
              <label className={labelClass}>Dievaluasi Oleh<input value={evaluationForm.evaluated_by} onChange={(e) => setEvaluationForm({ ...evaluationForm, evaluated_by: e.target.value })} className={inputClass} /></label>
            </div>
            <button disabled={loading} className={primaryBtn}>{editingEvaluation ? "Simpan Perubahan" : "Simpan Evaluasi"}</button>
            {editingEvaluation && <button type="button" onClick={() => { setEditingEvaluation(null); setEvaluationForm({ ...EMPTY_EVALUATION, year: String(currentYear()) }); }} className={secondaryBtn}>Batal Edit</button>}
          </form>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b px-5 py-4 font-bold">Evaluasi Tahunan</div>
            {evaluations.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-3 border-b px-5 py-4">
                <div className="min-w-0">
                  <p className="truncate font-bold">{ev.year} · {ev.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    Status {ev.status}{ev.score !== null && ev.score !== undefined ? ` · Nilai ${Number(ev.score)}` : ""}
                    {ev.evaluated_by ? ` · ${ev.evaluated_by}` : ""}
                  </p>
                  {ev.summary && <p className="mt-1 line-clamp-2 text-xs text-slate-600">{ev.summary}</p>}
                </div>
                <div className="flex flex-shrink-0 gap-3">
                  <button onClick={() => editEvaluation(ev)} className="text-xs font-bold text-[#1565C0]">Edit</button>
                  <button onClick={() => removeRow("performance_evaluations", ev.id, `evaluasi ${ev.year}`)} className="text-xs font-bold text-red-600">Hapus</button>
                </div>
              </div>
            ))}
            {!evaluations.length && <p className="p-8 text-center text-sm text-slate-500">Belum ada evaluasi.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
