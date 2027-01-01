import React from 'react';
import { Calendar } from 'lucide-react';
import { STROKE } from './Icons';
import { formatDate, eventTimeState, addDays } from '../../utils/dates';

const PRIMARY_CAL = /^(personal|persönlich|privat)$/i;

/** Ein Termin, eine Zeile: Beginn, Titel, rechts der Ort. Läuft er gerade, steht dort, bis wann. Ein Tipp zeigt alles. */
export default function EventRow({ ev, onSelect, showCalendarName = false, today, now }) {
  const state = eventTimeState(ev, today, now);
  const running = state === 'now' && !ev.allDay;
  const past = state === 'past';

  // Geht es noch weiter, steht rechts der letzte Tag
  const overnight = ev.openEnd && ev.source.endDate === addDays(ev.date, 1);
  const lastDay = !overnight && ev.source?.endDate > ev.date && (ev.allDay || ev.openEnd) ? formatDate(ev.source.endDate, { weekday: true }) : '';
  const until = overnight ? `bis ${ev.source.endTime}` : lastDay ? `bis ${lastDay}` : ev.allDay ? 'Ganztägig' : ev.endTime && `bis ${ev.endTime}`;
  const calendar = showCalendarName && ev.calendarName && !PRIMARY_CAL.test(ev.calendarName.trim()) ? ev.calendarName : '';
  const aside = running || lastDay || ev.allDay || !ev.startTime ? until : ev.location || calendar;

  return (
    <button type="button" onClick={() => onSelect(ev)} className="row event press">
      {(running || past) && <span className="sr-only">{running ? 'Läuft gerade:' : 'Vorbei:'}</span>}
      <span className={`rail ${past ? 'rail-quiet' : ''}`}>
        {!ev.allDay && ev.startTime ? ev.startTime : <Calendar size={19} strokeWidth={STROKE} className="translate-y-[3px] text-muted" aria-hidden="true" />}
      </span>
      <span className={`title min-w-0 flex-1 ${past ? '!text-muted' : ''}`}>{ev.title}</span>
      {aside && <span className={`aside ${running ? 'font-semibold !text-primary' : ''}`}>{aside}</span>}
    </button>
  );
}
