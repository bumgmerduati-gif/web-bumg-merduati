import { realClient, isDeadRemote, QUERY_METHODS, REMOTE_TIMEOUT_MS } from "./clientBase";

export function makeHybridBuilder(table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const remote0: any = (realClient as any).from(table);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ops: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let current: any = remote0;
  const localOnly = async () => (await import("./clientFlags")).isLocalOnly();

  const builder = new Proxy(
    {},
    {
      get(_t, prop: string) {
        if (prop === "then") {
          return (resolve: (v: unknown) => void, reject?: (e: unknown) => void) => {
            const runRemote = async () => {
              if (await localOnly()) throw new Error("local-only");
              // Host lama sudah NXDOMAIN: jangan buang waktu menunggu timeout.
              if (isDeadRemote()) throw new Error("remote mati (NXDOMAIN)");
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              let q: any = (realClient as any).from(table);
              for (const o of ops) q = q[o.kind](...o.args);
              const { withTimeout } = await import("./clientBase");
              return (await withTimeout(q, REMOTE_TIMEOUT_MS)) as unknown;
            };
            const runLocal = async () => {
              const m = await import("./localQuery");
              const plain = ops.map((o) => ({ kind: o.kind as string, args: o.args }));
              return m.runLocalQuery(table, plain);
            };
            const run = async (): Promise<unknown> => {
              // Gerbang RBAC: mutasi (insert/update/upsert/delete) wajib lolos
              // cek izin peran sebelum dieksekusi di remote maupun lokal.
              // Penolakan dikembalikan sebagai error standar supabase-js agar
              // pola `if (error) ...` di seluruh komponen tetap bekerja.
              const mutationOp = ops.find(
                (o) => o.kind === "insert" || o.kind === "update" || o.kind === "upsert" || o.kind === "delete"
              );
              if (mutationOp) {
                const guard = await import("./rbacGuard");
                const denial = await guard.checkMutation(
                  table,
                  mutationOp.kind as "insert" | "update" | "upsert" | "delete"
                );
                if (denial) {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  return { data: null, error: { message: denial } } as any;
                }
              }
              let res: unknown;
              try {
                res = await runRemote();
              } catch (err) {
                // Mutasi TIDAK boleh "sukses palsu" lewat fallback lokal saat
                // remote dikonfigurasi tetapi gagal. Hanya mode lokal eksplisit
                // (env kosong / FORCE_LOCAL) yang boleh menulis ke localStorage.
                if (mutationOp && !(await localOnly())) {
                  const reason = err instanceof Error ? err.message : "jaringan gagal";
                  return {
                    data: null,
                    error: { message: `Gagal menyimpan ke server: ${reason}` },
                  };
                }
                return runLocal();
              }
              const r = res as { data?: unknown; error?: { message?: string } | null; count?: number | null };
              const msg = r?.error ? String(r.error?.message ?? r.error) : "";
              // Query `head: true` sengaja mengembalikan data kosong beserta
              // count; jangan dianggap "remote kosong" lalu fallback lokal.
              const selectWithHead = ops.some(
                (o) => o.kind === "select" && (o.args[1] as { head?: boolean } | undefined)?.head === true
              );
              const empty =
                !mutationOp &&
                !selectWithHead &&
                (r?.data === null || (Array.isArray(r?.data) && r.data.length === 0));
              const dead = !!r?.error && /failed to fetch|fetch failed|network|timeout/i.test(msg);
              if (dead || empty) {
                // Mutasi remote yang gagal tidak dialihkan ke lokal (lihat di atas).
                if (mutationOp && !(await localOnly())) return res;
                try {
                  const local = await runLocal();
                  const le = (local as { error?: { message?: string } | null })?.error;
                  // If local query succeeded (no error), return local result even if empty.
                  // Only fall back to remote if local also errored.
                  if (!le) return local;
                  return res;
                } catch {
                  return res;
                }
              }
              try {
                const lf = await import("./localFallback");
                if (r && typeof r === "object" && "data" in r) {
                  // Data dari remote: URL media pada host Supabase yang sedang
                  // aktif dibiarkan apa adanya oleh rewriteRowMedia (cloud hidup);
                  // hanya URL host lama/mati yang dialihkan ke /recovery-media.
                  (r as { data: unknown }).data = lf.rewriteRowMedia(
                    (r as { data: unknown }).data
                  );
                }
              } catch { /* abaikan */ }
              return r;
            };
            run().then(resolve, reject);
            return undefined as unknown as Promise<unknown>;
          };
        }
        if (QUERY_METHODS.has(prop)) {
          return (...args: unknown[]) => {
            ops.push({ kind: prop, args });
            try {
              current = current[prop](...args);
            } catch { /* abaikan */ }
            return builder;
          };
        }
        const v = current[prop];
        return typeof v === "function" ? v.bind(current) : v;
      },
    }
  );
  return builder;
}
