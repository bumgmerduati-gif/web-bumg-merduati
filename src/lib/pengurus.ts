/**
 * Susunan pengurus — sumber data untuk halaman `/struktur-organisasi` dan
 * `/profil-bumg` ("Susunan Pengurus").
 *
 * Sumber resmi: `team_members` (= menu admin "Profil Tim / Anggota"), yang
 * menyimpan nama, jabatan, kategori, foto, dan bio sekaligus. `bumg_management`
 * adalah tabel lama yang sudah tidak dikelola admin; hanya dipakai sebagai
 * fallback bila `team_members` kosong/tak ada yang tampil.
 *
 * Logika dipusatkan di sini agar kedua halaman selalu menampilkan susunan,
 * foto, kategori, dan tautan profil yang identik.
 */

export interface PengurusSourceRow {
  id: number;
  name?: string | null;
  position?: string | null;
  /** Kolom kategori pada `team_members` (mis. "Pengurus Harian"). */
  role_category?: string | null;
  /** Kolom kategori pada `bumg_management` (mis. "Pengurus"). */
  category?: string | null;
  bio?: string | null;
  /** Foto pada `team_members`. */
  image_url?: string | null;
  /** Foto pada `bumg_management`. */
  photo_url?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  is_active?: boolean | null;
  is_visible?: boolean | null;
}

export interface PengurusMember {
  id: number;
  name: string;
  position: string;
  /** Kategori tampilan untuk pengelompokan — seragam di kedua halaman. */
  category: string;
  bio?: string | null;
  /** Foto final: foto pengurus → foto tim dengan nama sama → null. */
  photo?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  /** id di `team_members` bila orang ini punya halaman profil (`/team/<id>`). */
  profileId?: number | null;
  /** Sumber baris: pengurus BUMG atau tim lama. */
  source: "bumg" | "team";
}

/**
 * `bumg_management.category` dan `team_members.role_category` memakai kosakata
 * berbeda untuk kelompok yang sama ("Pengurus" vs "Pengurus Harian"). Tanpa
 * penyamaan, halaman menampilkan DUA bagian yang isinya satu kepengurusan.
 * Semua alias di sini dipetakan ke satu label tampilan.
 */
const CATEGORY_ALIASES: Record<string, string> = {
  pengurus: "Pengurus Harian",
  "pengurus harian": "Pengurus Harian",
  "pengurus inti": "Pengurus Harian",
  "pengurus bumg": "Pengurus Harian",
  "pengurus bumg merduati": "Pengurus Harian",
  "pengurus gampong": "Pengurus Harian",
  "badan pengurus": "Pengurus Harian",
  "badan pengurus harian": "Pengurus Harian",
};

/** Urutan bagian: pembina/penasehat di atas, lalu pengurus harian, sisanya sesuai data. */
const CATEGORY_ORDER = ["Pembina", "Penasehat", "Pengawas", "Pengurus Harian"];

/** Jabatan yang jelas bukan pengurus harian (penasihat/pengawas). */
function categoryFromPosition(position?: string | null): string | null {
  const value = (position || "").trim().toLowerCase();
  if (/^(penasehat|penasihat|dewan penasihat|dewan pengawas|pengawas)\b/.test(value)) {
    return "Penasehat";
  }
  return null;
}

function displayCategory(row: PengurusSourceRow): string {
  // Jabatan lebih dipercaya daripada kategori: seorang "Penasehat" tidak boleh
  // ikut masuk kelompok "Pengurus Harian" hanya karena kolom kategori salah isi.
  const fromPosition = categoryFromPosition(row.position);
  if (fromPosition) return fromPosition;

  const raw = (row.role_category || row.category || "").trim().replace(/\s+/g, " ");
  if (!raw) return "Pengurus Harian";
  return CATEGORY_ALIASES[raw.toLowerCase()] ?? raw;
}

function fromTeam(row: PengurusSourceRow): PengurusMember {
  return {
    id: row.id,
    name: (row.name || "").trim(),
    position: (row.position || "").trim(),
    category: displayCategory(row),
    bio: row.bio || null,
    photo: row.image_url || row.photo_url || null,
    period_start: row.period_start ?? null,
    period_end: row.period_end ?? null,
    profileId: row.id,
    source: "team",
  };
}

export function mergePengurus(
  bumgRows: PengurusSourceRow[] | null | undefined,
  teamRows: PengurusSourceRow[] | null | undefined
): PengurusMember[] {
  const teams = (teamRows || []).filter((row) => row.is_visible !== false);

  // Sumber resmi pengurus = `team_members` (Profil Tim / Anggota). Selama ada
  // minimal satu anggota tim yang tampil, daftar ini dipakai apa adanya agar
  // nama, jabatan, dan urutan selalu sama dengan panel Profil Tim / Anggota.
  if (teams.length > 0) return teams.map(fromTeam);

  // Fallback data lama: hanya dipakai bila `team_members` kosong/tak terlihat,
  // supaya halaman tidak kosong. Tabel `bumg_management` sudah tidak dikelola.
  return (bumgRows || [])
    .filter((row) => row.is_active !== false)
    .map((row) => ({
      id: row.id,
      name: (row.name || "").trim(),
      position: (row.position || "").trim(),
      category: displayCategory(row),
      bio: row.bio || null,
      photo: row.photo_url || null,
      period_start: row.period_start ?? null,
      period_end: row.period_end ?? null,
      profileId: null,
      source: "bumg" as const,
    }));
}

export interface PengurusGroup {
  category: string;
  members: PengurusMember[];
}

/**
 * Kelompokkan anggota per kategori untuk ditampilkan. Dipakai bersama oleh
 * `/struktur-organisasi` dan `/profil-bumg` supaya judul bagian, urutan, dan
 * jumlah anggotanya selalu sama.
 */
export function groupPengurus(members: PengurusMember[]): PengurusGroup[] {
  const groups = new Map<string, PengurusMember[]>();
  for (const member of members) {
    const list = groups.get(member.category);
    if (list) list.push(member);
    else groups.set(member.category, [member]);
  }

  const rank = (category: string) => {
    const index = CATEGORY_ORDER.indexOf(category);
    return index === -1 ? CATEGORY_ORDER.length : index;
  };

  // Array#sort stabil: kategori di luar daftar tetap urut sesuai display_order.
  return [...groups.entries()]
    .map(([category, list]) => ({ category, members: list }))
    .sort((a, b) => rank(a.category) - rank(b.category));
}
