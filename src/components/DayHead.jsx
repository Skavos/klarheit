import React, { useMemo } from 'react';
import { RefreshCw, Settings } from 'lucide-react';
import MonthGrid from './ui/MonthGrid';
import { STROKE } from './ui/Icons';
import { dayHeading, dayParts, daysBetween } from '../utils/dates';
import { calendarDays } from '../utils/today';

/** Einstellungen, auf beiden Seiten an derselben Stelle. Dreht sich, solange abgeglichen wird. */
export function Gear({ working, failed, onClick }) {
  const Icon = working ? RefreshCw : Settings;
  return (
    <button type="button" onClick={onClick} aria-label={failed ? 'Einstellungen, Abgleich fehlgeschlagen' : 'Einstellungen'} className="round -mr-2.5 sm:hidden">
      <Icon size={21} strokeWidth={STROKE} className={working ? 'animate-spin' : ''} aria-hidden="true" />
    </button>
  );
}

/** Der graue Kopf sagt, wann: ein Tag und seine Woche, im Kalender (`wide`) vier Wochen */
export default function DayHead({ events, tasks, day, base, today, wide, onDay, children }) {
  const days = useMemo(() => calendarDays(events, tasks, base, today), [events, tasks, base, today]);
  const weeks = [days[0], days.at(-1)].map((d) => dayParts(d.date).week);
  const { title, line } = wide ? { title: 'Kalender', line: `Woche ${weeks[0]} bis ${weeks[1]}` } : dayHeading(day, today);
  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <h1 className="page-title">{title}</h1>
          <p className="page-sub">{line}</p>
        </div>
        {children}
      </header>
      <div className="mb-2.5 mt-3">
        <MonthGrid days={days} today={today} selected={day} from={today} week={wide ? null : Math.floor(daysBetween(days[0].date, day) / 7)} label="Kalender" onPick={onDay} />
      </div>
    </>
  );
}
