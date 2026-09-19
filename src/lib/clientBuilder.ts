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
            const finishRemote = (res: unknown) => {
              const r = res as { data?: unknown; error?: { message?: string } | null };
              const msg = r?.error ? String(r.error?.message ?? r.error) : "";
              const empty = r?.data === null || (Array.isArray(r?.data) && r.data.length === 0);
              const dead = !!r?.error && /failed to fetch|fetch failed|network|timeout/i.test(msg);
              if (dead || empty) {
                runLocal().then(
                  (local) => {
                    const ld = (local as { data?: unknown })?.data;
                    const le = ld === null || (Array.isArray(ld) && ld.length === 0);
                    resolve(le ? res : local);
                  },
                  () => resolve(res)
                );
                return;
              }
              import("./localFallback").then(
                (lf) => {
                  try {
                    if (r && typeof r === "object" && "data" in r) {
                      (r as { data: unknown }).data = lf.rewriteRowMedia(
                        (r as { data: unknown }).data
                      );
                    }
                  } catch { /* abaikan */ }
                  resolve(r);
                },
                () => resolve(r)
              );
            };
            runRemote().then(finishRemote, () => {
              runLocal().then(resolve, reject);
            });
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
