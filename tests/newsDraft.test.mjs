// Regresi draft lokal form berita Mode Otomatis (lib/newsDraft.ts).
// Fokus pada serialisasi/validasi aman, dukungan banyak draft, dan judul draft.

import test from "node:test";
import assert from "node:assert/strict";
import {
  draftTitle,
  formatDraftTime,
  isNewsDraftEmpty,
  parseLegacyNewsDraft,
  parseNewsDrafts,
  serializeNewsDrafts,
} from "../src/lib/newsDraft.ts";

const baseDraft = {
  version: 2,
  id: "draft-1",
  mode: "otomatis",
  what: "Pelatihan kompos",
  who: "Pengurus BUMG",
  where: "Balai Gampong",
  when: "Sabtu pagi",
  how: "Praktik kelompok",
  hasMedia: true,
  mediaCount: 2,
  createdAt: "2026-12-17T02:00:00.000Z",
  savedAt: "2026-12-17T03:00:00.000Z",
};

test("daftar draft di-serialisasi dan diparse ulang dengan lengkap", () => {
  const second = {
    ...baseDraft,
    id: "draft-2",
    what: "Rapat anggota",
    savedAt: "2026-12-17T04:00:00.000Z",
  };
  const drafts = parseNewsDrafts(serializeNewsDrafts([baseDraft, second]));
  assert.equal(drafts.length, 2);
  // Urut terbaru lebih dulu.
  assert.equal(drafts[0].id, "draft-2");
  assert.deepEqual(drafts[1], baseDraft);
});

test("draft rusak, duplikat, atau versi berbeda diabaikan", () => {
  assert.deepEqual(parseNewsDrafts(null), []);
  assert.deepEqual(parseNewsDrafts(""), []);
  assert.deepEqual(parseNewsDrafts("{bukan json"), []);
  assert.deepEqual(parseNewsDrafts('{"version":2,"mode":"otomatis"}'), []);
  const raw = JSON.stringify([
    baseDraft,
    baseDraft,
    { ...baseDraft, id: "lama", version: 1 },
    { ...baseDraft, id: "manual", mode: "manual" },
  ]);
  const parsed = parseNewsDrafts(raw);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, "draft-1");
});

test("draft format lama (v1) masih bisa dimigrasikan", () => {
  const legacy = parseLegacyNewsDraft(
    JSON.stringify({
      version: 1,
      mode: "otomatis",
      what: "Kegiatan lama",
      who: "",
      where: "",
      when: "",
      how: "",
      hasMedia: false,
      savedAt: "2026-12-16T01:00:00.000Z",
    })
  );
  assert.equal(legacy?.what, "Kegiatan lama");
  assert.equal(parseLegacyNewsDraft('{"version":2}'), null);
});

test("isNewsDraftEmpty & draftTitle membantu daftar draft", () => {
  const empty = { what: "", who: " ", where: "", when: "", how: "", hasMedia: false };
  assert.equal(isNewsDraftEmpty(empty), true);
  assert.equal(isNewsDraftEmpty({ ...empty, hasMedia: true }), false);
  assert.equal(isNewsDraftEmpty({ ...empty, what: "Kegiatan" }), false);

  assert.equal(draftTitle(baseDraft), "Pelatihan kompos");
  assert.equal(draftTitle({ ...baseDraft, what: "  ", who: "Warga" }), "Warga");
  assert.match(draftTitle({ ...baseDraft, what: "", who: "", where: "", hasMedia: true }), /media/);
});

test("formatDraftTime aman untuk tanggal valid dan tidak valid", () => {
  assert.equal(formatDraftTime("bukan-tanggal"), "");
  assert.ok(formatDraftTime("2026-12-17T03:00:00.000Z").length > 0);
});
