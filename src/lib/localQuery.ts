/**
 * Mesin query lokal: meniru rantai .from().select().eq().order()...
 * dari supabase-js secukupnya untuk kebutuhan situs ini.
 */
"use client";

import {
  Row,
  compareRows,
  loadLocalTable,
  rewriteRowMedia,
  saveLocalTable,
  toNumber,
} from "./localFallback";

export interface LocalOp {
  kind: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  args: any[];
}

function matchesFilters(row: Row, ops: LocalOp[], upto: number): boolean {
  for (let i = 0; i < upto; i++) {
    const op = ops[i];
    if (op.kind === "eq") {
      const col = op.args[0] as string;
      const val = op.args[1];
      const rv = row[col];
      if (!(rv === val || String(rv) === String(val))) return false;
    } else if (op.kind === "neq") {
      if (row[op.args[0] as string] === op.args[1]) return false;
    } else if (op.kind === "in") {
      const col = op.args[0] as string;
      const vals = (op.args[1] ?? []) as unknown[];
      const set = new Set(vals.map((v) => String(v)));
      if (!set.has(String(row[col]))) return false;
    }
  }
  return true;
}

function nextId(rows: Row[]): number {
  return (
    rows.reduce((m, r) => {
      const n = toNumber(r.id);
      return n !== null && n > m ? n : m;
    }, 0) + 1
  );
}
export interface LocalQueryResult {
  data: unknown;
  error: { message?: string; code?: string; details?: string; hint?: string } | null;
  count?: number | null;
}

function singleError(kind: "single" | "maybeSingle", total: number) {
  return {
    code: "PGRST116",
    message:
      kind === "single"
        ? `Hasil query harus tepat 1 baris, ditemukan ${total}.`
        : `Hasil query lebih dari 1 baris (${total}); gunakan .limit(1) atau filter tambahan.`,
  };
}

function upsertConflictColumns(op: LocalOp, list: Row[]): string[] {
  const opts = (op.args[1] ?? {}) as { onConflict?: string };
  if (typeof opts.onConflict === "string" && opts.onConflict.trim()) {
    return opts.onConflict
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
  }
  // Default PostgREST adalah primary key (`id`).
  if (list.every((x) => x.id !== undefined && x.id !== null)) return ["id"];
  return [];
}

export async function runLocalQuery(
  table: string,
  ops: LocalOp[]
): Promise<LocalQueryResult> {
  let rows = (await loadLocalTable(table)).map((r) => ({ ...r }));
  let selectCols: string | null = null;
  let singleMode: "single" | "maybeSingle" | null = null;
  const orderings: { col: string; ascending: boolean }[] = [];
  let limitN: number | null = null;
  let rangeFrom: number | null = null;
  let rangeTo: number | null = null;
  let head = false;
  let wantCount = false;
  let insertedRows: Row[] | null = null;
  let insertIndex = -1;

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    if (op.kind === "select") {
      selectCols = typeof op.args[0] === "string" ? op.args[0] : "*";
      const opts = (op.args[1] ?? {}) as { head?: boolean; count?: string };
      if (opts.head === true) head = true;
      if (opts.count) wantCount = true;
    } else if (op.kind === "insert") {
      const payload = (Array.isArray(op.args[0]) ? op.args[0] : [op.args[0]]) as Row[];
      let next = nextId(rows);
      const stamped = payload.map((p) => {
        const row: Row = { ...p };
        if (row.id === undefined || row.id === null) row.id = next++;
        if (table === "posts" && !row.created_at) row.created_at = new Date().toISOString();
        return row;
      });
      rows = [...rows, ...stamped];
      saveLocalTable(table, rows);
      insertedRows = stamped;
      insertIndex = i;
    } else if (op.kind === "update" || op.kind === "upsert") {
      const patch = (op.args[0] ?? {}) as Row;
      const list = (Array.isArray(patch) ? patch : [patch]) as Row[];
      const conflictCols = op.kind === "upsert" ? upsertConflictColumns(op, list) : [];
      let next = nextId(rows);
      for (const item of list) {
        const target = conflictCols.length
          ? conflictCols.every((c) => item[c] !== undefined && item[c] !== null)
            ? conflictCols
            : []
          : [];
        const idx = target.length
          ? rows.findIndex((r) => target.every((c) => String(r[c]) === String(item[c])))
          : -1;
        if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...item };
          continue;
        }
        // Upsert tanpa conflict key: hanya boleh insert baris baru. Update
        // massal tanpa filter sudah ditolak di jalur `update` di bawah.
        if (op.kind === "upsert" && !target.length) {
          const row: Row = { ...item };
          if (row.id === undefined || row.id === null) row.id = next++;
          rows.push(row);
          continue;
        }
        if (op.kind === "upsert") {
          const row: Row = { ...item };
          if (row.id === undefined || row.id === null) row.id = next++;
          rows.push(row);
        }
      }
      if (op.kind === "update") {
        const single = (Array.isArray(patch) ? patch[0] : patch) as Row;
        // Pola supabase umum: .update(patch).eq("id", x) — filter ditulis
        // SESUDAH update, jadi cocokkan dengan SEMUA op filter (ops.length).
        // Tanpa filter sama sekali, jangan patch semua baris (pengaman).
        const hasFilter = ops.some(
          (o) => o.kind === "eq" || o.kind === "in" || o.kind === "neq"
        );
        if (hasFilter) {
          rows = rows.map((r) =>
            matchesFilters(r, ops, ops.length) ? { ...r, ...single } : r
          );
        }
      }
      saveLocalTable(table, rows);
    } else if (op.kind === "delete") {
      // Sama seperti update: .delete().eq("id", x) menaruh filter setelah
      // delete. Tanpa filter sama sekali → jangan hapus apa pun (pengaman,
      // mengikuti PostgREST yang menolak delete tanpa filter).
      const hasFilter = ops.some((o) => o.kind === "eq" || o.kind === "in" || o.kind === "neq");
      if (hasFilter) {
        rows = rows.filter((r) => !matchesFilters(r, ops, ops.length));
        saveLocalTable(table, rows);
      }
      rows = [];
    } else if (op.kind === "order") {
      const col = op.args[0] as string;
      const opts = (op.args[1] ?? {}) as { ascending?: boolean };
      orderings.push({ col, ascending: opts?.ascending !== false });
    } else if (op.kind === "limit") {
      limitN = Number(op.args[0]);
    } else if (op.kind === "range") {
      rangeFrom = Number(op.args[0]);
      rangeTo = Number(op.args[1]);
    } else if (op.kind === "single") {
      singleMode = "single";
    } else if (op.kind === "maybeSingle") {
      singleMode = "maybeSingle";
    }
  }

  // `.insert(...).select()` harus mengembalikan baris yang baru disisipkan,
  // bukan baris lama yang kebetulan berada di awal tabel.
  const hasSelectAfterInsert =
    insertedRows !== null && ops.some((o, i) => i > insertIndex && o.kind === "select");
  const source = hasSelectAfterInsert ? (insertedRows as Row[]) : rows;

  const matched = source.filter((r) => matchesFilters(r, ops, ops.length));
  const total = matched.length;

  let out = matched;
  for (let k = orderings.length - 1; k >= 0; k--) {
    const { col, ascending } = orderings[k];
    out = [...out].sort((a, b) =>
      ascending ? compareRows(a[col], b[col]) : compareRows(b[col], a[col])
    );
  }
  if (rangeFrom !== null && rangeTo !== null) out = out.slice(rangeFrom, rangeTo + 1);
  else if (limitN !== null) out = out.slice(0, limitN);
  if (table === "post_tags" && selectCols && selectCols.includes("tags(")) {
    const allTags = await loadLocalTable("tags");
    const tagById = new Map(allTags.map((t) => [String(t.id), t]));
    const keepId = (selectCols as string).includes("tag_id");
    out = out.map((r) => {
      const tag = tagById.get(String(r.tag_id)) ?? null;
      return {
        ...(keepId ? { tag_id: r.tag_id } : {}),
        tags: tag ? rewriteRowMedia({ ...tag }) : null,
      };
    });
  } else if (selectCols && selectCols !== "*") {
    const cols = selectCols
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c && !c.includes("(") && !c.includes(")"));
    if (cols.length > 0) {
      out = out.map((r) => {
        const picked: Row = {};
        for (const c of cols) picked[c] = r[c];
        return picked;
      });
    }
  }

  const rewritten = rewriteRowMedia(out);
  if (singleMode) {
    if (rewritten.length === 0) {
      if (singleMode === "maybeSingle") {
        return { data: null, error: null, count: wantCount ? total : null };
      }
      return { data: null, error: singleError("single", 0), count: wantCount ? total : null };
    }
    if (rewritten.length > 1) {
      return {
        data: null,
        error: singleError(singleMode, rewritten.length),
        count: wantCount ? total : null,
      };
    }
    return { data: rewritten[0], error: null, count: wantCount ? total : null };
  }

  // PostgREST `head: true` mengembalikan data kosong + count.
  return {
    data: head ? [] : rewritten,
    error: null,
    count: wantCount ? total : null,
  };
}

export async function runLocalStorageUpload(
  bucket: string,
  fileName: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  file: any
): Promise<{ publicUrl: string | null }> {
  try {
    if (typeof URL !== "undefined") {
      let blob: Blob | null = null;
      if (typeof Blob !== "undefined" && file instanceof Blob) blob = file;
      else if (file && typeof file.arrayBuffer === "function") {
        blob = new Blob([await file.arrayBuffer()]);
      }
      if (blob) {
        // Store blob URL in sessionStorage (same-tab, for immediate use)
        const objectUrl = URL.createObjectURL(blob);
        try {
          sessionStorage.setItem(`timang-upload:${bucket}:${fileName}`, objectUrl);
        } catch {
          /* abaikan */
        }
        // Also store base64 content in localStorage (cross-tab persistence)
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve) => {
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        const base64Data = await base64Promise;
        try {
          localStorage.setItem(`timang-upload:${bucket}:${fileName}`, base64Data);
        } catch {
          /* abaikan */
        }
        return { publicUrl: objectUrl };
      }
    }
  } catch {
    /* jatuh ke null */
  }
  return { publicUrl: null };
}

export async function runLocalStorageRemove(
  fileName: string
): Promise<{ data: unknown; error: { message?: string } | null }> {
  try {
    sessionStorage.removeItem(`timang-upload:media:${fileName}`);
    localStorage.removeItem(`timang-upload:media:${fileName}`);
  } catch {
    return { data: null, error: { message: "Gagal menghapus file lokal" } };
  }
  return { data: { path: fileName }, error: null };
}


