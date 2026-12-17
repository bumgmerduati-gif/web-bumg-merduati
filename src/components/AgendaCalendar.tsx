"use client";

import React, { useMemo, useState } from "react";
import type { AgendaSource } from "@/lib/agenda";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import {
  agendaState,
  calendarGrid,
  downloadIcs,
  eventEnd,
  eventSortValue,
  eventStart,
  formatDateTime,
  formatDay,
  formatMonthLabel,
  formatMonthShort,
  isSameDay,
} from "@/lib/agenda";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const STATE_LABEL = { past: "Selesai", ongoing: "Berlangsung", upcoming: "Akan datang", unscheduled: "Tanggal belum ditentukan" } as const;

export function AgendaItem({ item }: { item: AgendaSource }) {
  const start = eventStart(item);
  const end = eventEnd(item);
  const status = agendaState(item);
  const id = `agenda-${String(item.id)}`;
  return (
    <article id={id} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#026FA8]/40 hover:shadow-md">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex w-full flex-row items-center gap-3 rounded-xl bg-[#E6F2FB] p-3 text-[#0D3B66] sm:w-24 sm:flex-col sm:p-4" aria-hidden="true">
          <div className="text-2xl font-black leading-none">{formatDay(start)}</div>
          <div className="text-[11px] font-bold uppercase tracking-wide">{formatMonthShort(start)}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {item.is_pinned && <span className="rounded-full bg-[#E6F2FB] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#026FA8]">Penting</span>}
            <span className="rounded-full bg-[#026FA8]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#026FA8]">Agenda</span>
            <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">{STATE_LABEL[status]}</span>
            {item.type && item.type !== "Agenda" && <span className="rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-slate-600">{item.type}</span>}
          </div>
          <h3 className="mt-2 text-lg font-bold leading-snug text-[#1E293B]">{item.title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
            {start ? (
              <time dateTime={start.toISOString()}>
                <span aria-hidden="true">📅 </span>{formatDateTime(start, "long")}
              </time>
            ) : <span>Tanggal belum ditentukan</span>}
            {end && (
              <time dateTime={end.toISOString()}>
                <span aria-hidden="true">⏰ </span>Sampai {formatDateTime(end, "medium")}
              </time>
            )}
          </div>
          {item.excerpt && <p className="mt-3 text-sm leading-relaxed text-slate-600">{item.excerpt}</p>}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-slate-600">
            {item.location && <span><span aria-hidden="true">📍 </span><span className="font-semibold">Lokasi:</span> {item.location}</span>}
            {item.organizer && <span><span aria-hidden="true">👤 </span><span className="font-semibold">Penyelenggara:</span> {item.organizer}</span>}
          </div>
          {item.content && item.content !== item.excerpt && (
            <div className="prose prose-sm mt-3 max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.content) }} />
          )}
          {item.additional_info && <p className="mt-3 rounded-xl bg-[#F8FAFC] p-3 text-xs leading-relaxed text-slate-600"><span className="font-bold text-[#0D3B66]">Informasi tambahan:</span> {item.additional_info}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {start && (
              <button type="button" onClick={() => downloadIcs(item)} className="rounded-lg border border-[#026FA8]/30 bg-white px-3 py-2 text-xs font-bold text-[#026FA8] transition hover:bg-[#E6F2FB] focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#E6F2FB]">
                Tambah ke kalender (.ics)
              </button>
            )}
            <a href={`#${id}`} className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-[#026FA8] hover:underline">Bagian agenda ini</a>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function AgendaCalendar({ items }: { items: AgendaSource[] }) {
  const [month, setMonth] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);

  const scheduled = useMemo(
    () => items.filter((item) => eventStart(item)).sort((a, b) => eventSortValue(a) - eventSortValue(b)),
    [items],
  );
  const days = useMemo(() => calendarGrid(month.getFullYear(), month.getMonth()), [month]);
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);

  const eventsOn = (day: Date) => scheduled.filter((item) => {
    const start = eventStart(item);
    return start && isSameDay(start, day);
  });

  const eventsInScope = scheduled.filter((item) => {
    const start = eventStart(item);
    if (!start) return false;
    if (selectedDay) return isSameDay(start, selectedDay);
    return start >= monthStart && start < monthEnd;
  });

  const shownEvents = selectedDay ? eventsOn(selectedDay) : eventsInScope;
  const listLabel = selectedDay
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(selectedDay)
    : `Agenda ${formatMonthLabel(month)}`;

  const changeMonth = (amount: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    setSelectedDay(null);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0D3B66]">Kalender Agenda</h3>
            <p className="mt-1 text-xs text-slate-500">Pilih tanggal untuk melihat agenda. Kalender dapat diunduh sebagai .ics.</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => changeMonth(-1)} aria-label="Bulan sebelumnya" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-lg font-bold text-[#0D3B66] hover:bg-[#E6F2FB]">‹</button>
            <button type="button" onClick={() => { setMonth(new Date()); setSelectedDay(null); }} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-[#026FA8] hover:bg-[#E6F2FB]">Hari ini</button>
            <button type="button" onClick={() => changeMonth(1)} aria-label="Bulan berikutnya" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-lg font-bold text-[#0D3B66] hover:bg-[#E6F2FB]">›</button>
          </div>
        </div>
        <h4 className="mt-4 text-center text-sm font-bold capitalize text-[#1E293B]" aria-live="polite">{formatMonthLabel(month)}</h4>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center" role="grid" aria-label={`Kalender ${formatMonthLabel(month)}`}>
          {WEEKDAYS.map((day) => <div key={day} role="columnheader" className="py-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">{day}</div>)}
          {days.map((day) => {
            const dayEvents = eventsOn(day);
            const inMonth = day.getMonth() === month.getMonth();
            const today = isSameDay(day, new Date());
            const selected = selectedDay ? isSameDay(day, selectedDay) : false;
            const label = `${new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(day)}, ${dayEvents.length} agenda`;
            return (
              <button
                key={day.toISOString()}
                type="button"
                role="gridcell"
                aria-label={label}
                aria-selected={selected}
                aria-current={today ? "date" : undefined}
                onClick={() => setSelectedDay(selected ? null : day)}
                className={`min-h-14 rounded-lg border p-1.5 text-left transition sm:min-h-20 ${inMonth ? "border-slate-100 bg-white" : "border-transparent bg-slate-50 text-slate-400"} ${selected ? "border-[#026FA8] bg-[#E6F2FB]" : "hover:border-[#026FA8]/40 hover:bg-[#F8FAFC]"} ${today ? "ring-1 ring-[#026FA8]" : ""}`}
              >
                <span className={`block text-xs font-bold ${today ? "text-[#026FA8]" : ""}`}>{day.getDate()}</span>
                {dayEvents.length > 0 && (
                  <span className="mt-1 block truncate text-[9px] font-semibold leading-4 text-[#026FA8]" title={dayEvents.map((event) => event.title).join(", ")}>
                    <span className="mx-auto my-1 block h-1.5 w-1.5 rounded-full bg-[#026FA8] sm:hidden" aria-hidden="true" />
                    <span className="hidden sm:inline">{dayEvents[0].title}</span>
                    {dayEvents.length > 1 && <span className="hidden sm:inline"> +{dayEvents.length - 1}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <section aria-labelledby="agenda-calendar-list" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="agenda-calendar-list" className="text-base font-bold text-[#0D3B66]">{listLabel}</h3>
          {selectedDay && <button type="button" onClick={() => setSelectedDay(null)} className="text-xs font-semibold text-[#026FA8] hover:underline">Tampilkan seluruh bulan</button>}
        </div>
        {shownEvents.length === 0 ? <p className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-500">Tidak ada agenda pada periode ini.</p> : shownEvents.map((item) => <AgendaItem key={item.id} item={item} />)}
      </section>
    </div>
  );
}
