// Regresi susunan pengurus (lib/pengurus.ts).
//
// Bug yang dijaga: `/struktur-organisasi` sempat menampilkan DUA bagian untuk
// satu kepengurusan — "PENGURUS" (dari `bumg_management.category`) dan
// "PENGURUS HARIAN" (dari `team_members.role_category`) — karena kedua tabel
// memakai label berbeda untuk kelompok yang sama. Selain itu seorang
// "Penasehat" ikut masuk kelompok pengurus harian.
//
// Node >= 22.6 bisa mengimpor berkas .ts langsung (type stripping), jadi
// perilaku fungsi diuji sungguhan, bukan sekadar grep sumber.

import test from "node:test";
import assert from "node:assert/strict";
import { mergePengurus, groupPengurus } from "../src/lib/pengurus.ts";

/** Bentuk baris seperti di database (mengikuti data produksi). */
const bumgRows = [
  { id: 1, name: "Heri Efrian MS ", position: "Ketua BUMG ", category: "Pengurus", is_active: true },
  { id: 2, name: "Rahayu Fitri ", position: "Sekretaris", category: "Pengurus", is_active: true },
];

const teamRows = [
  {
    id: 1,
    name: "Mahyuddin ",
    position: "Penasehat BUMG Merduati",
    role_category: "Pengurus Harian",
    bio: "Tokoh masyarakat.",
    is_visible: true,
  },
  { id: 2, name: "Heri Efrian MS ", position: "Ketua BUMG ", role_category: "Pengurus Harian", is_visible: true },
  { id: 3, name: "Rahayu Fitri ", position: "Sekretaris", role_category: "Pengurus Harian", is_visible: true },
];

test("pengurus: label 'Pengurus' dan 'Pengurus Harian' tidak memecah satu bagian", () => {
  const groups = groupPengurus(mergePengurus(bumgRows, teamRows));
  const categories = groups.map((g) => g.category);

  assert.deepEqual(categories, ["Penasehat", "Pengurus Harian"]);
  assert.equal(
    categories.filter((c) => c.toLowerCase().includes("pengurus")).length,
    1,
    "pengurus harian muncul lebih dari satu kali"
  );

  const harian = groups.find((g) => g.category === "Pengurus Harian");
  assert.deepEqual(harian.members.map((m) => m.name), ["Heri Efrian MS", "Rahayu Fitri"]);
});

test("pengurus: penasehat tidak ikut kelompok pengurus harian", () => {
  const groups = groupPengurus(mergePengurus(bumgRows, teamRows));
  const penasehat = groups.find((g) => g.category === "Penasehat");
  assert.deepEqual(penasehat.members.map((m) => m.name), ["Mahyuddin"]);
  assert.ok(
    !groups.find((g) => g.category === "Pengurus Harian").members.some((m) => m.name === "Mahyuddin"),
    "penasehat tercampur ke pengurus harian"
  );
});

test("pengurus: orang yang sama tidak tampil dua kali", () => {
  const members = mergePengurus(bumgRows, teamRows);
  const names = members.map((m) => m.name.toLowerCase());
  assert.equal(new Set(names).size, names.length, "ada nama ganda pada daftar pengurus");
  // Foto + tautan profil diambil dari team_members lewat pencocokan nama.
  const heri = members.find((m) => m.name === "Heri Efrian MS");
  assert.equal(heri.profileId, 2);
  assert.equal(heri.photo, null); // tidak ada image_url di data uji
});

test("pengurus: alias kategori lain tetap digabung, kategori asing dipertahankan", () => {
  const rows = [
    { id: 1, name: "A", position: "Ketua", category: "Pengurus Inti", is_active: true },
    { id: 2, name: "B", position: "Anggota", category: "Koordinator Program", is_active: true },
    { id: 3, name: "C", position: "Bendahara", category: "  pengurus   harian ", is_active: true },
  ];
  const groups = groupPengurus(mergePengurus(rows, null));
  assert.deepEqual(
    groups.map((g) => [g.category, g.members.length]),
    [["Pengurus Harian", 2], ["Koordinator Program", 1]]
  );
});

test("pengurus: fallback ke team_members bila pengurus belum diisi", () => {
  const members = mergePengurus([], teamRows);
  assert.equal(members.length, 3);
  assert.ok(members.every((m) => m.source === "team"));
  assert.equal(members.find((m) => m.name === "Mahyuddin").category, "Penasehat");
});

test("pengurus: baris nonaktif/tidak tampil tidak ikut ditampilkan", () => {
  const members = mergePengurus(
    [{ id: 9, name: "Nonaktif", position: "Anggota", category: "Pengurus", is_active: false }],
    [{ id: 8, name: "Tersembunyi", position: "Anggota", role_category: "Pengurus Harian", is_visible: false }]
  );
  // Semua pengurus nonaktif → daftar jatuh ke tim lama, yang juga tersembunyi.
  assert.deepEqual(members, []);
});
