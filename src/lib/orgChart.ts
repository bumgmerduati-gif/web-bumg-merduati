/**
 * Bagan organisasi otomatis (`/struktur-organisasi`).
 *
 * Data pengurus hanya menyimpan nama + jabatan (teks bebas), bukan relasi
 * atasan-bawahan. Karena itu hierarki diturunkan dari jabatan:
 *
 *   level 0 — Ketua / Direktur (pimpinan puncak)
 *   level 1 — Wakil Ketua/Direktur, Sekretaris, Bendahara, Koordinator/Kepala/Manajer
 *   level 2 — anggota/staf/pelaksana (jabatan lain)
 *
 * Aturan penempatan:
 *  - "Penasehat", "Pembina", "Pengawas", dan "Dewan …" dipisahkan dari garis
 *    komando (bukan atasan langsung) agar bagan tidak menyesatkan;
 *  - seorang anggota ditempatkan di bawah pejabat terdekat dengan level lebih
 *    tinggi yang muncul sebelumnya (display_order), sehingga "Anggota Bidang X"
 *    ikut koordinatornya bila urutannya benar;
 *  - bila tidak ada Ketua, pejabat level 1 menjadi puncak bagan;
 *  - lebih dari satu Ketua menghasilkan beberapa puncak (tidak dipaksa satu akar).
 *
 * Semua fungsi murni (tanpa React/DOM) supaya bisa diuji di tests/.
 */

import type { PengurusMember } from "./pengurus";

export interface OrgTreeNode {
  member: PengurusMember;
  /** 0 = pimpinan puncak, 1 = pengurus harian, 2 = anggota/pelaksana. */
  level: number;
  children: OrgTreeNode[];
}

export interface OrgChart {
  /** Dewan penasehat/pembina/pengawas — ditampilkan terpisah di atas bagan. */
  advisors: PengurusMember[];
  /** Puncak bagan; biasanya satu (Ketua), bisa lebih bila data belum rapi. */
  roots: OrgTreeNode[];
  /** Jumlah anggota yang masuk garis komando (tanpa penasehat). */
  memberCount: number;
}

/** Jabatan penasihat/pengawas: di luar garis komando. */
const ADVISOR_PATTERN = /^(penasehat|penasihat|pembina|pengawas|dewan\s+(penasihat|pengawas|pembina|kehormatan))\b/i;

/** Wakil ketua/wakil sekretaris: selalu satu tingkat di bawah pimpinan. */
const DEPUTY_PATTERN = /\bwakil\b/i;

/** Pimpinan puncak. */
const CHAIR_PATTERN = /\b(ketua|direktur)\b/i;

/** Jabatan struktural satu tingkat di bawah ketua. */
const OFFICER_PATTERN = /\b(sekretaris|bendahara|koordinator|kepala|manajer|manager|ketua\s+(bidang|divisi|unit|seksi|urusan))\b/i;

export const MAX_ORG_LEVEL = 2;

export function isAdvisor(position?: string | null): boolean {
  return ADVISOR_PATTERN.test((position || "").trim());
}

/** Turunkan level jabatan; jabatan kosong/asing dianggap anggota biasa. */
export function orgLevel(position?: string | null): number {
  const value = (position || "").trim();
  if (!value) return MAX_ORG_LEVEL;
  if (DEPUTY_PATTERN.test(value)) return 1;
  // "Ketua Bidang/Divisi/Unit" adalah jabatan struktural, bukan pimpinan puncak,
  // jadi diperiksa sebelum pola "ketua".
  if (OFFICER_PATTERN.test(value)) return 1;
  if (CHAIR_PATTERN.test(value)) return 0;
  return MAX_ORG_LEVEL;
}

export function buildOrgChart(members: PengurusMember[]): OrgChart {
  const advisors: PengurusMember[] = [];
  const command: PengurusMember[] = [];

  for (const member of members) {
    if (isAdvisor(member.position)) advisors.push(member);
    else command.push(member);
  }

  // Urutkan per level tanpa mengacak urutan di dalam level yang sama
  // (display_order tetap dihormati).
  const ordered = command
    .map((member, index) => ({ member, index, level: orgLevel(member.position) }))
    .sort((a, b) => a.level - b.level || a.index - b.index);

  const roots: OrgTreeNode[] = [];
  const stack: OrgTreeNode[] = [];

  for (const { member, level } of ordered) {
    const node: OrgTreeNode = { member, level, children: [] };
    // Naik ke atasan terdekat yang levelnya lebih tinggi.
    while (stack.length > 0 && stack[stack.length - 1].level >= level) stack.pop();
    if (stack.length > 0) stack[stack.length - 1].children.push(node);
    else roots.push(node);
    stack.push(node);
  }

  return { advisors, roots, memberCount: command.length };
}
