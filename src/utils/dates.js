/*
 * Datum & Zeit — Single Source of Truth.
 * Alle sichtbaren Datumsangaben der App laufen über formatDate / formatHeaderDate /
 * formatDateNumeric / formatTimeRange. Deterministisch (kein ICU-Zufall).
 */

const WEEKDAYS_SHORT = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
const WEEKDAYS_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function toISODate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISO(isoDate) {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(isoDate, days) {
  const dt = parseISO(isoDate);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const [ya, ma, da] = isoA.slice(0, 10).split('-').map(Number);
  const [yb, mb, db] = isoB.slice(0, 10).split('-').map(Number);
  const a = Date.UTC(ya, ma - 1, da);
  const b = Date.UTC(yb, mb - 1, db);
  return Math.floor((b - a) / 86400000);
}

/**
 * formatDate('2026-12-22')                       → '22. Dez.'
 * formatDate('2026-12-22', { weekday: true })    → 'Di., 22. Dez.'
 * formatDate('2026-12-21', { relative: true })   → 'Morgen'
 * Jahr (2-stellig) nur, wenn es vom aktuellen abweicht und > 60 Tage entfernt ist: '31. Dez. 27'
 */
export function formatDate(isoDate, { weekday = false, relative = false, today = toISODate() } = {}) {
  if (!isoDate) return '';
  const clean = isoDate.slice(0, 10);
  const diff = daysBetween(today, clean);
  if (relative) {
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Morgen';
    if (diff === -1) return 'Gestern';
  }
  const dt = parseISO(clean);
  const showYear = dt.getFullYear() !== Number(today.slice(0, 4)) && Math.abs(diff) > 60;
  const base = `${dt.getDate()}. ${MONTHS_SHORT[dt.getMonth()]}`;
  const withYear = showYear ? `${base} ${String(dt.getFullYear()).slice(2)}` : base;
  return weekday ? `${WEEKDAYS_SHORT[dt.getDay()]}, ${withYear}` : withYear;
}

/** '22.12.2026' */
export function formatDateNumeric(isoDate) {
  if (!isoDate) return '';
  const dt = parseISO(isoDate);
  return `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}.${dt.getFullYear()}`;
}

/** 'Sonntag, 20. Dezember' */
export function formatHeaderDate(date = new Date()) {
  return `${WEEKDAYS_LONG[date.getDay()]}, ${date.getDate()}. ${MONTHS_LONG[date.getMonth()]}`;
}

/** Tag für den Kopfstreifen: { day: 15, weekday: 'Dienstag', month: 'Dezember', week: 51 } (KW nach ISO 8601) */
export function dayParts(isoDate) {
  const dt = parseISO(isoDate);
  const thursday = addDays(isoDate, 3 - ((dt.getDay() + 6) % 7));
  const week = Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
  return { day: dt.getDate(), weekday: WEEKDAYS_LONG[dt.getDay()], month: MONTHS_LONG[dt.getMonth()], week };
}

/** 'heute' · 'gestern' · 'vor 5 Tagen' */
export function formatDaysAgo(days) {
  if (days === null || days === undefined || Number.isNaN(days)) return '';
  if (days <= 0) return 'heute';
  if (days === 1) return 'gestern';
  return `vor ${days} Tagen`;
}

export function formatRelativeTime(isoTimestamp) {
  if (!isoTimestamp) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoTimestamp).getTime()) / 1000));
  if (diffSec < 45) return 'gerade eben';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `vor ${mins} Min.`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `vor ${hours} Std.`;
  const days = Math.floor(hours / 24);
  return `vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}`;
}

/** 'Ganztägig' · '09:00–10:30' · '09:00' */
export function formatTimeRange(ev) {
  if (!ev) return '';
  if (ev.allDay) return 'Ganztägig';
  if (ev.startTime && ev.endTime) return `${ev.startTime}–${ev.endTime}`;
  if (ev.openEnd && ev.startTime) return `ab ${ev.startTime}`;
  if (ev.continues && ev.endTime) return `bis ${ev.endTime}`;
  return ev.startTime || '';
}

export function formatDurationHours(minutes, { approx = false } = {}) {
  if (!minutes || minutes <= 0) return '';
  if (minutes < 60) return `${minutes} Min.`;
  const hours = minutes / 60;
  const rounded = approx ? Math.round(hours) : Math.round(hours * 2) / 2;
  return `${approx ? 'ca. ' : ''}${String(rounded).replace('.', ',')} Std.`;
}

/**
 * 1-Tap-Schnelldaten (überall identisch): Heute · Morgen · Montag.
 * Montag statt „+7 Tage“: ein Wochenstart ist ein natürlicher Neuanfang (Fresh-Start-Effekt).
 * Sonntags ist „Morgen“ schon Montag — dann bietet der dritte Chip „In einer Woche“ an.
 */
export function quickDates(today = toISODate()) {
  const daysToMonday = (8 - parseISO(today).getDay()) % 7 || 7;
  const third =
    daysToMonday === 1
      ? { id: 'nextweek', label: 'In einer Woche', value: addDays(today, 7) }
      : { id: 'monday', label: 'Montag', value: addDays(today, daysToMonday) };
  return [
    { id: 'today', label: 'Heute', value: today },
    { id: 'tomorrow', label: 'Morgen', value: addDays(today, 1) },
    third
  ];
}

/**
 * Aufgaben eines Projekts ohne eigenes „Fällig“ zeigen das des Projekts als `goalDate`.
 * Nur für die Anzeige, nie gespeichert: Verschiebt es sich, ziehen alle mit, und in Tasks.org
 * entstehen keine erfundenen Fristen. Serien laufen weiter, „Irgendwann“ ist bewusst ohne Termin.
 */
export function withGoalDates(tasks) {
  const goals = new Map(tasks.filter((t) => t.status === 'projects' && t.dueDate).map((p) => [p.id, p.dueDate]));
  if (goals.size === 0) return tasks;
  return tasks.map((t) => {
    const goalDate = !t.dueDate && !t.hasRecurrence && ['inbox', 'next', 'waiting'].includes(t.status) && goals.get(t.projectId);
    return goalDate ? { ...t, goalDate } : t;
  });
}

/** Bis wann: die eigene Frist, sonst das Ziel des Projekts */
export function deadlineOf(task) {
  return task.dueDate || task.goalDate || '';
}

/** Nach Datum: erst Fälliges, dann Begonnenes, Ungeplantes ans Ende */
export function byDate(a, b) {
  const begins = (t) => (t.isFocus && t.focusDate) || t.startDate;
  const key = (t) => deadlineOf(t) || (begins(t) ? `9998${begins(t)}` : '9999');
  return key(a).localeCompare(key(b));
}

/*
 * Eine Aufgabe hat zwei Tage und eine Markierung, mehr nicht:
 *   Start  (startDate)  ab dann steht sie auf „Heute“, bis sie erledigt ist oder du sie verschiebst.
 *   Fällig (dueDate)    echte Frist. Ändert sich nur, wenn man sie selbst ändert.
 *   Heute wichtig       (isFocus + focusDate) höchstens drei, gilt für einen Tag.
 * „Irgendwann“ (Someday/Maybe) steht nie auf „Heute“, auch nicht mit Datum: Dort schaut man nur manchmal hinein.
 * Wird etwas daraus wichtig, ist es wieder „Zu tun“.
 */

/** Startet erst noch. Ein Projekt hat nur „Fällig“ */
export function isDeferred(task, today = toISODate()) {
  return Boolean(task.startDate && task.startDate > today && task.status !== 'done' && task.status !== 'projects');
}

export function isActiveFocusToday(task, today = toISODate()) {
  if (!task.isFocus || task.status === 'done' || isDeferred(task, today)) return false;
  return !task.focusDate || task.focusDate === today;
}

/** Für einen kommenden Tag als wichtig vorgemerkt („Tag abschließen“, verschobenes Wichtiges) */
export function isUpcomingFocus(task, today = toISODate()) {
  return Boolean(task.isFocus && task.status !== 'done' && task.focusDate && task.focusDate > today);
}

/** War an einem früheren Tag wichtig und ist noch offen */
export function wasImportant(task, today = toISODate()) {
  return Boolean(task.isFocus && task.status !== 'done' && task.focusDate && task.focusDate < today && !isDeferred(task, today));
}

/**
 * Aufgaben eines kommenden Tages mit Grund: wichtig → fällig → startet.
 * Jede Aufgabe höchstens einmal.
 */
export function tasksOnDay(tasks, date) {
  const rank = { important: 0, due: 1, start: 2 };
  return tasks
    .filter((t) => t.status !== 'done' && t.status !== 'someday')
    .map((task) => {
      if (task.isFocus && task.focusDate === date) return { task, reason: 'important' };
      if (task.dueDate === date) return { task, reason: 'due' };
      if (task.startDate === date && task.status !== 'projects') return { task, reason: 'start' };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => rank[a.reason] - rank[b.reason]);
}

/**
 * „Steht auch an“: [{ task, since }], Ältestes zuerst. Alles Fällige, alles Begonnene und was an einem
 * früheren Tag wichtig war, aus jeder Liste außer „Irgendwann“. Nichts davon verschwindet von selbst; das Wichtige von heute
 * hat seinen eigenen Abschnitt.
 */
export function openOnToday(tasks, today = toISODate()) {
  return tasks
    .filter((t) => t.status !== 'done' && t.status !== 'someday' && !isDeferred(t, today) && !isActiveFocusToday(t, today))
    .map((task) => {
      const since = [
        task.dueDate && task.dueDate <= today && task.dueDate,
        // Ein Projekt hat nur „Fällig“; was darin zu tun ist, sind seine Aufgaben
        task.status !== 'projects' && task.startDate,
        wasImportant(task, today) && task.focusDate
      ]
        .filter(Boolean)
        .sort()[0];
      return since ? { task, since } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.since.localeCompare(b.since));
}

/** „am 28. Dez.“ in Rückmeldungen: 'morgen' · 'Mo., 28. Dez.' */
export function dayInWords(date, today = toISODate()) {
  return formatDate(date, { relative: true, weekday: true, today }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());
}

/** „Start“ in der Aufgabe: so ist sie ab jetzt gemeint, bei einer Serie jedes Mal. */
export function startPatch(task, date, today = toISODate()) {
  const important = isActiveFocusToday(task, today) || isUpcomingFocus(task, today);
  return {
    startDate: date,
    // Die Serie zählt ab dem neuen Start; mit Frist ändert sich nur, wie lange vorher sie auftaucht
    ...(task.hasRecurrence ? { series: task.dueDate ? withoutLead(task) : '' } : {}),
    // „Wichtig“ gilt für einen Tag und kann nicht vor dem Start liegen
    ...(important && date && (date > today || isUpcomingFocus(task, today)) ? { isFocus: true, focusDate: date > today ? date : today } : {})
  };
}

/**
 * „Verschieben“: nur der Start ändert sich, bei einer Serie nur dieses eine Mal. „Fällig“ bleibt,
 * auch wenn es vorbei ist. Was wichtig war, ist am neuen Tag wichtig.
 */
export function movePatch(task, date, today = toISODate()) {
  const important = isActiveFocusToday(task, today) || isUpcomingFocus(task, today) || wasImportant(task, today);
  return {
    startDate: date,
    ...(task.hasRecurrence ? { series: task.dueDate ? seriesKeepingLead(task) : seriesAfterMove(task, date) } : {}),
    ...(important ? { isFocus: true, focusDate: date } : {})
  };
}

/** Was beim Verschieben passiert ist, samt dem, was bleibt */
export function movedText(task, date, today = toISODate()) {
  return [
    `Start ${dayInWords(date, today)}`,
    movePatch(task, date, today).isFocus && 'dann wichtig',
    task.dueDate && `fällig bleibt ${formatDate(task.dueDate, { today })}`,
    task.hasRecurrence && 'nur dieses Mal'
  ]
    .filter(Boolean)
    .join(', ');
}

/** Was wichtig wird, ist nicht mehr „Irgendwann“ */
const wakes = (task) => (task.status === 'someday' ? { status: 'next' } : {});

/** „Heute wichtig“ an. Ein Start, der noch kommt, rückt auf heute; sonst bleiben beide Tage, wie sie sind. */
export function importantPatch(task, today = toISODate()) {
  return { ...(isDeferred(task, today) ? movePatch(task, today, today) : {}), ...wakes(task), isFocus: true, focusDate: today };
}

export function importantText(task, today = toISODate()) {
  return `Steht bei „Heute wichtig“${task.status === 'someday' ? ', jetzt in „Zu tun“' : ''}${isDeferred(task, today) ? ', Start ist jetzt heute' : ''}`;
}

/** Für morgen vormerken; ein früherer Start bleibt */
export function tomorrowPatch(task, today = toISODate()) {
  return planPatch(task, addDays(today, 1), today);
}

/**
 * An einem Tag wichtig: für morgen vorgemerkt oder mit „Woche planen“ eingeteilt. „Fällig“ bleibt immer,
 * „Start“ rückt nur dann auf diesen Tag, wenn die Aufgabe sonst erst danach begänne.
 */
export function planPatch(task, date, today = toISODate()) {
  if (date <= today) return importantPatch(task, today);
  return { ...(isDeferred(task, date) ? movePatch(task, date, today) : {}), ...wakes(task), isFocus: true, focusDate: date };
}

/** An welchem Tag eine Aufgabe wichtig ist: heute, ein kommender oder keiner */
export function importantDay(task, today = toISODate()) {
  if (isActiveFocusToday(task, today)) return today;
  return isUpcomingFocus(task, today) ? task.focusDate : '';
}

/** Tage, für die geplant wird: heute bis Sonntag, am Wochenende die ganze nächste Woche */
export function planWeekDays(from = toISODate()) {
  const dow = parseISO(from).getDay();
  if (dow === 0 || dow === 6) return Array.from({ length: 7 }, (_, i) => addDays(from, (dow === 6 ? 2 : 1) + i));
  return Array.from({ length: 8 - dow }, (_, i) => addDays(from, i));
}

/**
 * Vorschlag, welche Aufgabe an welchem Tag: { id: Tag }. Was in diesen Tagen schon wichtig ist, behält seinen Tag.
 * Sonst der leerste ab „Start“ und bis „Fällig“: erst zählen wichtige Aufgaben, dann Termine (`booked`: Tag → Minuten).
 * Kein Tag bekommt mehr als `max`, solange anderswo Platz ist.
 */
export function suggestDays(picked, weekDates, { today = toISODate(), booked = {}, max = 3 } = {}) {
  const load = Object.fromEntries(weekDates.map((d) => [d, 0]));
  const result = {};
  for (const t of picked) {
    const day = importantDay(t, today);
    if (!(day in load)) continue;
    result[t.id] = day;
    load[day] += 1;
  }
  // Was am frühesten fällig ist, zuerst: sonst belegt anderes den letzten Tag vor der Frist
  // Bei gleicher Frist zuerst die Aufgaben, für die weniger Tage infrage kommen.
  const open = picked
    .filter((t) => !result[t.id])
    .sort((a, b) =>
      (deadlineOf(a) || '9999').localeCompare(deadlineOf(b) || '9999') ||
      (b.startDate || '').localeCompare(a.startDate || '')
    );
  for (const t of open) {
    const free = (dates) => dates.filter((d) => load[d] < max);
    const fits = free(weekDates.filter((d) => d >= (t.startDate || '') && (!deadlineOf(t) || d <= deadlineOf(t))));
    // Ist die Frist vorbei, so früh wie möglich
    const late = deadlineOf(t) && deadlineOf(t) < weekDates[0];
    const pool = [fits, free(weekDates), weekDates].find((dates) => dates.length > 0);
    const day = late ? pool[0] : pool.reduce((best, d) => (load[d] - load[best] || (booked[d] || 0) - (booked[best] || 0)) < 0 ? d : best);
    result[t.id] = day;
    load[day] += 1;
  }
  return result;
}

/** Tage ohne Änderung */
export function restingDays(task, today = toISODate()) {
  return Math.max(0, daysBetween((task.updatedAt || task.createdAt || today).slice(0, 10), today));
}

/** So lange ohne Änderung, dann fragt „Aufräumen“ nach. „Behalten“ zählt als Antwort und gibt wieder so lange Ruhe. */
export const RESTING = { next: 14, projects: 14, waiting: 7, someday: 30 };

/**
 * „Aufräumen“: nur, was eine Entscheidung braucht, das Älteste zuerst. Was einen kommenden Tag hat, ist entschieden.
 *   lying     Fällig ist vorbei, oder in „Zu tun“ ohne Frist hat sich lange nichts getan
 *   projects  [{ project, open, rest }] ohne offene Aufgabe, Fällig vorbei, oder lange nichts passiert
 */
export function tidyGroups(tasks, today = toISODate()) {
  const rests = (t) => restingDays(t, today) >= RESTING[t.status];
  const byRest = (a, b) => restingDays(b, today) - restingDays(a, today);
  const decided = (t) => isDeferred(t, today) || Boolean(importantDay(t, today));
  const late = (t) => Boolean(t.dueDate && t.dueDate < today);
  const undecided = tasks.filter((t) => ['next', 'waiting'].includes(t.status) && !decided(t));
  // „Irgendwann“ steht nie auf „Heute“: Kommt dort eine Frist näher, fragt das Aufräumen, ob es so bleibt
  const dueSoon = (t) => Boolean(t.dueDate && t.dueDate <= addDays(today, RESTING.someday) && restingDays(t, today) > 0);
  return {
    inbox: tasks.filter((t) => t.status === 'inbox'),
    lying: undecided
      .filter((t) => late(t) || (t.status === 'next' && !t.dueDate && rests(t)))
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || byRest(a, b)),
    projects: tasks
      .filter((t) => t.status === 'projects')
      .map((project) => {
        const linked = tasks.filter((t) => t.projectId === project.id);
        return {
          project,
          open: linked.filter((t) => t.status !== 'done').length,
          rest: Math.min(...[project, ...linked].map((t) => restingDays(t, today)))
        };
      })
      .filter((p) => p.open === 0 || late(p.project) || p.rest >= RESTING.projects),
    waiting: undecided.filter((t) => t.status === 'waiting' && !late(t) && rests(t)).sort(byRest),
    someday: tasks.filter((t) => t.status === 'someday' && (rests(t) || dueSoon(t))).sort((a, b) => dueSoon(b) - dueSoon(a) || byRest(a, b))
  };
}

/** Nach „Irgendwann“: Start und Fällig bleiben stehen, nur „wichtig“ passt dort nicht mehr. */
export function parkPatch() {
  return { status: 'someday', isFocus: false, focusDate: '' };
}

/** Aus einer Aufgabe wird ein Projekt: Was es dort nicht gibt, bliebe sonst unsichtbar bestehen (und belegte z. B. einen Platz bei „Heute wichtig“). */
export function projectPatch() {
  return { status: 'projects', isFocus: false, focusDate: '', startDate: '', projectId: '', hasRecurrence: false, rrule: '', series: '' };
}

export function projectText(task) {
  const lost = [task.startDate && 'Start', task.hasRecurrence && 'Wiederholung'].filter(Boolean);
  return `Ist jetzt ein Projekt${lost.length > 0 ? `, ohne ${lost.join(' und ')}` : ''}`;
}

/** Wie viel Wichtiges heute schon erledigt ist */
export function importantDoneCount(tasks, doneIds = [], today = toISODate()) {
  const ids = new Set(doneIds);
  for (const t of tasks) if (t.status === 'done' && t.completedAt === today && t.focusDate === today) ids.add(t.id);
  return ids.size;
}

/**
 * Leise an die Sicherung erinnern: nach 30 Tagen, einmal weggetippt wieder 30 Tage Ruhe.
 * Mit Nextcloud nie, dort liegen alle Aufgaben schon ein zweites Mal.
 */
export function isBackupDue({ savedAt = '', snoozedAt = '', nextcloud = false, taskCount = 0 }, today = toISODate()) {
  if (nextcloud) return false;
  const before = addDays(today, -30);
  if (snoozedAt && snoozedAt > before) return false;
  return savedAt ? savedAt < before : taskCount >= 15;
}

/**
 * Höchstens EIN Hinweis auf „Heute“, der wichtigste zuerst:
 * Tagesabschluss → umgezogene Angaben → Rückkehr nach Pause → Sicherung.
 */
export function pickPrompt({ evening, dayClosed, hasTasks, moved, openCount, welcomeBack, backupDue }) {
  if (evening && !dayClosed && hasTasks) return 'close';
  if (moved) return 'moved';
  if (welcomeBack && openCount >= 2) return 'welcome';
  if (backupDue) return 'backup';
  return null;
}

/** Gruppen einer Liste, in dieser Reihenfolge. Jede Aufgabe steht in genau einer. */
export const LIST_GROUPS = [
  { id: 'today', label: 'Heute wichtig' },
  { id: 'dated', label: 'Mit Datum' },
  { id: 'undated', label: 'Ohne Datum' },
  { id: 'later', label: 'Startet später' }
];

export function groupOf(task, today = toISODate()) {
  if (isActiveFocusToday(task, today)) return 'today';
  if (isDeferred(task, today)) return 'later';
  // „am Do. wichtig“ ist auch ein Datum
  return deadlineOf(task) || task.startDate || (task.isFocus && task.focusDate) ? 'dated' : 'undated';
}

export function groupTasks(tasks, today = toISODate()) {
  const byStart = (a, b) => a.startDate.localeCompare(b.startDate);
  return LIST_GROUPS.map((g) => ({
    ...g,
    tasks: tasks.filter((t) => groupOf(t, today) === g.id).sort(g.id === 'later' ? byStart : byDate)
  })).filter((g) => g.tasks.length > 0);
}

export function parseTimeMinutes(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/** [Beginn, Ende] eines Tages in Minuten; Ende um 0:00 oder am nächsten Tag heißt hier: bis Mitternacht */
function dayMinutes(ev) {
  const start = parseTimeMinutes(ev.startTime) ?? (ev.continues ? 0 : null);
  const end = parseTimeMinutes(ev.endTime);
  return [start, ev.openEnd || (end === 0 && start > 0) ? 24 * 60 : end];
}

/** Zeitstatus eines Termins relativ zu „jetzt“: 'past' | 'now' | 'future' */
export function eventTimeState(ev, today = toISODate(), nowMinutes = minutesNow()) {
  if (ev.date < today) return 'past';
  if (ev.date > today) return 'future';
  if (ev.allDay) return 'now';
  const [start, ends] = dayMinutes(ev);
  const end = ends ?? (start != null ? start + 60 : null);
  if (start == null) return 'future';
  if (end != null && end <= nowMinutes) return 'past';
  if (start <= nowMinutes) return 'now';
  return 'future';
}

export function minutesNow(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}

export function calcBookedMinutes(eventsForDay) {
  const intervals = [];
  for (const ev of eventsForDay) {
    if (ev.allDay) continue;
    const [start, end] = dayMinutes(ev);
    if (start == null || end == null || end <= start) continue;
    intervals.push([start, end]);
  }
  if (intervals.length === 0) return 0;
  // Überlappende Intervalle zusammenführen (Doppelbuchungen nicht doppelt zählen)
  intervals.sort((a, b) => a[0] - b[0]);
  const merged = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const prev = merged[merged.length - 1];
    if (intervals[i][0] <= prev[1]) {
      prev[1] = Math.max(prev[1], intervals[i][1]);
    } else {
      merged.push(intervals[i]);
    }
  }
  return merged.reduce((sum, [s, e]) => sum + (e - s), 0);
}

/** Termine sortiert (ganztägig zuerst, dann nach Beginn) */
export function sortEvents(a, b) {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.allDay && !b.allDay) return -1;
  if (!a.allDay && b.allDay) return 1;
  return (a.startTime || '').localeCompare(b.startTime || '');
}

/** Lückenlose Tagesliste (inkl. freier Tage) für Tageskarten */
// So weit reichen die geladenen Termine vollständig (Nextcloud liefert 14 Tage, der letzte nur angefangen)
export const DAYS_AHEAD = 13;

export function buildDays(events, fromIso, count) {
  const days = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(fromIso, i);
    const dayEvents = events.filter((e) => e.date === date).sort(sortEvents);
    days.push({ date, events: dayEvents, bookedMinutes: calcBookedMinutes(dayEvents) });
  }
  return days;
}

/**
 * Kommende Tage in Worten: [{ date, day: 'Mi 16', events: '8:30 Seminar, 10:00 Übung', tasks: 'Miete überweisen' }]
 */
export function daysInWords(events, tasks, fromIso, count = 3) {
  return buildDays(events, fromIso, count).map(({ date, events: dayEvents }) => {
    const { day, weekday } = dayParts(date);
    return {
      date,
      day: `${weekday.slice(0, 2)} ${day}`,
      events: dayEvents
        .map((ev) => (ev.allDay || !ev.startTime ? ev.title : `${ev.startTime.replace(/^0/, '')}\u00a0${ev.title}`))
        .join(', '),
      tasks: tasksOnDay(tasks, date)
        .map(({ task }) => task.title)
        .join(', ')
    };
  });
}

export function toCalDavUtcStamp(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

/**
 * Eigentlicher Tag einer Serie. `series` = 'Serientag/Anzeigetag': einmal verschoben oder auf den Monatsletzten
 * gekürzt, läuft die Serie trotzdem am alten Tag weiter. Hat jemand das Datum anderswo geändert, gilt das neue.
 */
export function seriesAnchor(task, shown) {
  const [origin, shownThen] = (task.series || '').split('/');
  return origin && shownThen === shown ? origin : shown;
}

/**
 * Wie viele Tage vor der Frist eine Serie auftaucht. Wurde dieses eine Mal verschoben, steht der eigentliche
 * Vorlauf als dritter Teil in `series`. null = taucht erst zur Frist auf.
 */
export function seriesLead(task) {
  const [, shownThen, kept] = (task.series || '').split('/');
  if (kept !== undefined && shownThen === task.dueDate) return kept === '' ? null : Number(kept);
  if (!task.startDate || !task.dueDate || task.startDate > task.dueDate) return null;
  return daysBetween(task.startDate, task.dueDate);
}

/** Serie mit Frist: Der Tag wird verlegt, Frist und Vorlauf laufen danach weiter wie bisher. */
function seriesKeepingLead(task) {
  return `${seriesAnchor(task, task.dueDate)}/${task.dueDate}/${seriesLead(task) ?? ''}`;
}

/** Neuer Start in der Aufgabe selbst: gemerkter Vorlauf gilt nicht mehr, der eigentliche Serientag schon. */
function withoutLead(task) {
  const [origin, shownThen, kept] = (task.series || '').split('/');
  return kept === undefined ? task.series || '' : origin === shownThen ? '' : `${origin}/${shownThen}`;
}

/** Beim Verschieben einer Serie ohne Frist: der ursprüngliche Tag bleibt gemerkt. */
function seriesAfterMove(task, newDate) {
  return task.startDate ? `${seriesAnchor(task, task.startDate)}/${newDate}` : '';
}
