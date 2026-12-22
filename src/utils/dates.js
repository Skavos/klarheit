/*
 * Datum & Zeit — Single Source of Truth.
 * Alle sichtbaren Datumsangaben der App laufen über formatDate / formatHeaderDate /
 * formatDateNumeric / formatSince / formatTimeRange. Deterministisch (kein ICU-Zufall).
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

function parseISO(isoDate) {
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

/** 'Seit heute' · 'Seit gestern' · 'Seit 5 Tagen' */
export function formatSince(days) {
  const n = Math.max(0, Number(days) || 0);
  if (n === 0) return 'Seit heute';
  if (n === 1) return 'Seit gestern';
  return `Seit ${n} Tagen`;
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
 * Schritte eines Projekts erben dessen Zieldatum als `goalDate`, solange sie keine eigene Frist haben.
 * Nur für die Anzeige, nie gespeichert: Verschiebt sich das Ziel, ziehen alle mit, und in Tasks.org
 * entstehen keine erfundenen Fristen. Serien laufen weiter, „Später“ ist bewusst ohne Termin.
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

/** Nach Frist sortieren, ohne Frist ans Ende */
export function byDeadline(a, b) {
  return (deadlineOf(a) || '9999').localeCompare(deadlineOf(b) || '9999');
}

export function isDeferred(task, today = toISODate()) {
  return Boolean(task.startDate && task.startDate > today && task.status !== 'done');
}

export function isStaleFocus(task, today = toISODate()) {
  if (!task.isFocus || task.status === 'done' || isDeferred(task, today)) return false;
  return Boolean(task.focusDate && task.focusDate < today);
}

export function isActiveFocusToday(task, today = toISODate()) {
  if (!task.isFocus || task.status === 'done' || isDeferred(task, today)) return false;
  return !task.focusDate || task.focusDate === today;
}

/** Für einen späteren Tag als wichtig vorgemerkt (Tagesabschluss → morgen, Wochenplan → gewählter Tag) */
export function isUpcomingFocus(task, today = toISODate()) {
  return Boolean(task.isFocus && task.status !== 'done' && task.focusDate && task.focusDate > today);
}

/** Für welchen kommenden Tag eine Aufgabe schon eingeplant ist: dafür ausgesucht oder darauf gelegt. Sonst ''. */
export function plannedDay(task, today = toISODate()) {
  if (isActiveFocusToday(task, today)) return '';
  if (isUpcomingFocus(task, today)) return task.focusDate;
  return isDeferred(task, today) ? task.startDate : '';
}

/**
 * Aufgaben eines kommenden Tages mit Grund: wichtig → fällig → taucht ab da auf.
 * Jede Aufgabe höchstens einmal.
 */
export function tasksOnDay(tasks, date) {
  const rank = { important: 0, due: 1, start: 2 };
  return tasks
    .filter((t) => t.status !== 'done')
    .map((task) => {
      if (task.isFocus && task.focusDate === date) return { task, reason: 'important' };
      if (task.dueDate === date) return { task, reason: 'due' };
      if (task.startDate === date) return { task, reason: 'start' };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => rank[a.reason] - rank[b.reason]);
}

const PLANNED_DAYS = 7;

/** Auf einen Tag gelegt („Morgen“, „Datum“, Serie ohne Frist) und seitdem offen. Einzelnes steht nach einer Woche nur noch in „Zu tun“, dort mit „war geplant für …“ (TaskMeta). */
function isPlannedOpen(task, today) {
  if (task.status !== 'next' || !task.startDate || task.startDate > today) return false;
  return Boolean(task.hasRecurrence) || task.startDate > addDays(today, -PLANNED_DAYS);
}

/**
 * „Steht auch an“: [{ task, since }], Ältestes zuerst. Fällig bis heute oder auf heute gelegt;
 * ohne das Wichtige, das hat seinen eigenen Abschnitt.
 */
export function openOnToday(tasks, today = toISODate()) {
  return tasks
    .filter(
      (t) =>
        t.status !== 'done' &&
        !isDeferred(t, today) &&
        !isActiveFocusToday(t, today) &&
        !isUpcomingFocus(t, today) &&
        !isStaleFocus(t, today)
    )
    .map((task) => {
      if (task.dueDate && task.dueDate <= today) return { task, since: task.dueDate };
      return isPlannedOpen(task, today) ? { task, since: task.startDate } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.since.localeCompare(b.since));
}

/**
 * Verschieben ändert nur, wann man es macht („Geplant für“). „Fällig am“ ist eine echte Frist und bleibt,
 * auch wenn sie vorbei ist: Sie ändert sich nur, wenn man sie in der Aufgabe selbst ändert.
 */
export function movePatch(task, date, today = toISODate()) {
  const deferCount = (task.deferCount || 0) + 1;
  // Schon ausgesucht: bleibt am neuen Tag wichtig
  if (isActiveFocusToday(task, today) || isUpcomingFocus(task, today)) return { ...planPatch(task, date, today, true), deferCount };
  // Eine Serie rückt nur dieses eine Mal
  const series = !task.hasRecurrence ? {} : { series: task.dueDate ? seriesKeepingLead(task) : seriesAfterMove(task, date) };
  return { startDate: date, ...series, deferCount };
}

/** „am 28. Dez.“ in Rückmeldungen: 'morgen' · 'Mo., 28. Dez.' */
export function dayInWords(date, today = toISODate()) {
  return formatDate(date, { relative: true, weekday: true, today }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());
}

/** Was beim Verschieben passiert ist, samt Frist, die bleibt */
export function movedText(task, date, today = toISODate()) {
  return `Geplant für ${dayInWords(date, today)}${task.dueDate ? `, fällig bleibt ${formatDate(task.dueDate, { today })}` : ''}`;
}

/** Nach „Später“: ohne geplanten Tag. Eine künftige Frist bleibt; eine abgelaufene würde die Aufgabe auf „Heute“ festhalten. */
export function parkPatch(task, today = toISODate()) {
  const dropsDue = Boolean(task.dueDate && task.dueDate <= today);
  return {
    status: 'someday',
    isFocus: false,
    focusDate: '',
    deferCount: 0,
    ...(task.hasRecurrence ? {} : { startDate: '' }),
    ...(dropsDue ? { dueDate: '' } : {})
  };
}

/** Sagt dazu, wenn dabei eine Frist wegfällt */
export function parkText(task, today = toISODate()) {
  return `In „Später“${task.dueDate && task.dueDate <= today ? `, Frist ${formatDate(task.dueDate, { today })} entfernt` : ''}`;
}

/** Frist vorbei und für keinen kommenden Tag eingeplant */
export function isOverdue(task, today = toISODate()) {
  return Boolean(task.status !== 'done' && task.dueDate && task.dueDate < today && !plannedDay(task, today));
}

/** „Geplant für“: der eine Tag, der in der Aufgabe steht. Heute ausgesucht, für später eingeplant oder darauf gelegt. */
export function planValue(task, today = toISODate()) {
  return isActiveFocusToday(task, today) ? today : plannedDay(task, today) || task.startDate || '';
}

/**
 * „Geplant für“ setzen oder leeren. `important` = steht an dem Tag unter „Heute wichtig“ (sonst „Steht auch an“):
 * immer bei heute, und wenn die Aufgabe schon ausgesucht war. Wartendes taucht nur so an seinem Tag auf,
 * und eine Serie mit Frist behält so ihre Daten.
 */
export function planPatch(task, date, today = toISODate(), important) {
  const datesSeries = Boolean(task.hasRecurrence && !task.dueDate); // das Startdatum IST der Serientag
  // Serie mit Frist: Wie viele Tage vorher sie auftaucht, bleibt gemerkt und gilt ab dem nächsten Mal wieder
  const noStart = { startDate: '', ...(task.hasRecurrence && task.startDate ? { series: seriesKeepingLead(task) } : {}) };
  if (!date) return { isFocus: false, focusDate: '', ...(datesSeries ? {} : noStart) };
  const movedSeries = { startDate: date, series: seriesAfterMove(task, date) };

  const status = ['inbox', 'someday'].includes(task.status) ? { status: 'next' } : {};
  const chosen = isActiveFocusToday(task, today) || isUpcomingFocus(task, today);
  const asImportant =
    important ?? (date === today || task.status === 'waiting' || (!datesSeries && (chosen || Boolean(task.hasRecurrence))));
  if (asImportant) {
    // Es gilt immer nur ein Tag. Der einer Serie bleibt, außer er läge später und würde die Aufgabe verstecken
    const start = !datesSeries ? noStart : task.startDate > date ? movedSeries : {};
    return { ...status, isFocus: true, focusDate: date, ...start };
  }
  return { ...status, isFocus: false, focusDate: '', ...(datesSeries ? movedSeries : { startDate: date }) };
}

/** Wie viel Wichtiges heute schon erledigt ist */
export function importantDoneCount(tasks, doneIds = [], today = toISODate()) {
  const ids = new Set(doneIds);
  for (const t of tasks) if (t.status === 'done' && t.completedAt === today && t.focusDate === today) ids.add(t.id);
  return ids.size;
}

/** Tage, für die geplant wird: am Wochenende die kommende Woche, sonst der Rest der laufenden */
export function planWeekDays(today = toISODate()) {
  const dow = parseISO(today).getDay();
  if (dow === 0 || dow === 6) return Array.from({ length: 7 }, (_, i) => addDays(today, (dow === 6 ? 2 : 1) + i));
  return Array.from({ length: 8 - dow }, (_, i) => addDays(today, i));
}

/** Wochenplan anbieten: Sonntag bis Mittwoch, solange seit Samstag weder geplant noch weggetippt */
export function isWeekPlanDue({ plannedAt = '', snoozedAt = '' }, today = toISODate()) {
  const dow = parseISO(today).getDay();
  if (dow > 3) return false;
  const saturday = addDays(today, -dow - 1);
  return (plannedAt || '').slice(0, 10) < saturday && (snoozedAt || '') < saturday;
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

/** Tagesvorschlag je Aufgabe: schon Geplantes bleibt, dann Fälligkeit, sonst der leerste Tag der Woche */
export function suggestDays(picked, tasks, weekDates, today = toISODate()) {
  const load = Object.fromEntries(weekDates.map((d) => [d, 0]));
  const important = (t) => (isActiveFocusToday(t, today) ? today : isUpcomingFocus(t, today) ? t.focusDate : '');
  for (const t of tasks) if (important(t) in load) load[important(t)] += 1;
  const result = {};
  for (const t of picked) {
    const earliest = t.startDate || '';
    let day = weekDates.includes(important(t)) ? important(t) : '';
    // Verschoben heißt: für diesen Tag schon entschieden
    if (!day && isDeferred(t, today) && weekDates.includes(t.startDate)) {
      day = t.startDate;
      load[day] += 1;
    }
    if (!day) {
      const free = weekDates.filter((d) => d >= earliest && (!deadlineOf(t) || d <= deadlineOf(t)));
      const pool = free.length > 0 ? free : weekDates;
      day = pool.reduce((best, d) => (load[d] < load[best] ? d : best), pool[0]);
      load[day] += 1;
    }
    result[t.id] = day;
  }
  return result;
}

/**
 * Höchstens EIN Hinweis auf „Heute“, der wichtigste zuerst:
 * liegen gebliebene Auswahl → Rückkehr nach Pause → Tagesabschluss → Woche planen → Sicherung.
 * Abends geht der Tagesabschluss vor, weil er auch die liegen gebliebene Auswahl abfragt.
 */
export function pickPrompt({ evening, dayClosed, hasTasks, staleCount, overdueCount, welcomeBack, weekPlanDue, backupDue }) {
  if (evening && !dayClosed && hasTasks) return 'close';
  if (staleCount > 0) return 'stale';
  if (welcomeBack && overdueCount >= 2) return 'welcome';
  if (weekPlanDue) return 'week';
  if (backupDue) return 'backup';
  return null;
}

export function isStaleTask(task, today = toISODate()) {
  if (task.status !== 'next' || isDeferred(task, today)) return false;
  return taskAgeDays(task, today) >= 14;
}

export function taskAgeDays(task, today = toISODate()) {
  const ref = (task.updatedAt || task.createdAt || today).slice(0, 10);
  return Math.max(0, daysBetween(ref, today));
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

/** Beim Verschieben einer Serie: der ursprüngliche Tag bleibt gemerkt. */
function seriesAfterMove(task, newDate) {
  const shown = task.dueDate || task.startDate;
  return shown ? `${seriesAnchor(task, shown)}/${newDate}` : '';
}
