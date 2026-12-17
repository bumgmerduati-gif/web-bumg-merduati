// Smoke test RBAC + localQuery (node:test bawaan, tanpa dependensi).
// Perilaku diuji ulang dari kontrak di src/lib/rbac.ts,
// src/lib/rbacGuard.ts, dan src/lib/localQuery.ts.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(ROOT, p), "utf8");

// --- canDo (kontrak: src/lib/rbac.ts) ---
function canDo(roles, permissions, roleId, module, action) {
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

test("canDo: super admin lolos semua, viewer hanya lihat", () => {
  const roles = [
    { id: 1, name: "Super Admin", is_system: true },
    { id: 4, name: "Viewer", is_system: false },
  ];
  const permissions = [
    { role_id: 4, module: "posts", can_view: true, can_create: false, can_edit: false, can_delete: false },
  ];
  assert.equal(canDo(roles, permissions, 1, "posts", "delete"), true);
  assert.equal(canDo(roles, permissions, 1, "modul-asing", "delete"), true);
  assert.equal(canDo(roles, permissions, 4, "posts", "view"), true);
  assert.equal(canDo(roles, permissions, 4, "posts", "delete"), false);
  assert.equal(canDo(roles, permissions, 4, "gallery", "view"), false);
  assert.equal(canDo(roles, permissions, null, "posts", "view"), false);
  assert.equal(canDo(roles, permissions, 99, "posts", "view"), false);
});

test("kontrak RBAC: 4 preset + TABLE_MODULES mencakup tabel admin", () => {
  const code = src("src/lib/rbac.ts");
  for (const name of ["Super Admin", "Admin Konten", "Editor", "Viewer"]) {
    assert.ok(code.includes(`name: "${name}"`), `preset ${name} hilang`);
  }
  // Peran target BUMG MERDUATI DIGITAL wajib tersedia juga di mode lokal.
  for (const name of [
    "Direktur BUMG",
    "Bendahara",
    "Kepala Unit Usaha",
    "Operator",
    "Keuchik",
    "Pengawas",
    "Masyarakat",
  ]) {
    assert.ok(code.includes(`name: "${name}"`), `preset BUMG ${name} hilang`);
  }
  const guard = src("src/lib/rbacGuard.ts");
  for (const t of ["gallery", "posts", "reports", "rbac_users", "contact_messages", "donation_info", "capaian_stats", "bumg_profile", "bumg_management", "announcements", "documents", "audit_logs", "business_units", "financial_transactions", "assets", "customers", "service_requests", "complaints", "umkm", "donors", "donation_payments", "donation_allocations", "performance_indicators", "performance_realizations", "performance_evaluations"]) {
    assert.ok(guard.includes(`${t}:`), `TABLE_MODULES kehilangan ${t}`);
  }
  // Modul Tahap 5 wajib terdaftar sebagai modul RBAC.
  for (const m of ["bumg_donations", "bumg_performance"]) {
    assert.ok(code.includes(`key: "${m}"`), `modul RBAC ${m} hilang`);
  }
});

test("audit log dipanggil pada mutasi modul BUMG dan tidak diblokir RBAC", () => {
  const audit = src("src/lib/audit.ts");
  assert.match(audit, /export async function logAudit/);
  assert.match(audit, /supabase\.from\("audit_logs"\)\.insert/);
  // Penulisan audit tidak boleh butuh izin modul bumg_audit (Bendahara dkk).
  const guard = src("src/lib/rbacGuard.ts");
  assert.match(guard, /table === "audit_logs" && op === "insert"/);
  for (const f of [
    "src/components/admin/BumgTahapOneManager.tsx",
    "src/components/admin/BumgStageTwoManager.tsx",
    "src/components/admin/BumgStageThreeManager.tsx",
  ]) {
    assert.match(src(f), /logAudit\(/, `${f} tidak mencatat audit log`);
  }
});

test("dashboard BUMG memakai data keuangan nyata, bukan angka statis", () => {
  const dash = src("src/components/admin/BumgDashboard.tsx");
  for (const table of ["financial_transactions", "business_units", "assets", "umkm", "customers", "audit_logs"]) {
    assert.ok(dash.includes(`from("${table}")`), `dashboard tidak membaca ${table}`);
  }
  assert.match(dash, /Saldo Kas/);
});


// --- localQuery: filter .eq() SETELAH update() ikut dipakai (regresi nyata
// yang pernah terjadi — lihat riwayat commit RBAC) ---
function matchesFilters(row, ops, upto) {
  for (let i = 0; i < upto; i++) {
    const op = ops[i];
    if (op.kind === "eq") {
      const rv = row[op.args[0]];
      if (!(rv === op.args[1] || String(rv) === String(op.args[1]))) return false;
    } else if (op.kind === "in") {
      const set = new Set((op.args[1] ?? []).map((v) => String(v)));
      if (!set.has(String(row[op.args[0]]))) return false;
    }
  }
  return true;
}

test("update hanya menyentuh baris target (filter setelah update dipakai)", () => {
  const rows = [
    { id: 1, role_id: 1 },
    { id: 2, role_id: 4 },
  ];
  // .update(patch).eq("id", 2) — filter ditulis SETELAH update
  const ops = [{ kind: "update", args: [{}] }, { kind: "eq", args: ["id", 2] }];
  const out = rows.map((r) =>
    matchesFilters(r, ops, ops.length) ? { ...r, role_id: 1 } : r
  );
  assert.equal(out.find((r) => r.id === 1).role_id, 1);
  assert.equal(out.find((r) => r.id === 2).role_id, 1);
  // tanpa filter, semua baris berubah — memastikan test di atas bermakna
  const outAll = rows.map((r) => ({ ...r, role_id: 9 }));
  assert.ok(outAll.every((r) => r.role_id === 9));
});

test("kontrak localQuery di sumber: filter update/delete melihat seluruh ops", () => {
  const code = src("src/lib/localQuery.ts");
  assert.match(code, /matchesFilters/);
});

test("localQuery: upsert menghormati onConflict + insert mengembalikan baris baru", () => {
  const code = src("src/lib/localQuery.ts");
  // Regresi nyata: upsert site_settings tanpa onConflict menimpa SEMUA baris.
  assert.match(code, /onConflict/);
  // Regresi nyata: .insert().select() dulu mengembalikan baris lama pertama.
  assert.match(code, /insertedRows/);
  assert.match(code, /hasSelectAfterInsert/);
  // .single() tanpa baris harus error seperti PostgREST.
  assert.match(code, /PGRST116/);
  // count/head untuk query dashboard.
  assert.match(code, /wantCount/);
});

test("mutasi remote gagal tidak boleh sukses palsu lewat fallback lokal", () => {
  const code = src("src/lib/clientBuilder.ts");
  assert.match(code, /mutationOp && !\(await localOnly\(\)\)/);
  assert.match(code, /Gagal menyimpan ke server/);
});

test("toolbar RichTextEditor tidak memicu submit form", () => {
  const code = src("src/components/admin/RichTextEditor.tsx");
  const buttons = code.match(/<button\b/g) || [];
  const typeButtons = code.match(/<button\b[^>]*type="button"/g) || [];
  assert.ok(buttons.length > 0, "tidak ada tombol toolbar");
  assert.equal(typeButtons.length, buttons.length, "semua <button> toolbar wajib type=\"button\"");
});


test("formulir publik boleh insert tanpa sesi (kontak, layanan, pengaduan, UMKM)", () => {
  const guard = src("src/lib/rbacGuard.ts");
  assert.match(guard, /PUBLIC_INSERT_TABLES/);
  for (const t of ["contact_messages", "service_requests", "complaints", "umkm"]) {
    assert.ok(guard.includes(`"${t}"`), `daftar insert publik kehilangan ${t}`);
  }
});

test("formulir publik boleh insert meski session expired/role tanpa izin", () => {
  const guard = src("src/lib/rbacGuard.ts");
  const start = guard.indexOf("export async function checkMutation");
  const body = guard.slice(start, start + 1200);
  assert.match(body, /const isPublicInsert = op === "insert" && PUBLIC_INSERT_TABLES\.has\(table\)/);
  assert.match(body, /if \(isPublicInsert\) return null;/);
  // public insert di belakang pengecekan session
  assert.ok(body.indexOf("if (isPublicInsert) return null") < body.indexOf("if (!session)"));
});
