// Supabase Edge Function — WhatsApp Business Cloud API mass queue dispatcher.
// Deploy: supabase functions deploy announcement-whatsapp-dispatch
// Secrets (never NEXT_PUBLIC_* / committed): WHATSAPP_ACCESS_TOKEN,
// WHATSAPP_PHONE_NUMBER_ID, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY.
// Optional: WHATSAPP_TEMPLATE_NAME, WHATSAPP_TEMPLATE_LANGUAGE,
// WHATSAPP_GRAPH_API_VERSION, PUBLIC_SITE_URL, WHATSAPP_MAX_ATTEMPTS.
import { createClient } from "npm:@supabase/supabase-js@2.112.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-bumg-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Delivery {
  id: string;
  job_id: string;
  announcement_id: number | null;
  recipient_id: number | null;
  recipient_name?: string | null;
  phone_e164: string;
  message: string;
  attempts?: number;
  max_attempts?: number;
  unsubscribe_token?: string | null;
}

interface SendFailure {
  message: string;
  code?: string;
  retryable?: boolean;
  attempts?: number;
}

class WhatsAppError extends Error {
  code?: string;
  retryable: boolean;
  attempts = 1;
  constructor(message: string, code?: string, retryable = true) {
    super(message); this.name = "WhatsAppError"; this.code = code; this.retryable = retryable;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function sleep(ms: number): Promise<void> { return new Promise((resolve) => setTimeout(resolve, ms)); }
function cleanError(value: unknown): string { return String(value instanceof Error ? value.message : value || "Unknown error").slice(0, 1000); }

const supabaseUrl = Deno.env.get("SUPABASE_URL") || Deno.env.get("VITE_SUPABASE_URL") || "";
const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";

function requireRuntime(): void {
  if (!supabaseUrl || !serviceRoleKey) throw new Error("SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function serviceClient(): any {
  requireRuntime();
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function requireAdmin(req: Request): Promise<void> {
  const token = req.headers.get("x-bumg-token") || "";
  if (!token) throw new Error("Sesi admin berakhir. Masuk kembali.");
  if (!supabaseUrl || !supabaseAnonKey) throw new Error("SUPABASE_URL + SUPABASE_ANON_KEY belum dikonfigurasi.");

  const response = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/admin_whoami`, {
    method: "POST",
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      "Content-Type": "application/json",
      "x-bumg-token": token,
    },
    body: JSON.stringify({ p_token: token }),
  });
  if (!response.ok) throw new Error("Gagal memverifikasi sesi admin.");
  const payload = await response.json();
  const identity = (Array.isArray(payload) ? payload[0] : payload) || null;
  if (!identity) throw new Error("Sesi admin ditolak server.");
  const modules = Array.isArray(identity.modules) ? identity.modules : [];
  const permission = modules.find((m: { module?: string }) => m.module === "bumg_announcements");
  const canCreate = Boolean(identity.is_system || permission?.create);
  if (!canCreate) throw new Error("Akses ditolak (RBAC): peran Anda tidak punya izin mengirim pengumuman WhatsApp.");
}

function plainText(value?: string | null): string {
  return String(value || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function formatSchedule(item: Record<string, unknown> | null): string {
  if (!item?.starts_at) return "Waktu akan diumumkan";
  const start = new Date(String(item.starts_at));
  if (Number.isNaN(start.getTime())) return "Waktu akan diumumkan";
  const date = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(start);
  return date;
}

function renderFailure(error: unknown): SendFailure { return error as SendFailure; }

async function sendCloudOnce(to: string, body: Record<string, unknown>): Promise<string | null> {
  const accessToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN") || "";
  const phoneNumberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") || "";
  if (!accessToken || !phoneNumberId) throw new WhatsAppError("WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID belum dikonfigurasi.", "NOT_CONFIGURED", false);
  const version = Deno.env.get("WHATSAPP_GRAPH_API_VERSION") || "v23.0";
  const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const raw = await response.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let payload: any = null;
  try { payload = raw ? JSON.parse(raw) : null; } catch { payload = { error: { message: raw.slice(0, 500) } }; }
  if (!response.ok) {
    const providerError = payload?.error || {};
    const retryable = response.status === 429 || response.status >= 500;
    throw new WhatsAppError(
      String(providerError.message || `WhatsApp API HTTP ${response.status}`).slice(0, 1000),
      providerError.code ? String(providerError.code) : `HTTP_${response.status}`,
      retryable,
    );
  }
  const providerMessageId = payload?.messages?.[0]?.id ? String(payload.messages[0].id) : null;
  return providerMessageId;
}

async function sendWithRetry(to: string, message: string, context: Record<string, unknown>, maxAttempts: number): Promise<{ providerMessageId: string | null; attempts: number }> {
  const templateName = Deno.env.get("WHATSAPP_TEMPLATE_NAME") || "";
  const language = Deno.env.get("WHATSAPP_TEMPLATE_LANGUAGE") || "id";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let apiBody: any;
  if (templateName) {
    apiBody = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name: templateName,
        language: { code: language },
        components: [{
          type: "body",
          parameters: [
            { type: "text", text: String(context.title || "").slice(0, 300) },
            { type: "text", text: String(context.summary || "").slice(0, 800) },
            { type: "text", text: String(context.schedule || "").slice(0, 300) },
            { type: "text", text: String(context.location || "").slice(0, 300) },
            { type: "text", text: String(context.link || "").slice(0, 500) },
          ],
        }],
      },
    };
  } else {
    apiBody = { messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: true, body: message } };
  }

  let lastError: WhatsAppError | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const providerMessageId = await sendCloudOnce(to, apiBody);
      return { providerMessageId, attempts: attempt };
    } catch (error) {
      lastError = error instanceof WhatsAppError ? error : new WhatsAppError(cleanError(error));
      lastError.attempts = attempt;
      if (!lastError.retryable || attempt === maxAttempts) throw lastError;
      const backoff = Math.min(15_000, 750 * Math.pow(2, attempt - 1));
      await sleep(backoff);
    }
  }
  throw lastError || new WhatsAppError("Pengiriman gagal.");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function recheckConsent(service: any, recipientId: number | null): Promise<boolean> {
  if (!recipientId) return true; // penerima historis; consent diperiksa saat enqueue
  const { data } = await service.from("customers")
    .select("whatsapp_opt_in,whatsapp_opt_out_at,status").eq("id", recipientId).maybeSingle();
  return Boolean(data?.whatsapp_opt_in && !data?.whatsapp_opt_out_at && data?.status === "Aktif");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function processDelivery(service: any, row: Delivery, siteUrl: string): Promise<"sent" | "failed" | "skipped"> {
  // Retry rechecks consent + unsubscribe; revocation setelah enqueue tetap dihormati.
  if (!(await recheckConsent(service, row.recipient_id))) {
    await service.from("announcement_whatsapp_deliveries").update({
      status: "skipped", error_code: "CONSENT_REVOKED", error_message: "Penerima tidak lagi menyetujui / berhenti berlangganan.",
      failed_at: null, sent_at: null, updated_at: new Date().toISOString(),
    }).eq("id", row.id);
    return "skipped";
  }

  const unsubscribeUrl = `${siteUrl}/unsubscribe-whatsapp/?token=${encodeURIComponent(row.unsubscribe_token || "")}`;
  const message = String(row.message || "").replaceAll("{{UNSUBSCRIBE_URL}}", unsubscribeUrl);
  const announcement = row.announcement_id
    ? (await service.from("announcements").select("title,excerpt,content,starts_at,ends_at,location,organizer,additional_info,type").eq("id", row.announcement_id).maybeSingle()).data
    : null;
  const schedule = formatSchedule(announcement);
  const location = String(announcement?.location || "Lokasi akan diumumkan");
  const linkMatch = message.match(/Tautan pengumuman:\s*(https?:\/\/\S+)/i);
  const link = linkMatch?.[1] || `${siteUrl}/pengumuman/`;
  const maxAttempts = Math.max(1, Math.min(8, Number(Deno.env.get("WHATSAPP_MAX_ATTEMPTS") || row.max_attempts || 4)));

  try {
    const result = await sendWithRetry(row.phone_e164, message, {
      title: announcement?.title || "Pengumuman BUMG Gampong Merduati",
      summary: plainText(announcement?.excerpt || announcement?.content || "").slice(0, 800),
      schedule,
      location,
      link,
    }, maxAttempts);
    await service.from("announcement_whatsapp_deliveries").update({
      status: "sent", attempts: result.attempts, provider_message_id: result.providerMessageId,
      error_code: null, error_message: null, sent_at: new Date().toISOString(), failed_at: null,
      next_retry_at: null, updated_at: new Date().toISOString(),
    }).eq("id", row.id);
    return "sent";
  } catch (error) {
    const failure = renderFailure(error);
    await service.from("announcement_whatsapp_deliveries").update({
      status: "failed", attempts: Number(failure.attempts || maxAttempts),
      error_code: failure.code || "SEND_FAILED", error_message: cleanError(failure.message),
      failed_at: new Date().toISOString(), sent_at: null, updated_at: new Date().toISOString(),
      next_retry_at: failure.retryable === false ? null : new Date(Date.now() + 60_000).toISOString(),
    }).eq("id", row.id);
    return "failed";
  }
}

async function runPool<T>(items: T[], worker: (item: T) => Promise<unknown>, size = 5): Promise<void> {
  let cursor = 0;
  async function runner(): Promise<void> { while (cursor < items.length) { const item = items[cursor++]; await worker(item); } }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, () => runner()));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function updateJob(service: any, jobId: string): Promise<void> {
  const { data } = await service.from("announcement_whatsapp_deliveries").select("status").eq("job_id", jobId);
  const rows = data || [];
  const sent = rows.filter((r: { status: string }) => r.status === "sent").length;
  const failed = rows.filter((r: { status: string }) => r.status === "failed").length;
  const waiting = rows.filter((r: { status: string }) => r.status === "pending" || r.status === "processing").length;
  const skipped = rows.filter((r: { status: string }) => r.status === "skipped" || r.status === "cancelled").length;
  const total = rows.length;
  let status = "completed";
  if (waiting) status = "processing";
  else if (failed && sent) status = "partial";
  else if (failed) status = "failed";
  else if (skipped && sent) status = "partial";
  else if (skipped && !sent && !failed) status = "completed"; // skipped tidak dihitung gagal pengiriman
  const { data: job } = await service.from("announcement_whatsapp_jobs").select("started_at").eq("id", jobId).maybeSingle();
  await service.from("announcement_whatsapp_jobs").update({
    total_recipients: total, sent_count: sent, failed_count: failed, waiting_count: waiting, skipped_count: skipped,
    status, started_at: job?.started_at || new Date().toISOString(),
    finished_at: waiting ? null : new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq("id", jobId);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    await requireAdmin(req);
    const body = await req.json().catch(() => ({}));
    const jobId = String(body.job_id || body.jobId || "").trim();
    if (!jobId) return json({ error: "job_id wajib diisi." }, 400);
    const service = serviceClient();
    const { data: job } = await service.from("announcement_whatsapp_jobs").select("*").eq("id", jobId).maybeSingle();
    if (!job) return json({ error: "Job pengiriman tidak ditemukan." }, 404);

    await service.from("announcement_whatsapp_jobs").update({ status: "processing", started_at: job.started_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", jobId);

    const { data, error } = await service.from("announcement_whatsapp_deliveries")
      .select("id,job_id,announcement_id,recipient_id,recipient_name,phone_e164,message,attempts,max_attempts,unsubscribe_token,next_retry_at,status")
      .eq("job_id", jobId).eq("status", "pending").order("created_at", { ascending: true }).limit(500);
    if (error) throw error;
    const rows = (data || []) as Delivery[];
    const siteUrl = (Deno.env.get("PUBLIC_SITE_URL") || "https://bumgmerduati.id").replace(/\/+$/, "");
    await runPool(rows, (row) => processDelivery(service, row, siteUrl), 5);
    await updateJob(service, jobId);
    const { data: summary } = await service.from("announcement_whatsapp_jobs").select("*").eq("id", jobId).maybeSingle();
    return json({ ok: true, job_id: jobId, processed: rows.length, job: summary });
  } catch (error) {
    return json({ ok: false, error: cleanError(error) }, 401);
  }
});
