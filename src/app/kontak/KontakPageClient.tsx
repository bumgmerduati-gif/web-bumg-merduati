"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import dynamic from "next/dynamic";
import {
  FaFacebook,
  FaInstagram,
  FaYoutube,
  FaLinkedin,
  FaTwitter,
  FaWhatsapp,
  FaMapMarkerAlt,
  FaPhone,
  FaEnvelope,
  FaClock,
  FaGlobe,
} from "react-icons/fa";
import { linkedInUrl } from "@/lib/socialLinks";
import ContactMessageForm from "@/components/ContactMessageForm";

// Dynamic import untuk LeafletMap (tanpa SSR)
const LeafletMap = dynamic(
  () => import("@/components/home/LeafletMap"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-gray-200 animate-pulse rounded-xl" />
    ),
  }
);

interface CompanyInfo {
  address: string;
  email: string;
  phone: string;
  hours: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  twitter?: string;
  whatsapp?: string;
  map_lat?: number;
  map_lng?: number;
}

/** Buang nilai contoh seed lama agar tidak tampil sebagai kontak resmi. */
const PLACEHOLDER_PATTERN = /contoh|812[- ]?3456[- ]?7890|81234567890/i;

function cleanValue(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  return !text || PLACEHOLDER_PATTERN.test(text) ? "" : text;
}

/** Email default yang selaras dengan halaman beranda dan /profil-bumg/. */
const DEFAULT_EMAIL = "bumgmerduati@gmail.com";

function sanitizeInfo(raw: Partial<CompanyInfo>): CompanyInfo {
  return {
    address: cleanValue(raw.address),
    email: cleanValue(raw.email),
    phone: cleanValue(raw.phone),
    hours: cleanValue(raw.hours),
    facebook: cleanValue(raw.facebook),
    instagram: cleanValue(raw.instagram),
    youtube: cleanValue(raw.youtube),
    linkedin: cleanValue(raw.linkedin),
    twitter: cleanValue(raw.twitter),
    whatsapp: cleanValue(raw.whatsapp),
    map_lat: typeof raw.map_lat === "number" && Number.isFinite(raw.map_lat) ? raw.map_lat : undefined,
    map_lng: typeof raw.map_lng === "number" && Number.isFinite(raw.map_lng) ? raw.map_lng : undefined,
  };
}

export default function KontakPage() {
  const { language } = useLanguage();
  const [info, setInfo] = useState<CompanyInfo | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchInfo() {
    setLoading(true);
    const { data, error } = await supabase
      .from("company_info")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) {
      console.error("Gagal mengambil info kontak:", error);
    } else if (data) {
      setInfo(sanitizeInfo(data as Partial<CompanyInfo>));
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchInfo();

    const channel = supabase
      .channel("kontak_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "company_info" }, fetchInfo)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  if (loading) {
    return (
      <section className="py-12 px-4 max-w-6xl mx-auto">
        <div className="h-96 bg-gray-200 rounded-2xl animate-pulse" />
      </section>
    );
  }

  // Data sosial media dengan ikon
  const socialLinks = [
    { key: "facebook", icon: FaFacebook, label: "Facebook", color: "#026FA8", url: info?.facebook ? `https://facebook.com/${info.facebook}` : null },
    { key: "instagram", icon: FaInstagram, label: "Instagram", color: "#026FA8", url: info?.instagram ? `https://instagram.com/${info.instagram.replace('@', '')}` : null },
    { key: "youtube", icon: FaYoutube, label: "YouTube", color: "#026FA8", url: info?.youtube ? `https://youtube.com/@${info.youtube}` : null },
    { key: "linkedin", icon: FaLinkedin, label: "LinkedIn", color: "#026FA8", url: linkedInUrl(info?.linkedin) },
    { key: "twitter", icon: FaTwitter, label: "Twitter/X", color: "#026FA8", url: info?.twitter ? `https://twitter.com/${info.twitter.replace('@', '')}` : null },
    { key: "whatsapp", icon: FaWhatsapp, label: "WhatsApp", color: "#026FA8", url: info?.whatsapp ? `https://wa.me/${info.whatsapp.replace(/[^0-9+]/g, '')}` : null },
  ];

  const hasMap = info?.map_lat && info?.map_lng;

  return (
    <section className="py-12 px-4 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8 text-[#026FA8]">
        {language === "id" ? "Hubungi Kami" : "Contact Us"}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* ===== Kolom Kiri: Info Kontak ===== */}
        <div className="space-y-6">
          {/* Alamat */}
          <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <FaMapMarkerAlt className="text-[#026FA8] text-xl" />
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
                {language === "id" ? "Alamat" : "Address"}
              </h3>
            </div>
            <p className="text-gray-700 text-sm leading-relaxed">{info?.address || "-"}</p>
          </div>

          {/* Jam Buka */}
          <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <FaClock className="text-[#026FA8] text-xl" />
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
                {language === "id" ? "Jam Buka" : "Hours"}
              </h3>
            </div>
            <p className="text-gray-700 text-sm">{info?.hours || "-"}</p>
          </div>

          {/* Kontak Utama */}
          <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <FaPhone className="text-[#026FA8] text-xl" />
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
                {language === "id" ? "Kontak" : "Contact"}
              </h3>
            </div>
            <div className="space-y-2 text-sm">
              {info?.phone && (
                <p className="flex items-center gap-2">
                  <FaPhone className="text-gray-500 text-xs" />
                  <a href={`tel:${info.phone}`} className="text-[#026FA8] hover:underline">
                    {info.phone}
                  </a>
                </p>
              )}
              <p className="flex items-center gap-2">
                <FaEnvelope className="text-gray-500 text-xs" />
                <a
                  href={`mailto:${info?.email || DEFAULT_EMAIL}`}
                  className="text-[#026FA8] hover:underline"
                >
                  {info?.email || DEFAULT_EMAIL}
                </a>
              </p>
              {info?.whatsapp && (
                <p className="flex items-center gap-2">
                  <FaWhatsapp className="text-[#026FA8] text-xs" />
                  <a href={`https://wa.me/${info.whatsapp.replace(/[^0-9+]/g, '')}`} className="text-[#026FA8] hover:underline">
                    {info.whatsapp}
                  </a>
                </p>
              )}
            </div>
          </div>

          {/* Media Sosial */}
          <div className="bg-white rounded-2xl shadow-md p-6 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-3 mb-4">
              <FaGlobe className="text-[#026FA8] text-xl" />
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
                {language === "id" ? "Media Sosial" : "Social Media"}
              </h3>
            </div>
            <div className="flex flex-wrap gap-3">
              {socialLinks.map((social) => {
                if (!social.url) return null;
                const Icon = social.icon;
                return (
                  <a
                    key={social.key}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-lg hover:bg-gray-100 transition-all hover:scale-105 text-sm"
                    style={{ color: social.color }}
                  >
                    <Icon className="text-xl" />
                    <span className="text-gray-700">{social.label}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        {/* ===== Kolom Kanan: Map ===== */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl shadow-md p-4 border border-gray-200 hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <FaMapMarkerAlt className="text-[#026FA8] text-xl" />
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
                {language === "id" ? "Lokasi Kami" : "Our Location"}
              </h3>
            </div>
            <div className="h-80 w-full rounded-xl overflow-hidden">
              {hasMap ? (
                <LeafletMap
                  lat={info.map_lat!}
                  lng={info.map_lng!}
                  address={info.address || ""}
                  title="BUMG Taman Siswa Merduati"
                />
              ) : (
                <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-500 text-sm">
                  {language === "id" ? "Lokasi belum diatur" : "Location not set"}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <ContactMessageForm />
      </div>
    </section>
  );
}