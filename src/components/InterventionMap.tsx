"use client";

import React, { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/lib/supabaseClient";
import type { InterventionArea } from "@/types";

// Perbaikan icon default Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

function InterventionMapContent() {
  const [isClient, setIsClient] = useState(false);
  const [areas, setAreas] = useState<InterventionArea[]>([]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    supabase
      .from("intervention_areas")
      .select("*")
      .limit(200)
      .then(({ data, error }) => {
        if (!error && data) {
          setAreas(data as InterventionArea[]);
        }
      });
  }, []);

  if (!isClient) {
    return (
      <div className="h-[420px] w-full bg-gray-200 rounded-2xl animate-pulse" />
    );
  }

  const center: [number, number] =
    areas.length > 0
      ? [areas[0].latitude, areas[0].longitude]
      : [5.0, 97.0]; // Default: tengah Aceh

  return (
    <MapContainer
      center={center}
      zoom={areas.length > 0 ? 8 : 7}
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
              <strong>{area.desa || "Desa"}</strong>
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

export default function InterventionMap() {
  return <InterventionMapContent />;
}