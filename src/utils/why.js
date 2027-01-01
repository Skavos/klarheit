import { formatDate, dayInWords, dayLabel, dayWords, daysBetween, addDays, deadlineOf, isActiveFocusToday, toISODate } from './dates.js';
import { LIST_NAMES, fixedOn, groupOf, inList, nextOnToday } from './today.js';
import { RECURRENCE_OPTIONS } from './caldav.js';

/*
 * `day` ist überall der Tag, den die erste Seite zeigt: heute, nach „Tag abschließen“ morgen.
 */

/** 'heute' · 'gestern' · 'morgen' · 'am Mi., 16. Dez.' */
const on = (date, today) => {
  const words = dayInWords(date, today);
  return /^\D*$/.test(words) ? words : `am ${words}`;
};

/** Ein Satz in der geöffneten Aufgabe, aus denselben Regeln berechnet, die auch die Seite bauen */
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

/** 'Bis heute', 'Bis Mittwoch', 'Bis 29. Januar', 'War bis Samstag' */
export const untilText = (date, today = toISODate()) => `${date < today ? 'War bis' : 'Bis'} ${dayWords(date, today)}`;

/** 'Heute', 'Morgen', 'Am Samstag', 'Am 29. Januar' */
const onText = (date, today) => (Math.abs(daysBetween(today, date)) > 1 ? `Am ${dayWords(date, today)}` : dayLabel(date, today));

const ROW_INFOS = 2;

/**
 * Was unter dem Titel steht: höchstens zwei Angaben in Worten, die Frist zuerst. [{ kind, text, hot }]
 *   kind     'due' Fahne, 'day' Kalender, 'repeat' Wiederholung, 'picked' ausgesucht, '' ohne Zeichen
 *   hot      die Frist ist heute oder schon vorbei
 *   day      der Tag, um den es auf der Seite geht
 *   above    die Frist, die schon darüber beim Projekt steht: nicht noch einmal
 *   left     Vorschlag: der Tag, an dem sie offen blieb
 *   search   Suche und Projekt: sagt auch, wenn sie für den Tag ausgesucht ist
 *   list     Name der Liste, wenn er nicht aus der Überschrift hervorgeht
 */
export function rowInfo(task, { today = toISODate(), day = today, above = '', left = '', search = false, list = '', projectName = '' } = {}) {
  if (task.status === 'done') return [];
  // Eigene Frist oder die vom Projekt, beides sieht gleich aus: Zählen tut, bis wann
  const until = deadlineOf(task);
  // Ohne das Aussuchen gerechnet: Sonst stünde bei jedem Ausgesuchten noch einmal „Heute“
  const own = task.status === 'someday' ? '' : nextOnToday({ ...task, isFocus: false }, day);
  const planned = task.status !== 'someday' && task.isFocus && task.focusDate > day ? task.focusDate : '';
  const comes = [own, planned].filter(Boolean).sort()[0] || '';
  return [
    until && until !== above && { kind: 'due', text: untilText(until, today), hot: until <= today },
    left && !until && { kind: '', text: `Von ${dayWords(left, today)}` },
    search && isActiveFocusToday(task, day) && { kind: 'picked', text: `Für ${dayWords(day, today)} ausgesucht` },
    comes && comes !== until && !(task.hasRecurrence && comes === day) && { kind: 'day', text: onText(comes, today) },
    task.hasRecurrence && { kind: 'repeat', text: repeatText(task.rrule) },
    list && { kind: '', text: list },
    task.whenWhere?.trim() && { kind: '', text: task.whenWhere.trim() },
    projectName && { kind: '', text: projectName }
  ]
    .filter(Boolean)
    .slice(0, ROW_INFOS)
    .map((x) => ({ hot: false, ...x }));
}

/** 'Wöchentlich'. Eine eigene Regel aus Tasks.org bekommt keinen erfundenen Namen */
export const repeatText = (rrule) => RECURRENCE_OPTIONS.find((o) => o.value && o.value === rrule)?.label || 'Wiederholt sich';
