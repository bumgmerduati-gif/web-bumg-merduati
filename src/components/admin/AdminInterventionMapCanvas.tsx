"use client";

import React, { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, LayersControl, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { fetchJsonOptional } from "@/lib/fetchJson";
import { GAMPONG_MERDUATI_CENTER, GAMPONG_MERDUATI_ZOOM } from "@/lib/mapCenter";

if (typeof window !== "undefined") {
  delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  });
}

interface Props {
  lat: number;
  lng: number;
  onLocationChange: (lat: number, lng: number) => void;
}

// Zoom controls for admin map
function AdminZoomControls() {
  const map = useMap();

  const handleZoomIn = () => map.zoomIn();
  const handleZoomOut = () => map.zoomOut();
  const handleReset = () => map.setView(GAMPONG_MERDUATI_CENTER, GAMPONG_MERDUATI_ZOOM, { animate: true });

  return (
    <div className="absolute top-4 left-4 z-[400] flex flex-col gap-1 pointer-events-auto">
      <button
        onClick={handleZoomIn}
        className="w-10 h-10 bg-white/95 rounded-lg shadow-lg border border-gray-200 flex items-center justify-center hover:bg-[#142D4E] hover:text-white transition-all text-gray-700"
        title="Zoom In"
      >
        <span className="text-xl">+</span>
      </button>
      <button
        onClick={handleZoomOut}
        className="w-10 h-10 bg-white/95 rounded-lg shadow-lg border border-gray-200 flex items-center justify-center hover:bg-[#142D4E] hover:text-white transition-all text-gray-700"
        title="Zoom Out"
      >
        <span className="text-xl">−</span>
      </button>
      <button
        onClick={handleReset}
        className="w-10 h-10 bg-white/95 rounded-lg shadow-lg border border-gray-200 flex items-center justify-center hover:bg-[#142D4E] hover:text-white transition-all text-gray-700"
        title="Reset View"
      >
        <span className="text-sm">⌂</span>
      </button>
    </div>
  );
}

// Scalebar for admin map
function AdminScalebar() {
  const map = useMap();

  useEffect(() => {
    const scalebar = L.control.scale({
      position: "bottomleft",
      metric: true,
      imperial: false,
    } as L.Control.ScaleOptions);
    scalebar.addTo(map);
    return () => {
      map.removeControl(scalebar);
    };
  }, [map]);

  return null;
}

// Geocoding search for admin map
function AdminSearchBox({
  onSearchResult,
}: {
  onSearchResult: (lat: number, lng: number, name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    Array<{ display_name: string; lat: string; lon: string }>
  >([]);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      setShowResults(false);
      return;
    }

    setLoading(true);
    try {
      // fetchJsonOptional: Nominatim kadang menjawab HTML error — jangan
      // biarkan SyntaxError JSON.parse mentah lolos ke console.
      const data = await fetchJsonOptional<typeof results>(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q
        )}&addressdetails=1&limit=5&polygongeometries=0&namedetails=1`,
        {
          headers: {
            "User-Agent": "bumgmerduati-webgis/1.0",
          },
        }
      );
      setResults(data || []);
      setShowResults(true);
    } catch (error) {
      console.error("Geocoding error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (result: (typeof results)[0]) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    onSearchResult(lat, lng, result.display_name);
    setShowResults(false);
    setQuery("");
  };

  return (
    <div
      className="absolute top-4 right-48 z-[400] pointer-events-auto"
      key="searchbox"
      style={{ width: "200px" }}
    >
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            handleSearch(e.target.value);
          }}
          onFocus={() => {
            if (results.length > 0) setShowResults(true);
          }}
          placeholder="Cari lokasi di Aceh..."
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg shadow-lg focus:outline-none focus:ring-2 focus:ring-[#1565C0] focus:border-transparent bg-white"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500">
          {loading ? "⏳" : "🔍"}
        </span>
        {showResults && results.length > 0 && (
          <div className="absolute top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-xl max-h-60 overflow-y-auto z-[500] text-xs">
            {results.map((r, i) => (
              <button
                key={i}
                onClick={() => handleSelect(r)}
                className="w-full text-left px-3 py-2 hover:bg-[#142D4E]/10 first:rounded-t-lg last:rounded-b-lg transition-colors text-gray-700"
              >
                <div className="font-medium truncate">{r.display_name}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ViewportController({ lat, lng }: Pick<Props, "lat" | "lng">) {
  const map = useMap();

  useEffect(() => {
    if (lat && lng) map.setView([lat, lng], Math.max(map.getZoom(), 12));
  }, [lat, lng, map]);

  return null;
}

function MapClickHandler({ onLocationChange }: Pick<Props, "onLocationChange">) {
  const map = useMap();
  useMapEvents({
    click(event) {
      onLocationChange(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

// Search location handler for admin map
function AdminSearchHandler({
  onSearchResult,
}: {
  onSearchResult: (lat: number, lng: number, name: string) => void;
}) {
  const map = useMap();

  const handleResult = (lat: number, lng: number, name: string) => {
    map.setView([lat, lng], Math.max(map.getZoom(), 10), { animate: true });
    onSearchResult(lat, lng, name);

    // Add a temporary marker
    const marker = L.marker([lat, lng], {
      icon: L.divIcon({
        className: "search-result-marker",
        html: `<div class="w-5 h-5 bg-[#10b981] border-2 border-white rounded-full shadow-lg"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    }).addTo(map);

    setTimeout(() => marker.removeFrom(map), 3000);
  };

  return <AdminSearchBox onSearchResult={handleResult} />;
}

export default function AdminInterventionMapCanvas({
  lat,
  lng,
  onLocationChange,
}: Props) {
  const center: [number, number] = lat && lng ? [lat, lng] : GAMPONG_MERDUATI_CENTER;
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return (
      <div className="h-full w-full bg-gray-200 rounded-lg animate-pulse" />
    );
  }

  return (
    <MapContainer
      center={center}
      zoom={lat && lng ? 12 : GAMPONG_MERDUATI_ZOOM}
      zoomControl={false}
      className="h-full w-full rounded-lg"
    >
      <MapClickHandler onLocationChange={onLocationChange} />
      <ViewportController lat={lat} lng={lng} />

      <LayersControl position="topright">
        <LayersControl.BaseLayer checked={true} name="Jalan (OSM)">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer checked={false} name="Satelit (Esri)">
          <TileLayer
            attribution='Tiles © Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer checked={false} name="Topografi (OTM)">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &a; <a href="http://viewfinderpanoramas.org">SRTM</a>'
            url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
          />
        </LayersControl.BaseLayer>
      </LayersControl>

      <AdminZoomControls />
      <AdminScalebar />
      <AdminSearchHandler onSearchResult={(newLat, newLng) => onLocationChange(newLat, newLng)} />

      {lat && lng ? <Marker position={[lat, lng]} /> : null}
    </MapContainer>
  );
}
