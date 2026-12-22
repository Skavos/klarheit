import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import Section from './ui/Section';
import { daysInWords } from '../utils/dates';

function Day({ d, hidden = false, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`strip flex min-h-[48px] w-full items-baseline py-3 text-left leading-snug hover:bg-elevated ${hidden ? 'invisible' : ''}`}
    >
      <span className="w-14 shrink-0 text-[0.9375rem] font-bold tabular-nums">{d.day}</span>
      <span className="min-w-0 flex-1">
        {d.events && <span className="block truncate text-base">{d.events}</span>}
        {/* Aufgaben eigene Zeile und leiser: Termine liegen fest, Aufgaben nicht */}
        {d.tasks && <span className={`block truncate ${d.events ? 'text-sm text-secondary' : 'text-base'}`}>{d.tasks}</span>}
        {!d.events && !d.tasks && <span className="text-base text-muted">frei</span>}
      </span>
      <ChevronRight className="ml-2 mt-[3px] h-4 w-4 shrink-0 self-start text-muted" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/**
 * Kommende Tage in Worten, mit Uhrzeit. Der nächste Tag steht immer da, zwei weitere nur, wenn
 * noch Platz auf dem Blatt ist: „Heute“ soll ohne Scrollen auskommen. Ein Tipp öffnet die ganze Woche.
 */
export default function NextDays({ events, tasks, from, onOpenDay, onPlanWeek }) {
  const [first, ...rest] = useMemo(() => daysInWords(events, tasks, from), [events, tasks, from]);
  const restRef = useRef(null);
  const [fits, setFits] = useState(0);

  useLayoutEffect(() => {
    const el = restRef.current;
    // Zeilen sind verschieden hoch: zählen, wie viele vollständig in den freien Platz passen
    const measure = () => {
      const top = el.getBoundingClientRect().top;
      const bottoms = [...el.children].map((row) => row.getBoundingClientRect().bottom - top);
      setFits(bottoms.filter((b) => b <= el.clientHeight + 0.5).length);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [rest.length, events, tasks]);

  return (
    <Section title="Nächste Tage" action={onPlanWeek && 'Woche planen'} onAction={onPlanWeek} className="flex flex-1 flex-col">
      <div className="rack">
        <Day d={first} onOpen={() => onOpenDay(first.date)} />
      </div>
      <div ref={restRef} className="min-h-0 flex-[1_1_0px] overflow-hidden">
        {rest.map((d, i) => (
          <Day key={d.date} d={d} hidden={i >= fits} onOpen={() => onOpenDay(d.date)} />
        ))}
      </div>
    </Section>
  );
}
