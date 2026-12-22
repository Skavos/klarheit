import { addDays, daysBetween } from './dates.js';

const MAX_DAYS = 62;

/** Letzter Tag, an dem der Termin noch zu sehen ist: endet er um 0:00, zählt der Tag davor. */
function lastShownDay(ev) {
  const end = ev.endDate || ev.date;
  return !ev.allDay && ev.endTime === '00:00' && end > ev.date ? addDays(end, -1) : end;
}

/**
 * Ein Eintrag je Tag, damit Urlaub oder eine Nachtschicht an jedem Tag steht, an dem sie läuft.
 * `source` ist der gespeicherte Termin: bearbeitet und gelöscht wird immer der ganze.
 */
export function eventsByDay(events) {
  return events.flatMap((ev) => {
    const last = lastShownDay(ev);
    if (last <= ev.date) return [{ ...ev, source: ev }];
    const days = Math.min(daysBetween(ev.date, last), MAX_DAYS);
    return Array.from({ length: days + 1 }, (_, i) => {
      const date = addDays(ev.date, i);
      const isLast = date === last;
      const endsHere = isLast && ev.endDate === last;
      return {
        ...ev,
        id: `${ev.id}@${date}`,
        date,
        startTime: i === 0 ? ev.startTime : '',
        endTime: endsHere ? ev.endTime : '',
        openEnd: !ev.allDay && !endsHere, // läuft am nächsten Tag weiter
        // Tage dazwischen sind ganz belegt; am letzten zählt nur noch das Ende
        allDay: ev.allDay || (i > 0 && !(endsHere && ev.endTime)),
        continues: i > 0,
        source: ev
      };
    });
  });
}

/** Ende kleiner als Beginn heißt: nach Mitternacht. Längere Termine behalten ihre Dauer in Tagen, solange die Zeiten gleich bleiben. */
export function withEndDate(next, before = null) {
  if (next.allDay) return { ...next, endDate: next.endDate && next.endDate > next.date ? next.endDate : next.date };
  const span = before && !before.allDay ? daysBetween(before.date, before.endDate || before.date) : 0;
  const sameTimes = before && before.startTime === next.startTime && before.endTime === next.endTime;
  const longerThanADay = span > 1 || (span === 1 && before.endTime > before.startTime);
  if (span > 0 && (sameTimes || longerThanADay)) return { ...next, endDate: addDays(next.date, span) };
  return { ...next, endDate: next.endTime && next.endTime < next.startTime ? addDays(next.date, 1) : next.date };
}
