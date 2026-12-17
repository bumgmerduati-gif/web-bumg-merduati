"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import {
  FaUpload,
  FaTrash,
  FaEdit,
  FaSave,
  FaTimes,
  FaCheck,
  FaDownload,
  FaMap,
  FaExclamationCircle,
  FaCheckCircle,
  FaSort,
} from "react-icons/fa";

interface StorageItem {
  name: string;
  id: string;
  updated_at: string;
  metadata: {
    size?: number;
    mimetype?: string;
  };
}

interface MapLayer {
  id: number;
  name: string;
  description: string;
  file_name: string;
  file_type: string;
  layer_type: "boundary" | "kabupaten";
  is_active: boolean;
  display_order: number;
  style_settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export default function MapLayersManager() {
  const [layers, setLayers] = useState<MapLayer[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Form state for add/edit
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formLayerType, setFormLayerType] = useState<"boundary" | "kabupaten">("boundary");
  const [formIsActive, setFormIsActive] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);

  const loadLayers = async () => {
    setLoading(true);
    try {
      const { data, error: fetchError } = await supabase
        .from("map_layers")
        .select("*")
        .order("display_order", { ascending: true })
        .order("id", { ascending: false });

      if (fetchError) {
        setError(fetchError.message);
        setLoading(false);
        return;
      }

      setLayers(data || []);
      console.log("[MapLayersManager] loadLayers result:", { count: (data || []).length, data });
    } catch (err: any) {
      setError(err.message || "Gagal memuat layer");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLayers();

    const channel = supabase
      .channel("map_layers_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "map_layers" },
        loadLayers
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Also sync with storage for file uploads
  const loadStorageFiles = async () => {
    const { data: listData, error: listError } = await supabase
      .storage
      .from("media")
      .list("", { limit: 200 });

    if (listError) {
      console.warn("Storage list error:", listError);
    }

    return (listData || [])
      .filter((item) => item.name.endsWith(".geojson") || item.name.endsWith(".json"))
      .filter((item) => !item.name.startsWith("_inactive_"));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccess(null);
    const file = e.target.files?.[0] || null;
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!["geojson", "json", "kml", "kmz", "shp"].includes(ext)) {
      setError(
        "Format file tidak didukung. Gunakan GeoJSON (.geojson/.json) atau Shapefile (.shp/.kml/.kmz)"
      );
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const fileName = `${Date.now()}_${selectedFile.name.replace(/\s+/g, "_")}`;
      console.log("[MapLayersManager] Starting upload:", { fileName });

      const { error: uploadError } = await supabase.storage
        .from("media")
        .upload(fileName, selectedFile);

      console.log("[MapLayersManager] Storage upload result:", { uploadError });
      if (uploadError) throw uploadError;

      // Create map_layers record
      const layerName = formName || selectedFile.name.replace(/\.[^/.]+$/, "");
      console.log("[MapLayersManager] Inserting map_layers record:", { layerName, file_name: fileName, layer_type: formLayerType });
      const { error: insertError, data: insertData } = await supabase.from("map_layers").insert([
        {
          name: layerName,
          description: formDescription || "",
          file_name: fileName,
          file_type: selectedFile.name.split(".").pop() || "geojson",
          layer_type: formLayerType,
          is_active: formIsActive,
          display_order: layers.length,
          style_settings: {},
        },
      ]);

      console.log("[MapLayersManager] Insert result:", { insertError, insertData });
      if (insertError) throw insertError;

      setSuccess(`Layer "${layerName}" berhasil diupload dan terhubung ke peta!`);
      setSelectedFile(null);
      setFormName("");
      setFormDescription("");
      setFormLayerType("boundary");
      setFormIsActive(true);
      await loadLayers();
    } catch (err: any) {
      setError(err.message || "Gagal mengupload layer");
    } finally {
      setUploading(false);
    }
  };

  const handleEdit = (layer: MapLayer) => {
    setEditingId(layer.id);
    setFormName(layer.name);
    setFormDescription(layer.description || "");
    setFormLayerType(layer.layer_type);
    setFormIsActive(layer.is_active);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormName("");
    setFormDescription("");
    setFormLayerType("boundary");
    setFormIsActive(true);
  };

  const handleSaveEdit = async () => {
    if (!formName.trim()) {
      alert("Nama layer wajib diisi!");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("map_layers")
        .update({
          name: formName,
          description: formDescription || "",
          layer_type: formLayerType,
          is_active: formIsActive,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingId!);

      if (updateError) throw updateError;

      setSuccess(`Layer "${formName}" berhasil diperbarui!`);
      handleCancelEdit();
      await loadLayers();
    } catch (err: any) {
      setError(err.message || "Gagal memperbarui layer");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (layer: MapLayer) => {
    if (!confirm(`Yakin ingin menghapus layer "${layer.name}"?`)) return;

    setLoading(true);
    try {
      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from("media")
        .remove([layer.file_name]);

      if (storageError) console.warn("Storage delete warning:", storageError);

      // Delete from database
      const { error: dbError } = await supabase
        .from("map_layers")
        .delete()
        .eq("id", layer.id);

      if (dbError) throw dbError;

      setSuccess(`Layer "${layer.name}" berhasil dihapus!`);
      await loadLayers();
    } catch (err: any) {
      setError(err.message || "Gagal menghapus layer");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (layer: MapLayer) => {
    const { data } = supabase.storage.from("media").getPublicUrl(layer.file_name);
    window.open(data.publicUrl, "_blank");
  };

  const handleToggleActive = async (layer: MapLayer) => {
    setLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("map_layers")
        .update({
          is_active: !layer.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", layer.id);

      if (updateError) throw updateError;

      setSuccess(
        `Layer "${layer.name}" ${!layer.is_active ? "diaktifkan" : "dinonaktifkan"}!`
      );
      await loadLayers();
    } catch (err: any) {
      setError(err.message || "Gagal mengubah status layer");
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (layerId: number, direction: "up" | "down") => {
    const currentIndex = layers.findIndex((l) => l.id === layerId);
    if (
      (direction === "up" && currentIndex === 0) ||
      (direction === "down" && currentIndex === layers.length - 1)
    )
      return;

    const newIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    const newOrder = [...layers];
    [newOrder[currentIndex], newOrder[newIndex]] = [
      newOrder[newIndex],
      newOrder[currentIndex],
    ];

    const updates = newOrder.map((layer, idx) => ({
      id: layer.id,
      display_order: idx,
    }));

    setLoading(true);
    try {
      const { error: updateError } = await supabase
        .from("map_layers")
        .upsert(updates, { onConflict: "id" });

      if (updateError) throw updateError;

      setSuccess("Urutan layer berhasil diperbarui!");
      await loadLayers();
    } catch (err: any) {
      setError(err.message || "Gagal mengubah urutan layer");
    } finally {
      setLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      if (!["geojson", "json", "kml", "kmz", "shp"].includes(ext)) {
        setError(
          "Format file tidak didukung. Gunakan GeoJSON (.geojson/.json) atau Shapefile (.shp/.kml/.kmz)"
        );
        return;
      }
      setError(null);
      setSuccess(null);
      setSelectedFile(file);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">
        🗺️ Kelola Layer & Batas Peta
      </h2>

      {error && (
        <div className="p-3 rounded-lg bg-red-100 text-red-700 text-sm flex items-center gap-2">
          <FaExclamationCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      {success && (
        <div className="p-3 rounded-lg bg-[#DBEAFE] text-[#1565C0] text-sm flex items-center gap-2">
          <FaCheckCircle className="w-4 h-4" />
          {success}
        </div>
      )}

      {/* Upload Area */}
      <div
        className={`border-2 border-dashed rounded-xl p-6 text-center transition-all ${
          isDragOver
            ? "border-[#1565C0] bg-[#DBEAFE]/50"
            : "border-gray-300 hover:border-gray-400"
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept=".geojson,.json,.shp,.kml,.kmz"
          onChange={handleFileSelect}
          className="hidden"
          id="geojson-upload"
        />
        <label
          htmlFor="geojson-upload"
          className="cursor-pointer flex flex-col items-center gap-3"
        >
          <FaMap className="w-8 h-8 text-gray-500" />
          <div>
            <span className="text-sm font-bold text-gray-700">
              {selectedFile ? selectedFile.name : "Pilih file GeoJSON atau Shapefile"}
            </span>
            <p className="text-[10px] text-gray-500 mt-1">
              Format yang didukung: .geojson, .json, .shp, .kml, .kmz
            </p>
          </div>
        </label>
      </div>

      {/* Layer Metadata Form for new upload */}
      {selectedFile && (
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Nama Layer
            </label>
            <input
              type="text"
              value={formName || selectedFile.name.replace(/\.[^/.]+$/, "")}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Nama layer..."
              className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1565C0]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Tipe Layer
            </label>
            <select
              value={formLayerType}
              onChange={(e) =>
                setFormLayerType(e.target.value as "boundary" | "kabupaten")
              }
              className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1565C0]"
            >
              <option value="boundary">Batas Wilayah</option>
              <option value="kabupaten">Batas Kabupaten</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Deskripsi
            </label>
            <input
              type="text"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Deskripsi layer..."
              className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1565C0]"
            />
          </div>
          <div className="col-span-2 flex items-center gap-2">
            <label className="flex items-center gap-1 cursor-pointer">
              <input
                type="checkbox"
                checked={formIsActive}
                onChange={(e) => setFormIsActive(e.target.checked)}
                className="w-3 h-3 rounded text-[#1565C0]"
              />
              <span className="text-xs text-gray-600">Aktif</span>
            </label>
            <button
              onClick={handleUpload}
              disabled={uploading}
              className="ml-auto bg-[#1565C0] text-white font-bold text-xs px-4 py-1.5 rounded-lg hover:bg-[#142D4E] disabled:opacity-50 transition-colors flex items-center gap-1"
            >
              {uploading ? "Mengunggah..." : (
                <>
                  <FaUpload className="w-3 h-3" /> Upload
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Layer List */}
      <div>
        <h3 className="text-xs font-bold text-gray-700 mb-2">
          Layer Tersimpan ({layers.length})
        </h3>
        {loading ? (
          <p className="text-xs text-gray-500">Memuat...</p>
        ) : layers.length === 0 ? (
          <p className="text-xs text-gray-500 py-4 text-center">
            Belum ada layer. Upload file GeoJSON untuk menambahkan batas wilayah.
          </p>
        ) : (
          <div className="divide-y space-y-2 max-h-[400px] overflow-y-auto pr-2">
            {layers.map((layer, idx) => (
              <div key={layer.id} className="pt-2 flex items-center justify-between">
                {editingId === layer.id ? (
                  // Edit mode form
                  <div className="flex-1 grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1565C0]"
                      placeholder="Nama"
                    />
                    <select
                      value={formLayerType}
                      onChange={(e) =>
                        setFormLayerType(e.target.value as "boundary" | "kabupaten")
                      }
                      className="px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1565C0]"
                    >
                      <option value="boundary">Batas Wilayah</option>
                      <option value="kabupaten">Batas Kabupaten</option>
                    </select>
                    <input
                      type="text"
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className="col-span-2 px-2 py-1 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1565C0]"
                      placeholder="Deskripsi"
                    />
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={formIsActive}
                        onChange={(e) => setFormIsActive(e.target.checked)}
                        className="w-3 h-3 rounded text-[#1565C0]"
                      />
                      <span className="text-xs text-gray-600">Aktif</span>
                    </label>
                    <div className="flex gap-1 col-span-2">
                      <button
                        onClick={handleSaveEdit}
                        className="flex-1 px-2 py-1 bg-[#1565C0] text-white rounded-lg hover:bg-[#142D4E] transition-colors"
                        title="Simpan"
                      >
                        <FaSave className="w-3 h-3 mx-auto" />
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        className="flex-1 px-2 py-1 bg-gray-300 text-gray-600 rounded-lg hover:bg-gray-400 transition-colors"
                        title="Batal"
                      >
                        <FaTimes className="w-3 h-3 mx-auto" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <FaMap className="w-4 h-4 text-[#1565C0]" />
                      <span className="text-sm font-medium text-gray-800 truncate">
                        {layer.name}
                      </span>
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded-full ${
                          layer.is_active
                            ? "bg-[#DBEAFE] text-[#1565C0]"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {layer.is_active ? "Aktif" : "Non-aktif"}
                      </span>
                      <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded">
                        {layer.layer_type === "kabupaten"
                          ? "🏛️ Kabupaten"
                          : "📍 Wilayah"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                        {layer.file_type}
                      </span>
                      <span className="text-[10px] text-gray-500 truncate max-w-[120px]">
                        {layer.file_name}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {new Date(layer.updated_at).toLocaleDateString("id-ID")}
                      </span>
                    </div>
                    {layer.description && (
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        {layer.description}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                  <button
                    onClick={() => handleReorder(layer.id, "down")}
                    disabled={idx === layers.length - 1 || editingId !== null}
                    className="p-1 text-gray-500 hover:text-gray-600 disabled:opacity-30"
                    title="Turunkan urutan"
                  >
                    <FaSort className="w-3 h-3 rotate-180" />
                  </button>
                  <button
                    onClick={() => handleReorder(layer.id, "up")}
                    disabled={idx === 0 || editingId !== null}
                    className="p-1 text-gray-500 hover:text-gray-600 disabled:opacity-30"
                    title="Naikkan urutan"
                  >
                    <FaSort className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(layer)}
                    className="p-1 text-gray-500 hover:text-[#1565C0]"
                    title={layer.is_active ? "Nonaktifkan" : "Aktifkan"}
                  >
                    <FaCheckCircle
                      className={`w-3 h-3 ${
                        layer.is_active ? "text-[#1565C0]" : "text-gray-300"
                      }`}
                    />
                  </button>
                  <button
                    onClick={() => handleDownload(layer)}
                    className="p-1 text-gray-500 hover:text-gray-600"
                    title="Unduh"
                  >
                    <FaDownload className="w-3 h-3" />
                  </button>
                  {editingId === layer.id ? null : (
                    <button
                      onClick={() => handleEdit(layer)}
                      className="p-1 text-gray-500 hover:text-[#1565C0]"
                      title="Edit"
                    >
                      <FaEdit className="w-3 h-3" />
                    </button>
                  )}
                  {editingId !== layer.id && (
                    <button
                      onClick={() => handleDelete(layer)}
                      className="p-1 text-red-400 hover:text-red-600"
                      title="Hapus"
                    >
                      <FaTrash className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="border-t pt-4">
        <h3 className="text-xs font-bold text-gray-700 mb-2">Petunjuk</h3>
        <ul className="text-[10px] text-gray-500 space-y-1 list-disc pl-4">
          <li>
            Layer aktif (is_active = true) akan otomatis muncul di peta intervensi
          </li>
          <li>
            Layer dengan tipe &quot;Batas Kabupaten&quot; ditampilkan sebagai polygon overlay
          </li>
          <li>
            Gunakan tombol edit untuk mengubah nama, tipe, dan status layer
          </li>
          <li>
            Hapus layer akan menghapus file dari storage dan database
          </li>
        </ul>
      </div>
    </div>
  );
}
