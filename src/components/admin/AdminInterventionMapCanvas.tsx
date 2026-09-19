"use client";

import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

if (typeof window !== "undefined") {
  delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  });
}

interface Props {
  lat: number;
  lng: number;
  onLocationChange: (lat: number, lng: number) => void;
}

function ViewportController({ lat, lng }: Pick<Props, "lat" | "lng">) {
  const map = useMap();

  useEffect(() => {
    if (lat && lng) map.setView([lat, lng], Math.max(map.getZoom(), 12));
  }, [lat, lng, map]);

  return null;
}

function MapClickHandler({ onLocationChange }: Pick<Props, "onLocationChange">) {
  useMapEvents({
    click(event) {
      onLocationChange(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

export default function AdminInterventionMapCanvas({ lat, lng, onLocationChange }: Props) {
  const center: [number, number] = lat && lng ? [lat, lng] : [-2.5, 113];

  return (
    <MapContainer center={center} zoom={lat && lng ? 12 : 6} className="h-full w-full">
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />
      <ViewportController lat={lat} lng={lng} />
      <MapClickHandler onLocationChange={onLocationChange} />
      {lat && lng ? <Marker position={[lat, lng]} /> : null}
    </MapContainer>
  );
}