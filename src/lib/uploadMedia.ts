// src/lib/uploadMedia.ts
import { supabase } from "./supabaseClient";
import { optimizeImage } from "./optimizeImage";

export interface UploadMediaOptions {
  /** false = unggah file apa adanya (wajib untuk QRIS agar tetap bisa dipindai). */
  optimize?: boolean;
}

export async function uploadMedia(
  file: File,
  bucket = "media",
  options?: UploadMediaOptions
): Promise<string> {
  // Kompresi/resize di klien sebelum upload — nama file ikut file hasil
  // optimasi supaya ekstensi dan isi (mis. .webp) selalu konsisten.
  const uploadFile =
    options?.optimize === false ? file : await optimizeImage(file);
  const fileName = `${Date.now()}_${uploadFile.name.replace(/\s+/g, "_")}`;
  const { error } = await supabase.storage.from(bucket).upload(fileName, uploadFile);
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
}