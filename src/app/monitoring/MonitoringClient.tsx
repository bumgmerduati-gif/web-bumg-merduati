"use client";

import React, { useEffect, useMemo, useState } from "react";
import { realClient } from "@/lib/clientBase";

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

// Realization hanya menampilkan nilai per periode; data internal tidak dipublikasikan.
interface Realization {
  id: number;
  indicator_id: number;
  period: string;
  value: number | string;
}

interface Evaluation {
  id: number;
  year: number;
  title: string;
  score?: number | string | null;
  summary?: string | null;
  status: string;
}

const currentYear = () => new Date().getFullYear();

function errText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) return String((err as { message?: unknown }).message || err);
  return "kesalahan tidak diketahui";
}

/**
 * View publik `public_performance_*` (lihat supabase/public_monitoring.sql)
 * belum dibuat di database → PostgREST menjawab PGRST205 "Could not find the
 * table ... in the schema cache". Ini kondisi konfigurasi, bukan kegagalan
 * data, jadi ditampilkan sebagai pemberitahuan (bukan error merah).
 */
function isMissingPublicView(err: unknown): boolean {
  const code = typeof err === "object" && err !== null && "code" in err ? String((err as { code?: unknown }).code) : "";
  return code === "PGRST205" || /could not find the table|schema cache/i.test(errText(err));
}

export default function MonitoringClient() {
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [realizations, setRealizations] = useState<Realization[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [year, setYear] = useState(String(currentYear()));
  const [category, setCategory] = useState("Semua");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      setNotice(null);
      try {
        const [iRes, rRes, eRes] = await Promise.all([
          realClient
            .from("public_performance_indicators")
            .select("id,name,category,unit,target,period_type,year,weight,description,is_active")
            .eq("is_active", true)
            .order("category")
            .order("name"),
          realClient
            .from("public_performance_realizations")
            .select("id,indicator_id,period,value")
            .order("period", { ascending: false })
            .limit(1000),
          realClient
            .from("public_performance_evaluations")
            .select("id,year,title,score,summary,status")
            .eq("status", "Final")
            .order("year", { ascending: false }),
        ]);
        const firstError = iRes.error || rRes.error || eRes.error;
        if (firstError) throw firstError;
        if (!active) return;
        setIndicators((iRes.data || []) as Indicator[]);
        setRealizations((rRes.data || []) as Realization[]);
        setEvaluations((eRes.data || []) as Evaluation[]);
      } catch (err) {
        if (!active) return;
        if (isMissingPublicView(err)) {
          // Detail teknis tetap dicatat untuk pengembang/pengelola.
          console.error(
            "View publik monitoring belum ada di database — jalankan supabase/public_monitoring.sql:",
            err
          );
          setNotice(
            "Data monitoring & evaluasi belum tersedia. Tampilan data publik belum diaktifkan di database — hubungi pengelola BUMG untuk mengaktifkannya."
          );
        } else {
          setError(`Gagal memuat monitoring & evaluasi: ${errText(err)}`);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const years = useMemo(() => {
    const list = [...new Set(indicators.map((i) => String(i.year)).concat(String(currentYear())))];
    return list.sort((a, b) => Number(b) - Number(a));
  }, [indicators]);

  const categories = useMemo(
    () => ["Semua", ...new Set(indicators.map((i) => i.category || "Lainnya").sort())],
    [indicators]
  );

  const rows = useMemo(() => {
    return indicators
      .filter((i) => String(i.year) === year)
      .filter((i) => category === "Semua" || (i.category || "Lainnya") === category)
      .map((indicator) => {
        const history = realizations
          .filter((r) => r.indicator_id === indicator.id)
          .sort((a, b) => b.period.localeCompare(a.period));
        const latest = history[0];
        const value = Number(latest?.value || 0);
        const target = Number(indicator.target || 0);
        const achievement = target > 0 ? (value / target) * 100 : 0;
        return { indicator, latest, history, value, target, achievement };
      });
  }, [indicators, realizations, year, category]);

  const averageAchievement = useMemo(() => {
    if (!rows.length) return 0;
    const totalWeight = rows.reduce((acc, row) => acc + Number(row.indicator.weight || 1), 0) || 1;
    const weighted = rows.reduce(
      (acc, row) => acc + Math.min(row.achievement, 100) * Number(row.indicator.weight || 1),
      0
    );
    return weighted / totalWeight;
  }, [rows]);

  const totalRealization = rows.reduce((acc, row) => acc + row.value, 0);
  const onTrack = rows.filter((row) => row.achievement >= 70).length;
  const yearEvaluations = evaluations.filter((ev) => String(ev.year) === year);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white py-12">
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#026FA8]">BUMG Taman Siswa Merduati</p>
          <h1 className="mt-2 text-3xl font-black text-[#026FA8]">Monitoring &amp; Evaluasi</h1>
          <p className="mt-2 max-w-3xl text-sm text-gray-600">
            Target, realisasi, capaian, dan evaluasi kinerja BUMG. Hanya indikator aktif + evaluasi final yang ditampilkan; data pelanggan, donatur, pembayaran, bukti internal, dan catatan operasional tidak dipublikasikan.
          </p>
        </header>

        {notice && <p role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">{notice}</p>}
        {error && <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        <div className="mb-6 grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-[160px_1fr]">
          <label className="text-xs font-bold text-gray-700">Tahun
            <select value={year} onChange={(e) => setYear(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 p-2.5">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-700">Kategori
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 p-2.5">
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold text-gray-500">Indikator Aktif</p>
            <p className="mt-1 text-3xl font-black text-[#026FA8]">{rows.length}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold text-gray-500">Rata-rata Capaian</p>
            <p className="mt-1 text-3xl font-black text-[#026FA8]">{averageAchievement.toFixed(1)}%</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold text-gray-500">On Track ≥70%</p>
            <p className="mt-1 text-3xl font-black text-emerald-700">{onTrack}</p>
          </div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold text-gray-500">Jumlah Realisasi</p>
            <p className="mt-1 text-3xl font-black text-[#026FA8]">{totalRealization.toLocaleString("id-ID")}</p>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">Memuat monitoring &amp; evaluasi…</div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <h2 className="font-bold text-gray-800">Belum ada indikator kinerja</h2>
            <p className="mt-1 text-sm text-gray-500">Indikator aktif + realisasi akan tampil ketika diisi admin.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Kategori / Indikator</th>
                    <th className="px-4 py-3">Satuan</th>
                    <th className="px-4 py-3 text-right">Target</th>
                    <th className="px-4 py-3 text-right">Realisasi</th>
                    <th className="px-4 py-3">Periode Terakhir</th>
                    <th className="px-4 py-3 text-right">Capaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map(({ indicator, latest, value, target, achievement }) => (
                    <tr key={indicator.id} className="hover:bg-gray-50">
                      <td className="px-4 py-4">
                        <p className="font-bold text-gray-900">{indicator.name}</p>
                        <p className="mt-1 text-xs text-gray-500">{indicator.category}</p>
                        {indicator.description && <p className="mt-1 max-w-md text-xs text-gray-500">{indicator.description}</p>}
                      </td>
                      <td className="px-4 py-4">{indicator.unit || "—"}</td>
                      <td className="px-4 py-4 text-right tabular-nums">{target.toLocaleString("id-ID")}</td>
                      <td className="px-4 py-4 text-right tabular-nums">{value.toLocaleString("id-ID")}</td>
                      <td className="px-4 py-4">
                        <p>{latest?.period || "Belum ada realisasi"}</p>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <span className={`font-black ${achievement >= 100 ? "text-emerald-700" : achievement >= 70 ? "text-[#026FA8]" : "text-[#026FA8]"}`}>
                          {achievement.toFixed(1)}%
                        </span>
                        <div className="ml-auto mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-gray-100">
                          <div className="h-full rounded-full bg-[#026FA8]" style={{ width: `${Math.max(0, Math.min(achievement, 100))}%` }} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <section className="mt-10">
          <h2 className="text-xl font-black text-[#026FA8]">Evaluasi Tahunan {year}</h2>
          {yearEvaluations.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-500">Belum ada evaluasi final untuk tahun ini.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {yearEvaluations.map((ev) => (
                <article key={ev.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-bold text-gray-900">{ev.title}</h3>
                    {ev.score !== null && ev.score !== undefined && <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Nilai {Number(ev.score)}</span>}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600">{ev.summary || "Belum ada ringkasan."}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        <p className="mt-8 text-xs text-gray-500">Sumber: `public_performance_indicators`, `public_performance_realizations`, `public_performance_evaluations`. View kolom terbatas; tidak ada data pribadi / dokumen bukti internal.</p>
      </section>
    </div>
  );
}
