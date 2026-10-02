"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { useLanguage } from "@/context/LanguageContext";
import {
  FaMapMarkerAlt,
  FaPhone,
  FaEnvelope,
  FaClock,
  FaFacebook,
  FaInstagram,
  FaYoutube,
  FaLinkedin,
  FaTwitter,
  FaWhatsapp,
} from "react-icons/fa";
import { linkedInUrl } from "@/lib/socialLinks";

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

const DEFAULT_INFO: CompanyInfo = {
  address: "Jl. Contoh No. 123, Banda Aceh, Aceh - Indonesia",
  email: "info@lsmtimang.org",
  phone: "+62 812-3456-7890",
  hours: "Senin – Jumat, 08.00 – 17.00 WIB",
  facebook: "lsmtimang",
  instagram: "@lsmtimang",
  youtube: "lsmtimang",
  linkedin: "timang",
  twitter: "@lsmtimang",
  whatsapp: "+6281234567890",
};

export default function ContactSection() {
  const { language } = useLanguage();
  const [info, setInfo] = useState<CompanyInfo | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchInfo() {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("company_info")
        .select("*")
        .eq("id", 1)
        .single();

      if (error) {
        console.error("Supabase error:", error);
        setInfo(DEFAULT_INFO);
      } else if (data) {
        setInfo(data);
      } else {
        setInfo(DEFAULT_INFO);
      }
    } catch (err) {
      console.error("Error fetch:", err);
      setInfo(DEFAULT_INFO);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchInfo();

    const channel = supabase
      .channel("kontak_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "company_info" }, fetchInfo)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const data = info || DEFAULT_INFO;

  const socialLinks = [
    { key: "facebook", icon: FaFacebook, label: "Facebook", color: "#1877F2", url: data.facebook ? `https://facebook.com/${data.facebook}` : null },
    { key: "instagram", icon: FaInstagram, label: "Instagram", color: "#E4405F", url: data.instagram ? `https://instagram.com/${data.instagram.replace('@', '')}` : null },
    { key: "youtube", icon: FaYoutube, label: "YouTube", color: "#FF0000", url: data.youtube ? `https://youtube.com/@${data.youtube}` : null },
    { key: "linkedin", icon: FaLinkedin, label: "LinkedIn", color: "#0A66C2", url: linkedInUrl(data.linkedin) },
    { key: "twitter", icon: FaTwitter, label: "Twitter/X", color: "#1DA1F2", url: data.twitter ? `https://twitter.com/${data.twitter.replace('@', '')}` : null },
    { key: "whatsapp", icon: FaWhatsapp, label: "WhatsApp", color: "#25D366", url: data.whatsapp ? `https://wa.me/${data.whatsapp.replace(/[^0-9+]/g, '')}` : null },
  ];

  if (loading) {
    return (
      <section className="py-20 px-4 bg-gray-50/50">
        <div className="max-w-6xl mx-auto">
          <div className="h-64 bg-white/80 rounded-3xl shadow-sm animate-pulse border border-gray-100" />
        </div>
      </section>
    );
  }

  return (
    <section className="py-20 px-4 bg-gradient-to-br from-blue-50/40 via-white to-indigo-50/30">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-4 justify-center">
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#1d4e89] uppercase tracking-wider">Hubungi Kami</span>
          <div className="w-12 h-1 bg-[#1d4e89]/60 rounded-full"></div>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-center text-[#1d4e89] mb-12">
          {language === "id" ? "Hubungi Kami" : "Contact Us"}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#1d4e89] group-hover:text-[#153a66] transition-colors">
              <FaMapMarkerAlt className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Alamat" : "Address"}</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">{data.address}</p>
          </div>

          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#1d4e89] group-hover:text-[#153a66] transition-colors">
              <FaClock className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Jam Buka" : "Hours"}</h3>
            </div>
            <p className="text-gray-600 text-sm">{data.hours}</p>
          </div>

          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#1d4e89] group-hover:text-[#153a66] transition-colors">
              <FaPhone className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Kontak" : "Contact"}</h3>
            </div>
            <div className="space-y-2 text-sm">
              {data.phone && (
                <p className="flex items-center gap-2">
                  <FaPhone className="text-gray-400 text-xs" />
                  <a href={`tel:${data.phone}`} className="text-[#1d4e89] hover:underline">{data.phone}</a>
                </p>
              )}
              {data.email && (
                <p className="flex items-center gap-2">
                  <FaEnvelope className="text-gray-400 text-xs" />
                  <a href={`mailto:${data.email}`} className="text-[#1d4e89] hover:underline">{data.email}</a>
                </p>
              )}
              {data.whatsapp && (
                <p className="flex items-center gap-2">
                  <FaWhatsapp className="text-green-500 text-xs" />
                  <a href={`https://wa.me/${data.whatsapp.replace(/[^0-9+]/g, '')}`} className="text-[#1d4e89] hover:underline">{data.whatsapp}</a>
                </p>
              )}
            </div>
          </div>

          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#1d4e89] group-hover:text-[#153a66] transition-colors">
              <FaFacebook className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Media Sosial" : "Social Media"}</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {socialLinks.map((social) => {
                if (!social.url) return null;
                const Icon = social.icon;
                return (
                  <a
                    key={social.key}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 px-3 py-1.5 bg-gray-50 rounded-full hover:bg-gray-100 transition-all hover:scale-105 text-xs"
                    style={{ color: social.color }}
                  >
                    <Icon className="text-sm" />
                    <span className="text-gray-600">{social.label}</span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}