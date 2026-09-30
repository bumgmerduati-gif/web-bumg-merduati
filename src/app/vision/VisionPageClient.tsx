"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

export default function VisionPage() {
  const { language } = useLanguage();

  return (
    <main className="min-h-screen py-12 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        {/* Header */}
        <div className="border-b pb-4">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1d4e89] uppercase tracking-wide">
            {language === "id" ? "VISI & MISI ORGANISASI" : "VISION & MISSION"}
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 mt-1">
            {language === "id"
              ? "Landasan komitmen Yayasan Timang Aceh dalam pemberdayaan dan ketangguhan masyarakat."
              : "The foundational commitment of Timang Aceh Foundation towards community empowerment and resilience."}
          </p>
        </div>

        {/* Section Visi */}
        <div className="bg-[#f8f9fa] border border-[#1d4e89]/15 rounded-2xl p-6 sm:p-8 space-y-3">
          <span className="bg-[#1d4e89] text-white text-[10px] sm:text-xs font-black px-3 py-1 rounded-md uppercase tracking-wider">
            {language === "id" ? "VISI KAMI" : "OUR VISION"}
          </span>
          <p className="text-base sm:text-xl font-bold text-[#1d4e89] leading-relaxed pt-2">
            {language === "id"
              ? "Terwujudnya masyarakat Aceh yang tangguh, mandiri, inklusif, dan berkeadilan melalui kolaborasi berkelanjutan."
              : "Achieving a resilient, independent, inclusive, and equitable Acehnese society through sustainable collaboration."}
          </p>
        </div>

        {/* Section Misi */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-black text-[#1d4e89] uppercase tracking-wide">
            {language === "id" ? "MISI KAMI" : "OUR MISSION"}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 bg-[#f8f9fa] border border-[#1d4e89]/15 rounded-xl space-y-2">
              <span className="text-sm font-black text-[#1d4e89]">01</span>
              <p className="text-xs sm:text-sm text-gray-700 font-medium">
                {language === "id"
                  ? "Meningkatkan akses masyarakat terhadap kebutuhan dasar, khususnya air bersih dan sanitasi (WASH) pascabencana."
                  : "Improving community access to basic needs, particularly post-disaster clean water and sanitation (WASH)."}
              </p>
            </div>

            <div className="p-5 bg-[#f8f9fa] border border-[#1d4e89]/15 rounded-xl space-y-2">
              <span className="text-sm font-black text-[#1d4e89]">02</span>
              <p className="text-xs sm:text-sm text-gray-700 font-medium">
                {language === "id"
                  ? "Mendorong partisipasi inklusif dengan melibatkan kelompok perempuan, penyandang disabilitas, dan masyarakat marginal."
                  : "Promoting inclusive participation by involving women, persons with disabilities, and marginalized groups."}
              </p>
            </div>

            <div className="p-5 bg-[#f8f9fa] border border-[#1d4e89]/15 rounded-xl space-y-2">
              <span className="text-sm font-black text-[#1d4e89]">03</span>
              <p className="text-xs sm:text-sm text-gray-700 font-medium">
                {language === "id"
                  ? "Membangun kemitraan strategis dengan pemerintah gampong, pemangku kepentingan, dan mitra lokal untuk keberlanjutan program."
                  : "Building strategic partnerships with village governance, stakeholders, and local partners for program sustainability."}
              </p>
            </div>

            <div className="p-5 bg-[#f8f9fa] border border-[#1d4e89]/15 rounded-xl space-y-2">
              <span className="text-sm font-black text-[#1d4e89]">04</span>
              <p className="text-xs sm:text-sm text-gray-700 font-medium">
                {language === "id"
                  ? "Memperkuat kapasitas dan resiliensi masyarakat dalam menghadapi tantangan bencana serta perubahan iklim."
                  : "Strengthening community capacity and resilience in coping with disaster shocks and climate change challenges."}
              </p>
            </div>
          </div>
        </div>

      </div>
    </main>
  );
}