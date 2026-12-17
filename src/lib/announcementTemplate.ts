import { eventStart, eventEnd, isAgenda, plainText, type AgendaSource } from "./agenda";

export const ANNOUNCEMENT_ORGANIZER = "BUMG Taman Siswa Merduati";

export interface AnnouncementTemplateSource extends AgendaSource {
  location?: string | null;
  organizer?: string | null;
  additional_info?: string | null;
}

export interface AnnouncementTemplateOptions {
  siteUrl?: string;
  unsubscribeUrl?: string | null;
}

function date(value?: string | Date | null): Date | null {
  if (!value) return null;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatAnnouncementDayName(value?: string | Date | null): string {
  const parsed = date(value); if (!parsed) return "";
  return new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(parsed);
}

export function formatAnnouncementDate(value?: string | Date | null): string {
  const parsed = date(value); if (!parsed) return "";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(parsed);
}

export function formatAnnouncementTime(value?: string | Date | null): string {
  const parsed = date(value); if (!parsed) return "";
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false }).format(parsed).replace(".", ":");
}

export function announcementSummary(item: AnnouncementTemplateSource, maxLength = 500): string {
  const source = (item.excerpt || plainText(item.content || "") || "").trim();
  if (source.length <= maxLength) return source;
  return `${source.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function announcementSchedule(item: AnnouncementTemplateSource): { dayName: string; date: string; time: string; location: string; organizer: string } {
  const startsAt = eventStart(item);
  const endsAt = eventEnd(item);
  let time = "Waktu akan diumumkan";
  if (startsAt) {
    const startTime = formatAnnouncementTime(startsAt);
    if (endsAt) {
      const endTime = formatAnnouncementTime(endsAt);
      const sameDay = startsAt.toDateString() === endsAt.toDateString();
      time = sameDay ? `${startTime}–${endTime}` : `${startTime}; selesai ${formatAnnouncementDate(endsAt)} pukul ${endTime}`;
    } else time = startTime;
  }
  return {
    dayName: startsAt ? formatAnnouncementDayName(startsAt) : "Hari akan diumumkan",
    date: startsAt ? formatAnnouncementDate(startsAt) : "Tanggal akan diumumkan",
    time,
    location: (item.location || "").trim() || "Lokasi akan diumumkan",
    organizer: (item.organizer || "").trim() || ANNOUNCEMENT_ORGANIZER,
  };
}

export function announcementLink(item: AnnouncementTemplateSource, siteUrl = "https://bumgmerduati.com"): string {
  const base = (siteUrl || "https://bumgmerduati.com").replace(/\/+$/, "");
  const anchor = isAgenda(item) ? `agenda-${String(item.id)}` : `pengumuman-${String(item.id)}`;
  return `${base}/pengumuman/#${anchor}`;
}

export function renderAnnouncementTemplate(item: AnnouncementTemplateSource, options: AnnouncementTemplateOptions = {}): string {
  const schedule = announcementSchedule(item);
  const title = (item.title || "").trim() || "Pengumuman BUMG Taman Siswa Merduati";
  const body = plainText(item.content || "") || (item.excerpt || "").trim() || announcementSummary(item) || "Silakan baca pengumuman ini.";
  const additionalInfo = (item.additional_info || "").trim() || "Tidak ada informasi tambahan.";
  const link = announcementLink(item, options.siteUrl);
  const kind = isAgenda(item) ? "AGENDA" : "PENGUMUMAN";
  const lines = [
    "Assalamu’alaikum Wr. Wb.",
    "Salam sejahtera.",
    "",
    `*${kind} — ${title.toUpperCase()}*`,
    "",
    "*Judul Pengumuman*",
    title,
    "",
    "*Salam Pembuka*",
    "Assalamu’alaikum Wr. Wb. Salam sejahtera.",
    "",
    "*Isi Pengumuman*",
    body,
    "",
    "*Hari/Tanggal*",
    `${schedule.dayName}, ${schedule.date}`,
    "",
    "*Waktu*",
    schedule.time,
    "",
    "*Lokasi*",
    schedule.location,
    "",
    "*Penyelenggara*",
    schedule.organizer,
    "",
    "*Informasi Tambahan*",
    additionalInfo,
    "",
    "*Penutup*",
    "Demikian pengumuman ini disampaikan. Kami mohon kerja sama dan kehadiran masyarakat.",
    "Wassalamu’alaikum Wr. Wb.",
    "",
    schedule.organizer,
    "",
    `Tautan pengumuman: ${link}`,
  ];
  if (options.unsubscribeUrl) lines.push("", `Berhenti berlangganan: ${options.unsubscribeUrl}`);
  return lines.join("\n");
}

export const ANNOUNCEMENT_WHATSAPP_UNSUBSCRIBE_PLACEHOLDER = "{{UNSUBSCRIBE_URL}}";
