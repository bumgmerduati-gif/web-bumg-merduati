"use client";
import React, { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/lib/supabaseClient";
import type { InterventionArea } from "@/types";
import { GAMPONG_MERDUATI_CENTER, GAMPONG_MERDUATI_ZOOM } from "@/lib/mapCenter";

// Perbaikan icon default Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

export default function MapSection() {
  const [isClient, setIsClient] = useState(false);
  const [areas, setAreas] = useState<InterventionArea[]>([]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    let active = true;
    supabase
      .from("intervention_areas")
      .select("*")
      .limit(200)
      .then(({ data, error }) => {
        if (active && !error && data) {
          setAreas(data as InterventionArea[]);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (!isClient) {
    return (
      <div className="h-[420px] w-full bg-gray-200 animate-pulse rounded-2xl" />
    );
  }

  // Tampilan default peta fokus ke Gampong Merduati (bukan area pertama).
  const center: [number, number] = GAMPONG_MERDUATI_CENTER;

  return (
    <MapContainer
      center={center}
      zoom={GAMPONG_MERDUATI_ZOOM}
      style={{ height: "420px", width: "100%" }}
      className="rounded-2xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {areas.map((area) => (
        <Marker key={area.id} position={[area.latitude, area.longitude]}>
          <Popup>
            <div className="text-sm">
              <strong>{area.desa || "Jurong"}</strong>
              <br />
              {area.kecamatan && `${area.kecamatan}, `}
              {area.kabupaten}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}