export const dynamic = "force-static";

import { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://lsmtimang.org";
const base = siteUrl.replace(/\/+$/, "");

type SitemapEntry = [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]];

// Rute publik konkret (bukan route dinamis [id]/[slug], bukan /admin, /api, /login).
// Diri dari `ls src/app/**/page.tsx` agar tidak ada URL 404 di sitemap.
const routes: SitemapEntry[] = [
  ["/", 1, "daily"],
  ["/berita", 0.9, "weekly"],
  ["/news", 0.9, "weekly"],
  ["/program", 0.9, "weekly"],
  ["/program/wilayah", 0.7, "monthly"],
  ["/dampak", 0.9, "weekly"],
  ["/dampak/wilayah-kerja", 0.8, "monthly"],
  ["/dampak/cerita", 0.8, "monthly"],
  ["/dampak/dokumentasi", 0.8, "monthly"],
  ["/dampak/laporan", 0.7, "monthly"],
  ["/dampak/laporan-tahunan", 0.7, "monthly"],
  ["/galeri", 0.8, "monthly"],
  ["/inisiatif", 0.7, "monthly"],
  ["/tentang", 0.9, "monthly"],
  ["/tentang-kami", 0.9, "monthly"],
  ["/about", 0.9, "monthly"],
  ["/about/program", 0.7, "monthly"],
  ["/about/program/wilayah", 0.6, "monthly"],
  ["/struktur-organisasi", 0.6, "monthly"],
  ["/kontak", 0.8, "monthly"],
  ["/donasi", 0.9, "monthly"],
  ["/experience", 0.6, "monthly"],
  ["/map", 0.7, "monthly"],
  ["/transparansi", 0.7, "monthly"],
  ["/vision", 0.6, "monthly"],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date().toISOString();
  return routes.map(([path, priority, changeFrequency]) => ({
    // `trailingSlash: true` (next.config.ts) menjadikan bentuk kanonik setiap
    // rute berakhiran "/" — sitemap harus sama supaya crawler tidak kena
    // redirect, dan tidak 404 di host statis yang tidak mengalihkan /berita
    // ke /berita/.
    url: `${base}${path === "/" ? "/" : `${path}/`}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
