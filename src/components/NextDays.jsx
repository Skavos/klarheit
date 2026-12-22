import React, { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { daysInWords } from '../utils/dates';

/** „Nächste Tage“: drei Tage in Worten, mit Uhrzeit. Ein Tipp schlägt den Tag auf, „Ganze Woche“ alle sieben. */
export default function NextDays({ events, tasks, from, onOpenDay }) {
  const days = useMemo(() => daysInWords(events, tasks, from), [events, tasks, from]);
  return (
    <section className="space-y-1.5">
      <div className="flex min-h-[32px] flex-wrap items-center justify-between gap-3">
        <h2 className="section-title">Nächste Tage</h2>
        <button type="button" onClick={() => onOpenDay(from)} className="btn btn-sm btn-ghost -mr-3">
          Ganze Woche
          <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      <div className="rack">
        {days.map((d) => (
          <button key={d.date} type="button" onClick={() => onOpenDay(d.date)} className="strip flex min-h-[48px] w-full flex-wrap py-[11px] text-left leading-snug hover:bg-elevated">
            <span className="w-[4.25rem] shrink-0 text-[0.9375rem] font-bold tabular-nums">{d.day}</span>
            <span className="min-w-0 flex-[1_1_8rem] pl-3">
              {d.events && <span className="line-clamp-2 text-base">{d.events}</span>}
              {d.tasks && <span className={`line-clamp-1 text-secondary ${d.events ? 'text-sm' : 'text-base'}`}>{d.tasks}</span>}
              {!d.events && !d.tasks && <span className="text-base text-muted">frei</span>}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
