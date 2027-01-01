import React, { useMemo, useState } from 'react';
import Section from './ui/Section';
import DayMark, { MARKS } from './ui/DayMark';
import { useReveal } from '../hooks/useReveal';
import { toISODate } from '../utils/dates';
import { calendarDays, comingUp } from '../utils/today';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const LEGEND = [
  ['due', 'Frist'],
  ['fixed', 'Fester Tag'],
  ['event', 'Termin']
];
const NONE = [];

/** Ein Tag: die Zahl, darum sein Kästchen, darunter der Punkt oder die Linie des Tages, um den es auf der Seite geht */
function DayCell({ d, onOpen }) {
  const Tag = d.opens ? 'button' : 'span';
  return (
    <Tag {...(d.opens ? { type: 'button', onClick: () => onOpen(d.date), 'aria-label': d.label } : {})} className={`day-cell ${d.past ? 'day-past' : ''} ${d.current ? 'day-current' : ''}`}>
      <span className={`day-box ${MARKS[d.mark] || ''}`}>{d.text}</span>
      <span aria-hidden="true" className={d.current ? 'day-line' : d.hasEvent ? 'mark-event' : ''} />
    </Tag>
  );
}

/** Eine Zeile in Worten: Tag, Titel, Zeichen */
function Line({ r, wide, onPress }) {
  return (
    <button type="button" onClick={onPress} className="flex min-h-[44px] w-full flex-wrap items-baseline gap-x-3 py-[11px] text-left text-[0.9375rem] leading-snug hover:bg-elevated">
      <span className={`${wide ? 'w-[5.75rem]' : 'w-[4.25rem]'} shrink-0 whitespace-nowrap font-semibold tabular-nums text-primary`}>{r.when}</span>
      <span className="flex min-w-0 flex-[1_1_8rem] items-baseline">
        <span className="min-w-0 flex-1 truncate text-secondary">{r.text}</span>
        <DayMark kind={r.mark} />
      </span>
    </button>
  );
}

/** Vier Wochen, die Zeichen dazu und der nächste Tag in Worten */
function Weeks({ events, tasks, day, today, onOpenDay, children }) {
  const ref = useReveal(true);
  const days = useMemo(() => calendarDays(events, tasks, day, today), [events, tasks, day, today]);
  return (
    <div ref={ref} id="vier-wochen" className="reveal">
      <div className="mx-[-8px] grid grid-cols-7 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} aria-hidden="true" className="text-sm leading-tight text-muted">
            {w}
          </span>
        ))}
        {days.map((d) => (
          <DayCell key={d.date} d={d} onOpen={onOpenDay} />
        ))}
      </div>
      <p aria-hidden="true" className="flex flex-wrap gap-x-5 pb-1 pt-1.5 text-sm text-muted">
        {LEGEND.map(([kind, name]) => (
          <span key={kind} className="inline-flex items-baseline">
            {name}
            <DayMark kind={kind} />
          </span>
        ))}
      </p>
      {children}
    </div>
  );
}

/**
 * „Kalender“ auf der ersten Seite. Immer da: was verstrichen ist und die nächsten Fristen, das sagt, ob alles passt.
 * Die vier Wochen klappen darunter auf, nichts darüber verrutscht. `above`: ids, die schon weiter oben stehen.
 */
export default function MonthView({ events, tasks, day, onOpenDay, onSelectTask, onPlanWeek, above = NONE }) {
  const [open, setOpen] = useState(false);
  const today = toISODate();
  const rows = useMemo(() => comingUp(events, tasks, day, { today, above }), [events, tasks, day, today, above]);
  const deadlines = rows.filter((r) => r.mark === 'due');
  // Nur „war 12. Feb.“ braucht mehr Platz. Alle Zeilen gleich breit, damit die Titel untereinander stehen
  const wide = rows.some((r) => r.when.startsWith('war'));
  const line = (r) => <Line key={r.key} r={r} wide={wide} onPress={() => (r.task ? onSelectTask(r.task) : onOpenDay(r.date))} />;
  return (
    <Section className="card card-quiet" title="Kalender" action="Woche planen" onAction={onPlanWeek}>
      {deadlines.map(line)}
      {deadlines.length === 0 && <p className="row-text">Keine weiteren Fristen.</p>}
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={open ? 'vier-wochen' : undefined} className="word tap -ml-2.5 min-h-[44px]">
        {open ? 'Zuklappen' : 'Vier Wochen zeigen'}
      </button>
      {open && (
        <Weeks events={events} tasks={tasks} day={day} today={today} onOpenDay={onOpenDay}>
          {rows.filter((r) => r.mark !== 'due').map(line)}
        </Weeks>
      )}
    </Section>
  );
}
