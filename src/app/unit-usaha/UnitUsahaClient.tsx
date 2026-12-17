"use client";

import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import Link from "next/link";
import UnitUsahaItem from "@/components/home/UnitUsahaItem";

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
  icon_url?: string | null;
}

interface UnitFinance {
  unit_id: number;
  income: number | string;
  expense: number | string;
}

const rupiahFormat = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export default function UnitUsahaClient() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [summariesRaw, setSummariesRaw] = useState<UnitFinance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      // 1. Ambil data unit dari business_units
      const unitRes = await supabase.from("business_units").select("*").order("name");
      // 2. Gunakan view publik untuk agregat keuangan per unit
      const financeRes = await supabase.from("public_unit_finance").select("*");
      if (!active) return;
      if (unitRes.data) {
        const filtered = (unitRes.data as Unit[]).filter(
          (u) => u.is_active !== false
        );
        setUnits(filtered as Unit[]);
      }
      if (financeRes.data) setSummariesRaw(financeRes.data as UnitFinance[]);
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const summaries = useMemo(() => {
    const map = new Map<number, { income: number; expense: number }>();
    for (const t of summariesRaw) {
      map.set(Number(t.unit_id), {
        income: Number(t.income || 0),
        expense: Number(t.expense || 0),
      });
    }
    return map;
  }, [summariesRaw]);

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <section
        className="bg-gradient-to-r from-[#0A2540] via-[#0284C7] to-[#0284C7] px-4 py-14 text-white"
      >
        <div className="mx-auto max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-white/70">
            BUMG Taman Siswa Merduati
          </p>
          <h1 className="mt-2 text-2xl font-black sm:text-3xl">
            Unit Usaha BUMG
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10">
        {loading ? (
          <div className="grid grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-48 rounded-2xl bg-gray-200 animate-pulse" />
            ))}
          </div>
        ) : units.length === 0 ? (
          <div className="rounded-2xl border border-slate-300 bg-white p-10 text-center">
            <p className="font-bold text-slate-600">
              Belum ada unit usaha yang dipublikasikan.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {units.map((u) => {
              const s = summaries.get(u.id) || { income: 0, expense: 0 };
              return (
                <UnitUsahaItem
                  key={u.id}
                  unit={{
                    id: u.id,
                    code: u.code,
                    name: u.name,
                    status: u.status,
                    icon_url: u.icon_url ?? null,
                  }}
                  summary={s}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
