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
  FaShareAlt,
} from "react-icons/fa";
import { linkedInUrl } from "@/lib/socialLinks";

interface CompanyInfo {
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  hours?: string | null;
  facebook?: string | null;
  instagram?: string | null;
  youtube?: string | null;
  linkedin?: string | null;
  twitter?: string | null;
  whatsapp?: string | null;
  map_lat?: number | null;
  map_lng?: number | null;
}

/** Nilai contoh dari seed lama tidak boleh tampil sebagai kontak resmi. */
const PLACEHOLDER_PATTERN = /contoh|812[- ]?3456[- ]?7890|81234567890/i;

function cleanText(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || PLACEHOLDER_PATTERN.test(text)) return "";
  return text;
}

function cleanPhone(value: unknown): string {
  const text = cleanText(value);
  if (!text) return "";
  return text.replace(/[^0-9+]/g, "");
}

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
        .maybeSingle();

      if (error) {
        console.error("Supabase error:", error);
        setInfo(null);
      } else {
        setInfo((data as CompanyInfo | null) ?? null);
      }
    } catch (err) {
      console.error("Error fetch:", err);
      setInfo(null);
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

  const data = info ?? {};

  const address = cleanText(data.address);
  const email = cleanText(data.email);
  const phone = cleanPhone(data.phone);
  const hours = cleanText(data.hours);
  const whatsapp = cleanPhone(data.whatsapp);

  const socialLinks = [
    { key: "facebook", icon: FaFacebook, label: "Facebook", color: "#0284C7", url: cleanText(data.facebook) ? `https://facebook.com/${cleanText(data.facebook).replace(/^@/, "")}` : null },
    { key: "instagram", icon: FaInstagram, label: "Instagram", color: "#0284C7", url: cleanText(data.instagram) ? `https://instagram.com/${cleanText(data.instagram).replace(/^@/, "")}` : null },
    { key: "youtube", icon: FaYoutube, label: "YouTube", color: "#0284C7", url: cleanText(data.youtube) ? `https://youtube.com/@${cleanText(data.youtube).replace(/^@/, "")}` : null },
    { key: "linkedin", icon: FaLinkedin, label: "LinkedIn", color: "#0284C7", url: linkedInUrl(cleanText(data.linkedin)) },
    { key: "twitter", icon: FaTwitter, label: "Twitter/X", color: "#0284C7", url: cleanText(data.twitter) ? `https://twitter.com/${cleanText(data.twitter).replace(/^@/, "")}` : null },
    { key: "whatsapp", icon: FaWhatsapp, label: "WhatsApp", color: "#0284C7", url: whatsapp ? `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}` : null },
  ].filter((social) => Boolean(social.url));

  const hasContact = Boolean(phone || email || whatsapp);

  if (loading) {
    return (
      <section className="py-16 sm:py-24 px-4 bg-gray-50/50">
        <div className="max-w-6xl mx-auto">
          <div className="h-64 bg-white/80 rounded-3xl shadow-sm animate-pulse border border-gray-100" />
        </div>
      </section>
    );
  }

  const emptyText = language === "id" ? "Belum diatur" : "Not configured";

  return (
    <section className="py-20 px-4 bg-gradient-to-br from-[#E6F2FB]/40 via-white to-[#E6F2FB]/30">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-4 justify-center">
          <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
          <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wider">
            {language === "id" ? "Hubungi Kami" : "Contact Us"}
          </span>
          <div className="w-12 h-1 bg-[#0284C7]/60 rounded-full"></div>
        </div>
        <h2 className="text-3xl md:text-4xl font-bold text-center text-[#0284C7] mb-12">
          {language === "id" ? "Hubungi Kami" : "Contact Us"}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#0284C7] group-hover:text-[#0A2540] transition-colors">
              <FaMapMarkerAlt className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Alamat" : "Address"}</h3>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed">{address || emptyText}</p>
          </div>

          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#0284C7] group-hover:text-[#0A2540] transition-colors">
              <FaClock className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Jam Buka" : "Hours"}</h3>
            </div>
            <p className="text-gray-600 text-sm">{hours || emptyText}</p>
          </div>

          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#0284C7] group-hover:text-[#0A2540] transition-colors">
              <FaPhone className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Kontak" : "Contact"}</h3>
            </div>
            <div className="space-y-2 text-sm">
              {phone && (
                <p className="flex items-center gap-2">
                  <FaPhone className="text-gray-500 text-xs" />
                  <a href={`tel:${phone}`} className="text-[#0284C7] hover:underline">{phone}</a>
                </p>
              )}
              {email && (
                <p className="flex items-center gap-2">
                  <FaEnvelope className="text-gray-500 text-xs" />
                  <a href={`mailto:${email}`} className="text-[#0284C7] hover:underline break-all">{email}</a>
                </p>
              )}
              {whatsapp && (
                <p className="flex items-center gap-2">
                  <FaWhatsapp className="text-[#0284C7] text-xs" />
                  <a href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}`} className="text-[#0284C7] hover:underline">{whatsapp}</a>
                </p>
              )}
              {!hasContact && <p className="text-gray-500 text-sm">{emptyText}</p>}
            </div>
          </div>

          <div className="group bg-white/90 backdrop-blur-sm rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-500 hover:-translate-y-2 border border-gray-100">
            <div className="flex items-center gap-3 mb-3 text-[#0284C7] group-hover:text-[#0A2540] transition-colors">
              {socialLinks.length > 0 ? (
                <FaFacebook className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              ) : (
                <FaShareAlt className="text-2xl group-hover:scale-110 transition-transform duration-300" />
              )}
              <h3 className="font-bold text-sm uppercase tracking-wider">{language === "id" ? "Media Sosial" : "Social Media"}</h3>
            </div>
            {socialLinks.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {socialLinks.map((social) => {
                  const Icon = social.icon;
                  return (
                    <a
                      key={social.key}
                      href={social.url as string}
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
            ) : (
              <p className="text-gray-500 text-sm">{emptyText}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
