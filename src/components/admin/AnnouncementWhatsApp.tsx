"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { realClient } from "@/lib/clientBase";
import {
  ANNOUNCEMENT_WHATSAPP_UNSUBSCRIBE_PLACEHOLDER,
  renderAnnouncementTemplate,
  type AnnouncementTemplateSource,
} from "@/lib/announcementTemplate";
import { formatDateTime } from "@/lib/agenda";

export interface AnnouncementWhatsAppSource extends AnnouncementTemplateSource { id: number; title: string; created_at?: string | null; }

function origin(): string { return typeof window !== "undefined" ? window.location.origin : "https://bumgmerduati.com"; }
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) return String(error.message);
  return String(error || "kesalahan tidak diketahui");
}

export function AnnouncementWhatsAppSender({ announcement }: { announcement: AnnouncementWhatsAppSource }) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"all" | "dusun">("all");
  const [dusun, setDusun] = useState("");
  const [dusunOptions, setDusunOptions] = useState<string[]>([]);
  const [recipientCount, setRecipientCount] = useState(0);
  const [countLoading, setCountLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const renderedMessage = useMemo(() => renderAnnouncementTemplate(announcement, {
    siteUrl: origin(),
    unsubscribeUrl: ANNOUNCEMENT_WHATSAPP_UNSUBSCRIBE_PLACEHOLDER,
  }), [announcement]);

  const preview = renderedMessage.replaceAll(
    ANNOUNCEMENT_WHATSAPP_UNSUBSCRIBE_PLACEHOLDER,
    `${origin()}/unsubscribe-whatsapp/?token=…`,
  );

  const refreshRecipients = useCallback(async () => {
    if (scope === "dusun" && !dusun.trim()) { setRecipientCount(0); setConfirmed(false); setShowConfirm(false); return; }
    setCountLoading(true); setError(null);
    const { data, error: countError } = await realClient.rpc("announcement_whatsapp_recipient_count", {
      p_scope: scope,
      p_dusun: scope === "dusun" ? dusun.trim() : null,
    });
    if (countError) { setError(`Gagal menghitung penerima: ${countError.message}`); setRecipientCount(0); }
    else setRecipientCount(Number(data || 0));
    setConfirmed(false); setShowConfirm(false); setCountLoading(false);
  }, [scope, dusun]);

  useEffect(() => {
    let active = true;
    async function loadDusun() {
      const { data } = await realClient.from("customers").select("dusun").eq("status", "Aktif").eq("whatsapp_opt_in", true);
      if (!active) return;
      const unique = Array.from(new Set(((data || []) as { dusun?: string | null }[]).map((row) => (row.dusun || "").trim()).filter(Boolean))).sort();
      setDusunOptions(unique);
      setDusun((current) => current || unique[0] || "");
    }
    void loadDusun();
    return () => { active = false; };
  }, []); // dusun list; recipient count separately; no phone read

  // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching on scope/dusun changes
  useEffect(() => { void refreshRecipients(); }, [refreshRecipients]);

  async function send() {
    if (sending || recipientCount === 0 || !confirmed) return;
    setSending(true); setError(null); setMessage(null);
    try {
      const { data: jobId, error: queueError } = await realClient.rpc("queue_announcement_whatsapp", {
        p_announcement_id: announcement.id,
        p_recipient_scope: scope,
        p_dusun: scope === "dusun" ? dusun.trim() : null,
        p_message: renderedMessage,
      });
      if (queueError) throw queueError;
      if (!jobId) throw new Error("Job pengiriman tidak dikembalikan server.");

      const { error: dispatchError } = await realClient.functions.invoke("announcement-whatsapp-dispatch", { body: { job_id: jobId } });
      if (dispatchError) {
        // Job sudah masuk antrean; jangan klaim sukses terkirim kalau dispatcher gagal.
        setMessage(`Job disimpan di antrean, tetapi dispatcher belum merespons. Job ID: ${String(jobId)}`);
        setError(`Dispatch gagal: ${dispatchError.message}`);
      } else {
        setMessage(`Proses pengiriman dimulai untuk ${recipientCount} penerima. Cek dashboard + riwayat + status per penerima.`);
      }
      setConfirmed(false); setShowConfirm(false);
    } catch (err) { setError(`Gagal mengirim via WhatsApp: ${errorMessage(err)}`); }
    finally { setSending(false); }
  }

  return (
    <div className="mt-3">
      <button type="button" onClick={() => { setOpen((value) => !value); setError(null); }} className="rounded-lg border border-[#10B981]/50 bg-[#10B981]/10 px-3 py-2 text-xs font-bold text-[#142D4E] hover:bg-[#DBEAFE]">Kirim via WhatsApp</button>
      {open && (
        <section className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4" aria-labelledby={`whatsapp-${announcement.id}`}>
          <div className="flex items-start justify-between gap-3">
            <div><h4 id={`whatsapp-${announcement.id}`} className="font-bold text-[#142D4E]">Kirim pengumuman via WhatsApp</h4><p className="mt-1 text-xs text-slate-500">Penerima yang menyetujui + nomor valid + `status=Aktif`. Nomor telepon tidak ditampilkan. NIK tidak dibaca.</p></div>
            <button type="button" onClick={() => setOpen(false)} className="text-xs font-bold text-slate-500 hover:text-[#1565C0]">Tutup</button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-slate-600">Pilih penerima
              <select value={scope} onChange={(e) => { setScope(e.target.value as "all" | "dusun"); setConfirmed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
                <option value="all">Seluruh warga</option>
                <option value="dusun">Berdasarkan dusun</option>
              </select>
            </label>
            {scope === "dusun" && <label className="text-xs font-bold text-slate-600">Dusun
              <select value={dusun} onChange={(e) => { setDusun(e.target.value); setConfirmed(false); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
                <option value="">Pilih dusun</option>
                {dusunOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                {dusun && !dusunOptions.includes(dusun) && <option value={dusun}>{dusun}</option>}
              </select>
            </label>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs font-bold text-slate-600">Jumlah penerima</p><p className="text-lg font-black text-[#1565C0]" aria-live="polite">{countLoading ? "Menghitung..." : recipientCount}</p></div>
          {!countLoading && recipientCount === 0 && <p className="rounded-lg bg-[#DBEAFE] p-3 text-xs text-[#142D4E]">Tidak ada penerima yang menyetujui + nomor valid pada pilihan ini. Admin dapat mencentang persetujuan di data pelanggan setelah mendapatkan persetujuan warga.</p>}

          <label className="text-xs font-bold text-slate-600">Pratinjau pesan
            <textarea readOnly value={preview} rows={18} className="mt-1 max-h-80 w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs leading-relaxed text-[#1E293B]" />
          </label>

          <p className="rounded-lg border border-[#1565C0]/20 bg-[#DBEAFE] p-3 text-[11px] leading-relaxed text-[#142D4E]">Catatan integrasi: pesan bisnis di luar jendela 24 jam membutuhkan <strong>template WhatsApp yang sudah disetujui</strong>. Backend memakai `WHATSAPP_TEMPLATE_NAME` bila disetel; tanpa itu `type=text` bergantung pada jendela percakapan WhatsApp. Tautan per penerima + `Berhenti berlangganan` disisipkan.</p>

          {!showConfirm ? <button type="button" onClick={() => { setShowConfirm(true); setConfirmed(false); }} disabled={recipientCount === 0 || countLoading || sending} className="rounded-xl bg-[#1565C0] px-4 py-3 text-sm font-bold text-white hover:bg-[#142D4E] disabled:cursor-not-allowed disabled:opacity-50">Kirim via WhatsApp</button> : (
            <div className="space-y-3 rounded-xl border border-[#1565C0] bg-white p-4">
              <p className="text-sm font-bold text-[#142D4E]">Konfirmasi pengiriman massal</p>
              <p className="text-xs leading-relaxed text-slate-600">Kirim <strong>{recipientCount} pesan</strong> {scope === "all" ? "ke seluruh warga" : `ke warga dusun ${dusun}`}. Judul: <strong>{announcement.title}</strong>. Penerima hanya yang sudah menyetujui; berhenti berlangganan dicabut kapan saja.</p>
              <label className="flex items-start gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#1565C0]" />Saya sudah memeriksa jumlah, dusun, jadwal, lokasi, dan isi pengumuman. Saya mengonfirmasi pengiriman ke {recipientCount} penerima.</label>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setShowConfirm(false); setConfirmed(false); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold">Batal</button><button type="button" onClick={send} disabled={!confirmed || sending || recipientCount === 0} className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#142D4E] hover:bg-[#10B981]/80 disabled:cursor-not-allowed disabled:opacity-50">{sending ? "Mengirim..." : `Kirim ke ${recipientCount} penerima`}</button></div>
            </div>
          )}

          {message && <p role="status" className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 p-3 text-xs font-semibold text-[#142D4E]">{message}</p>}
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">{error}</p>}
        </section>
      )}
    </div>
  );
}

interface WhatsAppStats {
  total_announcements: number; total_recipients: number; sent_messages: number; failed_messages: number;
  waiting_messages: number; skipped_messages: number; total_recipients_opted_in: number;
}
interface Job {
  id: string; announcement_id?: number | null; recipient_scope?: string | null; dusun?: string | null; status: string;
  total_recipients: number; sent_count: number; failed_count: number; waiting_count: number; skipped_count?: number; created_at: string;
}
interface Delivery {
  id: string; job_id: string; recipient_name?: string | null; dusun?: string | null; status: string; attempts?: number; max_attempts?: number;
  error_message?: string | null; sent_at?: string | null; failed_at?: string | null; created_at: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu", processing: "Diproses", sent: "Terkirim", failed: "Gagal", skipped: "Dilewati", cancelled: "Dibatalkan",
  completed: "Selesai", partial: "Sebagian", failed_to_send: "Gagal",
};

export function AnnouncementWhatsAppDashboard() {
  const [stats, setStats] = useState<WhatsAppStats>({ total_announcements: 0, total_recipients: 0, sent_messages: 0, failed_messages: 0, waiting_messages: 0, skipped_messages: 0, total_recipients_opted_in: 0 });
  const [jobs, setJobs] = useState<Job[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [statsRes, jobsRes, deliveriesRes] = await Promise.all([
        realClient.rpc("announcement_whatsapp_stats"),
        realClient.from("announcement_whatsapp_jobs").select("id,announcement_id,recipient_scope,dusun,status,total_recipients,sent_count,failed_count,waiting_count,skipped_count,created_at").order("created_at", { ascending: false }).limit(30),
        realClient.from("announcement_whatsapp_deliveries").select("id,job_id,recipient_name,dusun,status,attempts,max_attempts,error_message,sent_at,failed_at,created_at").order("created_at", { ascending: false }).limit(100),
      ]);
      const firstError = statsRes.error || jobsRes.error || deliveriesRes.error;
      if (firstError) throw firstError;
      if (statsRes.data) setStats(statsRes.data as WhatsAppStats);
      setJobs((jobsRes.data || []) as Job[]); setDeliveries((deliveriesRes.data || []) as Delivery[]);
    } catch (err) { setError(`Gagal memuat statistik + riwayat WhatsApp: ${errorMessage(err)}`); }
    finally { setLoading(false); }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial + refresh server statistics
  useEffect(() => { void refresh(); }, [refresh]);

  const cards = [
    ["Pengumuman", stats.total_announcements], ["Penerima", stats.total_recipients], ["Pesan Berhasil", stats.sent_messages],
    ["Pesan Gagal", stats.failed_messages], ["Menunggu", stats.waiting_messages], ["Penerima Setuju", stats.total_recipients_opted_in],
  ] as const;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5" aria-labelledby="whatsapp-dashboard-title">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 id="whatsapp-dashboard-title" className="font-bold text-[#142D4E]">Dashboard Pengiriman WhatsApp</h3><p className="mt-1 text-xs text-slate-500">Statistik + riwayat per pengumuman + penerima. Nomor + NIK tidak ditampilkan.</p></div><button type="button" onClick={() => void refresh()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-[#F8FAFC]">Refresh</button></div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-800">{error}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">{cards.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 text-xl font-black text-[#1565C0]">{value}</p></div>)}</div>

      <h4 className="pt-2 text-sm font-bold text-[#142D4E]">Riwayat pengiriman</h4>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2">Waktu</th><th className="px-3 py-2">Judul / Penerima</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Attempt</th><th className="px-3 py-2">Info</th></tr></thead>
          <tbody>{deliveries.length ? deliveries.map((row) => <tr key={row.id} className="border-t border-slate-100"><td className="px-3 py-3 text-slate-500">{formatDateTime(row.created_at, "short")}</td><td className="px-3 py-3"><p className="font-bold">{row.recipient_name || "Penerima"}</p><p className="text-slate-500">{row.dusun || "—"} · Job {row.job_id.slice(0, 8)}</p></td><td className="px-3 py-3"><span className="rounded-full bg-[#DBEAFE] px-2 py-1 font-bold text-[#1565C0]">{STATUS_LABEL[row.status] || row.status}</span></td><td className="px-3 py-3">{row.attempts || 0}/{row.max_attempts || 4}</td><td className="px-3 py-3 text-slate-500">{row.error_message || (row.sent_at ? `Terkirim ${formatDateTime(row.sent_at, "short")}` : row.failed_at ? `Gagal ${formatDateTime(row.failed_at, "short")}` : "—")}</td></tr>) : <tr><td colSpan={5} className="p-6 text-center text-slate-500">Belum ada riwayat pengiriman.</td></tr>}</tbody>
        </table>
      </div>

      <h4 className="pt-2 text-sm font-bold text-[#142D4E]">Riwayat per pengumuman / job</h4>
      {jobs.length ? <div className="space-y-2">{jobs.map((job) => <div key={job.id} className="rounded-xl border border-slate-200 p-3 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">Job {job.id.slice(0, 8)} · {job.recipient_scope === "dusun" ? `Dusun ${job.dusun || ""}` : "Seluruh warga"}</p><span className="rounded-full bg-[#F8FAFC] px-2 py-1 font-bold">{STATUS_LABEL[job.status] || job.status}</span></div><p className="mt-2 text-slate-500">Pengumuman ID {job.announcement_id || "—"} · {formatDateTime(job.created_at, "short")} · total {job.total_recipients} · berhasil {job.sent_count} · gagal {job.failed_count} · menunggu {job.waiting_count} · dilewati {job.skipped_count || 0}</p></div>)}</div> : <p className="p-4 text-center text-xs text-slate-500">Belum ada job pengiriman.</p>}
      {loading && <p className="text-center text-xs text-slate-500">Memuat...</p>}
    </section>
  );
}
