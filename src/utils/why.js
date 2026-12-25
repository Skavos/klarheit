import { formatDate, dayInWords, addDays, isActiveFocusToday, isUpcomingFocus, openOnToday, toISODate, wasImportant } from './dates.js';

/*
 * Warum steht diese Aufgabe da, und wann kommt sie von selbst auf „Heute“?
 * Die Antwort kommt aus denselben Regeln, nach denen „Heute“ gefüllt wird (tests/why.test.js rechnet Tag für Tag nach).
 */

/** Grund, aus dem die Aufgabe an diesem Tag auf „Heute“ steht, oder null */
export function reasonOn(task, day) {
  if (task.status === 'done') return null;
  if (isActiveFocusToday(task, day)) return { kind: 'important', since: day };
  const since = openOnToday([task], day)[0]?.since;
  if (!since) return null;
  const kind = task.dueDate && task.dueDate <= day && task.dueDate === since ? 'due' : task.status !== 'projects' && task.startDate === since ? 'start' : 'was';
  return { kind, since };
}

/** Erster Tag ab heute, an dem sie auf „Heute“ steht, oder '' (nur an einem ihrer eigenen Tage kann sich das ändern) */
export function nextOnToday(task, today = toISODate()) {
  const days = [today, task.focusDate, task.startDate, task.dueDate].filter((d) => d && d >= today).sort();
  return days.find((d) => reasonOn(task, d)) || '';
}

const on = (date, today) => {
  const words = dayInWords(date, today);
  return /^(gestern|heute|morgen)$/.test(words) ? words : `am ${words}`;
};

/** Ein Satz für die angetippte Zeile */
export function whyHere(task, today = toISODate()) {
  if (task.status === 'done') return '';
  const now = reasonOn(task, today);
  if (now?.kind === 'important') return 'Für heute von dir ausgesucht.';
  if (now?.kind === 'due') return now.since === today ? 'Steht auf „Heute“, weil sie heute fällig ist.' : `Steht auf „Heute“, weil sie seit ${formatDate(now.since, { today })} fällig ist.`;
  if (now?.kind === 'start') return now.since === today ? 'Steht auf „Heute“, weil heute ihr Start ist.' : `Steht auf „Heute“ seit ihrem Start ${on(now.since, today).replace(/\.$/, '')}.`;
  if (now) return `Steht auf „Heute“, weil sie ${on(now.since, today)} wichtig war und noch offen ist.`;
  const next = nextOnToday(task, today);
  if (!next && task.status === 'someday') return 'Bleibt in „Irgendwann“, bis du sie herausholst.';
  if (!next) return 'Ohne eigenes Datum. Kommt nicht von selbst auf „Heute“.';
  const { kind } = reasonOn(task, next);
  return `Kommt ${on(next, today)} auf „Heute“${kind === 'due' ? ', dann ist sie fällig' : ''}.`;
}

const SOON = 7;

/**
 * Das eine Wort rechts in der Zeile. Dieselben Wörter wie in der Aufgabe: Start, fällig, wichtig.
 * `onToday`: Auf „Heute“ ist ein vergangener Start keine Neuigkeit, der Satz beim Antippen nennt ihn.
 */
export function rowNote(task, { today = toISODate(), forDay = '', onToday = false, list = '', projectName = '' } = {}) {
  if (task.status === 'done') return { text: '' };
  const day = forDay || today;
  // heute, morgen, Fr., 22. Dez.
  const short = (date) => {
    // Auf der Seite für morgen wären „heute“ und „morgen“ zweideutig: dort steht der Wochentag.
    if (day !== today && date >= today && date < addDays(today, SOON)) return formatDate(date, { weekday: true, today }).split(',')[0];
    if (date > addDays(today, 1) && date < addDays(today, SOON)) return formatDate(date, { weekday: true, today }).split(',')[0];
    return formatDate(date, { relative: true, today }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());
  };
  const { startDate, dueDate, focusDate, goalDate } = task;
  if (startDate > day && !(dueDate && dueDate < startDate)) return { text: `Start ${short(startDate)}` };
  if (dueDate) return { text: `fällig ${short(dueDate)}`, strong: true };
  if (list) return { text: list };
  if ((isUpcomingFocus(task, today) || (!onToday && wasImportant(task, today))) && focusDate !== forDay) return { text: `wichtig ${short(focusDate)}` };
  if (startDate && (startDate === day || !onToday)) return { text: `Start ${short(startDate)}` };
  if (!onToday && goalDate) return { text: `Projekt ${short(goalDate)}` };
  return { text: projectName, name: true };
}
