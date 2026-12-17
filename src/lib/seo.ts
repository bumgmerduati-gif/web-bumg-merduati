import type { Metadata } from "next";
import { findLocalOrRemoteRow } from "@/lib/staticParams";
import { stripHtmlTags } from "@/lib/plainText";

/**
 * Helper metadata untuk rute dinamis (`/berita/[id]`, `/program/[id]`, dst.)
 * pada static export. Membaca baris data dari Supabase (bila terpasang) dengan
 * fallback ke `public/recovery-data/*.json` — lihat `findLocalOrRemoteRow`.
 *
 * Tanpa `generateMetadata`, tautan yang dibagikan ke media sosial / hasil
 * pencarian hanya memakai metadata root (judul "BUMG Taman Siswa Merduati").
 */

const FALLBACK_IMAGE = "/og-image.png";
const DESCRIPTION_LIMIT = 160;

/** Ambil nilai teks pertama yang terisi dari daftar kolom. */
function firstText(row: Record<string, unknown>, fields: string[]): string {
  for (const field of fields) {
    const value = row[field];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return "";
}

/** Bersihkan HTML lalu potong ke panjang wajar untuk deskripsi meta. */
export function clampDescription(text: string): string {
  const clean = stripHtmlTags(text);
  if (clean.length <= DESCRIPTION_LIMIT) return clean;
  return `${clean.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
}

/**
 * Foto lama hasil upload di lingkungan pengembangan menyimpan origin
 * `http://127.0.0.1:8080` di database. Metadata OG tidak melewati lapisan
 * rewrite klien, jadi origin lokal diganti origin situs saat build.
 */
function normalizeMediaUrl(url: string): string {
  const match = url.match(
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/uploads\/[^\s"'<>]+)$/i
  );
  if (!match) return url;
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  return base ? `${base}${match[1]}` : url;
}

interface RowMetadataOptions {
  table: string;
  column: string;
  value: string;
  /** Path kanonik (berakhiran "/" mengikuti trailingSlash), mis. "/berita/16/". */
  path: string;
  titleFields: string[];
  descriptionFields: string[];
  imageField?: string;
  /** Judul dipakai bila baris tidak ditemukan (mis. placeholder "0"). */
  fallbackTitle?: string;
}

/**
 * Susun `Metadata` (title, description, OpenGraph, Twitter) dari satu baris
 * data. Selalu aman dipanggil saat build: kegagalan remote/kosong tidak
 * menggagalkan export karena judul fallback disediakan.
 */
export async function buildRowMetadata({
  table,
  column,
  value,
  path,
  titleFields,
  descriptionFields,
  imageField,
  fallbackTitle = "Halaman Tidak Ditemukan",
}: RowMetadataOptions): Promise<Metadata> {
  const row = await findLocalOrRemoteRow(table, column, value);

  const title = row ? firstText(row, titleFields) : "";
  const description = row ? clampDescription(firstText(row, descriptionFields)) : "";
  const image =
    row && imageField
      ? normalizeMediaUrl(firstText(row, [imageField])) || FALLBACK_IMAGE
      : FALLBACK_IMAGE;
  const finalTitle = title || fallbackTitle;

  return {
    title: finalTitle,
    description: description || undefined,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      title: finalTitle,
      description: description || undefined,
      images: [{ url: image, alt: finalTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: finalTitle,
      description: description || undefined,
      images: [image],
    },
  };
}

/**
 * Metadata standar untuk halaman statis yang komponennya berupa Client
 * Component (dibungkus server `page.tsx`). Menyertakan canonical + OpenGraph
 * + Twitter agar tautan yang dibagikan tidak hanya memakai judul root.
 */
export function staticPageMetadata(
  title: string,
  description: string,
  path: string
): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      title,
      description,
      images: [{ url: FALLBACK_IMAGE, alt: "Logo BUMG Taman Siswa Merduati" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [FALLBACK_IMAGE],
    },
  };
}

