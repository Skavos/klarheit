import React from 'react';
import Section from './Section';
import { Note } from './DayMark';
import { formatDate, formatDurationHours, eventTimeState, toISODate, addDays, minutesNow } from '../../utils/dates';

const PRIMARY_CAL = /^(personal|persönlich|privat)$/i;

/** Terminzeile: links der Beginn, Mitte Titel und Ort, rechts das Ende. Laufendes trägt „jetzt“. */
export function EventRow({ ev, onSelect, showCalendarName = false, today, nowMinutes }) {
  const state = eventTimeState(ev, today, nowMinutes);
  const isNow = state === 'now' && !ev.allDay;
  const past = state === 'past';
  const sub = [
    ev.location,
    showCalendarName && ev.calendarName && !PRIMARY_CAL.test(ev.calendarName.trim()) ? ev.calendarName : ''
  ].filter(Boolean);

  // Geht es noch weiter, steht rechts der letzte Tag
  const overnight = ev.openEnd && ev.source.endDate === addDays(ev.date, 1);
  const lastDay = !overnight && ev.source?.endDate > ev.date && (ev.allDay || ev.openEnd) ? formatDate(ev.source.endDate, { weekday: true }) : '';
  const until = overnight ? `bis ${ev.source.endTime}` : lastDay ? `bis ${lastDay}` : ev.allDay ? 'ganztägig' : ev.endTime && `bis ${ev.endTime}`;

  const Tag = onSelect ? 'button' : 'div';
  return (
    <Tag
      {...(onSelect ? { type: 'button', onClick: () => onSelect(ev) } : {})}
      className={`strip flex w-full flex-wrap items-stretch text-left ${onSelect ? 'hover:bg-elevated' : ''}`}
    >
      {(isNow || past) && <span className="sr-only">{isNow ? 'Läuft gerade:' : 'Vorbei:'}</span>}
      <span
        className={`w-14 shrink-0 py-3 text-[0.9375rem] font-bold leading-snug tabular-nums ${past ? 'text-muted' : 'text-primary'}`}
      >
        {!ev.allDay && ev.startTime}
      </span>
      <span className="flex min-h-[48px] min-w-0 flex-[1_1_8rem] flex-col py-3">
        <span className={`block break-words text-base leading-snug ${past ? 'text-muted' : 'text-primary'}`}>{ev.title}</span>
        {sub.length > 0 && <span className="text-sm leading-snug text-secondary">{sub.join(', ')}</span>}
      </span>
      {(until || isNow) && (
        <span className="ml-auto shrink-0 py-[13px] pl-3 text-sm leading-snug tabular-nums text-muted">
          {isNow && <b className="font-bold text-accent">jetzt </b>}
          {until}
        </span>
      )}
    </Tag>
  );
}

/** Termine eines Tages. */
export function EventList({ events, onSelectEvent, showCalendarName, emptyText = 'Keine Termine.' }) {
  const today = toISODate();
  const now = minutesNow();
  if (events.length === 0) return <p className="row-text">{emptyText}</p>;
  return (
    <div className="rack">
      {events.map((ev) => (
        <EventRow key={ev.id} ev={ev} onSelect={onSelectEvent} showCalendarName={showCalendarName} today={today} nowMinutes={now} />
      ))}
    </div>
  );
}

/** Rechts im Kalender: warum sie an diesem Tag steht, mit demselben Zeichen wie überall */
const dayNote = (task, date, reason) =>
  task.dueDate === date ? { text: 'Frist', strong: true, mark: 'due' } : { text: reason === 'important' ? 'Ausgesucht' : 'Fester Tag', mark: 'fixed' };

/**
 * Kommende Tage mit Terminen UND Aufgaben („Kalender“). `onAdd`: für diesen Tag etwas Neues.
 * days: [{ date, events, bookedMinutes, tasks: [{ task, reason }] }]
 */
export function DayList({ days, onSelectEvent, onSelectTask, onAdd, showCalendarName }) {
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const now = minutesNow();
  return (
    <div className="space-y-3">
      {days.map((day) => {
        const label = formatDate(day.date, { weekday: true });
        const name = day.date === today ? 'Heute, ' : day.date === tomorrow ? 'Morgen, ' : '';
        const tasks = day.tasks || [];
        const empty = day.events.length === 0 && tasks.length === 0;
        return (
          <Section
            key={day.date}
            id={`tag-${day.date}`}
            as="h3"
            title={<span className="font-bold text-primary">{name}{label}</span>}
            aside={empty ? 'frei' : day.bookedMinutes > 0 ? `${formatDurationHours(day.bookedMinutes)} Termine` : ''}
            action={onAdd && 'Neu'}
            onAction={() => onAdd(day.date)}
            actionProps={{ 'aria-label': `Neu für ${label}` }}
          >
            {!empty && (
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
                    className={`strip flex w-full flex-wrap items-stretch text-left ${onSelectTask ? 'hover:bg-elevated' : ''}`}
                  >
                    <span className="w-14 shrink-0" />
                    <span className="flex min-h-[48px] min-w-0 flex-1 flex-wrap items-baseline gap-x-3 py-3 text-base leading-snug text-primary">
                      <span className="min-w-0 flex-[1_1_8rem] break-words">{task.title}</span>
                      <Note note={dayNote(task, day.date, reason)} />
                    </span>
                  </Tag>
                  );
                })}
              </div>
            )}
          </Section>
        );
      })}
    </div>
  );
}
