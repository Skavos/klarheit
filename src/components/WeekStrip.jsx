import React, { useMemo } from 'react';
import { weekGlance } from '../utils/dates';

const MAX_MARKS = 3;

/**
 * Wochenstreifen, gezeichnet wie ein Stundenplan: sieben Tage auf einen Blick, Termine maßstäblich
 * von 7 bis 22 Uhr, ganztägige als getönte Spalte,
 * darunter Kästchen für Aufgaben (gefüllt = wichtig). Antippen öffnet den Tag in „Nächste Tage“.
 * Zeichnet nur, was wirklich im Kalender steht; ein freier Tag bleibt leer.
 */
export default function WeekStrip({ events, tasks, from, onOpenDay }) {
  const days = useMemo(() => weekGlance(events, tasks, from), [events, tasks, from]);

  return (
    <section aria-label="Die nächsten sieben Tage" className="strip grid grid-cols-7">
      {days.map((d, i) => {
        const current = i === 0;
        const Tag = current ? 'div' : 'button';
        return (
          <Tag
            key={d.date}
            {...(current ? {} : { type: 'button', onClick: () => onOpenDay(d.date), 'aria-label': d.label })}
            className={`relative flex min-w-0 flex-col pb-[7px] pt-[7px] text-center ${
              current ? '' : 'border-l border-subtle hover:bg-elevated active:bg-elevated'
            }`}
          >
            {current && <span className="absolute inset-x-0 top-0 h-1 bg-focus" aria-hidden="true" />}
            {current && <span className="sr-only">{d.label}</span>}
            <span
              aria-hidden="true"
              className={`block whitespace-nowrap text-[min(0.8125rem,3.8vw)] leading-tight tabular-nums ${current ? 'font-bold text-primary' : 'text-secondary'}`}
            >
              {d.weekday} {d.day}
            </span>
            <span aria-hidden="true" className={`relative mt-[5px] block h-[66px] ${d.allDay ? 'week-allday' : ''}`}>
              {d.blocks.map((b) => (
                <span
                  key={b.id}
                  className="week-block absolute inset-x-0"
                  style={{ top: `${b.top * 100}%`, height: `${b.height * 100}%` }}
                />
              ))}
            </span>
            <span aria-hidden="true" className="mt-[7px] flex h-[8px] items-center justify-center gap-[3px]">
              {d.tasks.slice(0, MAX_MARKS).map((t) => (
                <span key={t.id} className={`h-[8px] w-[8px] border ${t.important ? 'border-focus bg-focus' : 'border-strong'}`} />
              ))}
            </span>
          </Tag>
        );
      })}
    </section>
  );
}
