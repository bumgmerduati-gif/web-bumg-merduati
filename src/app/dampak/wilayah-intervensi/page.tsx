"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { supabase } from "@/lib/supabaseClient";
import type { InterventionArea } from "@/types";
import { useLanguage } from "@/context/LanguageContext";

// Dynamic import untuk menghindari SSR issues dengan Leaflet
const MapContainer = dynamic(
  () => import("react-leaflet").then((m) => m.MapContainer),
  { ssr: false, loading: () => <div className="h-96 bg-gray-200 animate-pulse rounded-2xl" /> }
);

const TileLayer = dynamic(
  () => import("react-leaflet").then((m) => m.TileLayer),
  { ssr: false }
);

const Marker = dynamic(
  () => import("react-leaflet").then((m) => m.Marker),
  { ssr: false }
);

const Popup = dynamic(
  () => import("react-leaflet").then((m) => m.Popup),
  { ssr: false }
);

function InterventionMapContent() {
  const [isClient, setIsClient] = useState(false);
  const [areas, setAreas] = useState<InterventionArea[]>([]);
  const [loading, setLoading] = useState(true);
  const { language } = useLanguage();

  useEffect(() => {
    setIsClient(true);
  }, []);

  const fetchAreas = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("intervention_areas")
        .select("*")
        .order("kabupaten", { ascending: true });

      if (!error && data) {
        setAreas(data as InterventionArea[]);
      }
    } catch (err) {
      console.error("Error fetching intervention areas:", err);
    } finally {
      setLoading(false);
    }
  };

  // fetchAreas dideklarasikan di atas, jadi aman dipanggil dari effect ini.
  useEffect(() => {
    fetchAreas();
  }, []);

  if (!isClient) {
    return (
      <div className="h-screen w-full bg-gray-200 rounded-2xl animate-pulse" />
    );
  }

  const center: [number, number] =
    areas.length > 0
      ? [areas[0].latitude, areas[0].longitude]
      : [-2.5, 113.0];

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
          {language === "id" ? "Wilayah Intervensi Kami" : "Our Intervention Areas"}
        </h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          {language === "id"
            ? "Jangkauan program kami mencakup berbagai wilayah di Indonesia"
            : "Our programs reach various regions in Indonesia"}
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        {loading ? (
          <div className="h-96 bg-gray-200 animate-pulse flex items-center justify-center">
            <p className="text-gray-500">
              {language === "id" ? "Memuat peta..." : "Loading map..."}
            </p>
          </div>
        ) : (
          <MapContainer center={center} zoom={5} className="h-96 w-full">
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; OpenStreetMap contributors'
            />
            {areas.map((area) => (
              <Marker
                key={area.id}
                position={[area.latitude, area.longitude]}
              >
                <Popup>
                  <div className="text-sm space-y-1">
                    <p className="font-bold">{area.kabupaten}</p>
                    <p className="text-gray-600">{area.kecamatan}, {area.desa}</p>
                    <p className="font-bold text-blue-600">{area.program_type}</p>
                    <p>Penerima: {area.beneficiaries_count}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-blue-50 rounded-xl p-6 border border-blue-200">
          <p className="text-blue-600 text-sm font-bold">Total Lokasi</p>
          <p className="text-3xl font-bold text-blue-700 mt-2">{areas.length}</p>
        </div>
        <div className="bg-green-50 rounded-xl p-6 border border-green-200">
          <p className="text-green-600 text-sm font-bold">Total Penerima</p>
          <p className="text-3xl font-bold text-green-700 mt-2">
            {areas.reduce((sum, a) => sum + a.beneficiaries_count, 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-purple-50 rounded-xl p-6 border border-purple-200">
          <p className="text-purple-600 text-sm font-bold">Kabupaten</p>
          <p className="text-3xl font-bold text-purple-700 mt-2">
            {new Set(areas.map((a) => a.kabupaten)).size}
          </p>
        </div>
        <div className="bg-orange-50 rounded-xl p-6 border border-orange-200">
          <p className="text-orange-600 text-sm font-bold">Program</p>
          <p className="text-3xl font-bold text-orange-700 mt-2">
            {new Set(areas.map((a) => a.program_type)).size}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function WilayahIntervensiPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <InterventionMapContent />
      </div>
    </div>
  );
}
