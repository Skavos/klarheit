import React from 'react';
import { Flag } from './Icons';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/**
 * Vier Wochen ab Montag, aus `calendarDays`. Fahne = Frist, Punkt = etwas eingetragen.
 *   week   nur diese Woche zeigen (0 bis 3), sonst alle
 *   from   der erste Tag, den man antippen kann
 */
export default function MonthGrid({ days, today, selected = '', from, week = null, label, onPick }) {
  const inWeek = (i) => week === null || Math.floor(i / 7) === week;
  return (
    <div role="group" aria-label={label} className={`calendar ${week === null ? '' : 'calendar-week'}`} style={{ '--week': week ?? 0 }}>
      <div className="week-head" aria-hidden="true">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="week-days">
        {days.map((d, i) => {
          const off = d.date < from;
          const look = [off && 'day-past', d.weekend && 'day-weekend', d.date === today && 'day-today', d.date === selected && 'day-picked'].filter(Boolean).join(' ');
          return (
            <button
              key={d.date}
              type="button"
              disabled={off}
              onClick={() => onPick(d.date)}
              aria-label={d.label}
              aria-current={d.date === selected ? 'date' : undefined}
              // Zugeklappt liegen die übrigen Wochen außerhalb: nicht mit der Tabulatortaste hineingeraten
              tabIndex={inWeek(i) ? undefined : -1}
              aria-hidden={inWeek(i) ? undefined : true}
              className={`day ${look}`}
            >
              <b>{d.text}</b>
              <span className="day-signs">
                {d.due && <Flag size={11} />}
                {d.entered && <i />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
