"use client";

import { FaPhone, FaEnvelope as Mail, FaMapPin } from "react-icons/fa";

const PHOTO_MAP =
  "https://images.unsplash.com/photo-1541888946425-d81bb19940f5?q=80&w=600&auto=format&fit=crop";

export default function KontakCard() {
  return (
    <article className="bento-card group col-span-3 min-w-0 overflow-hidden p-6 md:p-7">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0284C7]/25 bg-[#0284C7]/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0284C7] mb-4">
        <FaPhone className="h-3 w-3" aria-hidden="true" />
        Hubungi Kami
      </span>
      <div className="mb-4 overflow-hidden rounded-xl ring-1 ring-slate-900/5">
        <img
          src={PHOTO_MAP}
          alt="Peta Kantor"
          className="h-24 w-full object-cover bento-photo transition-transform duration-700 ease-out group-hover:scale-105"
          loading="lazy"
          decoding="async"
        />
      </div>
      <dl className="space-y-2.5 text-sm text-slate-600 mb-6">
        <div className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#E6F2FB] text-[#0284C7]">
            <FaMapPin className="h-3 w-3" aria-hidden="true" />
          </span>
          <div className="leading-relaxed">
            Jl. Hasan Saleh, Gampong Merduati, Kutaraja, Banda Aceh
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#E6F2FB] text-[#0284C7]">
            <FaPhone className="h-3 w-3" aria-hidden="true" />
          </span>
          <div className="leading-relaxed">0812-xxxx-xxxx</div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#E6F2FB] text-[#0284C7]">
            <Mail className="h-3 w-3" aria-hidden="true" />
          </span>
          <div className="leading-relaxed">bumg.merduati@gmail.com</div>
        </div>
      </dl>
      <a
        href="https://wa.me/628120000000"
        className="group/cta w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_12px_24px_-14px_rgba(2,132,199,0.9)] hover:bg-[#0EA5E9] active:scale-[0.98] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
      >
        Kirim Pesan WA{" "}
        <span className="h-3 w-3 transition-transform duration-200 group-hover/cta:translate-x-0.5">
          →
        </span>
      </a>
    </article>
  );
}