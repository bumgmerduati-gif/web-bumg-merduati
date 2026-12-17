/**
 * Penyimpanan draft lokal untuk form berita Mode Otomatis.
 *
 * Tujuan: semua isian 4W+1H dan file media tetap aman saat halaman ditutup,
 * di-refresh, atau ketika webhook n8n sedang tidak aktif. Draft disimpan di
 * browser yang sama:
 *  - daftar & teks 4W+1H -> localStorage (mendukung banyak draft)
 *  - file media per draft -> IndexedDB (bisa menampung Blob/File puluhan MB)
 *
 * Draft dapat diedit kapan saja dari daftar "Draft Tersimpan" di form admin.
 * Tidak ada perubahan skema Supabase dan tidak ada data yang dikirim ke server
 * sampai pengguna menekan tombol terbitkan.
 */

export const NEWS_DRAFT_STORAGE_KEY = "bumg:news-ai-draft:v2";
export const NEWS_DRAFT_LEGACY_STORAGE_KEY = "bumg:news-ai-draft:v1";
export const NEWS_DRAFT_DB_NAME = "bumg-news-ai-draft";
export const NEWS_DRAFT_FILE_STORE = "files";
export const NEWS_DRAFT_MAX_COUNT = 20;
const LEGACY_FILE_KEY = "media";

export interface NewsDraftData {
  version: 2;
  id: string;
  mode: "otomatis";
  what: string;
  who: string;
  where: string;
  when: string;
  how: string;
  hasMedia: boolean;
  mediaCount: number;
  createdAt: string;
  savedAt: string;
}

interface LegacyNewsDraftData {
  version: 1;
  mode: "otomatis";
  what: string;
  who: string;
  where: string;
  when: string;
  how: string;
  hasMedia: boolean;
  savedAt: string;
}

export function createNewsDraftId(now: number = Date.now()): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `draft-${now.toString(36)}-${random}`;
}

export function isNewsDraftEmpty(
  draft: Pick<NewsDraftData, "what" | "who" | "where" | "when" | "how" | "hasMedia">
): boolean {
  return (
    !draft.hasMedia &&
    !draft.what.trim() &&
    !draft.who.trim() &&
    !draft.where.trim() &&
    !draft.when.trim() &&
    !draft.how.trim()
  );
}

export function draftTitle(draft: NewsDraftData): string {
  const candidates = [draft.what, draft.who, draft.where];
  for (const value of candidates) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    return trimmed.length > 70 ? `${trimmed.slice(0, 67).trimEnd()}...` : trimmed;
  }
  return draft.hasMedia ? "Draft dengan media" : "Draft tanpa judul";
}

export function serializeNewsDrafts(drafts: NewsDraftData[]): string {
  return JSON.stringify(drafts);
}

function parseDraftObject(record: unknown): NewsDraftData | null {
  if (!record || typeof record !== "object") return null;
  const raw = record as Record<string, unknown>;
  if (raw.version !== 2 || raw.mode !== "otomatis") return null;
  if (typeof raw.id !== "string" || !raw.id.trim()) return null;

  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : "");
  const now = new Date().toISOString();
  const savedAt =
    typeof raw.savedAt === "string" && !Number.isNaN(Date.parse(raw.savedAt))
      ? raw.savedAt
      : now;
  const createdAt =
    typeof raw.createdAt === "string" && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : savedAt;
  const mediaCount =
    typeof raw.mediaCount === "number" && Number.isFinite(raw.mediaCount) && raw.mediaCount > 0
      ? Math.floor(raw.mediaCount)
      : 0;

  return {
    version: 2,
    id: raw.id.trim(),
    mode: "otomatis",
    what: text("what"),
    who: text("who"),
    where: text("where"),
    when: text("when"),
    how: text("how"),
    hasMedia: raw.hasMedia === true,
    mediaCount,
    createdAt,
    savedAt,
  };
}

export function parseNewsDrafts(raw: string | null | undefined): NewsDraftData[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const seen = new Set<string>();
  const drafts: NewsDraftData[] = [];
  for (const entry of parsed) {
    const draft = parseDraftObject(entry);
    if (!draft || seen.has(draft.id)) continue;
    seen.add(draft.id);
    drafts.push(draft);
  }
  return drafts.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}

export function parseLegacyNewsDraft(raw: string | null | undefined): LegacyNewsDraftData | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;
  if (record.version !== 1 || record.mode !== "otomatis") return null;
  const text = (key: string) => (typeof record[key] === "string" ? (record[key] as string) : "");
  const savedAt =
    typeof record.savedAt === "string" && !Number.isNaN(Date.parse(record.savedAt))
      ? record.savedAt
      : new Date().toISOString();
  return {
    version: 1,
    mode: "otomatis",
    what: text("what"),
    who: text("who"),
    where: text("where"),
    when: text("when"),
    how: text("how"),
    hasMedia: record.hasMedia === true,
    savedAt,
  };
}

export function formatDraftTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return date.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return date.toLocaleString();
  }
}

export function saveNewsDrafts(drafts: NewsDraftData[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(NEWS_DRAFT_STORAGE_KEY, serializeNewsDrafts(drafts));
}

export function loadNewsDrafts(): NewsDraftData[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(NEWS_DRAFT_STORAGE_KEY);
    const drafts = parseNewsDrafts(raw);
    if (raw !== null || drafts.length > 0) return drafts;

    // Migrasi draft format lama (satu draft, v1) ke daftar v2.
    const legacyRaw = window.localStorage.getItem(NEWS_DRAFT_LEGACY_STORAGE_KEY);
    const legacy = parseLegacyNewsDraft(legacyRaw);
    if (!legacy) return [];
    const now = new Date().toISOString();
    const migrated: NewsDraftData = {
      version: 2,
      id: createNewsDraftId(),
      mode: "otomatis",
      what: legacy.what,
      who: legacy.who,
      where: legacy.where,
      when: legacy.when,
      how: legacy.how,
      hasMedia: legacy.hasMedia,
      mediaCount: 0,
      createdAt: legacy.savedAt || now,
      savedAt: legacy.savedAt || now,
    };
    saveNewsDrafts([migrated]);
    window.localStorage.removeItem(NEWS_DRAFT_LEGACY_STORAGE_KEY);
    return [migrated];
  } catch {
    return [];
  }
}

/** Simpan/perbarui satu draft; draft terbaru berada di urutan pertama. */
export function upsertNewsDraft(draft: NewsDraftData): NewsDraftData[] {
  const current = loadNewsDrafts().filter((item) => item.id !== draft.id);
  const next = [draft, ...current]
    .sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt))
    .slice(0, NEWS_DRAFT_MAX_COUNT);
  saveNewsDrafts(next);
  return next;
}

export function removeNewsDraft(id: string): NewsDraftData[] {
  const next = loadNewsDrafts().filter((item) => item.id !== id);
  try {
    saveNewsDrafts(next);
  } catch {
    // abaikan: penyimpanan browser diblokir
  }
  return next;
}

interface StoredDraftFile {
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
}

function openDraftDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB tidak tersedia di browser ini."));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NEWS_DRAFT_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(NEWS_DRAFT_FILE_STORE)) {
        db.createObjectStore(NEWS_DRAFT_FILE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Gagal membuka penyimpanan draft."));
  });
}

function runFileTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDraftDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(NEWS_DRAFT_FILE_STORE, mode);
        const request = action(tx.objectStore(NEWS_DRAFT_FILE_STORE));
        let result: T;
        request.onsuccess = () => {
          result = request.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error || request.error || new Error("Gagal menyimpan draft media."));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || new Error("Penyimpanan draft media dibatalkan."));
        };
      })
  );
}

function recordsToFiles(records: unknown): File[] {
  if (!Array.isArray(records)) return [];
  const files: File[] = [];
  for (const entry of records) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Partial<StoredDraftFile>;
    if (!(rec.blob instanceof Blob)) continue;
    const name = typeof rec.name === "string" && rec.name ? rec.name : "media";
    const type = typeof rec.type === "string" ? rec.type : rec.blob.type || "";
    const lastModified =
      typeof rec.lastModified === "number" && Number.isFinite(rec.lastModified)
        ? rec.lastModified
        : Date.now();
    try {
      files.push(new File([rec.blob], name, { type, lastModified }));
    } catch {
      // Browser lama tanpa konstruktor File: lewati file ini.
    }
  }
  return files;
}

export async function saveNewsDraftFiles(draftId: string, files: File[]): Promise<void> {
  if (!draftId) return;
  if (files.length === 0) {
    await clearNewsDraftFiles(draftId);
    return;
  }
  const records: StoredDraftFile[] = files.map((file) => ({
    name: file.name,
    type: file.type,
    lastModified: file.lastModified,
    blob: file,
  }));
  await runFileTransaction("readwrite", (store) => store.put(records, draftId));
}

export async function loadNewsDraftFiles(draftId: string): Promise<File[]> {
  if (!draftId || typeof indexedDB === "undefined") return [];
  let records: unknown;
  try {
    records = await runFileTransaction("readonly", (store) => store.get(draftId));
    if (records === undefined) {
      // Migrasi file draft format lama (disimpan dengan kunci "media").
      const legacyRecords = await runFileTransaction("readonly", (store) =>
        store.get(LEGACY_FILE_KEY)
      );
      if (legacyRecords !== undefined) {
        await runFileTransaction("readwrite", (store) =>
          store.put(legacyRecords, draftId)
        );
        await runFileTransaction("readwrite", (store) => store.delete(LEGACY_FILE_KEY));
        records = legacyRecords;
      }
    }
  } catch {
    return [];
  }
  return recordsToFiles(records);
}

export async function clearNewsDraftFiles(draftId: string): Promise<void> {
  if (!draftId || typeof indexedDB === "undefined") return;
  try {
    await runFileTransaction("readwrite", (store) => store.delete(draftId));
  } catch {
    // abaikan: tidak ada draft media atau penyimpanan diblokir
  }
}
