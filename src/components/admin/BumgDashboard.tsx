"use client";

/**
 * Dashboard BUMG — ringkasan operasional nyata dari database.
 *
 * Versi sebelumnya hanya menghitung jumlah Pengurus/Berita/Pengumuman/Dokumen
 * sehingga tidak memenuhi kebutuhan "dashboard menampilkan data aktual":
 * total pendapatan, pengeluaran, saldo kas, aset, unit usaha, UMKM, pelanggan,
 * grafik pendapatan bulanan, dan aktivitas terbaru.
 *
 * Semua angka dihitung dari tabel Tahap 1–3 (bumg_*, business_units,
 * financial_transactions, assets, umkm, customers, audit_logs). Tidak ada data
 * dummy: bila tabel kosong, tampil 0 dan empty state.
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Tx {
  id: number;
  type: "income" | "expense";
  amount: number | string;
  transaction_date: string;
  scope?: string | null;
  unit_id?: number | null;
  description?: string | null;
}

interface Unit {
  id: number;
  code: string;
  name: string;
  status?: string | null;
  is_active?: boolean | null;
}

interface AuditRow {
  id: number;
  action: string;
  entity: string;
  summary?: string | null;
  user_email?: string | null;
  created_at: string;
}

interface Announcement {
  id: number;
  title: string;
  type?: string | null;
  is_pinned?: boolean | null;
  created_at: string;
}

const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export default function BumgDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [assetCount, setAssetCount] = useState(0);
  const [assetValue, setAssetValue] = useState(0);
  const [umkmCount, setUmkmCount] = useState(0);
  const [customerCount, setCustomerCount] = useState(0);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [txRes, unitRes, assetRes, umkmRes, customerRes, auditRes, annRes] = await Promise.all([
        supabase.from("financial_transactions").select("*").order("transaction_date", { ascending: false }),
        supabase.from("business_units").select("*").order("name"),
        supabase.from("assets").select("purchase_value, is_active"),
        supabase.from("umkm").select("id", { count: "exact", head: true }),
        supabase.from("customers").select("id", { count: "exact", head: true }),
        supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(6),
        supabase.from("announcements").select("*").order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(5),
      ]);

      const firstError =
        txRes.error || unitRes.error || assetRes.error ||
        umkmRes.error || customerRes.error || auditRes.error || annRes.error;
      if (firstError) throw firstError;

      setTransactions((txRes.data || []) as Tx[]);
      setUnits((unitRes.data || []) as Unit[]);

      const assets = (assetRes.data || []) as { purchase_value?: number | string | null; is_active?: boolean | null }[];
      const activeAssets = assets.filter((a) => a.is_active !== false);
      setAssetCount(activeAssets.length);
      setAssetValue(activeAssets.reduce((sum, a) => sum + Number(a.purchase_value || 0), 0));

      setUmkmCount(umkmRes.count || (umkmRes.data || []).length || 0);
      setCustomerCount(customerRes.count || (customerRes.data || []).length || 0);
      setAudit((auditRes.data || []) as AuditRow[]);
      setAnnouncements((annRes.data || []) as Announcement[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      const amount = Number(t.amount || 0);
      if (t.type === "income") income += amount;
      else expense += amount;
    }
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const monthly = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; income: number; expense: number }[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: MONTH_LABELS[d.getMonth()],
        income: 0,
        expense: 0,
      });
    }
    const index = new Map(months.map((m, i) => [m.key, i]));
    for (const t of transactions) {
      const key = String(t.transaction_date || "").slice(0, 7);
      const i = index.get(key);
      if (i === undefined) continue;
      const amount = Number(t.amount || 0);
      if (t.type === "income") months[i].income += amount;
      else months[i].expense += amount;
    }
    return months;
  }, [transactions]);

  const maxMonthly = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));

  const topUnits = useMemo(() => {
    const byUnit = new Map<number, { income: number; expense: number }>();
    for (const t of transactions) {
      if (!t.unit_id) continue;
      const current = byUnit.get(t.unit_id) || { income: 0, expense: 0 };
      const amount = Number(t.amount || 0);
      if (t.type === "income") current.income += amount;
      else current.expense += amount;
      byUnit.set(t.unit_id, current);
    }
    return units
      .map((u) => ({ ...u, ...(byUnit.get(u.id) || { income: 0, expense: 0 }) }))
      .sort((a, b) => b.income - a.income)
      .slice(0, 5);
  }, [transactions, units]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  const cards = [
    { label: "Unit Usaha", value: String(units.filter((u) => u.is_active !== false).length), icon: "🏪", tone: "text-[#1565C0]" },
    { label: "Pendapatan", value: rupiah(totals.income), icon: "📈", tone: "text-emerald-700" },
    { label: "Pengeluaran", value: rupiah(totals.expense), icon: "📉", tone: "text-red-700" },
    { label: "Saldo Kas", value: rupiah(totals.balance), icon: "💳", tone: totals.balance >= 0 ? "text-[#1565C0]" : "text-red-700" },
    { label: "Nilai Aset", value: rupiah(assetValue), icon: "📦", tone: "text-[#1565C0]", sub: `${assetCount} unit inventaris` },
    { label: "UMKM Terdaftar", value: String(umkmCount), icon: "🏬", tone: "text-[#1565C0]" },
    { label: "Pelanggan Layanan", value: String(customerCount), icon: "👥", tone: "text-[#1565C0]" },
    { label: "Total Transaksi", value: String(transactions.length), icon: "🧾", tone: "text-[#1565C0]" },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-gradient-to-r from-[#142D4E] via-[#1565C0] to-[#1565C0] p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">BUMG MERDUATI DIGITAL</p>
        <h2 className="mt-2 text-2xl font-black">Dashboard Operasional</h2>
        <p className="mt-2 text-sm text-white/75">
          Ringkasan unit usaha, keuangan, aset, UMKM, dan pelayanan dari database.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xl" aria-hidden="true">{card.icon}</div>
            <p className={`mt-3 text-lg font-black leading-tight ${card.tone}`}>{card.value}</p>
            <p className="mt-1 text-xs font-bold text-slate-500">{card.label}</p>
            {card.sub && <p className="mt-0.5 text-[11px] text-slate-500">{card.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Pendapatan &amp; Pengeluaran 6 Bulan</h3>
          <div className="mt-4 flex h-44 items-end gap-3" role="img" aria-label="Grafik pendapatan dan pengeluaran enam bulan terakhir">
            {monthly.map((m) => (
              <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-32 w-full items-end justify-center gap-1">
                  <div
                    className="w-1/2 rounded-t bg-emerald-500/80"
                    style={{ height: `${Math.max(2, (m.income / maxMonthly) * 100)}%` }}
                    title={`Pendapatan ${m.label}: ${rupiah(m.income)}`}
                  />
                  <div
                    className="w-1/2 rounded-t bg-red-400/80"
                    style={{ height: `${Math.max(2, (m.expense / maxMonthly) * 100)}%` }}
                    title={`Pengeluaran ${m.label}: ${rupiah(m.expense)}`}
                  />
                </div>
                <span className="text-[10px] font-bold text-slate-500">{m.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] font-bold text-slate-600">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-emerald-500" /> Pendapatan</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded bg-red-400" /> Pengeluaran</span>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Kinerja Unit Usaha</h3>
          {topUnits.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-500">Belum ada unit usaha.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {topUnits.map((u) => (
                <li key={u.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-bold text-slate-800">{u.name}</p>
                    <p className="text-[11px] text-slate-500">{u.code} · {u.status || "Aktif"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-emerald-700">{rupiah(u.income)}</p>
                    <p className="text-[11px] text-red-600">−{rupiah(u.expense)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Aktivitas Terbaru</h3>
          {audit.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-500">Belum ada aktivitas tercatat.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {audit.map((row) => (
                <li key={row.id} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 text-slate-500" aria-hidden="true">•</span>
                  <div>
                    <p className="font-semibold text-slate-700">
                      {row.action} · {row.entity}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {row.summary || row.user_email || "Sistem"} ·{" "}
                      {new Date(row.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">Pengumuman Terbaru</h3>
          {announcements.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-500">Belum ada pengumuman.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {announcements.map((a) => (
                <li key={a.id} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5" aria-hidden="true">{a.is_pinned ? "📌" : "📢"}</span>
                  <div>
                    <p className="font-semibold text-slate-700">{a.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {a.type || "Pengumuman"} ·{" "}
                      {new Date(a.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
