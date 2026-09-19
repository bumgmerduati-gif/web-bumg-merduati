/**
 * RBAC: definisi modul + role bawaan sistem.
 * Struktur izin mengikuti pola umum CMS organisasi nirlaba.
 */
"use client";

import type { RbacModule, RbacPermission, RbacRole, RbacUser } from "@/types";

export interface RbacModuleDef {
  key: RbacModule;
  label: string;
  group: string;
  description: string;
}

export const RBAC_MODULES: RbacModuleDef[] = [
  { key: "slides", label: "Hero Slideshow", group: "Konten Utama", description: "Slide hero halaman depan" },
  { key: "programs", label: "Konten Program", group: "Konten Utama", description: "Narasi tiap program" },
  { key: "gallery", label: "Galeri", group: "Konten Utama", description: "Foto galeri kegiatan" },
  { key: "posts", label: "Berita", group: "Konten Utama", description: "Artikel berita & publikasi" },
  { key: "reports", label: "Laporan & Publikasi", group: "Dampak & Publikasi", description: "Dokumen laporan" },
  { key: "stories", label: "Cerita Masyarakat", group: "Dampak & Publikasi", description: "Cerita penerima manfaat" },
  { key: "documentation", label: "Dokumentasi", group: "Dampak & Publikasi", description: "Dokumentasi lapangan" },
  { key: "pendekatan", label: "Pendekatan Kami", group: "Dampak & Publikasi", description: "Metode kerja" },
  { key: "intervention", label: "Wilayah Intervensi", group: "Dampak & Publikasi", description: "Peta wilayah kerja" },
  { key: "statistik", label: "Statistik", group: "Data & Statistik", description: "Angka statistik" },
  { key: "capaian", label: "Capaian", group: "Data & Statistik", description: "Pencapaian program" },
  { key: "profil", label: "Profil Anggota", group: "Organisasi", description: "Data tim & pengurus" },
  { key: "partners", label: "Mitra / Partners", group: "Organisasi", description: "Logo & data mitra" },
  { key: "programs_list", label: "Program", group: "Pengaturan Konten", description: "Master data program" },
  { key: "initiatives", label: "Inisiatif", group: "Pengaturan Konten", description: "Inisiatif strategis" },
  { key: "tags", label: "Tag", group: "Pengaturan Konten", description: "Label kategori konten" },
  { key: "about", label: "Tentang Kami", group: "Pengaturan Konten", description: "Profil organisasi" },
  { key: "logo", label: "Logo & Branding", group: "Pengaturan Konten", description: "Identitas visual" },
  { key: "info", label: "Pengaturan Kontak", group: "Pengaturan Konten", description: "Alamat & medsos" },
  { key: "donation", label: "Donasi & QRIS", group: "Pengaturan Konten", description: "Rekening & QRIS" },
  { key: "messages", label: "Pesan Masuk", group: "Lainnya", description: "Inbox formulir kontak" },
  { key: "rbac", label: "Pengguna & Hak Akses", group: "Lainnya", description: "Kelola role & izin" },
];

export const RBAC_MODULE_KEYS = RBAC_MODULES.map((m) => m.key);

/**
 * Hash password admin default: sha256("admin123").
 * Dipakai seed rbac_users + fallback login untuk seed lama tanpa kolom password.
 * WAJIB ganti password setelah login pertama (menu Pengguna & Hak Akses).
 */
export const DEFAULT_ADMIN_PASSWORD_HASH = "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9";
export const DEFAULT_ADMIN_EMAIL = "admin@timang.local";
export const DEFAULT_ADMIN_PASSWORD = "admin123";


export interface RbacRolePreset {
  name: string;
  description: string;
  /** null = semua modul penuh (super admin). Selain itu: daftar modul yang diberi akses. */
  grants: null | { module: RbacModule; view: boolean; create: boolean; edit: boolean; del: boolean }[];
}

/** Role bawaan yang di-seed saat pertama kali (is_system hanya Super Admin). */
export const RBAC_ROLE_PRESETS: RbacRolePreset[] = [
  {
    name: "Super Admin",
    description: "Akses penuh ke seluruh panel termasuk kelola pengguna. Tidak bisa diubah/dihapus.",
    grants: null,
  },
  {
    name: "Admin Konten",
    description: "Mengelola seluruh konten tanpa akses pengaturan sistem & RBAC.",
    grants: [
      ...RBAC_MODULE_KEYS.filter((k) => k !== "rbac" && k !== "info" && k !== "donation" && k !== "logo" && k !== "messages").map((module) => ({
        module, view: true, create: true, edit: true, del: true,
      })),
      { module: "messages" as RbacModule, view: true, create: false, edit: false, del: false },
    ],
  },
  {
    name: "Editor",
    description: "Menulis & menyunting berita, cerita, dokumentasi, galeri. Tanpa hapus & pengaturan.",
    grants: [
      { module: "posts", view: true, create: true, edit: true, del: false },
      { module: "stories", view: true, create: true, edit: true, del: false },
      { module: "documentation", view: true, create: true, edit: true, del: false },
      { module: "gallery", view: true, create: true, edit: true, del: false },
      { module: "tags", view: true, create: true, edit: false, del: false },
      { module: "reports", view: true, create: false, edit: false, del: false },
    ],
  },
  {
    name: "Viewer",
    description: "Hanya melihat isi panel (monitoring/evaluasi). Tanpa ubah data.",
    grants: RBAC_MODULE_KEYS.map((module) => ({ module, view: true, create: false, edit: false, del: false })),
  },
];

export interface RbacSeed {
  roles: RbacRole[];
  permissions: RbacPermission[];
  users: RbacUser[];
}

/** Bangun seed peran + izin + 1 super admin default dari preset di atas. */
export function buildRbacSeed(nowIso: string): RbacSeed {
  const roles: RbacRole[] = RBAC_ROLE_PRESETS.map((p, i) => ({
    id: i + 1,
    name: p.name,
    description: p.description,
    is_system: p.name === "Super Admin",
    created_at: nowIso,
  }));
  const permissions: RbacPermission[] = [];
  let pid = 1;
  for (const [i, preset] of RBAC_ROLE_PRESETS.entries()) {
    const roleId = i + 1;
    if (preset.grants === null) {
      for (const mod of RBAC_MODULE_KEYS) {
        permissions.push({ id: pid++, role_id: roleId, module: mod, can_view: true, can_create: true, can_edit: true, can_delete: true });
      }
    } else {
      for (const g of preset.grants) {
        permissions.push({ id: pid++, role_id: roleId, module: g.module, can_view: g.view, can_create: g.create, can_edit: g.edit, can_delete: g.del });
      }
    }
  }
  const users: RbacUser[] = [
    {
      id: 1, name: "Super Admin", email: DEFAULT_ADMIN_EMAIL, role_id: 1,
      is_active: true, created_at: nowIso, password_hash: DEFAULT_ADMIN_PASSWORD_HASH,
    },
  ];
  return { roles, permissions, users };
}

/** Peta izin cepat: module -> permission, untuk 1 role. */
export function permissionMapOf(permissions: RbacPermission[], roleId: number): Record<string, RbacPermission> {
  const map: Record<string, RbacPermission> = {};
  for (const p of permissions) {
    if (p.role_id === roleId) map[p.module] = p;
  }
  return map;
}

/** Cek 1 aksi. Super Admin (is_system) selalu lolos. */
export function canDo(
  roles: RbacRole[],
  permissions: RbacPermission[],
  roleId: number | null | undefined,
  module: string,
  action: "view" | "create" | "edit" | "delete"
): boolean {
  if (!roleId) return false;
  const role = roles.find((r) => r.id === roleId);
  if (!role) return false;
  if (role.is_system) return true;
  const perm = permissions.find((p) => p.role_id === roleId && p.module === module);
  if (!perm) return false;
  if (action === "view") return perm.can_view;
  if (action === "create") return perm.can_create;
  if (action === "edit") return perm.can_edit;
  return perm.can_delete;
}
