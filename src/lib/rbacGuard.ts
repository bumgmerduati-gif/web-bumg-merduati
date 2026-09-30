/**
 * Gerbang RBAC di lapisan query: SEMUA mutasi (insert/update/upsert/delete)
 * dari komponen admin mana pun — melalui supabaseClient (hybrid builder) —
 * wajib lolos cek izin peran pengguna yang sedang login.
 *
 * Pemetaan tabel -> modul sengaja longgar di beberapa tempat karena satu
 * tabel dipakai lebih dari satu modul (mis. `gallery` dipakai modul Galeri
 * DAN Dokumentasi; `programs` dipakai Konten Program dan master Program).
 * Cukup SATU modul yang diizinkan pada daftar, mutasi lolos.
 *
 * CATATAN KETERBATASAN: gerbang ini berjalan di browser (client-side).
 * Pembersih ketat sejati ada di RLS Supabase (supabase/rbac.sql) saat DB
 * baru aktif.
 */
"use client";

import { realClient, isDeadRemote, isRemoteConfigured, REMOTE_TIMEOUT_MS, withTimeout } from "./clientBase";
import { isLocalOnly } from "./clientFlags";
import { loadLocalTable } from "./localFallback";
import { canDo } from "./rbac";
import type { RbacPermission, RbacRole } from "@/types";

/** Tabel -> modul yang boleh memberi izin mutasi. */
export const TABLE_MODULES: Record<string, string[]> = {
  hero_slides: ["slides"],
  programs: ["programs", "programs_list"],
  gallery: ["gallery", "documentation"],
  gallery_categories: ["gallery", "documentation"],
  posts: ["posts"],
  post_tags: ["posts", "tags"],
  categories: ["posts"],
  tags: ["tags"],
  reports: ["reports"],
  stories: ["stories"],
  approach_items: ["pendekatan"],
  site_settings: ["logo", "pendekatan"],
  intervention_areas: ["intervention"],
  map_layers: ["intervention"],
  stats: ["statistik"],
  capaian_stats: ["capaian"],
  team_members: ["profil"],
  partners: ["partners"],
  initiatives: ["initiatives"],
  about_content: ["about"],
  company_info: ["info"],
  donation_info: ["donation"],
  contact_messages: ["messages"],
  rbac_roles: ["rbac"],
  rbac_permissions: ["rbac"],
  rbac_users: ["rbac"],
};

const OP_ACTION = { insert: "create", update: "edit", upsert: "edit", delete: "delete" } as const;
const ACTION_LABEL = { create: "menambah", edit: "mengubah", delete: "menghapus", view: "melihat" } as const;

export interface RbacCtx {
  roles: RbacRole[];
  permissions: RbacPermission[];
}

let ctxCache: { at: number; ctx: RbacCtx } | null = null;
let ctxLoading: Promise<RbacCtx> | null = null;
const TTL_MS = 5000;

async function fetchLocalCtx(): Promise<RbacCtx> {
  const [roles, permissions] = await Promise.all([
    loadLocalTable("rbac_roles"),
    loadLocalTable("rbac_permissions"),
  ]);
  return {
    roles: roles as unknown as RbacRole[],
    permissions: permissions as unknown as RbacPermission[],
  };
}

/** Coba ambil role+izin dari remote (tanpa builder — hindari rekursi guard). */
async function fetchRemoteCtx(): Promise<RbacCtx | null> {
  if (isDeadRemote()) return null;
  try {
    const { withTimeout } = await import("./clientBase");
    const q = Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (realClient as any).from("rbac_roles").select("*"),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (realClient as any).from("rbac_permissions").select("*"),
    ]);
    const [rolesRes, permRes] = (await withTimeout(q, REMOTE_TIMEOUT_MS)) as Array<{
      data: RbacRole[] | RbacPermission[] | null;
      error: { message?: string } | null;
    }>;
    if (!rolesRes.data || !permRes.data || rolesRes.error || permRes.error) return null;
    return { roles: rolesRes.data as RbacRole[], permissions: permRes.data as RbacPermission[] };
  } catch {
    return null;
  }
}

/** Muat role + izin terkini (cache 5 detik supaya hemat & tetap segar). */
export async function loadRbacContext(): Promise<RbacCtx> {
  if (ctxCache && Date.now() - ctxCache.at < TTL_MS) return ctxCache.ctx;
  if (!ctxLoading) {
    ctxLoading = (async () => {
      const remote = await fetchRemoteCtx();
      const ctx = remote ?? (await fetchLocalCtx());
      ctxCache = { at: Date.now(), ctx };
      return ctx;
    })();
    try {
      return await ctxLoading;
    } finally {
      ctxLoading = null;
    }
  }
  return ctxLoading;
}

/**
 * Putuskan satu mutasi. Pemurnian logika dipisah supaya bisa diuji tanpa DOM:
 * `evaluateMutation` murni, `checkMutation` yang mengambil sesi & konteks.
 */
/**
 * Putuskan satu mutasi (murni, tanpa DOM — mudah diuji).
 * `allowWithoutSession` hanya untuk modul publik (contact_messages) agar
 * formulir kontak pengunjung website tetap hidup walau tak ada sesi admin.
 */
export function evaluateMutation(
  ctx: RbacCtx,
  roleId: number | null | undefined,
  table: string,
  op: "insert" | "update" | "upsert" | "delete",
  allowWithoutSession = false
): { allowed: boolean; modules: string[]; action: "view" | "create" | "edit" | "delete" } {
  const action = OP_ACTION[op];
  const modules = TABLE_MODULES[table] ?? [];
  if (modules.length === 0) return { allowed: true, modules, action };
  if (allowWithoutSession && roleId == null) return { allowed: true, modules, action };
  const allowed = modules.some((m) => canDo(ctx.roles, ctx.permissions, roleId, m, action));
  return { allowed, modules, action };
}

/** Pesan error remote yang berarti "server tidak bisa dihubungi". */
const REMOTE_DOWN_PATTERN = /failed to fetch|fetch failed|network|timeout|could not find the function|schema cache/i;

interface ServerIdentity {
  role_id: number | null;
  is_system: boolean;
  modules: Array<{ module: string; view: boolean; create: boolean; edit: boolean; delete: boolean }>;
}

/**
 * Tanya server siapa pemilik token ini (otoritatif).
 * - objek  → token sah, izin diambil dari server (tidak bisa dipalsukan browser)
 * - "rejected" → server menolak token (kedaluwarsa/dicabut) → tolak operasi
 * - null   → tidak bisa dipastikan (remote mati/mode lokal) → pakai jalur lokal
 */
async function fetchServerIdentity(token: string): Promise<ServerIdentity | "rejected" | null> {
  if (!token || !isRemoteConfigured() || isDeadRemote()) return null;
  try {
    if (await isLocalOnly()) return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res = (await withTimeout((realClient as any).rpc("admin_whoami", { p_token: token }), REMOTE_TIMEOUT_MS)) as {
      data: unknown;
      error: { message?: string } | null;
    };
    const message = res?.error ? String(res.error?.message ?? res.error) : "";
    if (message && REMOTE_DOWN_PATTERN.test(message)) return null;
    if (message) return null;
    const row = (Array.isArray(res?.data) ? res.data[0] : res.data) as
      | { role_id: number | null; is_system?: boolean; modules?: ServerIdentity["modules"] }
      | null
      | undefined;
    if (!row || row.role_id === undefined) return "rejected";
    return {
      role_id: row.role_id ?? null,
      is_system: Boolean(row.is_system),
      modules: Array.isArray(row.modules) ? row.modules : [],
    };
  } catch {
    return null;
  }
}

/** Evaluasi izin murni dari daftar izin yang diberikan server. */
function allowedByServerModules(
  identity: ServerIdentity,
  table: string,
  op: "insert" | "update" | "upsert" | "delete"
): boolean {
  const action = OP_ACTION[op];
  const modules = TABLE_MODULES[table] ?? [];
  if (modules.length === 0) return true;
  if (identity.is_system) return true;
  return modules.some((m) => {
    const perm = identity.modules.find((p) => p.module === m);
    return perm ? Boolean(perm[action]) : false;
  });
}

/** Pesan penolakan siap ditampilkan, atau null bila diizinkan. */
export async function checkMutation(
  table: string,
  op: "insert" | "update" | "upsert" | "delete"
): Promise<string | null> {
  if (typeof window === "undefined") return null; // SSR: hanya dijalankan di browser
  const { getSession } = await import("./auth");
  const session = getSession();
  if (!session) {
    // Formulir kontak publik tetap boleh mengisi contact_messages.
    if (table === "contact_messages" && op === "insert") return null;
    return "Sesi berakhir. Muat ulang halaman dan masuk kembali untuk melanjutkan.";
  }

  // Jalur otoritatif: izin diputuskan server lewat token sesi.
  if (session.token) {
    const identity = await fetchServerIdentity(session.token);
    if (identity === "rejected") {
      return "Sesi berakhir (token ditolak server). Masuk kembali untuk melanjutkan.";
    }
    if (identity) {
      if (allowedByServerModules(identity, table, op)) return null;
      return `Akses ditolak (RBAC): peran Anda tidak punya izin ${ACTION_LABEL[OP_ACTION[op]] ?? OP_ACTION[op]} data pada modul ini. Hubungi Super Admin bila dirasa keliru.`;
    }
  }

  // Jalur cadangan (mode lokal / server tidak terjangkau): aturan yang sama,
  // dievaluasi di browser.
  const ctx = await loadRbacContext();
  const v = evaluateMutation(ctx, session.role_id, table, op);
  if (v.allowed) return null;
  const actionLabel = ACTION_LABEL[v.action] ?? v.action;
  return `Akses ditolak (RBAC): peran Anda tidak punya izin ${actionLabel} data pada modul ini. Hubungi Super Admin bila dirasa keliru.`;
}
