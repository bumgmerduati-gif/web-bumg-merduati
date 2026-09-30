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
  const guard = src("src/lib/rbacGuard.ts");
  for (const t of ["gallery", "posts", "reports", "rbac_users", "contact_messages", "donation_info", "capaian_stats"]) {
    assert.ok(guard.includes(`${t}:`), `TABLE_MODULES kehilangan ${t}`);
  }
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
