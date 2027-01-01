import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import Sheet from './Sheet';
import MonthGrid from './MonthGrid';
import { usePlan } from '../../hooks/usePlan';
import { dayLabel, formatDate, quickDates, toISODate } from '../../utils/dates';
import { calendarDays } from '../../utils/today';

/**
 * Ein Datum aussuchen, mit demselben Kalender wie auf der ersten Seite: Man sieht, was an dem Tag schon ist.
 * Ein Tipp gilt und führt zurück. Weiter weg geht es mit dem Kalender des Handys.
 */
export default function DatePage({ open, onClose, title, value = '', onChange, none = '', min = '' }) {
  const { events, tasks } = usePlan();
  const today = toISODate();
  const days = useMemo(() => (open ? calendarDays(events, tasks, today, today) : []), [open, events, tasks, today]);
  if (!open) return null;

  const from = min > today ? min : today;
  const choose = (date) => {
    onClose();
    if (date !== value) onChange(date);
  };
  const inGrid = days.some((d) => d.date === value && d.date >= today);

  return (
    <Sheet
      open
      page
      onClose={onClose}
      title={title}
      aside={
        none &&
        value && (
          <button type="button" onClick={() => choose('')} className="word">
            {none}
          </button>
        )
      }
      head={<MonthGrid days={days} today={today} selected={value} from={from} label={title} onPick={choose} />}
    >
      <div className="box plain-box">
        {quickDates(today)
          .filter((q) => q.value >= from)
          .map((q) => (
            <button key={q.id} type="button" onClick={() => choose(q.value)} aria-pressed={q.value === value} className="field press">
              <span>{q.label}</span>
              <span className="value tabular-nums">{formatDate(q.value)}</span>
              {q.value === value && <Check size={18} strokeWidth={2.2} className="ml-2 shrink-0" aria-hidden="true" />}
            </button>
          ))}
        <div className="field">
          <span>Anderes Datum</span>
          <span className="value value-set">{value && !inGrid && dayLabel(value, today)}</span>
          <input
            type="date"
            aria-label={`${title}: anderes Datum`}
            value={value || ''}
            min={min || undefined}
            onChange={(e) => e.target.value && choose(e.target.value)}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.();
              } catch {
                /* Browser ohne showPicker: der Fokus genügt */
              }
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
      </div>
    </Sheet>
  );
}
