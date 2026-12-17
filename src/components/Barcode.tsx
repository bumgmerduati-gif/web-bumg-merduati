"use client";

import { code128Bars, code128Width, isEncodableCode128 } from "@/lib/barcode";

/**
 * Barcode Code 128 (subset B) sebagai SVG.
 *
 * Sengaja tanpa library: barcode hanya deret <rect>, sehingga label inventaris
 * tetap tajam saat dicetak, tidak menambah dependensi, dan bisa dirender di
 * server maupun klien.
 *
 * Untuk memindai kembali: scanner barcode USB/Bluetooth bertindak seperti
 * keyboard — arahkan ke kolom "Pindai barcode" di Panel Admin → Aset.
 */
export default function Barcode({
  value,
  height = 56,
  moduleWidth = 2,
  showText = true,
  className = "",
}: {
  value: string;
  /** Tinggi batang (px). */
  height?: number;
  /** Lebar satu modul (px); makin besar makin lebar barcode. */
  moduleWidth?: number;
  /** Tampilkan kode sebagai teks di bawah batang. */
  showText?: boolean;
  className?: string;
}) {
  const code = (value || "").trim();

  if (!code || !isEncodableCode128(code)) {
    return (
      <span className={`text-[11px] font-semibold text-red-600 ${className}`}>
        Barcode tidak tersedia{code ? ` untuk “${code}”` : ""}
      </span>
    );
  }

  const bars = code128Bars(code);
  const width = code128Width(code);
  // Ruang teks di bawah batang diambil dari tinggi total, jadi barcode tidak
  // pernah menimpa kode yang harus dibaca petugas.
  const textSpace = showText ? 13 : 0;
  const barHeight = Math.max(24, height - textSpace);

  return (
    <svg
      role="img"
      aria-label={`Barcode ${code}`}
      className={className}
      width={width * moduleWidth}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      /* Lebar mengikuti jumlah modul; jangan diregangkan agar tetap terbaca scanner. */
      style={{ maxWidth: "100%", height: "auto" }}
    >
      <rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />
      {bars.map((bar) => (
        <rect key={bar.x} x={bar.x} y={0} width={bar.width} height={barHeight} fill="#0F172A" />
      ))}
      {showText && (
        <text
          x={width / 2}
          y={height - 2}
          textAnchor="middle"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize={Math.max(8, moduleWidth * 4.5)}
          letterSpacing={moduleWidth * 0.6}
          fill="#0F172A"
        >
          {code}
        </text>
      )}
    </svg>
  );
}
