"use client";

import React from "react";
import Link from "next/link";
import {
  FaBuilding,
  FaShoppingBasket,
  FaShippingFast,
  FaWater,
  FaHands,
  FaPaw,
  FaSeedling,
  FaUtensils,
  FaCoffee,
  FaStore,
  FaWallet,
} from "react-icons/fa";

interface UnitUsahaItemProps {
  unit: {
    id: number;
    code: string;
    name: string;
    status?: string | null;
    icon_url?: string | null;
  };
  summary: {
    income: number;
    expense: number;
  };
  /** Icon override opsional (mis. dari admin). Jika kosong, dipilih otomatis. */
  icon?: React.ReactNode;
}

const rupiahFormat = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

/**
 * Pilih symbol/icon yang mencerminkan jenis unit usaha berdasarkan
 * `code` dan `name`, agar setiap kartu unit usaha punya ciri visual sendiri.
 * Fallback: FaBuilding (ikonk generik).
 */
function getUnitIcon({ code, name }: { code?: string | null; name?: string | null }) {
  const text = `${code ?? ""} ${name ?? ""}`.toUpperCase();

  if (
    text.includes("PANGAN") ||
    text.includes("SEMBAKO") ||
    text.includes("BERAS") ||
    text.includes("Sembako")
  ) {
    return <FaShoppingBasket className="h-12 w-12 text-[#0284C7]" />;
  }
  if (
    text.includes("JASA") ||
    text.includes("LOGISTIK") ||
    text.includes("TRUK") ||
    text.includes("EKSPEDISI") ||
    text.includes("Pengiriman")
  ) {
    return <FaShippingFast className="h-12 w-12 text-[#0284C7]" />;
  }
  if (text.includes("AIR") || text.includes("BERSIH") || text.includes("AIR BERSIH")) {
    return <FaWater className="h-12 w-12 text-[#0284C7]" />;
  }
  if (
    text.includes("KERAJINAN") ||
    text.includes("OLAHAN") ||
    text.includes("INDUSTRI") ||
    text.includes("Kerajinan")
  ) {
    return <FaHands className="h-12 w-12 text-[#0284C7]" />;
  }
  if (text.includes("PETERNAKAN") || text.includes("SAP") || text.includes("COW")) {
    return <FaPaw className="h-12 w-12 text-[#0284C7]" />;
  }
  if (
    text.includes("PETANI") ||
    text.includes("PADI") ||
    text.includes("TANAMAN") ||
    text.includes("PERTANIAN")
  ) {
    return <FaSeedling className="h-12 w-12 text-[#0284C7]" />;
  }
  if (
    text.includes("KULINER") ||
    text.includes("MAKANAN") ||
    text.includes("RESTORAN") ||
    text.includes("WARUNG") ||
    text.includes("KAFE")
  ) {
    return <FaUtensils className="h-12 w-12 text-[#0284C7]" />;
  }
  if (text.includes("KOPI") || text.includes("COFFEE")) {
    return <FaCoffee className="h-12 w-12 text-[#0284C7]" />;
  }
  if (
    text.includes("KEUANGAN") ||
    text.includes("KOPERASI") ||
    text.includes("UANG") ||
    text.includes("TABUNGAN")
  ) {
    return <FaWallet className="h-12 w-12 text-[#0284C7]" />;
  }
  if (text.includes("KEDAI") || text.includes("STORE") || text.includes("TOKO")) {
    return <FaStore className="h-12 w-12 text-[#0284C7]" />;
  }
  return <FaBuilding className="h-12 w-12 text-[#0284C7]" />;
}

export default function UnitUsahaItem({ unit, summary, icon }: UnitUsahaItemProps) {
  const statusBg =
    unit.status === "Nonaktif"
      ? "bg-slate-100 text-slate-600"
      : "bg-[#0284C7]/15 text-[#0284C7]";

  const unitIcon = icon
    ? icon
    : unit.icon_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={unit.icon_url}
          alt={`Symbol ${unit.name}`}
          className="h-12 w-12 object-contain rounded-full"
          loading="lazy"
          decoding="async"
        />
      ) : (
        getUnitIcon(unit)
      );

  return (
    <Link
      href={`/unit-usaha/${unit.id}/`}
      className="block rounded-xl border border-slate-200 bg-white p-5 hover:border-[#0284C7]/40 hover:shadow-md transition-all cursor-pointer group"
    >
      <article>
        <div className="flex items-start gap-3">
          <div className="h-14 w-14 flex-shrink-0 flex items-center justify-center overflow-hidden rounded-full bg-gray-100">
            {unitIcon}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-bold text-gray-900 group-hover:text-[#0284C7] transition-colors">
              {unit.name}
            </h2>
            {unit.code && (
              <p className="text-xs font-bold text-[#0284C7] mt-0.5">
                {unit.code}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${statusBg}`}
          >
            {unit.status || "Aktif"}
          </span>
        </div>
        <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
          <span>{rupiahFormat(summary.income)}</span>
          <span>{rupiahFormat(summary.expense)}</span>
        </div>
        <p className="mt-3 text-sm text-[#026FA8] font-medium text-center">
          Lihat Detail
        </p>
      </article>
    </Link>
  );
}
