"use client";

import Link from "next/link";
import { FaTh } from "react-icons/fa";

const items = [
  "Kemitraan Pangan & Sembako Desa",
  "Sentra Usaha Jasa & Logistik Mandiri",
  "Pengelolaan Air Bersih Gampong",
  "Unit Kerajinan & Olahan Lokal",
];

export default function UnitUsahaCard() {
  return (
    <article className="bento-card col-span-3 min-w-0 p-6 md:p-7">
      <h2 className="flex items-center gap-2 text-base font-bold leading-tight tracking-tight text-[#0A2540]">
        <FaTh className="h-4 w-4 text-[#0284C7]" aria-hidden="true" />
        Unit Usaha &amp; Program
      </h2>
      <span aria-hidden="true" className="bento-accent mt-2 mb-4" />
      <ul className="space-y-2.5 mb-6">
        {items.map((item, i) => (
          <li
            key={i}
            className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed"
          >
            <span
              aria-hidden="true"
              className={`mt-[7px] h-1.5 w-1.5 flex-shrink-0 rounded-full ${i % 2 === 0 ? "bg-[#0EA5E9]" : "bg-[#10B981]"}`}
            />
            {item}
          </li>
        ))}
      </ul>
      <div className="pt-4 border-t border-slate-100">
        <Link
          href="/unit-usaha"
          className="group/cta w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0284C7]/30 bg-[#0284C7]/5 px-5 py-2.5 text-xs font-semibold text-[#0284C7] hover:bg-[#0284C7] hover:text-white active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
          replace
          passHref
        >
          Lihat Semua Unit Usaha (5){" "}
          <span className="h-3 w-3 transition-transform duration-200 group-hover/cta:translate-x-0.5">
            →
          </span>
        </Link>
      </div>
    </article>
  );
}
