/**
 * Social Media Cross-Posting Configuration
 *
 * Menentukan platform mana yang akan diterima postingan otomatis.
 * Nilai ini disimpan di company_info dan dipakai oleh sistem.
 *
 * Format: object dengan kunci platform dan nilai boolean/string.
 * Platform yang didukung: instagram, facebook, tiktok, twitter, youtube, whatsapp, linkedin
 */
export type SocialPlatform =
  | "instagram"
  | "facebook"
  | "tiktok"
  | "twitter"
  | "youtube"
  | "whatsapp"
  | "linkedin";

export interface SocialConnection {
  /** Nama platform (instagram, facebook, dll) */
  platform: SocialPlatform;
  /** URL/profil pengguna/contoh: @bumgmerduati atau https://instagram.com/bumgmerduati */
  handle: string;
  /** Token akses untuk posting otomatis (opsional, untuk fitur advanced) */
  accessToken?: string;
  /** Apakah platform ini aktif untuk cross-posting */
  isActive: boolean;
}

/**
 * Konfigurasi sosial media yang terhubung ke BUMG.
 * Diambil dari tabel public.company_info (field: instagram, facebook, tiktok, dll).
 *
 * @param supabase Referensi Supabase client (di-inject dari halaman admin)
 */
export const loadSocialConnections = async (
  supabase: any,
): Promise<SocialConnection[]> => {
  const { data, error } = await supabase.from("company_info").select("*").eq("id", 1).single();

  if (error || !data) return [];

  const connections: SocialConnection[] = [];

  // Instagram
  if (data.instagram) {
    connections.push({
      platform: "instagram",
      handle: data.instagram,
      isActive: true,
    });
  }

  // Facebook
  if (data.facebook) {
    connections.push({
      platform: "facebook",
      handle: data.facebook,
      isActive: true,
    });
  }

  // TikTok
  if (data.tiktok) {
    connections.push({
      platform: "tiktok",
      handle: data.tiktok,
      isActive: true,
    });
  }

  // Twitter (X)
  if (data.twitter) {
    connections.push({
      platform: "twitter",
      handle: data.twitter,
      isActive: true,
    });
  }

  // YouTube
  if (data.youtube) {
    connections.push({
      platform: "youtube",
      handle: data.youtube,
      isActive: true,
    });
  }

  // WhatsApp
  if (data.whatsapp) {
    connections.push({
      platform: "whatsapp",
      handle: data.whatsapp,
      isActive: true,
    });
  }

  // LinkedIn
  if (data.linkedin) {
    connections.push({
      platform: "linkedin",
      handle: data.linkedin,
      isActive: true,
    });
  }

  return connections;
};

/**
 * Format konten postingan agar ramah setiap platform.
 *
 * Setiap platform punya format/karakter limit berbeda:
 * - Instagram: 2200 karakter caption, dukungan hashtag, 30 hashtag max
 * - Facebook: 63202 karakter, dukungan link preview
 * - TikTok: 2200 karakter deskripsi, hashtag opsional
 * - Twitter/X: 280 karakter (atau 2500 untuk some cases)
 * - WhatsApp: tidak ada caption formal, hanya teks pesan
 * - LinkedIn: 3000 karakter deskripsi
 */
export const formatContentForPlatform = (
  content: string,
  platform: SocialPlatform,
  hashtags: string[] = [],
): string => {
  const maxChars = {
    instagram: 2200,
    facebook: 63202,
    tiktok: 2200,
    twitter: 280,
    youtube: 100,
    whatsapp: Infinity,
    linkedin: 3000,
  };

  const limit = maxChars[platform] ?? 2000;
  let formatted = content.slice(0, limit);

  // Tambahkan hashtag jika platform supportnya dan masih dalam limit
  if (hashtags.length > 0 && platform !== "whatsapp" && platform !== "linkedin") {
    const hashtagString = hashtags
      .slice(0, platform === "instagram" ? 30 : 10)
      .map((tag) => `#${tag.replace(/^#/, "")}`)
      .join(" ");

    // Pastikan ada spasi sebelum hashtag
    if (!formatted.endsWith(" ") && !formatted.endsWith("\n")) {
      formatted += " ";
    }
    formatted += hashtagString;
  }

  return formatted;
};

/**
 * Simpan postingan ke database dan trigger cross-posting ke platform yang terhubung.
 *
 * @param supabase Referensi Supabase client
 * @param postData Data postingan (title, content, image_url, dll)
 * @param selectedPlatforms Platform mana yang akan diposting (opsional; jika tidak dispecifikasi, pakai semua aktif)
 */
export const createPostAndCrossPost = async (
  supabase: any,
  postData: {
    title: string;
    content: string;
    image_url?: string;
    credit?: string;
    category_id?: number;
    program_id?: number;
    hashtags?: string[];
  },
  selectedPlatforms?: SocialPlatform[],
) => {
  // 1. Simpan postingan ke database dulu
  const { data: post, error: postError } = await supabase
    .from("posts")
    .insert({
      title: postData.title,
      content: postData.content,
      image_url: postData.image_url,
      credit: postData.credit,
      category_id: postData.category_id,
      program_id: postData.program_id,
      tags: postData.hashtags ? postData.hashtags : [],
    })
    .select()
    .single();

  if (postError) throw postError;

  // 2. Tentukan platform target
  const connections = await loadSocialConnections(supabase);
  const targets = selectedPlatforms
    ? connections.filter((c) => selectedPlatforms.includes(c.platform))
    : connections.filter((c) => c.isActive);

  // 3. Cross-post ke setiap platform yang terhubung
  for (const platform of targets) {
    try {
      const formattedContent = formatContentForPlatform(
        postData.content || postData.title,
        platform.platform,
        postData.hashtags || [],
      );

      // TODO: Integrasi API masing-masing platform di sini
      // Contoh struktur yang akan dikirim ke API:
      /*
      {
        platform: "instagram",
        message: formattedContent,
        image_url: postData.image_url,
        // Untuk IG: perlu media object, caption, etc.
      }
      */

      // Untuk sekarang, hanya log dan catat bahwa cross-posting dilakukan
      await supabase.from("post_crosspost_log").insert({
        post_id: post.id,
        platform: platform.platform,
        status: "pending",
        posted_at: new Date().toISOString(),
        content_sent: formattedContent,
      });

      // TODO: Panggil API platform di sini setelah implementasi lengkap
      // await callPlatformApi(platform.platform, { message: formattedContent, image_url: postData.image_url });
    } catch (err) {
      console.error(`Gagal cross-post ke ${platform.platform}:`, err);
      await supabase.from("post_crosspost_log").insert({
        post_id: post.id,
        platform: platform.platform,
        status: "failed",
        error: err instanceof Error ? err.message : "unknown error",
      });
    }
  }

  return { post, crossPosted: targets.length > 0 };
};
