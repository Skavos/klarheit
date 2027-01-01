import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Section from './ui/Section';
import { addDays, toISODate } from '../utils/dates';
import { daysInWords, moreDeadlines } from '../utils/today';
import { rowNote } from '../utils/why';

const MAX_DEADLINES = 2;
const NONE = [];

function Day({ d, hidden = false, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className={`flex min-h-[44px] w-full items-baseline gap-3 py-[11px] text-left text-[0.9375rem] leading-snug hover:bg-elevated ${hidden ? 'invisible' : ''}`}>
      <span className="w-12 shrink-0 font-semibold tabular-nums text-primary">{d.day}</span>
      <span className="min-w-0 flex-1">
        {d.events && <span className="block truncate text-secondary">{d.events}</span>}
        {d.due && <span className="block truncate text-secondary">Frist: {d.due}</span>}
        {/* Aufgaben in eigener Zeile: Termine liegen fest, Aufgaben nicht */}
        {d.tasks && <span className="block truncate text-muted">{d.tasks}</span>}
        {!d.events && !d.due && !d.tasks && <span className="text-muted">frei</span>}
      </span>
    </button>
  );
}

/**
 * Kommende Tage in Worten, mit Uhrzeit. Der nächste Tag steht immer da, zwei weitere nur, wenn
 * noch Platz ist: „Heute“ soll ohne Scrollen auskommen. Ein Tipp öffnet die nächsten Tage.
 * Darunter die zwei nächsten Fristen, die man sonst erst in der Liste fände. `above`: ids, die schon weiter oben stehen.
 */
export default function NextDays({ events, tasks, from, onOpenDay, onSelectTask, onPlanWeek, above = NONE }) {
  const [first, ...rest] = useMemo(() => daysInWords(events, tasks, from), [events, tasks, from]);
  const restRef = useRef(null);
  const [fits, setFits] = useState(0);
  const [unused, setUnused] = useState(0);

  // Je einzeilig: Passt ein Tag mehr, fällt hier höchstens etwas weg, nie umgekehrt. Sonst schaukelte sich das Messen auf
  const today = toISODate();
  const day = addDays(from, -1);
  const deadlines = useMemo(() => moreDeadlines(tasks, day, addDays(from, fits)).filter((t) => !above.includes(t.id)).slice(0, MAX_DEADLINES), [tasks, day, from, fits, above]);

  useLayoutEffect(() => {
    const el = restRef.current;
    // Zeilen sind verschieden hoch: zählen, wie viele vollständig in den freien Platz passen
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      const bottoms = [...el.children].map((row) => row.getBoundingClientRect().bottom - top);
      const shown = bottoms.filter((b) => b <= el.clientHeight + 0.5);
      setFits(shown.length);
      setUnused(Math.max(0, el.clientHeight - (shown.at(-1) ?? 0)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [rest.length, events, tasks]);

  return (
    <>
      <Section title="Nächste Tage" action="Woche planen" onAction={onPlanWeek} className="flex flex-1 flex-col">
        <Day d={first} onOpen={() => onOpenDay(first.date)} />
        <div ref={restRef} className="min-h-0 flex-[1_1_0px] overflow-hidden">
          {rest.map((d, i) => (
            <Day key={d.date} d={d} hidden={i >= fits} onOpen={() => onOpenDay(d.date)} />
          ))}
        </div>
      </Section>
      {deadlines.length > 0 && (
        // Rückt an die letzte sichtbare Zeile heran. Nur verschoben, damit es das Messen darüber nicht verändert
        <Section title="Weitere Fristen" className="relative" style={{ top: -unused }}>
          {deadlines.map((task) => (
            <button key={task.id} type="button" onClick={() => onSelectTask(task)} className="flex min-h-[44px] w-full items-baseline gap-3 py-[11px] text-left text-[0.9375rem] leading-snug hover:bg-elevated">
              <span className="min-w-0 flex-1 truncate text-secondary">{task.title}</span>
              <span className="shrink-0 font-semibold tabular-nums text-primary">{rowNote(task, { today, forDay: day, group: 'due' }).text}</span>
            </button>
          ))}
        </Section>
      )}
    </>
  );
}
