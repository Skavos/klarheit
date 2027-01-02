import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import Sheet from './Sheet';
import MonthGrid from './MonthGrid';
import { usePlan } from '../../hooks/usePlan';
import { dayLabel, formatDate, quickDates, toISODate } from '../../utils/dates';
import { LIST_NAMES, calendarDays } from '../../utils/today';

/** Eine Antwort zum Antippen, die gewählte mit Haken */
export function Choice({ label, aside = '', on = false, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="field press">
      <span>{label}</span>
      {aside && <span className="value tabular-nums">{aside}</span>}
      {on && <Check size={18} strokeWidth={2.2} className={`${aside ? 'ml-2' : 'ml-auto'} shrink-0`} aria-hidden="true" />}
    </button>
  );
}

/** Die Tage, die man meistens meint: Heute, Morgen, Montag */
export function QuickDays({ value = '', from, onChoose }) {
  return quickDates(toISODate())
    .filter((q) => q.value >= from)
    .map((q) => <Choice key={q.id} label={q.label} aside={formatDate(q.value)} on={q.value === value} onClick={() => onChoose(q.value)} />);
}

/**
 * Ein Datum aussuchen, mit demselben Kalender wie auf der ersten Seite: Man sieht, was an dem Tag schon ist.
 * Ein Tipp gilt und führt zurück. Weiter weg geht es mit dem Kalender des Handys.
 *   none      was „kein Datum“ hier heißt; leer, wenn eines sein muss
 *   someday   nur bei „Wann“: true, wenn sie in „Irgendwann“ liegt. Gewählt kommt 'someday' zurück
 */
export default function DatePage({ open, onClose, title, value = '', onChange, none = '', min = '', someday }) {
  const { events, tasks } = usePlan();
  const today = toISODate();
  const days = useMemo(() => (open ? calendarDays(events, tasks, today, today) : []), [open, events, tasks, today]);
  if (!open) return null;

  const from = min > today ? min : today;
  const now = someday ? 'someday' : value;
  const choose = (date) => {
    onClose();
    if (date !== now) onChange(date);
  };
  const inGrid = days.some((d) => d.date === value && d.date >= today);

  return (
    <Sheet open page onClose={onClose} title={title} head={<MonthGrid days={days} today={today} selected={value} from={from} label={title} onPick={choose} />}>
      <div className="box plain-box">
        <QuickDays value={value} from={from} onChoose={choose} />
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
      {(none || someday !== undefined) && (
        <div className="box plain-box mt-3.5">
          {someday !== undefined && <Choice label={LIST_NAMES.someday} on={someday} onClick={() => choose('someday')} />}
          {none && <Choice label={none} on={!now} onClick={() => choose('')} />}
        </div>
      )}
    </Sheet>
  );
}
