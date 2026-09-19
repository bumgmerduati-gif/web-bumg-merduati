// src/lib/uploadMedia.ts
import { supabase } from "./supabaseClient";

export async function uploadMedia(file: File, bucket = "media"): Promise<string> {
  const fileName = `${Date.now()}_${file.name.replace(/\s+/g, "_")}`;
  const { error } = await supabase.storage.from(bucket).upload(fileName, file);
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
}