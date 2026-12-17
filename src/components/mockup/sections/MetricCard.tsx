"use client";

type MetricTrend = {
  /** Teks indikator tambahan, mis. "+12% vs tahun lalu". */
  value: string;
  /** Arah indikator: naik (hijau) atau turun (amber) — bukan nilai bagus/buruk. */
  positive: boolean;
};

type MetricCardProps = {
  number: string;
  label: string;
  note: string;
  icon: React.ReactNode;
  /** Satuan angka (opsional), tampil kecil di samping angka. */
  unit?: string;
  /**
   * Indikator tambahan (opsional). Hanya dirender bila diisi —
   * tidak ada nilai yang dikarang, menunggu data `capaian_stats`.
   */
  trend?: MetricTrend;
  /** Progres 0–100 (opsional) untuk indikator berbasis rasio/capaian. */
  progress?: { value: number; label: string };
};

/**
 * Kartu statistik bento.
 * Hierarki: angka (besar, navy, tabular) → label (semibold) → catatan (ringan),
 * dengan chip ikon yang menyala ke cyan saat hover dan aksen gradien
 * biru → hijau lembut di tepi bawah. Struktur & posisi tidak berubah.
 *
 * Slot `unit`, `trend`, dan `progress` disiapkan untuk indikator tambahan
 * tanpa perlu mengubah layout kartu.
 */
export default function MetricCard({
  number,
  label,
  note,
  icon,
  unit,
  trend,
  progress,
}: MetricCardProps) {
  return (
    <article className="bento-card group relative h-full min-w-0 overflow-hidden p-4 md:p-5">
      {/* Wash lembut di pojok kanan atas — memberi kedalaman tanpa ramai */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-[#E6F2FB] blur-xl transition-opacity duration-300 group-hover:opacity-70"
      />
      <div className="relative z-10 flex items-start gap-3">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#E6F2FB] text-[#0284C7] ring-1 ring-[#0284C7]/15 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-[#0284C7] group-hover:text-white group-hover:ring-[#0284C7]">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-1 text-[26px] font-black leading-none tracking-tight text-[#0A2540] tabular-nums md:text-[28px]">
            {number}
            {unit && (
              <span className="text-[13px] font-bold tracking-normal text-[#0284C7]">
                {unit}
              </span>
            )}
          </p>
          <p className="mt-1.5 text-[13px] font-semibold leading-snug text-[#0A2540]">
            {label}
          </p>
          <p className="mt-1 text-[11px] leading-snug text-slate-500">{note}</p>

          {/* Indikator tambahan — dirender hanya bila datanya tersedia */}
          {trend && (
            <span
              className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                trend.positive
                  ? "bg-[#10B981]/10 text-[#047857]"
                  : "bg-[#F59E0B]/10 text-[#B45309]"
              }`}
            >
              <span aria-hidden="true">{trend.positive ? "▲" : "▼"}</span>
              {trend.value}
            </span>
          )}
          {progress && (
            <div className="mt-2">
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-500">
                <span className="truncate">{progress.label}</span>
                <span className="tabular-nums text-[#0284C7]">
                  {Math.max(0, Math.min(100, Math.round(progress.value)))}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={Math.round(progress.value)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={progress.label}
                className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E6F2FB]"
              >
                <span
                  className="block h-full origin-left rounded-full bg-gradient-to-r from-[#0284C7] to-[#10B981]"
                  style={{
                    transform: `scaleX(${Math.max(
                      0,
                      Math.min(100, progress.value) / 100
                    )})`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Aksen gradien muncul halus saat kartu disorot */}
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-[3px] w-full origin-left scale-x-0 bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#10B981] transition-transform duration-500 group-hover:scale-x-100"
      />
    </article>
  );
}
