import { realClient } from "./clientBase";
import { makeHybridBuilder } from "./clientBuilder";
import { runHybridRpc } from "./clientRpc";
import { makeDummyChannel, makeHybridStorage } from "./clientStorage";

// Klien hybrid: remote dulu, otomatis fallback lokal saat remote mati.
// Semua file mengimpor { supabase } dari sini, jadi tak perlu diubah.
export const supabase = new Proxy(realClient, {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  get(target: any, prop: string) {
    if (prop === "from") return (table: string) => makeHybridBuilder(table);
    // RPC (login, RBAC) juga hybrid → punya padanan lokal di lib/localRpc.ts.
    if (prop === "rpc") {
      return (name: string, args?: Record<string, unknown>) => runHybridRpc(name, args);
    }
    if (prop === "storage") return makeHybridStorage();
    if (prop === "channel") {
      return (...args: unknown[]) => {
        try {
          return target.channel(...(args as [string]));
        } catch {
          return makeDummyChannel();
        }
      };
    }
    if (prop === "removeChannel") {
      return (...args: unknown[]) => {
        try {
          return target.removeChannel(...(args as [object]));
        } catch {
          return undefined;
        }
      };
    }
    const v = target[prop];
    return typeof v === "function" ? v.bind(target) : v;
  },
}) as typeof realClient;
