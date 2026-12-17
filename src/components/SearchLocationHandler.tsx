"use client";

import React, { useState } from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";
import { fetchJsonOptional } from "@/lib/fetchJson";

interface SearchResult {
  display_name: string;
  lat: string;
  lon: string;
}

interface SearchLocationHandlerProps {
  onSearchResult?: (lat: number, lng: number, name: string) => void;
}

export default function SearchLocationHandler({ onSearchResult }: SearchLocationHandlerProps) {
  const map = useMap();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const handleSearch = async (q: string) => {
    if (!q.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }

    setSearchLoading(true);
    try {
      // fetchJsonOptional: Nominatim kadang menjawab HTML error (rate limit /
      // diblokir tanpa User-Agent) — jangan biarkan SyntaxError JSON.parse
      // mentah lolos ke console.
      const data = await fetchJsonOptional<SearchResult[]>(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          q
        )}&addressdetails=1&limit=5&polygongeometries=0&namedetails=1`,
        {
          headers: {
            "User-Agent": "bumgmerduati-webgis/1.0",
          },
        }
      );
      setSearchResults(data || []);
      setShowSearchResults(true);
    } catch (error) {
      console.error("Geocoding error:", error);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSearchResult = (result: SearchResult) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    map.setView([lat, lng], Math.max(map.getZoom(), 10), { animate: true });

    const marker = L.marker([lat, lng], {
      icon: L.divIcon({
        className: "search-result-marker",
        html: `<div class="w-5 h-5 bg-[#10b981] border-2 border-white rounded-full shadow-lg"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    }).addTo(map);

    setTimeout(() => marker.removeFrom(map), 3000);
    setShowSearchResults(false);
    setSearchQuery("");

    if (onSearchResult) {
      onSearchResult(lat, lng, result.display_name);
    }
  };

  return (
    <div className="mb-3">
      <p className="font-medium text-gray-700 mb-1 text-xs">🔍 Cari Lokasi</p>
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            handleSearch(e.target.value);
          }}
          onFocus={() => {
            if (searchResults.length > 0) setShowSearchResults(true);
          }}
          placeholder="Ketik lokasi..."
          className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#026FA8] bg-white"
        />
        <span className="absolute right-1 top-1/2 -translate-y-1/2 text-gray-500 text-xs">
          {searchLoading ? "⏳" : "🔍"}
        </span>
        {showSearchResults && searchResults.length > 0 && (
          <div className="absolute top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-xl max-h-40 overflow-y-auto z-[500] text-xs">
            {searchResults.map((r, i) => (
              <button
                key={i}
                onClick={() => handleSearchResult(r)}
                className="w-full text-left px-2 py-1.5 hover:bg-[#0D3B66]/10 transition-colors text-gray-700"
              >
                <div className="truncate">{r.display_name}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
