export interface AgendaSource {
  id: number | string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  location?: string | null;
  organizer?: string | null;
  additional_info?: string | null;
  type?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_pinned?: boolean | null;
  created_at?: string | null;
}

export function isAgenda(item: AgendaSource): boolean {
  const type = (item.type || "").trim().toLowerCase();
  return type === "agenda" || type === "kalender" || type === "kalender acara";
}

export function eventStart(item: AgendaSource): Date | null {
  if (!item.starts_at) return null;
  const date = new Date(item.starts_at);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function eventEnd(item: AgendaSource): Date | null {
  if (!item.ends_at) return null;
  const date = new Date(item.ends_at);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function eventSortValue(item: AgendaSource): number {
  return eventStart(item)?.getTime() ?? Number.MAX_SAFE_INTEGER;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function calendarGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => new Date(year, month, 1 - mondayOffset + index));
}

export function plainText(value?: string | null): string {
  return (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function searchableAnnouncement(item: AgendaSource): string {
  return [item.title, item.excerpt, plainText(item.content), item.type].filter(Boolean).join(" ").toLowerCase();
}

export function agendaState(item: AgendaSource, now = new Date()): "past" | "ongoing" | "upcoming" | "unscheduled" {
  const start = eventStart(item);
  if (!start) return "unscheduled";
  const end = eventEnd(item);
  const current = now.getTime();
  if (end) {
    if (end.getTime() < current) return "past";
    if (start.getTime() > current) return "upcoming";
    return "ongoing";
  }
  if (start.getTime() > current) return "upcoming";
  return start.getTime() < current ? "past" : "ongoing";
}

export function formatDateTime(value?: string | Date | null, dateStyle: "long" | "medium" | "short" = "medium"): string {
  if (!value) return "Tanggal belum ditentukan";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak valid";
  return new Intl.DateTimeFormat("id-ID", { dateStyle, timeStyle: "short" }).format(date);
}

export function formatDay(value?: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric" }).format(date);
}

export function formatMonthShort(value?: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date).replace(".", "");
}

export function formatMonthLabel(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(date);
}

export function icsDate(value: Date): string {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function escapeIcs(value?: string | null): string {
  return (value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldIcsLine(line: string): string {
  const chunks: string[] = [];
  let rest = line;
  while (rest.length > 72) {
    chunks.push(rest.slice(0, 72));
    rest = ` ${rest.slice(72)}`;
  }
  chunks.push(rest);
  return chunks.join("\r\n");
}

export function createIcs(item: AgendaSource, now = new Date()): string | null {
  const start = eventStart(item);
  if (!start) return null;
  const end = eventEnd(item);
  const description = plainText(item.excerpt || item.content || "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BUMG Taman Siswa Merduati//Agenda//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:agenda-${String(item.id).replace(/[^a-zA-Z0-9._-]/g, "-")}@bumg-gampong-merduati`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(start)}`,
  ];
  if (end) lines.push(`DTEND:${icsDate(end)}`);
  lines.push(`SUMMARY:${escapeIcs(item.title)}`);
  if (description) lines.push(`DESCRIPTION:${escapeIcs(description)}`);
  if (item.location?.trim()) lines.push(`LOCATION:${escapeIcs(item.location.trim())}`);
  lines.push("END:VEVENT", "END:VCALENDAR", "");
  return lines.map(foldIcsLine).join("\r\n");
}

export function downloadIcs(item: AgendaSource): void {
  const ics = createIcs(item);
  if (!ics || typeof document === "undefined") return;
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${(item.title || "agenda").toLowerCase().replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "agenda"}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function createIcsCalendar(items: AgendaSource[], now = new Date()): string | null {
  const scheduled = items.filter((item) => eventStart(item));
  if (!scheduled.length) return null;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BUMG Taman Siswa Merduati//Agenda//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const item of scheduled) {
    const startDate = eventStart(item);
    if (!startDate) continue;
    const endDate = eventEnd(item);
    const description = plainText(item.excerpt || item.content || "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:agenda-${String(item.id).replace(/[^a-zA-Z0-9._-]/g, "-")}@bumg-gampong-merduati`,
      `DTSTAMP:${icsDate(now)}`,
      `DTSTART:${icsDate(startDate)}`,
    );
    if (endDate) lines.push(`DTEND:${icsDate(endDate)}`);
    lines.push(`SUMMARY:${escapeIcs(item.title)}`);
    if (description) lines.push(`DESCRIPTION:${escapeIcs(description)}`);
    if (item.location?.trim()) lines.push(`LOCATION:${escapeIcs(item.location.trim())}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR", "");
  return lines.map(foldIcsLine).join("\r\n");
}

export function downloadIcsCalendar(items: AgendaSource[], filename = "agenda-bumg-gampong-merduati.ics"): void {
  const content = createIcsCalendar(items);
  if (!content || typeof document === "undefined") return;
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
