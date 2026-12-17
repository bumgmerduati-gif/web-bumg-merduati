"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabaseClient";
import { uploadMedia } from "@/lib/uploadMedia";

interface SiteSetting {
  key: string;
  value: string;
}

export default function LogoManager() {
  const [logoSimbol, setLogoSimbol] = useState<string>("");
  const [logoFont, setLogoFont] = useState<string>("");
  const [tagline, setTagline] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStatus, setUploadStatus] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [fileSimbol, setFileSimbol] = useState<File | null>(null);
  const [fileFont, setFileFont] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  async function fetchSettings() {
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .in("key", ["logo_symbol", "logo_font", "tagline"]);

    if (error) {
      console.error("Gagal mengambil setting:", error);
      setSettingsLoaded(false);
      setUploadStatus({ type: 'error', text: 'Gagal memuat pengaturan lama. Simpan diblokir agar tidak menimpa data.' });
      return;
    }

    data?.forEach((item: SiteSetting) => {
      if (item.key === "logo_symbol") setLogoSimbol(item.value);
      if (item.key === "logo_font") setLogoFont(item.value);
      if (item.key === "tagline") setTagline(item.value);
    });
    setSettingsLoaded(true);
  }

  useEffect(() => {
    fetchSettings();
  }, []);

  const uploadFile = async (file: File, _folder: string): Promise<string> => {
    let progress = 0;
    const progressInterval = setInterval(() => {
      progress += 10;
      if (progress <= 90) {
        setUploadProgress(progress);
      }
    }, 200);

    try {
      // Logo sengaja TIDAK dikompres: jaga ketajaman teks/logo merek
      // (dan file logo biasanya kecil sehingga tidak jadi beban).
      // PNG/JPG/WebP masuk ke hosting cPanel; SVG tetap fallback Supabase.
      const publicUrl = await uploadMedia(file, "media", { optimize: false });
      clearInterval(progressInterval);
      setUploadProgress(100);
      return publicUrl;
    } catch (err) {
      clearInterval(progressInterval);
      throw err;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!settingsLoaded) {
      setUploadStatus({ type: 'error', text: 'Pengaturan lama belum berhasil dimuat. Simpan diblokir agar tidak menimpa data.' });
      return;
    }

    setLoading(true);
    setIsUploading(true);
    setUploadProgress(0);
    setUploadStatus(null);

    try {
      let simbolUrl = logoSimbol;
      let fontUrl = logoFont;

      if (fileSimbol) {
        setUploadStatus({ type: 'info', text: 'Mengupload logo simbol...' });
        simbolUrl = await uploadFile(fileSimbol, "simbol");
        setFileSimbol(null);
      }

      if (fileFont) {
        setUploadStatus({ type: 'info', text: 'Mengupload logo font...' });
        fontUrl = await uploadFile(fileFont, "font");
        setFileFont(null);
      }

      setUploadStatus({ type: 'info', text: 'Menyimpan ke database...' });

      // UPSERT dengan onConflict yang benar
      const updates = [
        { key: "logo_symbol", value: simbolUrl },
        { key: "logo_font", value: fontUrl },
        { key: "tagline", value: tagline },
      ];

      for (const item of updates) {
        // Gunakan upsert dengan onConflict untuk menghindari duplicate key
        const { error } = await supabase
          .from("site_settings")
          .upsert(
            { key: item.key, value: item.value, updated_at: new Date().toISOString() },
            { onConflict: 'key' }
          );
        if (error) throw error;
      }

      setUploadStatus({ type: 'success', text: '✅ Logo dan branding berhasil diperbarui!' });
      setUploadProgress(100);
      
      setTimeout(() => {
        setUploadProgress(0);
        setIsUploading(false);
      }, 2000);
      
      fetchSettings();
      
      // Beri waktu untuk refresh di navbar
      setTimeout(() => {
        window.location.reload();
      }, 1500);
      
    } catch (err: any) {
      setUploadStatus({ type: 'error', text: '❌ Gagal menyimpan: ' + err.message });
      setUploadProgress(0);
      setIsUploading(false);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'simbol' | 'font') => {
    const file = e.target.files?.[0] || null;
    if (!file) return;

    if (type === 'simbol') {
      setFileSimbol(file);
      setUploadStatus({ type: 'info', text: `File simbol siap: ${file.name}` });
    } else {
      setFileFont(file);
      setUploadStatus({ type: 'info', text: `File font siap: ${file.name}` });
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-6">
      <h2 className="text-sm font-bold text-gray-900 border-b pb-2">Kelola Logo & Branding</h2>

      {uploadStatus && (
        <div className={`p-3 rounded-lg text-sm ${
          uploadStatus.type === 'success' ? 'bg-[#DBEAFE] text-[#1565C0]' :
          uploadStatus.type === 'error' ? 'bg-red-100 text-red-700' :
          'bg-[#DBEAFE] text-[#1565C0]'
        }`}>
          {uploadStatus.text}
        </div>
      )}

      {isUploading && (
        <div className="w-full">
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div 
              className={`h-2.5 rounded-full transition-all duration-300 ${
                uploadProgress === 100 ? 'bg-[#1565C0]' : 'bg-[#1565C0]'
              }`}
              style={{ width: `${uploadProgress}%` }}
            ></div>
          </div>
          <p className="text-xs text-gray-500 mt-1">{uploadProgress}%</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="border border-gray-200 rounded-xl p-6 bg-gray-50 flex flex-col items-center">
          <p className="text-sm font-medium text-[#1565C0] text-center">
            {tagline || 'Kolaborasi - Berkelanjutan - Inklusi - Resiliensi'}
          </p>
          <p className="text-[10px] text-gray-500 mt-1">Preview tagline branding</p>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Logo Simbol (kiri)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => handleFileChange(e, 'simbol')}
            className="w-full text-xs text-gray-500 border rounded-lg p-2"
            disabled={isUploading}
          />
          <p className="text-[10px] text-gray-500 mt-1">Ukuran ideal: 40-60px tinggi. Format PNG/SVG.</p>
          {fileSimbol && (
            <p className="text-[10px] text-[#1565C0] mt-1">📎 {fileSimbol.name} siap diupload</p>
          )}
          {logoSimbol && !fileSimbol && (
            <p className="text-[10px] text-gray-500 mt-1">Logo saat ini: {logoSimbol.split('/').pop()}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Logo Font (kanan)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => handleFileChange(e, 'font')}
            className="w-full text-xs text-gray-500 border rounded-lg p-2"
            disabled={isUploading}
          />
          <p className="text-[10px] text-gray-500 mt-1">Ukuran ideal: 40-60px tinggi. Format PNG/SVG.</p>
          {fileFont && (
            <p className="text-[10px] text-[#1565C0] mt-1">📎 {fileFont.name} siap diupload</p>
          )}
          {logoFont && !fileFont && (
            <p className="text-[10px] text-gray-500 mt-1">Logo saat ini: {logoFont.split('/').pop()}</p>
          )}
        </div>

        <div>
          <input
            type="text"
            required
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full border rounded-lg p-2 text-sm"
            placeholder="Kolaborasi - Berkelanjutan - Inklusi - Resiliensi"
            disabled={isUploading}
          />
          <p className="text-[10px] text-gray-500 mt-1">Akan muncul di bawah logo di navbar.</p>
        </div>

        <button
          type="submit"
          disabled={loading || isUploading}
          className="bg-[#1565C0] text-white font-bold text-sm px-6 py-2 rounded-lg hover:bg-[#142D4E] disabled:opacity-50 transition-colors w-full md:w-auto"
        >
          {isUploading ? `Mengupload... ${uploadProgress}%` : loading ? 'Menyimpan...' : 'Simpan Logo & Branding'}
        </button>
      </form>

      <div className="border-t border-gray-200 pt-4">
        <h3 className="text-xs font-bold text-gray-700 mb-2">Petunjuk</h3>
        <ul className="text-xs text-gray-500 space-y-1 list-disc pl-4">
          <li>Logo Simbol dan Font akan digabung secara horizontal di navbar.</li>
          <li>Tagline akan muncul di <strong>sebelah kanan</strong> logo font.</li>
          <li>Gunakan gambar dengan background transparan (PNG/SVG) untuk hasil terbaik.</li>
          <li>Upload file baru akan menggantikan logo lama.</li>
        </ul>
      </div>
    </div>
  );
}