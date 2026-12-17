// Regresi penomoran inventaris (lib/inventoryCode.ts).
//
// Bug yang dijaga: kode inventaris sebelumnya diusulkan dari `assets.length + 1`,
// sehingga setelah ada aset dihapus usulan kode bisa menabrak kode yang masih
// dipakai (kolom inventory_code unique → insert gagal).

import test from "node:test";
import assert from "node:assert/strict";
import { nextInventoryCode, normalizeInventoryCode } from "../src/lib/inventoryCode.ts";

const year = 2026;

test("inventaris: daftar kosong mulai dari 001", () => {
  assert.equal(nextInventoryCode([], year), "AST-2026-001");
});

test("inventaris: lanjut dari nomor tertinggi, bukan jumlah baris", () => {
  const assets = [
    { inventory_code: "AST-2026-001" },
    { inventory_code: "AST-2026-003" }, // 002 sudah dihapus
  ];
  assert.equal(nextInventoryCode(assets, year), "AST-2026-004");
});

test("inventaris: tahun lain dan kode asing diabaikan", () => {
  const assets = [
    { inventory_code: "AST-2025-099" },
    { inventory_code: "AST-2026-002" },
    { inventory_code: "KODE-LAMA-77" },
    { inventory_code: null },
    { inventory_code: "" },
  ];
  assert.equal(nextInventoryCode(assets, year), "AST-2026-003");
  assert.equal(nextInventoryCode(assets, 2025), "AST-2025-100");
});

test("inventaris: spasi, huruf kecil, dan urutan acak tetap terbaca", () => {
  const assets = [
    { inventory_code: " ast-2026-007 " },
    { inventory_code: "AST-2026-12" },
    { inventory_code: "AST-2026-002" },
  ];
  assert.equal(nextInventoryCode(assets, year), "AST-2026-013");
});

test("inventaris: nomor di atas 999 tidak dipotong", () => {
  assert.equal(nextInventoryCode([{ inventory_code: "AST-2026-999" }], year), "AST-2026-1000");
});

test("inventaris: normalisasi kode untuk input manual / hasil scan", () => {
  assert.equal(normalizeInventoryCode("  ast-2026-001 "), "AST-2026-001");
  assert.equal(normalizeInventoryCode("AST - 2026 - 001"), "AST-2026-001");
  assert.equal(normalizeInventoryCode(null), "");
  assert.equal(normalizeInventoryCode(undefined), "");
});
