/**
 * Hash SHA-256 (dipakai login mode lokal + verifikasi kredensial).
 * Web Crypto bila tersedia; bila tidak (akses http://IP-LAN yang bukan secure
 * context) dipakai implementasi JS murni. Padanan server: lihat
 * `public.timang_hash_password()` di supabase/rbac_hardening.sql.
 */
"use client";

/** SHA-256 murni JS (fallback tanpa crypto.subtle). Input: string UTF-8. */
function sha256Sync(input: string): string {
  // eslint-disable-next-line no-restricted-globals
  const ascii = unescape(encodeURIComponent(input)); // UTF-8 -> bytes
  const maxWord = Math.pow(2, 32);
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let padded = ascii + "\x80";
  while (padded.length % 64 - 56) padded += "\x00";
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    if (j >> 8) return "";
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  const rightRotate = (value: number, amount: number) => (value >>> amount) | (value << (32 - amount));
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ (~e & hash[6]))
        + k[i]
        + (w[i] = i < 16 ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  let result = "";
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j >= 0; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

/** Hex SHA-256 dari teks (Web Crypto bila ada, fallback JS murni). */
export async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
      const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch { /* lanjut ke fallback */ }
  return sha256Sync(text);
}

/**
 * Hash password dengan konvensi yang sama dengan server:
 * salt kosong → sha256(password); ada salt → sha256(`salt:password`).
 */
export async function hashPassword(password: string, salt = ""): Promise<string> {
  return salt ? sha256Hex(`${salt}:${password}`) : sha256Hex(password);
}

/** Salt acak 32 hex (padanan `public.timang_new_salt()`). */
export function newSalt(): string {
  try {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return Math.random().toString(16).slice(2).padEnd(32, "0").slice(0, 32);
  }
}

/** UUID v4 untuk token sesi lokal (padanan `gen_random_uuid()`). */
export function newToken(): string {
  try {
    return globalThis.crypto.randomUUID();
  } catch {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }
}
