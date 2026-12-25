import React from 'react';
import { quickDates, toISODate } from '../../utils/dates';

/** Tage als Wörter zum Antippen: Heute, Morgen, Montag, Anderer Tag. Der letzte öffnet den Kalender des Handys. */
export default function DateWords({ label, value = '', skipToday = false, onChange }) {
  const quick = quickDates(toISODate()).filter((q) => !(skipToday && q.id === 'today'));
  return (
    <>
      {quick.map((q) => (
        <button key={q.id} type="button" onClick={() => onChange(q.value)} className="word">
          {q.label}
        </button>
      ))}
      <span className="word relative">
        Anderer Tag
        <input
          type="date"
          aria-label={`${label}: Datum im Kalender wählen`}
          value={value || ''}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.();
            } catch {
              /* Browser ohne showPicker: der Fokus genügt */
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </span>
    </>
  );
}
