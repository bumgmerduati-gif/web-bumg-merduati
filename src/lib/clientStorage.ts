import { realClient, isDeadRemote, REMOTE_TIMEOUT_MS, DEAD_HOST } from "./clientBase";
import { isLocalOnly } from "./clientFlags";

/**
 * URL berkas yang diunggah di mode lokal: base64 (persisten, lintas tab)
 * di localStorage lebih diprioritaskan daripada object URL (sesi tab ini saja).
 */
function readLocalUploadUrl(bucket: string, fileName: string): string | null {
  try {
    if (typeof window === "undefined") return null;
    const key = `timang-upload:${bucket}:${fileName}`;
    const dataUrl = window.localStorage.getItem(key);
    if (dataUrl && dataUrl.startsWith("data:")) return dataUrl;
    const objectUrl = window.sessionStorage.getItem(key);
    if (objectUrl && objectUrl.startsWith("blob:")) return objectUrl;
  } catch {
    /* abaikan */
  }
  return null;
}

export function makeHybridStorage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const remoteStorage = (realClient as any).storage;
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    from(bucket: string): any {
      const remote = remoteStorage.from(bucket);
      return {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async upload(fileName: string, file: any, opts?: unknown) {
          if (!(await isLocalOnly()) && !isDeadRemote()) {
            try {
              const { withTimeout } = await import("./clientBase");
              const res = (await withTimeout(
                remote.upload(fileName, file, opts),
                REMOTE_TIMEOUT_MS
              )) as { error?: { message?: string } | null };
              if (!res?.error) return res;
              const msg = String(res.error?.message ?? res.error);
              if (!/failed to fetch|fetch failed|network|timeout/i.test(msg)) return res;
            } catch { /* jatuh ke lokal */ }
          }
          const m = await import("./localQuery");
          const r = await m.runLocalStorageUpload(bucket, fileName, file);
          if (r.publicUrl) return { data: { path: fileName }, error: null };
          return { data: null, error: { message: "Upload lokal gagal" } };
        },
        getPublicUrl(fileName: string) {
          // Berkas yang diunggah di mode lokal tidak pernah sampai ke bucket
          // remote, jadi URL-nya diambil dari salinan lokal (base64/object URL).
          // Tanpa ini gambar hasil upload admin tampil rusak.
          const localUrl = readLocalUploadUrl(bucket, fileName);
          if (localUrl) return { data: { publicUrl: localUrl } };
          const r = remote.getPublicUrl(fileName);
          const url = r?.data?.publicUrl as string | undefined;
          if (url && url.includes(DEAD_HOST)) {
            const base = fileName.split("/").pop() ?? fileName;
            return { data: { publicUrl: `/recovery-media/${encodeURIComponent(base)}` } };
          }
          return r;
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async list(...a: any[]) {
          try {
            if (!(await isLocalOnly()) && !isDeadRemote()) {
              const { withTimeout } = await import("./clientBase");
              return await withTimeout(remote.list(...a), REMOTE_TIMEOUT_MS);
            }
          } catch { /* abaikan */ }
          return { data: [], error: null };
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async remove(filePaths: any[]) {
          if (!(await isLocalOnly()) && !isDeadRemote()) {
            try {
              const { withTimeout } = await import("./clientBase");
              return await withTimeout(remote.remove(filePaths), REMOTE_TIMEOUT_MS);
            } catch { /* jatuh ke lokal */ }
          }
          const m = await import("./localQuery");
          const results: { data: any; error: any | null }[] = [];
          for (const fp of filePaths) {
            // Key prefix matches the one used in runLocalStorageUpload
            const sessionKey = `timang-upload:media:${fp}`;
            sessionStorage.removeItem(sessionKey);
            const r = await m.runLocalStorageRemove(fp);
            results.push(r);
          }
          return {
            data: results.filter((r) => !r.error),
            error: null,
          };
        },
      };
    },
  };
}

export function makeDummyChannel() {
  const ch = {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on(..._a: any[]) { return ch; },
    subscribe() { return ch; },
    unsubscribe() { return ch; },
  };
  return ch;
}
