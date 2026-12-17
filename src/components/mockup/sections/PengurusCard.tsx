"use client";

const members = [
  { name: "Cut Nyak M.", role: "Direktur", img: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=200&auto=format&fit=crop" },
  { name: "T. Faisal", role: "Sekretaris", img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=200&auto=format&fit=crop" },
  { name: "Mutia A.", role: "Bendahara", img: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=200&auto=format&fit=crop" },
];

export default function PengurusCard() {
  return (
    <article className="bento-card col-span-2 min-w-0 p-6 md:p-7">
      <h2 className="text-base font-bold leading-tight tracking-tight text-[#0A2540]">
        Pengurus Inti
      </h2>
      <span aria-hidden="true" className="bento-accent mt-2 mb-4" />
      <div className="space-y-3 mb-6">
        {members.map((m) => (
          <div
            key={m.name}
            className="group flex items-center gap-3 rounded-xl px-1 py-1 transition-colors duration-200 hover:bg-[#F5F7FA]"
          >
            <img
              src={m.img}
              alt={m.name}
              className="h-9 w-9 rounded-full object-cover border-2 border-white ring-1 ring-slate-200 transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
              decoding="async"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 leading-snug">{m.name}</p>
              <p className="text-[10px] leading-snug text-slate-500">{m.role}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-shrink-0 h-8 w-8 rounded bg-[#0284C7]/10 flex items-center justify-center text-[9px] font-bold text-[#0284C7] border border-[#0284C7]/20">
          KD
        </span>
        <span className="flex-shrink-0 h-8 w-8 rounded bg-[#0EA5E9]/10 flex items-center justify-center text-[9px] font-bold text-[#0284C7] border border-[#0EA5E9]/20">
          PM
        </span>
      </div>
    </article>
  );
}