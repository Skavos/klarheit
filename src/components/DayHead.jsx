import React, { useMemo } from 'react';
import { ChevronDown, ChevronUp, RefreshCw, Settings } from 'lucide-react';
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

/** Kopf der Tagesseite: der Tag und seine Woche, aufgezogen vier Wochen */
export default function DayHead({ events, tasks, day, base, today, wide, onDay, onToggleWide, children }) {
  const days = useMemo(() => calendarDays(events, tasks, base, today), [events, tasks, base, today]);
  const { title, line } = dayHeading(day, today);
  const Arrow = wide ? ChevronUp : ChevronDown;
  return (
    <>
      <header className="top">
        <div className="min-w-0 flex-1">
          <h1 className="page-title">{title}</h1>
          <p className="page-sub">
            {line}
            {wide && <span className="ml-3">Woche {dayParts(day).week}</span>}
          </p>
        </div>
        {children}
      </header>
      <div className="mt-3">
        <MonthGrid days={days} today={today} selected={day} from={today} week={wide ? null : Math.floor(daysBetween(days[0].date, day) / 7)} label="Kalender" onPick={onDay} />
      </div>
      <button type="button" onClick={onToggleWide} aria-expanded={wide} aria-label={wide ? 'Nur eine Woche zeigen' : 'Vier Wochen zeigen'} className="pull">
        <Arrow size={20} strokeWidth={STROKE} aria-hidden="true" />
      </button>
    </>
  );
}
