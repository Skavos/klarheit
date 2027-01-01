import { formatDate, dayInWords, addDays, deadlineOf, isActiveFocusToday, toISODate } from './dates.js';
import { LIST_NAMES, fixedOn, groupOf, inList, nextOnToday } from './today.js';

/*
 * `day` ist überall der Tag, den die erste Seite zeigt: heute, nach „Tag abschließen“ morgen.
 */

/** 'heute' · 'gestern' · 'morgen' · 'am Mi., 16. Dez.' */
const on = (date, today) => {
  const words = dayInWords(date, today);
  return /^\D*$/.test(words) ? words : `am ${words}`;
};

/** Ein Satz für die angetippte Zeile, aus denselben Regeln berechnet, die auch die Seite bauen */
export function whyHere(task, today = toISODate(), day = today) {
  if (task.status === 'done') return '';
  const [word, Word] = day === today ? ['heute', 'Heute'] : ['morgen', 'Morgen'];
  if (isActiveFocusToday(task, day)) return `Für ${word} ausgesucht.`;
  const reason = fixedOn(task, day);
  if (reason === 'due') return `${Word} ist die Frist.`;
  if (reason === 'start') return `${Word} ist der feste Tag.`;
  if (reason === 'series') return `Wiederholt sich, ${word} ist es wieder so weit.`;
  if (task.status === 'someday') return 'Bleibt in „Irgendwann“, bis du sie herausholst.';
  // „12. Dez.“ bringt seinen Punkt schon mit
  const missed = task.dueDate && task.dueDate <= day ? `Die Frist ${task.dueDate >= today ? 'ist' : 'war'} ${on(task.dueDate, today).replace(/\.$/, '')}. ` : '';
  const next = nextOnToday(task, addDays(day, 1));
  if (!next) return `${missed}Kommt auf „Heute“, wenn du sie aussuchst.`;
  if (task.isFocus && task.focusDate === next) return `${missed}Für ${dayInWords(next, today)} ausgesucht.`;
  return `${missed}Kommt ${on(next, today)} von selbst auf „Heute“${next === task.dueDate ? ', dann ist die Frist' : ''}.`;
}

/** „Anderer Tag“: was sich ändert und was nicht */
export function movedText(task, date, today = toISODate()) {
  return [
    `Kommt ${on(date, today)} auf „Heute“`,
    task.hasRecurrence && 'nur dieses Mal',
    task.dueDate && `die Frist bleibt ${formatDate(task.dueDate, { today })}`,
    task.status === 'someday' && 'nicht mehr in „Irgendwann“'
  ]
    .filter(Boolean)
    .join(', ');
}

/** Nach dem Anlegen: wo sie jetzt liegt und wann sie kommt */
export function addedText(task, today = toISODate(), day = today) {
  if (task.status === 'projects') return 'Projekt angelegt';
  const next = task.status === 'someday' ? '' : nextOnToday(task, day);
  if (next && next === day) return day === today ? 'Steht auf „Heute“' : isActiveFocusToday(task, day) ? 'Für morgen ausgesucht' : 'Kommt morgen auf „Heute“';
  return `${inList(task.status)}${next ? `, kommt ${on(next, today)} auf „Heute“` : ''}`;
}

/** Unter einem Projekt, von dem gerade nichts in der Liste liegt: wo das Nächste steht */
export function whereNow(task, today = toISODate(), day = today) {
  const next = nextOnToday(task, day);
  if (next && next === day && day === today) return 'steht auf „Heute“';
  if (next && groupOf(task, day) !== 'waiting') return `kommt ${on(next, today)}`;
  return `liegt in „${LIST_NAMES[task.status]}“`;
}

const SOON = 7;

/**
 * Das eine Wort rechts in der Zeile. Eine Frist geht vor und ist fett.
 * `mark`: Betrifft es ein Datum, steht das Zeichen aus dem Kalender dahinter, 'due' oder 'fixed' (DayMark).
 *   forDay   der Tag, um den es auf der Seite geht (nach dem Abschließen morgen)
 *   group    in dieser Gruppe der Liste: Unter „Mit Frist“ genügt der Tag
 *   left     Vorschlag: der Tag, an dem sie offen blieb
 *   search   Suche: sagt auch, wenn sie auf „Heute“ steht oder von selbst kommt
 *   above    die Frist, die schon darüber beim Projekt steht: nicht noch einmal
 *   reason   steht auf der ersten Seite von selbst da, warum: das Wort genügt, der Tag ist klar
 *   comes    beim Aussuchen: der spätere Tag, den sie schon hat. Geht dort vor, weil sie deshalb nicht vorgeschlagen ist
 */
export function rowNote(task, { today = toISODate(), forDay = '', group = '', left = '', search = false, above = '', list = '', projectName = '', comes = '', reason = '' } = {}) {
  if (task.status === 'done') return { text: '' };
  const weekday = (date) => formatDate(date, { weekday: true, today }).split(',')[0];
  // heute, morgen, Fr., 22. Dez.
  const short = (date) => {
    // Auf der Seite für morgen wären „heute“ und „morgen“ zweideutig: dort steht der Wochentag.
    if (forDay && forDay !== today && date >= today && date < addDays(today, SOON)) return weekday(date);
    if (date > addDays(today, 1) && date < addDays(today, SOON)) return weekday(date);
    return formatDate(date, { relative: true, today }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());
  };
  const coming = (date, text = short(date)) => ({ text, mark: date === task.dueDate ? 'due' : 'fixed' });
  if (reason === 'due') return { text: 'Frist', strong: true, mark: 'due' };
  if (comes) return coming(comes, `kommt ${short(comes)}`);
  const { dueDate } = task;
  // Eigene Frist oder die vom Projekt, beides sieht gleich aus: Zählen tut, bis wann. Woher sie kommt, steht in der aufgeklappten Zeile
  const until = deadlineOf(task);
  const day = forDay || today;
  const where = group || (search ? groupOf(task, day) : '');
  if (where === 'comes') return coming(nextOnToday(task, day));
  if (search && where === 'today' && dueDate !== day) return { text: day === today ? 'heute' : 'morgen' };
  const deadline = (date) => [group !== 'due' && 'Frist', date < today && 'war', short(date)].filter(Boolean).join(' ');
  if (until && until !== above) return { text: deadline(until), strong: true, mark: 'due' };
  if (reason) return { text: 'Fester Tag', mark: 'fixed' };
  if (left) return { text: `von ${left === today ? 'heute' : left === addDays(today, -1) ? 'gestern' : weekday(left)}` };
  // Unter „Mit Frist“, aber schon verplant: Der Tag steht da, sonst schaut man nach oder plant doppelt
  const planned = where === 'due' ? nextOnToday(task, day) : '';
  if (planned && planned !== until) return coming(planned, `kommt ${short(planned)}`);
  if (where === 'waiting' && nextOnToday(task, day)) return coming(nextOnToday(task, day));
  if (list) return { text: list };
  return { text: projectName, name: true };
}
