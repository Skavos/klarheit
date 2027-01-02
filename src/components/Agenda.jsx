import React, { useMemo } from 'react';
import Ahead from './ui/Ahead';
import Section from './ui/Section';
import { dayParts } from '../utils/dates';
import { agenda } from '../utils/today';

/**
 * Der Kalender unter den vier Wochen: alles, was einen Tag hat, der Reihe nach, am Ende was noch später kommt. Leere
 * Tage fehlen.
 */
export default function Agenda({ tasks, events, day, onSelectEvent, onSelectTask, onMenu, onPlanWeek }) {
  const { days, later } = useMemo(() => agenda(events, tasks, day), [events, tasks, day]);
  const row = (r, lead) => <Ahead key={r.key} row={r} lead={lead} onSelectEvent={onSelectEvent} onSelectTask={onSelectTask} onMenu={onMenu} />;
  const number = (date) => {
    const { day: n, weekday } = dayParts(date);
    return (
      <>
        <b>{n}</b>
        {weekday.slice(0, 2)}
      </>
    );
  };
  // Nach Monaten, der erste steht immer da
  const months = [{ name: dayParts(days[0]?.date || day).month, days: [] }];
  for (const d of days) {
    const name = dayParts(d.date).month;
    if (months.at(-1).name !== name) months.push({ name, days: [] });
    months.at(-1).days.push(d);
  }
  return (
    <div className="agenda">
      {months.map((m, i) => (
        <Section key={m.name} title={m.name} className={i === 0 ? 'mt-1' : undefined} action={i === 0 ? 'Woche planen' : ''} onAction={onPlanWeek}>
          {m.days.length === 0 && <p className="empty">Nichts eingetragen</p>}
          {m.days.map(({ date, rows }) => (
            <div key={date} className="rows">
              {rows.map((r, n) => row(r, n === 0 ? number(date) : ''))}
            </div>
          ))}
        </Section>
      ))}
      {later.length > 0 && (
        <Section title="Später">
          <div className="rows">{later.map((r) => row(r))}</div>
        </Section>
      )}
    </div>
  );
}
