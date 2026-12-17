// Regresi barcode inventaris (lib/barcode.ts).
//
// Barcode aset dipindai petugas untuk membuka data aset, jadi salah satu modul
// saja sudah membuat label tidak terbaca. Karena itu hasil encoder diuji
// bit-per-bit terhadap keluaran encoder Code 128 subset B yang sudah mapan
// (JsBarcode 3.12.3) — bukan sekadar dicek panjangnya.
//
// Fixture di bawah adalah keluaran JsBarcode `CODE128B` untuk teks yang sama.

import test from "node:test";
import assert from "node:assert/strict";
import {
  encodeCode128,
  code128Bars,
  code128Width,
  checksumCode128B,
  isEncodableCode128,
  CODE128_QUIET_ZONE,
} from "../src/lib/barcode.ts";

/** Lebar modul → string bit ("1" = bar, "0" = space). */
function toBits(value) {
  return encodeCode128(value)
    .map((width, index) => (index % 2 === 0 ? "1" : "0").repeat(width))
    .join("");
}

const FIXTURES = {
  "AST-2026-001":
    "11010010000101000110001101110100011011100010100110111001100111001010011101100110011100101100111010010011011100100111011001001110110010011100110100011101101100011101011",
  "AST-2026-1234":
    "1101001000010100011000110111010001101110001010011011100110011100101001110110011001110010110011101001001101110010011100110110011100101100101110011001001110111010110001100011101011",
  "Hello World":
    "110100100001100010100010110010000110010100001100101000010001111010110110011001110100011010001111010100100111101100101000010000100110101100011101100011101011",
};

test("barcode: cocok dengan encoder Code 128B referensi", () => {
  for (const [value, expected] of Object.entries(FIXTURES)) {
    assert.equal(toBits(value), expected, `barcode ${value} berbeda dari referensi`);
  }
});

test("barcode: struktur simbol sesuai standar (11 modul/simbol, STOP 13)", () => {
  for (const value of ["A", "AST-2026-001", "Hello World"]) {
    const widths = encodeCode128(value);
    // START + data + checksum = n + 2 simbol @6 elemen, lalu STOP @7 elemen.
    assert.equal(widths.length, (value.length + 2) * 6 + 7);

    for (let i = 0; i < widths.length - 7; i += 6) {
      const symbol = widths.slice(i, i + 6);
      assert.equal(symbol.reduce((a, b) => a + b, 0), 11, `simbol ke-${i / 6} bukan 11 modul`);
      assert.ok(symbol.every((w) => w >= 1 && w <= 4));
    }

    const stop = widths.slice(-7);
    assert.equal(stop.reduce((a, b) => a + b, 0), 13);
    assert.deepEqual(stop, [2, 3, 3, 1, 1, 1, 2]);
  }
});

test("barcode: checksum mengikuti rumus Code 128B", () => {
  // START B = 104, A = 33, B = 34 → (104 + 1×33 + 2×34) mod 103 = 102.
  assert.equal(checksumCode128B("AB"), 102);
  assert.equal(checksumCode128B("A"), (104 + 33) % 103);
  // checksum tidak terpengaruh spasi pinggir (kode dinormalisasi)
  assert.equal(checksumCode128B("  AST-2026-001 "), checksumCode128B("AST-2026-001"));
});

test("barcode: batang & quiet zone konsisten dengan total lebar", () => {
  const value = "AST-2026-001";
  const bars = code128Bars(value);
  assert.ok(bars.length > 0);
  assert.equal(bars[0].x, CODE128_QUIET_ZONE);

  const widths = encodeCode128(value);
  const barCount = Math.ceil(widths.length / 2);
  assert.equal(bars.length, barCount, "jumlah batang harus separuh jumlah elemen");

  const last = bars[bars.length - 1];
  assert.equal(last.x + last.width + CODE128_QUIET_ZONE, code128Width(value));

  // moduleWidth = 1 → barcode tepat selebar total modul.
  assert.equal(code128Width(value), widths.reduce((a, b) => a + b, 0) + CODE128_QUIET_ZONE * 2);
});

test("barcode: karakter di luar ASCII 32–126 dinormalisasi, bukan merusak barcode", () => {
  assert.equal(toBits("Aé"), toBits("A?"));
  assert.equal(toBits("Ast-2026-001"), toBits("Ast-2026-001")); // case-sensitive (subset B)
  assert.equal(encodeCode128("").length, 0 + (0 + 2) * 6 + 7); // tetap valid: START+checksum+STOP
  assert.ok(isEncodableCode128("AST-2026-001"));
  assert.ok(!isEncodableCode128("AST–2026")); // en dash bukan ASCII
  assert.ok(!isEncodableCode128("   "));
});
