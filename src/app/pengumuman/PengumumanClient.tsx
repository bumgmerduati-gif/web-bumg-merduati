"use client";

/**
 * Pengumuman + Agenda publik — membaca `announcements` aktif.
 * Rich text di-sanitize; agenda dapat diunduh sebagai kalender `.ics`.
 */

import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import AgendaCalendar, { AgendaItem } from "@/components/AgendaCalendar";
import {
  agendaState,
  downloadIcsCalendar,
  eventSortValue,
  eventStart,
  formatDateTime,
  isAgenda,
  searchableAnnouncement,
  type AgendaSource,
} from "@/lib/agenda";

interface Announcement extends AgendaSource {
  id: number;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  type?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_pinned?: boolean | null;
  created_at: string;
}

type AgendaScope = "upcoming" | "all" | "past";
type AgendaView = "list" | "calendar";

function announcementCurrentlyValid(item: Announcement, now = new Date()): boolean {
  const startsAt = item.starts_at ? new Date(item.starts_at) : null;
  const endsAt = item.ends_at ? new Date(item.ends_at) : null;
  if (startsAt && !Number.isNaN(startsAt.getTime()) && startsAt.getTime() > now.getTime()) return false;
  if (endsAt && !Number.isNaN(endsAt.getTime()) && endsAt.getTime() < now.getTime()) return false;
  return true;
}

function AnnouncementItem({ item }: { item: Announcement }) {
  const id = `pengumuman-${item.id}`;
  return (
    <article id={id} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#026FA8]/35 hover:shadow-md sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {item.is_pinned && <span className="rounded-full bg-[#E6F2FB] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#026FA8]">Penting</span>}
        <span className="rounded-full bg-[#026FA8]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#026FA8]">{item.type || "Pengumuman"}</span>
        <time className="text-[11px] font-semibold text-slate-500" dateTime={item.created_at}>
          {item.created_at ? formatDateTime(item.created_at, "long") : "Tanggal belum ditentukan"}
        </time>
      </div>
      <h2 className="mt-3 text-lg font-bold leading-snug text-[#1E293B] sm:text-xl">{item.title}</h2>
      {item.excerpt && <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.excerpt}</p>}
      {item.content && (
        <div className="prose prose-sm mt-3 max-w-none leading-relaxed text-slate-700" dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content) }} />
      )}
      <div className="mt-4 grid gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs font-medium text-slate-600 sm:grid-cols-2">
        {(item.starts_at || item.ends_at) && (
          <div><span className="font-bold text-[#0D3B66]">📅 Hari/Tanggal &amp; Waktu</span><br />{item.starts_at ? formatDateTime(item.starts_at, "long") : "—"}{" — "}{item.ends_at ? formatDateTime(item.ends_at, "medium") : "seterusnya"}</div>
        )}
        {item.location && <div><span className="font-bold text-[#0D3B66]">📍 Lokasi</span><br />{item.location}</div>}
        {item.organizer && <div><span className="font-bold text-[#0D3B66]">👤 Penyelenggara</span><br />{item.organizer}</div>}
        {item.additional_info && <div className="sm:col-span-2"><span className="font-bold text-[#0D3B66]">ℹ️ Informasi Tambahan</span><br />{item.additional_info}</div>}
      </div>
      <a href={`#${id}`} className="mt-4 inline-block text-xs font-semibold text-slate-500 hover:text-[#026FA8] hover:underline">Bagian pengumuman ini</a>
    </article>
  );
}

export default function PengumumanClient() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [announcementQuery, setAnnouncementQuery] = useState("");
  const [announcementType, setAnnouncementType] = useState("Semua");
  const [agendaQuery, setAgendaQuery] = useState("");
  const [agendaScope, setAgendaScope] = useState<AgendaScope>("upcoming");
  const [agendaView, setAgendaView] = useState<AgendaView>("list");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(null);
      const { data, error: fetchError } = await supabase
        .from("announcements")
        .select("*")
        .eq("is_active", true)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(200);
      if (!active) return;
      if (fetchError) setError(`Gagal memuat pengumuman dan agenda: ${fetchError.message}`);
      setItems((data || []) as Announcement[]);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  const now = useMemo(() => new Date(), []);
  const announcements = useMemo(() => items.filter((item) => !isAgenda(item)), [items]);
  const agenda = useMemo(() => items.filter((item) => isAgenda(item)).sort((a, b) => eventSortValue(a) - eventSortValue(b)), [items]);
  const announcementTypes = useMemo(() => ["Semua", ...Array.from(new Set(announcements.map((item) => item.type || "Pengumuman"))).sort()], [announcements]);

  const filteredAnnouncements = useMemo(() => {
    const query = announcementQuery.trim().toLowerCase();
    return announcements
      .filter((item) => !query || searchableAnnouncement(item).includes(query))
      .filter((item) => announcementType === "Semua" || (item.type || "Pengumuman") === announcementType)
      .filter((item) => announcementCurrentlyValid(item, now))
      .sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned)) || new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  }, [announcements, announcementQuery, announcementType, now]);

  const queryFilteredAgenda = useMemo(() => {
    const query = agendaQuery.trim().toLowerCase();
    return agenda.filter((item) => !query || searchableAnnouncement(item).includes(query));
  }, [agenda, agendaQuery]);

  const filteredAgenda = useMemo(() => queryFilteredAgenda.filter((item) => {
    if (agendaScope === "all") return true;
    const state = agendaState(item, now);
    return agendaScope === "past" ? state === "past" : state !== "past";
  }), [queryFilteredAgenda, agendaScope, now]);

  const upcomingForCalendarExport = queryFilteredAgenda.filter((item) => eventStart(item) && agendaState(item, now) !== "past");
  const pinnedAnnouncements = filteredAnnouncements.filter((item) => item.is_pinned);
  const regularAnnouncements = filteredAnnouncements.filter((item) => !item.is_pinned);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <section className="bg-gradient-to-r from-[#0D3B66] via-[#026FA8] to-[#026FA8] px-4 py-14 text-white" aria-labelledby="pengumuman-agenda-title">
        <div className="mx-auto max-w-5xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/70">BUMG Taman Siswa Merduati</p>
          <h1 id="pengumuman-agenda-title" className="mt-2 text-3xl font-black sm:text-4xl">Pengumuman &amp; Agenda</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85">Informasi resmi, pengumuman penting, dan agenda masyarakat. Gunakan pencarian, kalender, atau unduh agenda ke aplikasi kalender Anda.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="#pengumuman" className="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#026FA8] hover:bg-[#E6F2FB]">Lihat pengumuman</a>
            <a href="#agenda" className="rounded-xl border border-white/50 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10">Lihat agenda</a>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:py-12">
        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</div>}

        <section id="pengumuman" className="scroll-mt-24 space-y-5" aria-labelledby="pengumuman-section-title" aria-busy={loading}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#026FA8]">Informasi resmi</p>
              <h2 id="pengumuman-section-title" className="mt-1 text-2xl font-black text-[#0D3B66]">Pengumuman</h2>
              <p className="mt-1 text-sm text-slate-500">Pengumuman penting ditampilkan lebih dahulu. Semua informasi dapat dicari.</p>
            </div>
            <p className="text-xs font-semibold text-slate-500" aria-live="polite">{filteredAnnouncements.length} pengumuman</p>
          </div>

          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_220px]">
            <label className="text-xs font-bold text-slate-600">
              Cari pengumuman
              <input type="search" value={announcementQuery} onChange={(e) => setAnnouncementQuery(e.target.value)} placeholder="Ketik judul, ringkasan, atau isi..." className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-[#1E293B] placeholder:text-slate-500 focus:border-[#026FA8]" />
            </label>
            <label className="text-xs font-bold text-slate-600">
              Jenis
              <select value={announcementType} onChange={(e) => setAnnouncementType(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-[#1E293B] focus:border-[#026FA8]">
                {announcementTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
          </div>

          {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" aria-hidden="true" />)}</div> : filteredAnnouncements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><p className="text-sm font-bold text-slate-600">Belum ada pengumuman.</p><p className="mt-1 text-xs text-slate-500">Coba ubah pencarian atau jenis pengumuman.</p></div>
          ) : (
            <div className="space-y-4">
              {pinnedAnnouncements.length > 0 && <h3 className="text-sm font-bold uppercase tracking-wide text-[#026FA8]">Pengumuman penting</h3>}
              {pinnedAnnouncements.map((item) => <AnnouncementItem key={item.id} item={item} />)}
              {pinnedAnnouncements.length > 0 && regularAnnouncements.length > 0 && <h3 className="pt-2 text-sm font-bold uppercase tracking-wide text-slate-500">Pengumuman lainnya</h3>}
              {regularAnnouncements.map((item) => <AnnouncementItem key={item.id} item={item} />)}
            </div>
          )}
        </section>

        <section id="agenda" className="scroll-mt-24 space-y-5" aria-labelledby="agenda-section-title" aria-busy={loading}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#10B981]">Kalender masyarakat</p>
              <h2 id="agenda-section-title" className="mt-1 text-2xl font-black text-[#0D3B66]">Agenda</h2>
              <p className="mt-1 text-sm text-slate-500">Agenda rapat, pelatihan, kegiatan, dan informasi waktu. Pilih format daftar atau kalender.</p>
            </div>
            <button type="button" onClick={() => downloadIcsCalendar(upcomingForCalendarExport)} disabled={!upcomingForCalendarExport.length} className="rounded-xl bg-[#026FA8] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0D3B66] disabled:cursor-not-allowed disabled:opacity-50">Download agenda (.ics)</button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <label className="min-w-56 flex-1 text-xs font-bold text-slate-600">
              Cari agenda
              <input type="search" value={agendaQuery} onChange={(e) => setAgendaQuery(e.target.value)} placeholder="Cari nama agenda, ringkasan, atau isi..." className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-[#1E293B] placeholder:text-slate-500 focus:border-[#026FA8]" />
            </label>
            <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-1" role="group" aria-label="Pilih format agenda">
              <button type="button" onClick={() => setAgendaView("list")} aria-pressed={agendaView === "list"} className={`rounded-md px-3 py-2 text-xs font-bold ${agendaView === "list" ? "bg-[#026FA8] text-white" : "text-slate-600 hover:bg-white"}`}>Daftar</button>
              <button type="button" onClick={() => setAgendaView("calendar")} aria-pressed={agendaView === "calendar"} className={`rounded-md px-3 py-2 text-xs font-bold ${agendaView === "calendar" ? "bg-[#026FA8] text-white" : "text-slate-600 hover:bg-white"}`}>Kalender</button>
            </div>
          </div>

          {agendaView === "list" && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter waktu agenda">
              {([["upcoming", "Akan datang + berlangsung"], ["all", "Semua"], ["past", "Selesai"]] as const).map(([value, label]) => (
                <button key={value} type="button" onClick={() => setAgendaScope(value)} aria-pressed={agendaScope === value} className={`rounded-full border px-3 py-2 text-xs font-bold ${agendaScope === value ? "border-[#026FA8] bg-[#E6F2FB] text-[#026FA8]" : "border-slate-200 bg-white text-slate-600 hover:bg-[#F8FAFC]"}`}>{label}</button>
              ))}
            </div>
          )}

          {loading ? <div className="h-64 animate-pulse rounded-2xl bg-slate-200" aria-hidden="true" /> : agendaView === "calendar" ? <AgendaCalendar items={queryFilteredAgenda} /> : filteredAgenda.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><p className="text-sm font-bold text-slate-600">Belum ada agenda pada pilihan ini.</p><p className="mt-1 text-xs text-slate-500">Coba pilih “Semua” atau periksa agenda kalender.</p></div>
          ) : filteredAgenda.map((item) => <AgendaItem key={item.id} item={item} />)}
        </section>
      </div>
    </div>
  );
}
