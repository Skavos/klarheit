import React, { useState } from 'react';
import { EventList } from './ui/Calendar';
import { eventTimeState } from '../utils/dates';

/**
 * Termine von heute, kurz: eine Zeile je Termin, beim nächsten auch der Ort. Der ganze Block ist EIN Tippziel und klappt auf:
 * Dann stehen Ort und Ende da, und jeder Termin lässt sich öffnen. Den Kalender selbst ersetzt das nicht.
 */
export default function DayEvents({ events, today, now, emptyText, onSelectEvent, showCalendarName }) {
  const [open, setOpen] = useState(false);
  if (events.length === 0) return <p className="py-1 text-base text-muted">{emptyText}</p>;
  if (open)
    return (
      <div>
        <EventList events={events} onSelectEvent={onSelectEvent} showCalendarName={showCalendarName} />
        <button type="button" onClick={() => setOpen(false)} className="word -ml-2.5">
          Zuklappen
        </button>
      </div>
    );
  const next = events.find((e) => !e.allDay);
  return (
    <button type="button" onClick={() => setOpen(true)} aria-expanded={false} className="block min-h-[44px] w-full py-1 text-left hover:bg-elevated">
      <span className="sr-only">Termine: </span>
      {events.map((ev) => {
        const isNow = !ev.allDay && eventTimeState(ev, today, now) === 'now';
        return (
          <span key={ev.id} className="flex min-h-[28px] items-baseline gap-3 text-base leading-snug">
            {!ev.allDay && ev.startTime && <span className="w-12 shrink-0 font-semibold tabular-nums text-primary">{ev.startTime}</span>}
            <span className={`min-w-0 truncate ${ev.allDay ? 'text-primary' : 'text-secondary'}`}>{ev.title}</span>
            {(isNow || ev.allDay || (ev === next && ev.location)) && (
              <span className={`ml-auto truncate text-[0.9375rem] text-muted ${isNow || ev.allDay ? 'shrink-0' : 'min-w-0 shrink-[99]'}`}>
                {isNow ? <b className="font-semibold text-primary">jetzt{ev.endTime && ` bis ${ev.endTime}`}</b> : ev.allDay ? 'ganztägig' : ev.location}
              </span>
            )}
          </span>
        );
      })}
    </button>
  );
}
