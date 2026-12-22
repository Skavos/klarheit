import React from 'react';
import { formatDate, formatDurationHours, eventTimeState, toISODate, addDays, minutesNow } from '../../utils/dates';

const PRIMARY_CAL = /^(personal|persönlich|privat)$/i;

/** Terminzeile: links Beginn und Ende untereinander, daneben Titel und Ort. Laufendes trägt „jetzt“. */
export function EventRow({ ev, onSelect, showCalendarName = false, today, nowMinutes }) {
  const state = eventTimeState(ev, today, nowMinutes);
  const isNow = state === 'now' && !ev.allDay;
  const past = state === 'past';
  const sub = [
    ev.location,
    showCalendarName && ev.calendarName && !PRIMARY_CAL.test(ev.calendarName.trim()) ? ev.calendarName : ''
  ].filter(Boolean);

  const Tag = onSelect ? 'button' : 'div';
  return (
    <Tag
      {...(onSelect ? { type: 'button', onClick: () => onSelect(ev) } : {})}
      className={`strip flex w-full flex-wrap items-stretch text-left ${onSelect ? 'hover:bg-elevated' : ''}`}
    >
      {(isNow || past) && <span className="sr-only">{isNow ? 'Läuft gerade:' : 'Vorbei:'}</span>}
      <span
        className={`flex w-[4.25rem] shrink-0 flex-col py-[11px] text-[0.9375rem] leading-snug tabular-nums ${
          past ? 'text-muted' : 'text-primary'
        }`}
      >
        {ev.allDay ? (
          'Ganzer Tag'
        ) : (
          <>
            <span className="font-bold">{ev.startTime}</span>
            {ev.endTime && <span className="text-sm text-muted">bis {ev.endTime}</span>}
          </>
        )}
      </span>
      <span className="flex min-h-[48px] min-w-0 flex-[1_1_8rem] flex-col py-2.5 pl-3">
        <span className={`block break-words text-base leading-snug ${past ? 'text-muted' : 'text-primary'}`}>{ev.title}</span>
        {(isNow || sub.length > 0) && (
          <span className="text-sm leading-snug text-secondary">
            {isNow && <b className="font-bold text-accent">jetzt</b>}
            {isNow && sub.length > 0 && ', '}
            {sub.join(', ')}
          </span>
        )}
      </span>
    </Tag>
  );
}

/** Termine eines Tages. */
export function EventList({ events, onSelectEvent, showCalendarName, emptyText = 'Keine Termine.' }) {
  const today = toISODate();
  const now = minutesNow();
  if (events.length === 0) return <p className="text-[0.9375rem] text-secondary">{emptyText}</p>;
  return (
    <div className="rack">
      {events.map((ev) => (
        <EventRow key={ev.id} ev={ev} onSelect={onSelectEvent} showCalendarName={showCalendarName} today={today} nowMinutes={now} />
      ))}
    </div>
  );
}

const REASON = { important: 'wichtig', due: 'fällig', start: 'startet' };

/**
 * Kommende Tage mit Terminen UND Aufgaben — für „Nächste Tage“ und den Wochenplan.
 * days: [{ date, events, bookedMinutes, tasks: [{ task, reason }] }]
 */
export function DayList({ days, activeDate = '', onSelectEvent, onSelectTask, showCalendarName }) {
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const now = minutesNow();
  return (
    <div className="space-y-5">
      {days.map((day) => {
        const label = formatDate(day.date, { weekday: true });
        const name = day.date === today ? 'Heute, ' : day.date === tomorrow ? 'Morgen, ' : '';
        const tasks = day.tasks || [];
        const empty = day.events.length === 0 && tasks.length === 0;
        return (
          <section key={day.date} id={`tag-${day.date}`} aria-label={label} className={empty ? 'flex items-baseline justify-between' : 'space-y-2'}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={`text-[0.9375rem] tabular-nums ${day.date === activeDate ? 'font-semibold text-accent' : `text-primary ${empty ? '' : 'font-semibold'}`}`}>
                {name}
                {label}
              </h3>
              {day.bookedMinutes > 0 && (
                <span className="text-sm tabular-nums text-secondary">{formatDurationHours(day.bookedMinutes)} verplant</span>
              )}
            </div>
            {empty ? (
              <span className="text-sm text-muted">frei</span>
            ) : (
              <div className="rack">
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
                {tasks.map(({ task, reason }) => {
                  const Tag = onSelectTask ? 'button' : 'div';
                  return (
                  <Tag
                    key={task.id}
                    {...(onSelectTask ? { type: 'button', onClick: () => onSelectTask(task) } : {})}
                    className={`strip flex w-full flex-wrap items-stretch text-left ${onSelectTask ? 'hover:bg-elevated' : ''} ${reason === 'important' ? 'font-semibold' : ''}`}
                  >
                    <span className="flex w-[4.25rem] shrink-0 items-center text-sm font-normal text-secondary">{REASON[reason]}</span>
                    <span className="flex min-h-[48px] min-w-0 flex-[1_1_8rem] items-center break-words py-2 pl-3 text-base leading-snug text-primary">
                      {task.title}
                    </span>
                  </Tag>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
