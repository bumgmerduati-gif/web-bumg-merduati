"use client";

import Link from "next/link";
import {
  FaSeedling,
  FaHandHoldingHeart,
  FaLeaf,
  FaLaptopCode,
} from "react-icons/fa";

const rows = [
  {
    n: "1",
    icon: FaSeedling,
    t: "Ekonomi Agribisnis",
    desc: "Mengelola potensi pertanian dan perkebunan secara komersial dan berkelanjutan.",
  },
  {
    n: "2",
    icon: FaHandHoldingHeart,
    t: "Pemberdayaan Warga",
    desc: "Pelatihan,Modal, dan akses pasar bagi warga untuk usaha mandiri.",
  },
  {
    n: "3",
    icon: FaLeaf,
    t: "Keberlanjutan Lingkungan",
    desc: "Pengelolaan sumber daya alam yang ramah lingkungan dan berkelanjutan.",
  },
  {
    n: "4",
    icon: FaLaptopCode,
    t: "Transparansi & Digitalisasi",
    desc: "Sistem informasi terbuka dan pelayanan berbasis digital untuk warga.",
  },
];

export default function PendekatanCard() {
  return (
    <article className="bento-card flex h-full min-w-0 flex-col p-6 md:p-7">
      <h2 className="text-base font-bold leading-tight tracking-tight text-[#0A2540]">
        Pendekatan Kami
      </h2>
      <span aria-hidden="true" className="bento-accent mt-2 mb-4" />
      <div className="space-y-1.5 flex-1">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <Link
              key={row.n}
              href="/program"
              className="group flex items-start gap-3 -mx-2 rounded-xl px-2 py-2 transition-colors duration-200 hover:bg-[#F5F7FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            >
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-[#E6F2FB] text-[#0284C7] transition-colors duration-200 group-hover:bg-[#0284C7] group-hover:text-white">
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold leading-snug text-[#0A2540]">
                  {row.t}
                </span>
                <span className="mt-0.5 block text-[12px] leading-relaxed text-slate-500">
                  {row.desc}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="mt-1 flex-shrink-0 translate-x-1 text-[11px] font-bold text-[#0284C7] opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100"
              >
                →
              </span>
            </Link>
          );
        })}
      </div>
    </article>
  );
}
