"use client";

import Link from "next/link";
import { FaChartBar, FaUsers } from "react-icons/fa";
import NavbarMockup from "./sections/NavbarMockup";
import HeroCard from "./sections/HeroCard";
import PhotoCard from "./sections/PhotoCard";
import MetricCard from "./sections/MetricCard";
import ProgramCard from "./sections/ProgramCard";
import UnitUsahaCard from "./sections/UnitUsahaCard";
import PendekatanCard from "./sections/PendekatanCard";
import PengurusCard from "./sections/PengurusCard";
import KontakCard from "./sections/KontakCard";
import FooterBar from "./sections/FooterBar";

export default function BumgMockup() {
  return (
    <div className="bg-[#F4F6F9] min-h-screen w-full">
      <div className="mx-auto max-w-[1440px] w-full pt-12 pb-20 px-6">
        <div
          className="relative flex flex-col h-[90vh] min-h-[760px] rounded-3xl border border-slate-200/60 shadow-2xl bg-white overflow-hidden"
        >
          <div className="flex items-center gap-3 px-5 py-3 bg-[#F4F6F9]/60 border-b border-slate-200/40 backdrop-blur z-10">
            <div className="flex gap-1.5">
              <button className="window-control red" aria-label="Close" />
              <button className="window-control yellow" aria-label="Minimize" />
              <button className="window-control green" aria-label="Maximize" />
            </div>
            <div className="ml-2 h-3 w-3 rounded-full bg-slate-400/40" />
            <span className="text-[11px] font-medium text-slate-500">
              bumgmerduati.com
            </span>
          </div>
          <div className="px-5 py-2 border-b border-slate-200/30 bg-[#F8FAFC]/40">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
              <span className="h-3 w-3 rounded-full bg-green-400/90" />
              <span className="h-3 w-3 rounded-full bg-yellow-400/90" />
              <span className="h-3 w-3 rounded-full bg-red-400/90" />
              <div className="flex-1 pl-2">
                <input
                  type="text"
                  readOnly
                  value="https://bumgmerduati.com/"
                  className="w-full text-[11.5px] text-slate-500 bg-transparent outline-none placeholder:text-slate-400"
                  placeholder="https://bumgmerduati.com/"
                />
              </div>
              <button className="text-[10px] font-semibold text-[#0284C7] px-2 py-1 rounded hover:bg-[#0284C7]/10">
                ENTER
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden relative">
            <NavbarMockup />
            <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">
              <div className="mx-auto max-w-[1160px] px-6 py-8">
                <div className="grid grid-cols-12 gap-4 mb-8">
                  <HeroCard />
                  <div className="col-span-5 flex flex-col gap-4">
                    <PhotoCard />
                    <div className="grid grid-cols-2 gap-4">
                      <MetricCard
                        number="5"
                        label="Unit Usaha Aktif"
                        note="Perdagangan, Jasa, Peternakan, Kuliner"
                        icon={<FaChartBar className="h-5 w-5 text-[#0284C7]" />}
                      />
                      <MetricCard
                        number="100+"
                        label="Warga Berdaya"
                        note="Penerima Manfaat & Tenaga Kerja Lokal"
                        icon={<FaUsers className="h-5 w-5 text-[#0284C7]" />}
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-4">
                  <ProgramCard />
                  <UnitUsahaCard />
                  <PendekatanCard />
                  <PengurusCard />
                  <KontakCard />
                </div>
              </div>
            </main>
            <FooterBar />
          </div>
        </div>
      </div>
    </div>
  );
}