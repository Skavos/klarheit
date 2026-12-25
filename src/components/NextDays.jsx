import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import Section from './ui/Section';
import { daysInWords } from '../utils/today';

function Day({ d, hidden = false, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className={`flex min-h-[44px] w-full items-baseline gap-3 py-[11px] text-left text-[0.9375rem] leading-snug hover:bg-elevated ${hidden ? 'invisible' : ''}`}>
      <span className="w-12 shrink-0 font-semibold tabular-nums text-primary">{d.day}</span>
      <span className="min-w-0 flex-1">
        {d.events && <span className="block truncate text-secondary">{d.events}</span>}
        {/* Aufgaben in eigener Zeile: Termine liegen fest, Aufgaben nicht */}
        {d.tasks && <span className="block truncate text-muted">{d.tasks}</span>}
        {!d.events && !d.tasks && <span className="text-muted">frei</span>}
      </span>
    </button>
  );
}

/**
 * Kommende Tage in Worten, mit Uhrzeit. Der nächste Tag steht immer da, zwei weitere nur, wenn
 * noch Platz ist: „Heute“ soll ohne Scrollen auskommen. Ein Tipp öffnet die nächsten Tage.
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
    <Section title="Nächste Tage" action="Woche planen" onAction={onPlanWeek} className="flex flex-1 flex-col">
      <Day d={first} onOpen={() => onOpenDay(first.date)} />
      <div ref={restRef} className="min-h-0 flex-[1_1_0px] overflow-hidden">
        {rest.map((d, i) => (
          <Day key={d.date} d={d} hidden={i >= fits} onOpen={() => onOpenDay(d.date)} />
        ))}
      </div>
    </Section>
  );
}
