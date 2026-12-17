/**
 * Audit log aktivitas admin.
 *
 * Tabel `audit_logs` (Tahap 1) sudah ada tetapi sebelumnya tidak pernah
 * ditulisi — sehingga halaman "Audit Log" di panel selalu kosong dan tidak ada
 * jejak perubahan data. Helper ini dipanggil setelah setiap mutasi penting.
 *
 * Kegagalan menulis audit TIDAK boleh menggagalkan operasi utama: pemanggil
 * cukup `void logAudit(...)` atau menunggu tanpa `throw`.
 */
"use client";

import { supabase } from "./supabaseClient";
import { getSession } from "./auth";

export interface AuditEntry {
  action: "create" | "update" | "delete" | "login" | "logout" | "export";
  entity: string;
  entityId?: string | number | null;
  summary?: string;
  oldData?: unknown;
  newData?: unknown;
}

export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    const session = getSession();
    const { error } = await supabase.from("audit_logs").insert([
      {
        user_id: session?.user_id ?? null,
        user_email: session?.email ?? null,
        action: entry.action,
        entity: entry.entity,
        entity_id: entry.entityId != null ? String(entry.entityId) : null,
        summary: entry.summary ?? null,
        old_data: entry.oldData ?? null,
        new_data: entry.newData ?? null,
      },
    ]);
    if (error) {
      // Tetap best-effort, tetapi beri jejak agar audit yang gagal tidak invisible.
      console.warn("Gagal menulis audit log:", error.message);
    }
  } catch {
    // Audit bersifat best-effort; jangan ganggu alur utama.
  }
}
