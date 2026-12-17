"use client";

import React, { useState, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  LayersControl,
  GeoJSON,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/lib/supabaseClient";
import { fetchJson, parseGeoJsonText } from "@/lib/fetchJson";
import { GAMPONG_MERDUATI_CENTER, GAMPONG_MERDUATI_ZOOM } from "@/lib/mapCenter";
import { getProgramColor } from "@/lib/programColors";
import SearchLocationHandler from "./SearchLocationHandler";
import ProgramFilter from "./ProgramFilter";
import Legend from "./Legend";
import type { InterventionArea } from "@/types";

// Perbaikan icon default Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});



// Custom divIcon generator untuk marker berwarna — SVG icon sync dengan legenda
function createColoredIcon(color: string): L.Icon {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41">
      <path d="M12.5 0C5.6 0 0 5.6 0 12.5 0 20 12.5 33 12.5 33S25 20 25 12.5C25 5.6 19.4 0 12.5 0z" fill="${color}" stroke="white" stroke-width="1.5"/>
      <path d="M12.5 17c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5z" fill="white" fill-opacity="0.8"/>
    </svg>
  `;
  const svgUrl = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return L.icon({
    iconUrl: svgUrl,
    iconSize: [25, 41] as [number, number],
    iconAnchor: [12, 41] as [number, number],
    popupAnchor: [1, -34] as [number, number],
    shadowUrl:
      "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
    shadowSize: [41, 41] as [number, number],
  });
}

// GeoJSON berasal dari upload admin; properti teksnya tidak boleh dipercaya
// sebagai HTML. Escape sebelum dimasukkan ke popup Leaflet.
function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

// GeoJSON Hover & Popup handler
const onEachGeoJSONFeature = (feature: any, layer: any) => {
  const namaWilayh = escapeHtml(
    feature?.properties?.KAB_KOTA ||
      feature?.properties?.NAMOBJ ||
      feature?.properties?.WAKAKD ||
      feature?.properties?.name ||
      "Wilayah Aceh"
  );
  const namaProvinsi = escapeHtml(feature?.properties?.PROVINSI || "Aceh");

  layer.bindPopup(`
    <div style="font-family: sans-serif;">
      <h4 style="margin: 0 0 4px 0; color: #1e293b;">${namaWilayh}</h4>
      <p style="margin: 0; font-size: 12px; color: #64748b;">Provinsi ${namaProvinsi}</p>
    </div>
  `);

  layer.on({
    mouseover: function (e: any) {
      const l = e.target;
      l.setStyle({
        color: "#ffffff",
        weight: 3,
        fillOpacity: 0.45,
      });
      l.bringToFront();
    },
    mouseout: function (e: any) {
      const l = e.target;
      l.setStyle({
        color: "#10B981",
        weight: 2,
        fillOpacity: 0.15,
      });
    },
  });
};

const geoJSONStyle: L.PathOptions = {
  color: "#10B981",
  weight: 2,
  opacity: 0.9,
  fillColor: "#E6F2FB",
  fillOpacity: 0.15,
};

// Gampong Merduati boundary style — visible overlay
const gampongMerduatiStyle: L.PathOptions = {
  color: "#10B981",
  weight: 4,
  opacity: 1,
  fillColor: "#10B981",
  fillOpacity: 0.12,
};

// Kabupaten boundary style — thin, semi-transparent for overlay
const kabupatenStyle: L.PathOptions = {
  color: "#026FA8",
  weight: 1.5,
  opacity: 0.8,
  fillColor: "#026FA8",
  fillOpacity: 0.08,
};

// ==================== MAP CONTROLS ====================

// Zoom Controls — single compact bar on top-left
function ZoomControls() {
  const map = useMap();

  return (
    <div className="absolute top-4 left-4 z-[400] flex items-center gap-1 pointer-events-auto bg-white/95 rounded-xl shadow-lg border border-gray-200 p-1">
      <button
        onClick={() => map.zoomOut()}
        className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-700 hover:bg-[#0D3B66] hover:text-white transition-all"
        title="Zoom Out"
      >
        <span className="text-xl">−</span>
      </button>
      <button
        onClick={() => map.zoomIn()}
        className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-700 hover:bg-[#0D3B66] hover:text-white transition-all"
        title="Zoom In"
      >
        <span className="text-xl">+</span>
      </button>
      <div className="w-px h-8 bg-gray-200 mx-1" />
      <button
        onClick={() => map.setView(GAMPONG_MERDUATI_CENTER, GAMPONG_MERDUATI_ZOOM, { animate: true })}
        className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-700 hover:bg-[#0D3B66] hover:text-white transition-all"
        title="Reset View - Gampong Merduati"
      >
        <span className="text-xs">⌂</span>
      </button>
    </div>
  );
}

// Full Screen Control — to the right of zoom controls
function FullscreenControl() {
  const map = useMap();
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    const container = map.getContainer();
    if (!document.fullscreenElement) {
      container.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  return (
    <button
      onClick={toggleFullscreen}
      className="absolute top-20 left-4 z-[400] w-9 h-9 bg-white/95 rounded-xl shadow-lg border border-gray-200 flex items-center justify-center text-gray-700 hover:bg-[#0D3B66] hover:text-white transition-all pointer-events-auto"
      title={isFullscreen ? "Keluar Fullscreen" : "Fullscreen"}
    >
      {isFullscreen ? "🗕" : "⛶"}
    </button>
  );
}

// Scalebar (Leaflet built-in)
function ScalebarControl() {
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

// Cursor coordinates display (bottom-left, below scalebar)
function CursorCoordinates() {
  const map = useMap();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );

  useEffect(() => {
    const updateCoords = (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setCoords({ lat, lng });
    };

    map.on("mousemove", updateCoords);
    return () => {
      map.off("mousemove", updateCoords);
    };
  }, [map]);

  if (!coords) return null;

  return (
    <div className="absolute bottom-16 left-4 z-[400] bg-white/95 rounded-lg shadow-lg border border-gray-200 px-3 py-2 text-xs font-mono pointer-events-none">
      <div className="flex gap-3">
        <span>
          Lat: {coords.lat.toFixed(5)}°
          {coords.lat >= 0 ? "N" : "S"}
        </span>
        <span>
          Lng: {Math.abs(coords.lng).toFixed(5)}°
          {coords.lng >= 0 ? "E" : "W"}
        </span>
      </div>
    </div>
  );
}

// Feature Info popup - closes popups on map click
function FeatureInfoHandler({
  onSelectArea,
}: {
  onSelectArea: (area: InterventionArea | null) => void;
}) {
  useMapEvents({
    click: () => {
      onSelectArea(null);
    },
  });
  return null;
}

// ==================== UNIFIED COLLAPSIBLE PANEL ====================
interface UnifiedPanelProps {
  areas: InterventionArea[];
  filteredAreas: InterventionArea[];
  setFilteredAreas: (areas: InterventionArea[]) => void;
  showGeoJSON: boolean;
  showKabupaten: boolean;
}

function UnifiedPanel({
  areas,
  filteredAreas,
  setFilteredAreas,
  showGeoJSON,
  showKabupaten,
}: UnifiedPanelProps) {
  const map = useMap();
  const [isOpen, setIsOpen] = useState(true);
  const [measureMode, setMeasureMode] = useState<"distance" | "area" | null>(
    null
  );

  // Measurement tool state
  const [measurePoints, setMeasurePoints] = useState<L.LatLngExpression[]>([]);
  const [measureTotal, setMeasureTotal] = useState<number | null>(null);
  const measurePointsRef = React.useRef<L.LatLngExpression[]>([]);
  const measureModeRef = React.useRef(measureMode);

  // Keep refs in sync
  useEffect(() => {
    measureModeRef.current = measureMode;
    measurePointsRef.current = measurePoints;
  }, [measureMode, measurePoints]);

  useEffect(() => {
    if (!measureMode) {
      return;
    }

    let line: L.Polyline | null = null;
    let polygon: L.Polygon | null = null;
    const markers: L.Marker[] = [];

    const handleClick = (e: L.LeafletMouseEvent) => {
      const newPoint: L.LatLngExpression = e.latlng;
      const newPoints = [...measurePointsRef.current, newPoint];
      setMeasurePoints(newPoints);

      const m = L.marker(newPoint, {
        draggable: false,
        icon: L.divIcon({
          className: "measure-point",
          html: `<div class="w-2 h-2 bg-[#ef4444] border-2 border-white rounded-full shadow"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        }),
      }).addTo(map);
      markers.push(m);

      if (newPoints.length >= 2) {
        const mode = measureModeRef.current;
        if (mode === "distance") {
          if (line) line.removeFrom(map);
          line = L.polyline(newPoints, {
            color: "#ef4444",
            weight: 3,
            opacity: 0.8,
            dashArray: "5,5",
          }).addTo(map);

          let totalDist = 0;
          for (let i = 1; i < newPoints.length; i++) {
            totalDist += L.latLng(newPoints[i - 1] as L.LatLngExpression).distanceTo(
              L.latLng(newPoints[i] as L.LatLngExpression)
            );
          }
          setMeasureTotal(totalDist);
        } else if (mode === "area") {
          if (polygon) polygon.removeFrom(map);
          polygon = L.polygon(newPoints, {
            color: "#ef4444",
            weight: 3,
            opacity: 0.8,
            fillColor: "#ef4444",
            fillOpacity: 0.2,
          }).addTo(map);

          if (newPoints.length >= 3) {
            const bounds = polygon.getBounds();
            const areaMeters =
              (bounds.getNorthEast().lat - bounds.getSouthWest().lat) *
              (bounds.getNorthEast().lng - bounds.getSouthWest().lng) *
              111000 *
              111000;
            setMeasureTotal(areaMeters);
          }
        }
      }
    };

    const clickHandler = (e: L.LeafletMouseEvent) => handleClick(e);
    map.on("click", clickHandler);

    return () => {
      map.off("click", clickHandler);
      markers.forEach((m) => m.removeFrom(map));
      if (line) line.removeFrom(map);
      if (polygon) polygon.removeFrom(map);
    };
  }, [measureMode, map]);

  const formatMeasure = (m: number) => {
    if (measureMode === "distance") {
      if (m < 1000) return `${m.toFixed(1)} m`;
      return `${(m / 1000).toFixed(2)} km`;
    }
    return `${(m / 100000).toFixed(2)} ha`;
  };

  // Get program types present in filteredAreas (shown on map) for legend
  return (
    <div className="absolute bottom-8 right-4 z-[400] pointer-events-auto max-w-[calc(100%-2rem)]" style={{ width: "min(240px, calc(100% - 2rem))" }}>
      <div className="bg-white/95 rounded-xl shadow-lg border border-gray-200 overflow-hidden">
        <div
          className="bg-[#026FA8] text-white px-3 py-2 flex justify-between items-center cursor-pointer"
          onClick={() => setIsOpen(!isOpen)}
        >
          <h3 className="text-xs font-bold flex items-center gap-1">
            📋 Peta & Legenda
          </h3>
          <span className="text-xs">{isOpen ? "−" : "+"}</span>
        </div>

        {isOpen && (
          <div className="p-3 text-xs max-h-[400px] overflow-y-auto space-y-2">
        <SearchLocationHandler />

            {/* Measurement */}
            <div>
              <p className="font-medium text-gray-700 mb-1">📏 Pengukuran</p>
              <div className="flex gap-1">
                <button
                  onClick={() => setMeasureMode("distance")}
                  className={`flex-1 py-1 text-xs rounded-lg ${
                    measureMode === "distance"
                      ? "bg-[#026FA8] text-white"
                      : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                  }`}
                >
                  Jarak
                </button>
                <button
                  onClick={() => setMeasureMode("area")}
                  className={`flex-1 py-1 text-xs rounded-lg ${
                    measureMode === "area"
                      ? "bg-[#026FA8] text-white"
                      : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                  }`}
                >
                  Luas
                </button>
                <button
                  onClick={() => {
                    setMeasureMode(null);
                    setMeasurePoints([]);
                    setMeasureTotal(null);
                  }}
                  className={`flex-1 py-1 text-xs rounded-lg ${
                    !measureMode
                      ? "bg-gray-300 text-gray-600"
                      : "bg-red-100 hover:bg-red-200 text-red-700"
                  }`}
                  title="Reset"
                >
                  ✕
                </button>
              </div>
              {measureTotal !== null && measureMode && (
                <div className="mt-1 p-1.5 bg-gray-50 rounded-lg">
                  <p className="font-bold text-[#026FA8] text-center">
                    {formatMeasure(measureTotal)}
                  </p>
                </div>
              )}
            </div>

            <ProgramFilter
              areas={areas}
              filteredAreas={filteredAreas}
              setFilteredAreas={setFilteredAreas}
            />

<Legend
              areas={areas}
              filteredAreas={filteredAreas}
              showGeoJSON={showGeoJSON}
              showKabupaten={showKabupaten}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== MAIN MAP ====================

function InterventionMapContent() {
  const [isClient, setIsClient] = useState(false);
  const [areas, setAreas] = useState<InterventionArea[]>([]);
  const [filteredAreas, setFilteredAreas] = useState<InterventionArea[]>([]);
  const [uploadedGeoJSON, setUploadedGeoJSON] = useState<any>(null);
  const [kabupatenGeoJSON, setKabupatenGeoJSON] = useState<any>(null);
  const [gampongMerduatiGeoJSON, setGampongMerduatiGeoJSON] = useState<unknown>(null);
  const [showGeoJSON] = useState(true);
  const [showKabupaten] = useState(true);

  // Tampilan default fokus ke Gampong Merduati; bounds tetap meliputi seluruh Aceh.
  const gampongMerduatiCenter: [number, number] = GAMPONG_MERDUATI_CENTER;
  const acehBounds: [[number, number], [number, number]] = [
    [2.3, 94.5],
    [6.3, 98.5],
  ];

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadGampongMerduatiBoundary() {
      try {
        const boundary = await fetchJson<Record<string, unknown>>("/geojson/gampong-merduati.geojson");
        if (active) setGampongMerduatiGeoJSON(boundary);
      } catch (error) { console.warn("Batas Gampong Merduati tidak dapat dimuat:", error); }
    }
    void loadGampongMerduatiBoundary();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    supabase
      .from("intervention_areas")
      .select("*")
      .limit(200)
      .then(({ data, error }) => {
        if (!error && data) {
          const areasData = data as InterventionArea[];
          setAreas(areasData);
          setFilteredAreas(areasData);
        }
      });
  }, []);

  // Fetch GeoJSON layers from map_layers table (connected to admin panel)
  useEffect(() => {
    const fetchLayers = async () => {
      try {
        // Get all active layers from map_layers table
        const { data: layerConfigs, error: layerError } = await supabase
          .from("map_layers")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .order("id", { ascending: true });

        if (layerError) {
          console.warn("map_layers query error:", layerError);

          // Fallback: try fetching from storage listing (legacy approach)
          fallbackFetchGeoJSON();
          return;
        }

        if (!layerConfigs || layerConfigs.length === 0) {
          // No layers configured, clear state and try fallback
          setUploadedGeoJSON(null);
          setKabupatenGeoJSON(null);
          fallbackFetchGeoJSON();
          return;
        }

        // Process each layer config
        const boundaryLayer = layerConfigs.find(
          (l) => l.layer_type === "boundary"
        );
        const kabupatenLayer = layerConfigs.find(
          (l) => l.layer_type === "kabupaten"
        );

        // Clear existing GeoJSON state first (in case layers were deleted)
        setUploadedGeoJSON(null);
        setKabupatenGeoJSON(null);

        // Fetch GeoJSON data from storage based on file_name
        if (boundaryLayer) {
          await fetchGeoJSONFromStorage(
            boundaryLayer.file_name,
            setUploadedGeoJSON
          );
        }

        if (kabupatenLayer) {
          await fetchGeoJSONFromStorage(
            kabupatenLayer.file_name,
            setKabupatenGeoJSON
          );
        }
      } catch (error) {
        console.error("Error fetching map_layers:", error);
      }
    };

    const fetchGeoJSONFromStorage = async (
      fileName: string,
      setter: (data: any) => void
    ) => {
      try {
        if (!fileName || !fileName.trim()) {
          console.warn("[InterventionMap] fetchGeoJSONFromStorage: nama file kosong, dilewati.");
          return;
        }
        // Key format matches the one used in runLocalStorageUpload: "timang-upload:media:<fileName>"
        const storageKey = `timang-upload:media:${fileName}`;
        const blobUrl = sessionStorage.getItem(storageKey);

        // 1. Base64 di localStorage DICERAH DULU: satu-satunya salinan yang
        //    selamat dari reload halaman. Dulu base64 hanya dicoba bila tidak
        //    ada blob URL — padahal string blob URL yang sudah mati tetap
        //    tertinggal di sessionStorage setelah reload, sehingga base64
        //    yang valid tidak pernah dicoba (peta tampak "belum konek").
        const base64Data = localStorage.getItem(storageKey);
        if (base64Data) {
          const parseBase64 = (dataUrl: string) => {
            const base64 = dataUrl.split(",")[1];
            if (!base64) throw new Error("Data URL tidak berisi payload base64.");
            const binary = atob(base64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            // parseGeoJsonText: pesan jelas bila isi upload bukan GeoJSON
            // (file salah ekstensi) — bukan SyntaxError JSON.parse mentah.
            return parseGeoJsonText(new TextDecoder().decode(bytes), `localStorage:${storageKey}`);
          };
          try {
            const response = await fetch(base64Data);
            if (response.ok) {
              const geojson = parseGeoJsonText(await response.text(), `localStorage:${storageKey}`);
              setter(geojson);
              return;
            }
          } catch {
            // Beberapa browser melarang fetch data-URL → parse manual.
            try {
              setter(parseBase64(base64Data));
              return;
            } catch (parseErr) {
              console.warn(`[InterventionMap] isi ${storageKey} bukan GeoJSON valid:`, parseErr);
            }
          }
        }

        // 2. Blob URL (hanya relevan pada tab yang sama sebelum reload).
        if (blobUrl) {
          try {
            const response = await fetch(blobUrl);
            if (response.ok) {
              const geojson = parseGeoJsonText(await response.text(), blobUrl);
              setter(geojson);
              return;
            }
          } catch (e) {
            console.warn(`[InterventionMap] gagal membaca ${storageKey} dari session:`, e);
          }
        }

        // 3. Fall back to Supabase public URL (or /recovery-media/ fallback)
        const { data: publicUrlData } = supabase.storage
          .from("media")
          .getPublicUrl(fileName);
        if (!publicUrlData?.publicUrl) {
          // Backend belum dikonfigurasi (URL kosong) — jangan fetch("") karena
          // itu me-fetch halaman aktif (HTML) lalu meledak di .json().
          console.warn(`[InterventionMap] URL publik ${fileName} kosong (storage belum dikonfigurasi), dilewati.`);
          return;
        }
        try {
          const geojson = await fetchJson(publicUrlData.publicUrl);
          setter(geojson);
        } catch (fetchErr) {
          console.warn(`GeoJSON fetch untuk ${fileName} gagal:`, fetchErr);
        }
      } catch (err) {
        console.error(`Error fetching ${fileName}:`, err);
      }
    };

    const fallbackFetchGeoJSON = async () => {
      // In fallback mode, scan localStorage for any uploaded GeoJSON files
      const allKeys = Object.keys(localStorage);
      console.log("[InterventionMap] fallbackFetchGeoJSON - all localStorage keys count:", allKeys.length);
      console.log("[InterventionMap] upload keys:", allKeys.filter(k => k.startsWith("timang-upload:")));
      const geojsonKeys = allKeys.filter((k) => {
        const parts = k.split(":");
        const fileName = parts[parts.length - 1];
        return (
          k.startsWith("timang-upload:media:") &&
          (fileName.endsWith(".geojson") || fileName.endsWith(".json"))
        );
      });

      if (geojsonKeys.length > 0) {
        // Sort by upload order (timestamp prefix in filename)
        geojsonKeys.sort();

        // First file = boundary, second file (if contains "kabupaten") = kabupaten
        let boundaryKey: string | null = null;
        let kabupatenKey: string | null = null;

        for (const key of geojsonKeys) {
          const fileName = key.split(":").pop()!;
          if (
            fileName.toLowerCase().includes("kabupaten") ||
            fileName.toLowerCase().includes("kab_")
          ) {
            kabupatenKey = key;
          } else if (!boundaryKey) {
            boundaryKey = key;
          }
        }

        // If no kabupaten key found, use the second geojson file as kabupaten
        if (!kabupatenKey && geojsonKeys.length > 1) {
          kabupatenKey = geojsonKeys.find((k) => k !== boundaryKey) || null;
        }

        if (boundaryKey) {
          const fileName = boundaryKey.split(":").pop()!;
          await fetchGeoJSONFromStorage(fileName, setUploadedGeoJSON);
        }

        if (kabupatenKey) {
          const fileName = kabupatenKey.split(":").pop()!;
          await fetchGeoJSONFromStorage(fileName, setKabupatenGeoJSON);
        }
      }
    };

     fetchLayers();

    // Real-time subscription: refresh layers when admin updates/deletes
    const channel = supabase
      .channel("map_layers_public_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "map_layers" },
        () => {
          fetchLayers();
        }
      )
      .subscribe();

    // Cross-tab sync: when admin panel modifies localStorage (table data or
    // uploaded files), the browser fires a 'storage' event in this tab.
    // Listen for changes to the local fallback table or upload keys.
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "timang-local-fallback-v1") {
        fetchLayers();
      } else if (e.key && e.key.startsWith("timang-upload:media:")) {
        fetchLayers();
      }
    };
    window.addEventListener("storage", handleStorageChange);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const renderInterventionPopup = (area: InterventionArea) => {
    const markerColor = getProgramColor(area.program_type);
    return (
      <div className="text-sm">
        <div className="flex items-center gap-2 mb-1">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: markerColor }}
          />
          <strong className="text-[#026FA8]">
            {area.desa || "Jurong"}
          </strong>
        </div>
        <p className="text-xs text-gray-600 mb-1">
          {area.kecamatan && (
            <>
              <span className="font-medium">Kec.</span> {area.kecamatan}{" "}
            </>
          )}
          {area.kabupaten}
        </p>
        <div className="flex justify-between gap-4 mt-2 text-xs">
          <div>
            <span className="text-gray-500">Program</span>
            <p className="font-bold text-gray-800">{area.program_type}</p>
          </div>
          <div>
            <span className="text-gray-500">Penerima</span>
            <p className="font-bold text-[#026FA8]">
              {area.beneficiaries_count.toLocaleString()}
            </p>
          </div>
        </div>
        <p className="text-xs mt-1">
          <span
            className={`px-2 py-0.5 rounded-full ${
              area.status === "Aktif"
                ? "bg-[#E6F2FB] text-[#026FA8]"
                : area.status === "Selesai"
                ? "bg-[#E6F2FB] text-[#026FA8]"
                : "bg-[#E6F2FB] text-[#026FA8]"
            }`}
          >
            {area.status}
          </span>
        </p>
      </div>
    );
  };

  if (!isClient) {
    return (
      <div className="h-[500px] w-full bg-gray-200 rounded-2xl animate-pulse" />
    );
  }

  return (
    <MapContainer
      center={gampongMerduatiCenter}
      zoom={GAMPONG_MERDUATI_ZOOM}
      maxBounds={acehBounds}
      maxBoundsViscosity={0.2}
      zoomControl={false}
      style={{ height: "500px", width: "100%" }}
      className="rounded-2xl"
    >
      {/* LayersControl — positioned topright */}
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked={true} name="Satelit (Esri)">
          <TileLayer
            attribution='Tiles © Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer checked={false} name="Jalan (OSM)">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer checked={false} name="Topografi (OTM)">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &a; <a href="http://viewfinderpanoramas.org">SRTM</a>'
            url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
          />
        </LayersControl.BaseLayer>

        {/* Batas Gampong Merduati — boundary resmi/OSM + fit + legenda */}
        {/* Source: OpenStreetMap contributors; Gampong Merduati, Kuta Raja, Banda Aceh */}

        {/* Batas Wilayah GeoJSON overlay */}
        {uploadedGeoJSON && (
          <LayersControl.Overlay checked={showGeoJSON} name="Batas Wilayah (GeoJSON)">
            <GeoJSON
              data={uploadedGeoJSON}
              pathOptions={geoJSONStyle}
              onEachFeature={onEachGeoJSONFeature}
            />
          </LayersControl.Overlay>
        )}

        {/* Batas Kabupaten polygon overlay */}
        {kabupatenGeoJSON && (
          <LayersControl.Overlay checked={showKabupaten} name="Batas Kabupaten">
            <GeoJSON
              data={kabupatenGeoJSON}
              pathOptions={kabupatenStyle}
            />
          </LayersControl.Overlay>
        )}
        {gampongMerduatiGeoJSON && (
          <LayersControl.Overlay checked={true} name="Batas Gampong Merduati">
            <GeoJSON
              key="batas-gampong-merduati"
              data={gampongMerduatiGeoJSON as never}
              pathOptions={gampongMerduatiStyle}
              onEachFeature={(_feature, layer) => layer.bindPopup("<strong>Gampong Merduati</strong><br/>Kec. Kuta Raja, Kota Banda Aceh")}
            />
          </LayersControl.Overlay>
        )}
      </LayersControl>

      {/* Navigation Controls — top-left */}
      <ZoomControls />
      <FullscreenControl />

      {/* Scalebar — bottom-left */}
      <ScalebarControl />

      {/* Cursor Coordinates — bottom-left, below scalebar */}
      <CursorCoordinates />

      {/* Unified Collapsible Panel — bottom-right (moved up) */}
      <UnifiedPanel
        areas={areas}
        filteredAreas={filteredAreas}
        setFilteredAreas={setFilteredAreas}
        showGeoJSON={showGeoJSON}
        showKabupaten={showKabupaten}
      />

      {/* Feature info */}
      <FeatureInfoHandler onSelectArea={() => {}} />

      {/* Markers — colored icons sync with legend colors */}
      {filteredAreas.map((area) => (
        <Marker
          key={area.id}
          position={[area.latitude, area.longitude]}
          icon={createColoredIcon(getProgramColor(area.program_type))}
        >
          <Popup>{renderInterventionPopup(area)}</Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}

export default function InterventionMap() {
  return <InterventionMapContent />;
}
