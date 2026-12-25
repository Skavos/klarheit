import { formatDate, dayInWords, addDays, isActiveFocusToday, toISODate } from './dates.js';
import { fixedOn, groupOf, inList, nextOnToday } from './today.js';

/** 'heute' · 'gestern' · 'morgen' · 'am Mi., 16. Dez.' */
const on = (date, today) => {
  const words = dayInWords(date, today);
  return /^\D*$/.test(words) ? words : `am ${words}`;
};

/** Ein Satz für die angetippte Zeile, aus denselben Regeln berechnet, die auch die Seite bauen */
export function whyHere(task, today = toISODate()) {
  if (task.status === 'done') return '';
  if (isActiveFocusToday(task, today)) return 'Für heute ausgesucht.';
  const reason = fixedOn(task, today);
  if (reason === 'due') return 'Heute ist die Frist.';
  if (reason === 'start') return 'Heute ist der feste Tag.';
  if (reason === 'series') return 'Wiederholt sich, heute ist es wieder so weit.';
  if (task.status === 'someday') return 'Bleibt in „Irgendwann“, bis du sie herausholst.';
  // „12. Dez.“ bringt seinen Punkt schon mit
  const missed = task.dueDate && task.dueDate <= today ? `Die Frist ${task.dueDate === today ? 'ist' : 'war'} ${on(task.dueDate, today).replace(/\.$/, '')}. ` : '';
  const next = nextOnToday(task, addDays(today, 1));
  if (!next) return `${missed}Kommt auf „Heute“, wenn du sie aussuchst.`;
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
export function addedText(task, today = toISODate()) {
  if (task.status === 'projects') return 'Projekt angelegt';
  const next = task.status === 'someday' ? '' : nextOnToday(task, today);
  if (next === today) return 'Steht auf „Heute“';
  return `${inList(task.status)}${next ? `, kommt ${on(next, today)} auf „Heute“` : ''}`;
}

const SOON = 7;

/**
 * Das eine Wort rechts in der Zeile. Eine Frist geht vor und ist fett.
 *   forDay   der Tag, um den es auf der Seite geht (nach dem Abschließen morgen)
 *   group    in dieser Gruppe der Liste: Unter „Mit Frist“ genügt der Tag
 *   left     Vorschlag: der Tag, an dem sie offen blieb
 *   search   Suche: sagt auch, wenn sie auf „Heute“ steht oder von selbst kommt
 */
export function rowNote(task, { today = toISODate(), forDay = '', group = '', left = '', search = false, list = '', projectName = '' } = {}) {
  if (task.status === 'done') return { text: '' };
  const weekday = (date) => formatDate(date, { weekday: true, today }).split(',')[0];
  // heute, morgen, Fr., 22. Dez.
  const short = (date) => {
    // Auf der Seite für morgen wären „heute“ und „morgen“ zweideutig: dort steht der Wochentag.
    if (forDay && forDay !== today && date >= today && date < addDays(today, SOON)) return weekday(date);
    if (date > addDays(today, 1) && date < addDays(today, SOON)) return weekday(date);
    return formatDate(date, { relative: true, today }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());
  };
  const { dueDate, goalDate } = task;
  const where = group || (search ? groupOf(task, today) : '');
  if (where === 'comes') return { text: short(nextOnToday(task, today)) };
  if (search && where === 'today' && dueDate !== today) return { text: 'heute' };
  const deadline = (date) => [group !== 'due' && 'Frist', date < today && 'war', short(date)].filter(Boolean).join(' ');
  if (dueDate) return { text: deadline(dueDate), strong: true };
  if (left) return { text: `von ${left === today ? 'heute' : left === addDays(today, -1) ? 'gestern' : weekday(left)}` };
  if (where === 'waiting' && nextOnToday(task, today)) return { text: short(nextOnToday(task, today)) };
  if (list) return { text: list };
  // Die Frist vom Projekt: nicht fett, sie gehört nicht dieser Aufgabe
  if (goalDate && group !== 'free') return { text: deadline(goalDate) };
  return { text: projectName, name: true };
}
