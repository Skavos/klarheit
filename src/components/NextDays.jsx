import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { daysInWords } from '../utils/dates';

const ROW_REM = 3.0625; // Höhe einer Zeile, damit sich ausrechnen lässt, wie viele noch passen

function Day({ d, fixed = false, onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      style={fixed ? { height: `${ROW_REM}rem` } : undefined}
      className="strip flex min-h-[48px] w-full items-baseline py-3 text-left leading-snug hover:bg-elevated"
    >
      <span className="w-14 shrink-0 text-[0.9375rem] font-bold tabular-nums">{d.day}</span>
      <span className={`min-w-0 flex-1 text-base ${fixed ? 'line-clamp-1' : 'line-clamp-2'}`}>
        {d.events}
        {d.events && d.tasks && ', '}
        {d.tasks}
        {!d.events && !d.tasks && <span className="text-muted">frei</span>}
      </span>
      <ChevronRight className="ml-2 h-4 w-4 shrink-0 self-start mt-[3px] text-muted" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/**
 * Kommende Tage in Worten, mit Uhrzeit. Der nächste Tag steht immer da, zwei weitere nur, wenn
 * noch Platz auf dem Blatt ist: „Heute“ soll ohne Scrollen auskommen. Ein Tipp öffnet die ganze Woche.
 */
export default function NextDays({ events, tasks, from, onOpenDay }) {
  const [first, ...rest] = useMemo(() => daysInWords(events, tasks, from), [events, tasks, from]);
  const restRef = useRef(null);
  const [fits, setFits] = useState(0);

  useLayoutEffect(() => {
    const el = restRef.current;
    const measure = () => setFits(Math.floor(el.clientHeight / (ROW_REM * parseFloat(getComputedStyle(document.documentElement).fontSize))));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section aria-label="Nächste Tage" className="flex flex-1 flex-col">
      <Day d={first} onOpen={() => onOpenDay(first.date)} />
      <div ref={restRef} className="min-h-0 flex-[1_1_0px] overflow-hidden">
        {rest.slice(0, fits).map((d) => (
          <Day key={d.date} d={d} fixed onOpen={() => onOpenDay(d.date)} />
        ))}
      </div>
    </section>
  );
}
