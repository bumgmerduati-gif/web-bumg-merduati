/**
 * Padanan LOKAL dari RPC di `supabase/rbac_hardening.sql`.
 *
 * Dipakai otomatis oleh `src/lib/clientRpc.ts` ketika Supabase tidak tersedia
 * (mode lokal), supaya /login dan panel admin tetap berfungsi dari data lokal
 * (localStorage). Semantik izin, perlindungan "jangan kunci diri sendiri", dan
 * larangan menghapus pengguna aktif terakhir sengaja dibuat sama dengan versi
 * server agar perilakunya konsisten.
 *
 * CATATAN: mode lokal menyimpan datanya di perangkat pengguna, jadi ini bukan
 * pengganti keamanan server — gunanya menjaga aplikasi tetap operasional.
 */
"use client";

import { loadLocalTable, saveLocalTable, type Row } from "./localFallback";
import { hashPassword, newSalt, newToken } from "./hash";
import { DEFAULT_ADMIN_PASSWORD_HASH, canDo } from "./rbac";
import type { RbacPermission, RbacRole } from "@/types";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam (sama dengan SQL)
const MAX_FAILED = 8;
const LOCK_MS = 10 * 60 * 1000;
const MIN_PASSWORD = 6;

type RpcResult = { data: unknown; error: { message: string } | null };

async function readTable(table: string): Promise<Row[]> {
  return (await loadLocalTable(table)).map((r) => ({ ...r }));
}

function sameId(a: unknown, b: unknown): boolean {
  return String(a ?? "") === String(b ?? "");
}

async function readRbac(): Promise<{ roles: RbacRole[]; permissions: RbacPermission[] }> {
  const [roles, permissions] = await Promise.all([readTable("rbac_roles"), readTable("rbac_permissions")]);
  return {
    roles: roles as unknown as RbacRole[],
    permissions: permissions as unknown as RbacPermission[],
  };
}

/** Token sesi lokal → user_id, atau null bila tidak ada/kedaluwarsa/nonaktif. */
async function sessionUserId(token: unknown): Promise<number | null> {
  if (!token) return null;
  const sessions = await readTable("rbac_sessions");
  const now = Date.now();
  const active = sessions.filter((s) => {
    const exp = s.expires_at ? Date.parse(String(s.expires_at)) : 0;
    return Number.isFinite(exp) && exp > now;
  });
  if (active.length !== sessions.length) saveLocalTable("rbac_sessions", active);

  const row = active.find((s) => sameId(s.token, token));
  if (!row) return null;

  const users = await readTable("rbac_users");
  const user = users.find((u) => sameId(u.id, row.user_id));
  if (!user || user.is_active === false) return null;
  return Number(user.id);
}

async function roleOf(userId: number): Promise<number | null> {
  const users = await readTable("rbac_users");
  const user = users.find((u) => sameId(u.id, userId));
  if (!user) return null;
  return user.role_id === null || user.role_id === undefined ? null : Number(user.role_id);
}

async function isSystemRole(roleId: number | null): Promise<boolean> {
  if (roleId === null) return false;
  const roles = await readTable("rbac_roles");
  const role = roles.find((r) => sameId(r.id, roleId));
  return Boolean(role?.is_system);
}

async function roleCan(roleId: number | null, module: string, action: "view" | "create" | "edit" | "delete"): Promise<boolean> {
  const { roles, permissions } = await readRbac();
  return canDo(roles, permissions, roleId, module, action);
}

async function upsertCredential(userId: number, password: string): Promise<void> {
  const creds = await readTable("rbac_credentials");
  const salt = newSalt();
  const row: Row = {
    user_id: userId,
    salt,
    password_hash: await hashPassword(password, salt),
    failed_attempts: 0,
    locked_until: null,
    updated_at: new Date().toISOString(),
  };
  const idx = creds.findIndex((c) => sameId(c.user_id, userId));
  if (idx >= 0) creds[idx] = { ...creds[idx], ...row };
  else creds.push(row);
  saveLocalTable("rbac_credentials", creds);
}


/** Login lokal: verifikasi + terbitkan token sesi di tabel rbac_sessions. */
async function verifyAdminLogin(args: Row): Promise<RpcResult> {
  const email = String(args.p_email ?? "").trim().toLowerCase();
  const password = String(args.p_password ?? "");
  const deny: RpcResult = { data: [], error: null };
  if (!email || !password) return deny;

  const users = await readTable("rbac_users");
  const user = users.find((u) => String(u.email ?? "").toLowerCase() === email);
  if (!user || user.is_active === false) return deny;

  const creds = await readTable("rbac_credentials");
  const cred = creds.find((c) => sameId(c.user_id, user.id));

  if (cred) {
    const lockedUntil = cred.locked_until ? Date.parse(String(cred.locked_until)) : 0;
    if (Number.isFinite(lockedUntil) && lockedUntil > Date.now()) return deny;

    const ok = (await hashPassword(password, String(cred.salt ?? ""))) === String(cred.password_hash ?? "");
    if (!ok) {
      const failed = Number(cred.failed_attempts ?? 0) + 1;
      cred.failed_attempts = failed;
      if (failed >= MAX_FAILED) cred.locked_until = new Date(Date.now() + LOCK_MS).toISOString();
      saveLocalTable("rbac_credentials", creds);
      return deny;
    }
    cred.failed_attempts = 0;
    cred.locked_until = null;
    saveLocalTable("rbac_credentials", creds);
  } else {
    // Pengguna warisan: hanya admin default (id 1) dengan hash bawaan.
    if (Number(user.id) !== 1) return deny;
    const expected = String(user.password_hash ?? "") || DEFAULT_ADMIN_PASSWORD_HASH;
    if ((await hashPassword(password)) !== expected) return deny;
    await upsertCredential(Number(user.id), password); // pindah ke hash bersalt
  }

  const token = newToken();
  const now = Date.now();
  const sessions = (await readTable("rbac_sessions")).filter((s) => {
    const exp = s.expires_at ? Date.parse(String(s.expires_at)) : 0;
    return Number.isFinite(exp) && exp > now;
  });
  sessions.push({
    token,
    user_id: user.id,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + SESSION_TTL_MS).toISOString(),
  });
  saveLocalTable("rbac_sessions", sessions);

  return {
    data: [
      {
        user_id: Number(user.id),
        name: user.name ?? null,
        email: user.email ?? null,
        role_id: user.role_id ?? null,
        session_token: token,
      },
    ],
    error: null,
  };
}

/** Identitas + izin efektif (otoritatif untuk gerbang RBAC klien). */
async function adminWhoami(args: Row): Promise<RpcResult> {
  const userId = await sessionUserId(args.p_token);
  if (userId === null) return { data: [], error: null };

  const users = await readTable("rbac_users");
  const user = users.find((u) => sameId(u.id, userId));
  if (!user) return { data: [], error: null };

  const roleId = user.role_id === null || user.role_id === undefined ? null : Number(user.role_id);
  const { permissions } = await readRbac();
  const modules = permissions
    .filter((p) => sameId(p.role_id, roleId))
    .map((p) => ({
      module: p.module,
      view: p.can_view,
      create: p.can_create,
      edit: p.can_edit,
      delete: p.can_delete,
    }));

  return {
    data: [
      {
        user_id: userId,
        name: user.name ?? null,
        email: user.email ?? null,
        role_id: roleId,
        is_system: await isSystemRole(roleId),
        modules,
      },
    ],
    error: null,
  };
}

/** Ganti password (diri sendiri bebas; pengguna lain butuh izin rbac/edit). */
async function adminSetPassword(args: Row): Promise<RpcResult> {
  const actor = await sessionUserId(args.p_token);
  if (actor === null) return { data: "Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.", error: null };

  const userId = Number(args.p_user_id);
  const password = String(args.p_new_password ?? "");
  if (!Number.isFinite(userId)) return { data: "Pengguna tidak ditemukan.", error: null };
  if (password.length < MIN_PASSWORD) return { data: `Password minimal ${MIN_PASSWORD} karakter.`, error: null };

  const users = await readTable("rbac_users");
  if (!users.some((u) => sameId(u.id, userId))) return { data: "Pengguna tidak ditemukan.", error: null };

  const actorRole = await roleOf(actor);
  if (actor !== userId && !(await roleCan(actorRole, "rbac", "edit"))) {
    return { data: "Akses ditolak (RBAC): peran Anda tidak berhak mengubah password pengguna lain.", error: null };
  }

  await upsertCredential(userId, password);

  // Sesi lain pengguna tersebut dicabut (password baru berlaku menyeluruh).
  const sessions = (await readTable("rbac_sessions")).filter(
    (s) => !sameId(s.user_id, userId) || sameId(s.token, args.p_token)
  );
  saveLocalTable("rbac_sessions", sessions);

  return { data: null, error: null };
}

/** Logout lokal: hapus baris sesi. */
async function adminLogout(args: Row): Promise<RpcResult> {
  const sessions = await readTable("rbac_sessions");
  const rest = sessions.filter((s) => !sameId(s.token, args.p_token));
  saveLocalTable("rbac_sessions", rest);
  return { data: rest.length !== sessions.length, error: null };
}

/** Tambah / ubah pengguna (set password opsional) dengan pemeriksaan izin. */
async function adminUpsertUser(args: Row): Promise<RpcResult> {
  const actor = await sessionUserId(args.p_token);
  if (actor === null) return { data: "Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.", error: null };

  const name = String(args.p_name ?? "").trim();
  const email = String(args.p_email ?? "").trim().toLowerCase();
  const roleIdArg = args.p_role_id === null || args.p_role_id === undefined ? null : Number(args.p_role_id);
  const isActive = args.p_is_active === null || args.p_is_active === undefined ? true : Boolean(args.p_is_active);
  const password = String(args.p_password ?? "");
  const wantsEditing = args.p_user_id !== null && args.p_user_id !== undefined && String(args.p_user_id) !== "";

  if (!name) return { data: "Nama pengguna wajib diisi.", error: null };
  if (!email) return { data: "Email wajib diisi.", error: null };

  const users = await readTable("rbac_users");
  const actorRole = await roleOf(actor);
  const actorIsSystem = await isSystemRole(actorRole);

  const existing = wantsEditing ? users.find((u) => sameId(u.id, args.p_user_id)) : undefined;
  if (wantsEditing && !existing) return { data: "Pengguna tidak ditemukan.", error: null };

  if (existing) {
    const targetRole = existing.role_id === null || existing.role_id === undefined ? null : Number(existing.role_id);
    // Cegah admin mengunci dirinya sendiri (nonaktif / turun peran).
    if (sameId(existing.id, actor) && (!isActive || roleIdArg !== actorRole)) {
      return { data: "Tidak bisa menonaktifkan atau mengubah peran akun Anda sendiri.", error: null };
    }
    if ((await isSystemRole(targetRole)) && !actorIsSystem) {
      return { data: "Akses ditolak: hanya Super Admin yang boleh mengubah akun Super Admin.", error: null };
    }
  }

  const action = existing ? "edit" : "create";
  if (!(await roleCan(actorRole, "rbac", action))) {
    return {
      data: `Akses ditolak (RBAC): peran Anda tidak berhak ${existing ? "mengubah" : "menambah"} pengguna.`,
      error: null,
    };
  }
  if (users.some((u) => String(u.email ?? "").toLowerCase() === email && !sameId(u.id, args.p_user_id))) {
    return { data: "Email sudah dipakai pengguna lain.", error: null };
  }
  if (password && password.length < MIN_PASSWORD) {
    return { data: `Password minimal ${MIN_PASSWORD} karakter.`, error: null };
  }

  let newId: number;
  if (existing) {
    newId = Number(existing.id);
    saveLocalTable(
      "rbac_users",
      users.map((u) => (sameId(u.id, newId) ? { ...u, name, email, role_id: roleIdArg, is_active: isActive } : u))
    );
  } else {
    newId = users.reduce((max, u) => Math.max(max, Number(u.id) || 0), 0) + 1;
    saveLocalTable("rbac_users", [
      ...users,
      { id: newId, name, email, role_id: roleIdArg, is_active: isActive, created_at: new Date().toISOString() },
    ]);
  }

  if (password) await upsertCredential(newId, password);
  return { data: null, error: null };
}

/** Ubah peran saja. */
async function adminSetUserRole(args: Row): Promise<RpcResult> {
  const actor = await sessionUserId(args.p_token);
  if (actor === null) return { data: "Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.", error: null };
  if (sameId(actor, args.p_user_id)) return { data: "Tidak bisa mengubah peran akun Anda sendiri.", error: null };

  const actorRole = await roleOf(actor);
  if (!(await roleCan(actorRole, "rbac", "edit"))) {
    return { data: "Akses ditolak (RBAC): peran Anda tidak berhak mengubah peran pengguna.", error: null };
  }

  const users = await readTable("rbac_users");
  if (!users.some((u) => sameId(u.id, args.p_user_id))) return { data: "Pengguna tidak ditemukan.", error: null };

  const roleId = args.p_role_id === null || args.p_role_id === undefined ? null : Number(args.p_role_id);
  saveLocalTable(
    "rbac_users",
    users.map((u) => (sameId(u.id, args.p_user_id) ? { ...u, role_id: roleId } : u))
  );
  return { data: null, error: null };
}


/** Hapus pengguna (kredensial & sesi ikut dihapus, meniru ON DELETE CASCADE). */
async function adminDeleteUser(args: Row): Promise<RpcResult> {
  const actor = await sessionUserId(args.p_token);
  if (actor === null) return { data: "Sesi tidak valid atau sudah berakhir. Silakan masuk ulang.", error: null };
  if (sameId(actor, args.p_user_id)) return { data: "Tidak bisa menghapus akun Anda sendiri.", error: null };

  const users = await readTable("rbac_users");
  const target = users.find((u) => sameId(u.id, args.p_user_id));
  if (!target) return { data: "Pengguna tidak ditemukan.", error: null };

  const actorRole = await roleOf(actor);
  const targetRole = target.role_id === null || target.role_id === undefined ? null : Number(target.role_id);
  if ((await isSystemRole(targetRole)) && !(await isSystemRole(actorRole))) {
    return { data: "Akses ditolak: hanya Super Admin yang boleh menghapus akun Super Admin.", error: null };
  }

  const activeOthers = users.filter((u) => u.is_active !== false && !sameId(u.id, args.p_user_id));
  if (activeOthers.length === 0) return { data: "Tidak bisa menghapus pengguna aktif terakhir.", error: null };
  if (!(await roleCan(actorRole, "rbac", "delete"))) {
    return { data: "Akses ditolak (RBAC): peran Anda tidak berhak menghapus pengguna.", error: null };
  }

  saveLocalTable("rbac_users", users.filter((u) => !sameId(u.id, args.p_user_id)));
  saveLocalTable(
    "rbac_credentials",
    (await readTable("rbac_credentials")).filter((c) => !sameId(c.user_id, args.p_user_id))
  );
  saveLocalTable(
    "rbac_sessions",
    (await readTable("rbac_sessions")).filter((s) => !sameId(s.user_id, args.p_user_id))
  );
  return { data: null, error: null };
}

/**
 * Jalankan RPC secara lokal. Mengembalikan `null` bila nama RPC tidak dikenal
 * (supaya pemanggil memakai hasil/error dari remote).
 */
export async function runLocalRpc(name: string, args: Row): Promise<RpcResult | null> {
  switch (name) {
    case "verify_admin_login":
      return verifyAdminLogin(args);
    case "admin_logout":
      return adminLogout(args);
    case "admin_whoami":
      return adminWhoami(args);
    case "admin_set_password":
      return adminSetPassword(args);
    case "admin_upsert_user":
      return adminUpsertUser(args);
    case "admin_set_user_role":
      return adminSetUserRole(args);
    case "admin_delete_user":
      return adminDeleteUser(args);
    default:
      return null;
  }
}

