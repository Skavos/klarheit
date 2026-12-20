import React from 'react';
import {
  formatDate,
  formatTimeRange,
  formatDurationHours,
  eventTimeState,
  toISODate,
  minutesNow
} from '../../utils/dates';

const PRIMARY_CAL = /^(personal|persönlich|privat)$/i;

/** Eine Terminzeile — zeitbewusst: vergangen gedimmt, laufend orange markiert. */
export function EventRow({ ev, onSelect, showCalendarName = false, today, nowMinutes }) {
  const state = eventTimeState(ev, today, nowMinutes);
  const isNow = state === 'now' && !ev.allDay;
  // Vergangenes dezent abgedimmt — per Farbton statt Opazität, damit ≥ 4,5:1 erhalten bleibt
  const past = state === 'past';
  const sub = [
    ev.location,
    showCalendarName && ev.calendarName && !PRIMARY_CAL.test(ev.calendarName.trim()) ? ev.calendarName : ''
  ].filter(Boolean);

  const Tag = onSelect ? 'button' : 'div';
  return (
    <Tag
      {...(onSelect ? { type: 'button', onClick: () => onSelect(ev) } : {})}
      className={`relative grid w-full min-h-[44px] grid-cols-[88px_1fr] items-baseline gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
        onSelect ? 'hover:bg-elevated' : ''
      } ${isNow ? 'bg-focus-soft' : ''}`}
    >
      {(isNow || past) && <span className="sr-only">{isNow ? 'Läuft gerade:' : 'Vorbei:'}</span>}
      {isNow && (
        <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full bg-focus" />
      )}
      <span
        className={`whitespace-nowrap text-xs tabular-nums ${ev.allDay ? '' : 'font-mono'} ${
          isNow ? 'font-medium text-accent' : past ? 'text-muted' : 'text-secondary'
        }`}
      >
        {formatTimeRange(ev)}
      </span>
      <span className="min-w-0">
        <span className={`block truncate text-sm leading-snug ${past ? 'text-muted' : 'text-primary'}`}>{ev.title}</span>
        {sub.length > 0 && (
          <span className={`mt-0.5 flex flex-wrap gap-x-3 text-xs ${past ? 'text-muted' : 'text-secondary'}`}>
            {sub.map((s) => (
              <span key={s} className="truncate">
                {s}
              </span>
            ))}
          </span>
        )}
      </span>
    </Tag>
  );
}

/** Termine eines Tages in einer Karte (ohne Tageskopf) — für „Heute“ und „Morgen“. */
export function EventList({ events, onSelectEvent, showCalendarName, emptyText = 'Keine Termine.' }) {
  const today = toISODate();
  const now = minutesNow();
  return (
    <div className="card p-1.5">
      {events.length === 0 ? (
        <p className="px-3 py-3.5 text-sm text-secondary">{emptyText}</p>
      ) : (
        <div className="space-y-0.5">
          {events.map((ev) => (
            <EventRow
              key={ev.id}
              ev={ev}
              onSelect={onSelectEvent}
              showCalendarName={showCalendarName}
              today={today}
              nowMinutes={now}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Gemeinsame Tageskarten-Komponente für „Heute → 7 Tage“ UND „Wochencheck → Schritt 5“.
 * Freie Tage erscheinen als schmale, dezente Zeile.
 */
export function DayList({ days, onSelectEvent, showCalendarName }) {
  const today = toISODate();
  const now = minutesNow();
  return (
    <div className="space-y-2">
      {days.map((day) => {
        const label = formatDate(day.date, { weekday: true });
        const prefix = day.date === today ? 'Heute' : '';
        if (day.events.length === 0) {
          return (
            <div
              key={day.date}
              className="flex min-h-[32px] items-center justify-between gap-3 px-3 text-xs text-secondary"
            >
              <span className="tabular-nums">
                {prefix && <span className="mr-2 font-medium text-primary">{prefix}</span>}
                {label}
              </span>
              <span className="text-muted">Frei</span>
            </div>
          );
        }
        return (
          <section key={day.date} className="card p-1.5" aria-label={label}>
            <div className="flex items-baseline justify-between gap-3 px-3 pb-0.5 pt-1.5">
              <h3 className="text-xs font-medium tabular-nums text-primary">
                {prefix && <span className="mr-2 text-accent">{prefix}</span>}
                {label}
              </h3>
              {day.bookedMinutes > 0 && (
                <span className="text-xs tabular-nums text-secondary">
                  {formatDurationHours(day.bookedMinutes)} belegt
                </span>
              )}
            </div>
            <div className="space-y-0.5">
              {day.events.map((ev) => (
                <EventRow
                  key={ev.id}
                  ev={ev}
                  onSelect={onSelectEvent}
                  showCalendarName={showCalendarName}
                  today={today}
                  nowMinutes={now}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
