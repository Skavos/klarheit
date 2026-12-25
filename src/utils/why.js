import { formatDate, dayInWords, addDays, byDate, isActiveFocusToday, isDeferred, isUpcomingFocus, openOnToday, toISODate } from './dates.js';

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

/** Ein Satz für die angetippte Zeile. */
export function whyHere(task, today = toISODate()) {
  if (task.status === 'done') return '';
  const now = reasonOn(task, today);
  const stays = 'Bleibt hier, bis du sie abhakst oder verschiebst.';
  if (now?.kind === 'important') return 'Für heute ausgesucht.';
  if (now?.kind === 'due') return now.since === today ? 'Heute ist die Frist.' : `Die Frist war ${on(now.since, today).replace(/\.$/, '')}. ${stays}`;
  if (now?.kind === 'start') return now.since === today ? 'Für heute geplant.' : `War für ${dayInWords(now.since, today)} geplant. ${stays}`;
  if (now) return `War ${on(now.since, today)} wichtig. ${stays}`;
  const next = nextOnToday(task, today);
  if (!next && task.status === 'someday') return 'Bleibt in „Irgendwann“, bis du sie herausholst.';
  if (!next) return 'Hat keinen Tag. Kommt nicht von selbst auf „Heute“.';
  if (reasonOn(task, next).kind === 'due') return `Hat keinen Tag. Kommt ${on(next, today)} auf „Heute“, dann ist die Frist.`;
  return `Kommt ${on(next, today)} von selbst auf „Heute“.`;
}

/**
 * Gruppen einer Liste, in dieser Reihenfolge. Jede Aufgabe steht in genau einer, und nur der Tag entscheidet:
 *   Heute     steht auf der Seite „Heute“
 *   Ohne Tag  hat noch keinen Tag, die nächste Frist zuerst
 *   Geplant   kommt an ihrem Tag von selbst
 */
export const LIST_GROUPS = [
  { id: 'today', label: 'Heute' },
  { id: 'undated', label: 'Ohne Tag' },
  { id: 'planned', label: 'Geplant' }
];

export function groupOf(task, today = toISODate()) {
  if (task.status === 'someday') return 'undated';
  if (reasonOn(task, today)) return 'today';
  return isDeferred(task, today) || isUpcomingFocus(task, today) ? 'planned' : 'undated';
}

export function groupTasks(tasks, today = toISODate()) {
  const order = {
    // wie auf „Heute“: erst das Wichtige, dann das Älteste
    today: (a, b) => isActiveFocusToday(b, today) - isActiveFocusToday(a, today) || (isActiveFocusToday(a, today) ? byDate(a, b) : reasonOn(a, today).since.localeCompare(reasonOn(b, today).since)),
    undated: byDate,
    planned: (a, b) => nextOnToday(a, today).localeCompare(nextOnToday(b, today)) || byDate(a, b)
  };
  return LIST_GROUPS.map((g) => ({ ...g, tasks: tasks.filter((t) => groupOf(t, today) === g.id).sort(order[g.id]) })).filter((g) => g.tasks.length > 0);
}

const SOON = 7;

/**
 * Das eine Wort rechts in der Zeile: der Tag („Mi.“) oder die Frist („Frist Fr.“).
 * `onToday`: Die Aufgabe steht unter „Heute“, dann muss der Tag nicht noch einmal dastehen.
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
  if (startDate > day && !(dueDate && dueDate < startDate)) return { text: short(startDate) };
  if (dueDate) return { text: `Frist ${dueDate < today ? 'war ' : ''}${short(dueDate)}`, strong: true };
  if (list) return { text: list };
  if (isUpcomingFocus(task, today) && focusDate !== forDay) return { text: `${short(focusDate)} wichtig` };
  if (!onToday && reasonOn(task, today)) return { text: 'heute' };
  if (!onToday && goalDate) return { text: `Frist ${goalDate < today ? 'war ' : ''}${short(goalDate)}` };
  return { text: projectName, name: true };
}
