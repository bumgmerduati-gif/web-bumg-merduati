// Regresi bagan organisasi otomatis (lib/orgChart.ts).
//
// Bagan diturunkan dari teks jabatan karena database tidak menyimpan relasi
// atasan-bawahan. Test ini mengunci aturan penurunannya agar perubahan urutan
// atau label jabatan tidak diam-diam merusak struktur di /struktur-organisasi.

import test from "node:test";
import assert from "node:assert/strict";
import { buildOrgChart, orgLevel, isAdvisor } from "../src/lib/orgChart.ts";

let seq = 0;
/** Buat anggota tiruan; urutan pemanggilan = display_order. */
function person(name, position) {
  return {
    id: ++seq,
    name,
    position,
    category: "Pengurus Harian",
    source: "bumg",
  };
}

/** Rangkum bagan jadi "Nama (anak…)" agar mudah dibandingkan. */
function outline(nodes) {
  return nodes.map(
    (node) =>
      `${node.member.name}${node.children.length ? ` > ${outline(node.children).join(", ")}` : ""}`
  );
}

test("orgChart: ketua jadi puncak, sekretaris & bendahara sejajar di bawahnya", () => {
  const chart = buildOrgChart([
    person("Sekretaris", "Sekretaris"),
    person("Ketua", "Ketua BUMG"),
    person("Bendahara", "Bendahara"),
  ]);

  assert.deepEqual(outline(chart.roots), ["Ketua > Sekretaris, Bendahara"]);
  assert.equal(chart.roots.length, 1);
  assert.equal(chart.roots[0].level, 0);
});

test("orgChart: penasehat dipisah dari garis komando", () => {
  const chart = buildOrgChart([
    person("Mahyuddin", "Penasehat BUMG Merduati"),
    person("Ketua", "Ketua BUMG"),
    person("Sekretaris", "Sekretaris"),
  ]);

  assert.deepEqual(chart.advisors.map((m) => m.name), ["Mahyuddin"]);
  assert.equal(chart.memberCount, 2);
  assert.deepEqual(outline(chart.roots), ["Ketua > Sekretaris"]);
});

test("orgChart: wakil ketua tidak dianggap puncak", () => {
  const chart = buildOrgChart([
    person("Ketua", "Ketua BUMG"),
    person("Wakil", "Wakil Ketua BUMG"),
  ]);
  assert.deepEqual(outline(chart.roots), ["Ketua > Wakil"]);
  assert.equal(orgLevel("Wakil Ketua BUMG"), 1);
});

test("orgChart: anggota menggantung pada koordinator yang mendahuluinya", () => {
  const chart = buildOrgChart([
    person("Ketua", "Ketua BUMG"),
    person("Koordinator", "Koordinator Unit Usaha"),
    person("Anggota 1", "Anggota"),
    person("Anggota 2", "Anggota"),
  ]);

  // Pejabat struktural selalu sejajar (satu level), jadi keduanya anak Ketua.
  assert.deepEqual(outline(chart.roots), [
    "Ketua > Koordinator > Anggota 1, Anggota 2",
  ]);
});

test("orgChart: tanpa ketua, pejabat struktural menjadi beberapa puncak sejajar", () => {
  const chart = buildOrgChart([
    person("Sekretaris", "Sekretaris"),
    person("Bendahara", "Bendahara"),
  ]);
  assert.deepEqual(outline(chart.roots), ["Sekretaris", "Bendahara"]);
});

test("orgChart: dua ketua menghasilkan dua puncak, tidak dipaksa satu akar", () => {
  const chart = buildOrgChart([
    person("Ketua I", "Ketua BUMG"),
    person("Ketua II", "Ketua BUMG"),
    person("Sekretaris", "Sekretaris"),
  ]);
  assert.deepEqual(chart.roots.map((r) => r.member.name), ["Ketua I", "Ketua II"]);
  assert.deepEqual(outline(chart.roots), ["Ketua I", "Ketua II > Sekretaris"]);
});

test("orgChart: data kosong atau hanya penasehat tidak menghasilkan bagan", () => {
  assert.deepEqual(buildOrgChart([]), { advisors: [], roots: [], memberCount: 0 });
  const onlyAdvisor = buildOrgChart([person("Penasehat", "Penasihat")]);
  assert.equal(onlyAdvisor.roots.length, 0);
  assert.equal(onlyAdvisor.advisors.length, 1);
});

test("orgChart: Direktur BUMG menjadi puncak, Sekretaris/Bendahara/Manajer sejajar di bawahnya", () => {
  const chart = buildOrgChart([
    person("Muchtar", "Penasehat BUMG Merduati"),
    person("Mahyuddin", "Penasehat BUMG Merduati"),
    person("Ika Wahyudi", "Pengawas BUMG Merduati"),
    person("Rahayu Fitri", "Sekretaris"),
    person("El Azhar", "Bendahara"),
    person("I Munandar", "Manajer Program"),
    person("Heri Efrian MS", "Direktur BUMG"),
  ]);

  assert.deepEqual(
    chart.advisors.map((m) => `${m.name} (${m.position})`),
    [
      "Muchtar (Penasehat BUMG Merduati)",
      "Mahyuddin (Penasehat BUMG Merduati)",
      "Ika Wahyudi (Pengawas BUMG Merduati)",
    ]
  );
  assert.equal(chart.memberCount, 4);
  assert.deepEqual(outline(chart.roots), [
    "Heri Efrian MS > Rahayu Fitri, El Azhar, I Munandar",
  ]);
  assert.equal(orgLevel("Direktur BUMG"), 0);
  assert.equal(orgLevel("Wakil Direktur BUMG"), 1);
});

test("orgChart: level jabatan dikenali dari teks bebas", () => {
  assert.equal(orgLevel("Ketua BUMG"), 0);
  assert.equal(orgLevel("Direktur BUMG"), 0);
  assert.equal(orgLevel("Wakil Direktur BUMG"), 1);
  assert.equal(orgLevel("  ketua  bumg "), 0);
  assert.equal(orgLevel("Wakil Ketua"), 1);
  assert.equal(orgLevel("Sekretaris"), 1);
  assert.equal(orgLevel("Bendahara II"), 1);
  assert.equal(orgLevel("Koordinator Program"), 1);
  assert.equal(orgLevel("Kepala Unit Sampah"), 1);
  assert.equal(orgLevel("Ketua Bidang Usaha"), 1);
  assert.equal(orgLevel("Anggota"), 2);
  assert.equal(orgLevel(""), 2);
  assert.equal(orgLevel(null), 2);
});

test("orgChart: penasehat/pembina/pengawas dikenali, 'Ketua Tuha Peut' bukan", () => {
  for (const position of ["Penasehat BUMG", "Penasihat", "Pembina", "Pengawas", "Dewan Pengawas"]) {
    assert.equal(isAdvisor(position), true, position);
  }
  for (const position of ["Ketua BUMG", "Ketua Tuha Peut", "Sekretaris"]) {
    assert.equal(isAdvisor(position), false, position);
  }
});
