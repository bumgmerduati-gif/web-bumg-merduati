"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";

interface DonationInfo {
  bank_name: string;
  account_number: string;
  account_holder: string;
  qris_image_url: string;
}

export default function DonasiPage() {
  const [copied, setCopied] = useState(false);
  const [data, setData] = useState<DonationInfo>({
    bank_name: "Bank Syariah Indonesia (BSI)",
    account_number: "1234-5678-9012",
    account_holder: "YAYASAN TIMANG ACEH",
    qris_image_url: "",
  });

  useEffect(() => {
    async function fetchDonationInfo() {
      const { data: res } = await supabase
        .from("donation_info")
        .select("*")
        .eq("id", 1)
        .single();
      if (res) setData(res);
    }
    fetchDonationInfo();
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(data.account_number);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <span className="bg-[#1d4e89]/10 text-[#1d4e89] text-xs font-bold px-3 py-1 rounded-full uppercase">
            Dukungan & Kemitraan
          </span>
          <h1 className="text-3xl font-black text-gray-900">Dukung Program Yayasan Timang</h1>
          <p className="text-xs text-gray-600 max-w-lg mx-auto leading-relaxed">
            Kontribusi Anda membantu keberlanjutan program pendampingan, advokasi, dan bantuan masyarakat di Aceh.
          </p>
        </div>

        {/* Card Metode Transfer */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Transfer Bank */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-sm font-bold text-gray-900">Transfer Bank Resmi</h2>
              <span className="text-xs font-bold text-[#1d4e89]">{data.bank_name}</span>
            </div>
            
            <div className="space-y-1">
              <p className="text-[10px] text-gray-400 uppercase font-bold">Atas Nama</p>
              <p className="text-xs font-bold text-gray-800">{data.account_holder}</p>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] text-gray-400 uppercase font-bold">Nomor Rekening</p>
              <div className="flex items-center justify-between bg-gray-50 p-2.5 rounded-xl border border-gray-200">
                <span className="text-sm font-mono font-bold text-gray-900">{data.account_number}</span>
                <button
                  onClick={handleCopy}
                  className="text-xs font-bold text-[#1d4e89] hover:underline"
                >
                  {copied ? "Tersalin!" : "Salin"}
                </button>
              </div>
            </div>
          </div>

          {/* QRIS Scan */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4 text-center">
            <h2 className="text-sm font-bold text-gray-900 border-b pb-3 text-left">Scan QRIS Yayasan</h2>
            <div className="bg-gray-100 p-4 rounded-xl inline-block border border-gray-200">
              {data.qris_image_url ? (
                <img
                  src={data.qris_image_url}
                  alt="QRIS Donasi Yayasan Timang"
                  className="w-36 h-36 mx-auto object-contain"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <div className="w-36 h-36 flex items-center justify-center text-xs text-gray-400">
                  QRIS Belum Diunggah
                </div>
              )}
            </div>
            <p className="text-[11px] text-gray-500">Dapat di-scan menggunakan seluruh aplikasi M-Banking & E-Wallet.</p>
          </div>

        </div>

        {/* Konfirmasi Donasi */}
        <div className="bg-[#1d4e89]/5 border border-[#1d4e89]/20 p-6 rounded-2xl text-center space-y-3">
          <h3 className="text-xs font-bold text-[#1d4e89]">Sudah Melakukan Transfer?</h3>
          <p className="text-xs text-gray-600 max-w-md mx-auto">
            Silakan kirimkan bukti transfer melalui WhatsApp untuk pencatatan laporan keuangan dan transparansi akuntabilitas publik.
          </p>
          <a
            href="https://wa.me/6281234567890?text=Halo%20Admin,%20saya%20ingin%20mengirimkan%20bukti%20donasi/kemitraan."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block bg-[#1d4e89] hover:bg-[#153a66] text-white text-xs font-bold px-6 py-2.5 rounded-xl transition-all shadow"
          >
            Konfirmasi Bukti Transfer via WA
          </a>
        </div>

      </div>
    </main>
  );
}