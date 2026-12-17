"use client";

import React, { useState, useEffect } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";

interface Unit {
  id: number;
  code: string;
  name: string;
  type?: string | null;
  description?: string | null;
  manager_name?: string | null;
  initial_capital?: number | string | null;
  status?: string | null;
  opened_at?: string | null;
  is_active?: boolean | null;
  logo_url?: string | null;
}

interface UnitFinance {
  unit_id: number;
  income: number | string;
  expense: number | string;
}

const rupiahFormat = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("id-ID", { dateStyle: "long" }) : null;

export default function UnitUsahaDetailClient({ id }: { id: string }) {
  const { language } = useLanguage();
  const [unit, setUnit] = useState<Unit | null>(null);
  const [finance, setFinance] = useState<UnitFinance | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);

      const [unitRes, financeRes] = await Promise.all([
        supabase.from("business_units").select("*").eq("id", Number(id)).maybeSingle(),
        supabase.from("public_unit_finance").select("*").eq("unit_id", Number(id)).maybeSingle(),
      ]);

      if (!active) return;

      if (unitRes.data) setUnit(unitRes.data as Unit);
      if (financeRes.data) setFinance(financeRes.data as UnitFinance);
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-4xl mx-auto">
        <div className="h-96 bg-gray-200 rounded-2xl animate-pulse" />
      </section>
    );
  }

  if (!unit) {
    return notFound();
  }

  const s = finance ?? { income: 0, expense: 0 };
  const income = Number(s.income || 0);
  const expense = Number(s.expense || 0);
  const saldo = income - expense;

  return (
    <section className="py-12 px-4 max-w-4xl mx-auto">
      <Link
        href="/unit-usaha/"
        className="inline-flex items-center gap-1 text-sm text-[#026FA8] font-medium hover:underline mb-6"
      >
        ← {language === "id" ? "Kembali ke daftar unit usaha" : "Back to business units"}
      </Link>

      <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100">
        {unit?.logo_url && (
          <div className="relative w-full" style={{ aspectRatio: "16/9" }}>
            <img
              src={unit?.logo_url}
              alt={unit?.name}
              className="w-full h-full object-cover"
              loading="lazy"
              decoding="async"
            />
          </div>
        )}

        <div className="p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                unit?.status === "Nonaktif"
                  ? "bg-slate-100 text-slate-600"
                  : "bg-[#0284C7]/15 text-[#0284C7]"
              }`}
            >
              {unit?.status || (language === "id" ? "Aktif" : "Active")}
            </span>
            {unit?.code && (
              <span className="text-xs font-bold text-gray-500">{unit?.code}</span>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mt-2">
            {unit?.name}
          </h1>

          {unit?.description && (
            <p className="text-gray-700 leading-relaxed mt-3">
              {unit?.description}
            </p>
          )}

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Pendapatan
              </p>
              <p className="mt-1 text-xl font-bold text-[#0284C7]">{rupiahFormat(income)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Pengeluaran
              </p>
              <p className="mt-1 text-xl font-bold text-slate-600">{rupiahFormat(expense)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Saldo
              </p>
              <p className="mt-1 text-xl font-bold text-gray-900">{rupiahFormat(saldo)}</p>
            </div>
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {unit?.manager_name && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Pengurus
                </p>
                <p className="text-sm font-semibold text-gray-800">
                  {unit?.manager_name}
                </p>
              </div>
            )}
            {unit?.type && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Jenis Usaha
                </p>
                <p className="text-sm font-semibold text-gray-800">{unit?.type}</p>
              </div>
            )}
            {unit?.initial_capital != null && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Modal Awal
                </p>
                <p className="text-sm font-semibold text-gray-800">
                  {rupiahFormat(Number(unit?.initial_capital))}
                </p>
              </div>
            )}
            {unit?.opened_at && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Tanggal Berdiri
                </p>
                <p className="text-sm font-semibold text-gray-800">
                  {formatDate(unit?.opened_at)}
                </p>
              </div>
            )}
            {unit?.is_active !== undefined && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Status Publikasi
                </p>
                <p className="text-sm font-semibold">
                  {unit?.is_active
                    ? language === "id"
                      ? <span className="text-[#0284C7]">Aktif (ditampilkan)</span>
                      : <span className="text-[#0284C7]">Active (published)</span>
                    : language === "id"
                      ? <span className="text-slate-600">Nonaktif (disembunyikan)</span>
                      : <span className="text-slate-600">Inactive (hidden)</span>}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}