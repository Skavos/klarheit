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

/** Tagesvorschlag je Aufgabe: schon Geplantes bleibt, dann Fälligkeit, sonst der leerste Tag der Woche */
export function suggestDays(picked, tasks, weekDates, today = toISODate()) {
  const load = Object.fromEntries(weekDates.map((d) => [d, 0]));
  const important = (t) => (isActiveFocusToday(t, today) ? today : isUpcomingFocus(t, today) ? t.focusDate : '');
  for (const t of tasks) if (important(t) in load) load[important(t)] += 1;
  const result = {};
  for (const t of picked) {
    const earliest = t.startDate || '';
    let day = weekDates.includes(important(t)) ? important(t) : '';
    if (!day) {
      const free = weekDates.filter((d) => d >= earliest && (!t.dueDate || d <= t.dueDate));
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
 * liegen gebliebene Auswahl → Rückkehr nach Pause → Tagesabschluss → Woche planen.
 * Abends geht der Tagesabschluss vor, weil er auch die liegen gebliebene Auswahl abfragt.
 */
export function pickPrompt({ evening, dayClosed, hasTasks, staleCount, overdueCount, welcomeBack, weekPlanDue }) {
  if (evening && !dayClosed && hasTasks) return 'close';
  if (staleCount > 0) return 'stale';
  if (welcomeBack && overdueCount >= 2) return 'welcome';
  if (weekPlanDue) return 'week';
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

/** Zeitstatus eines Termins relativ zu „jetzt“: 'past' | 'now' | 'future' */
export function eventTimeState(ev, today = toISODate(), nowMinutes = minutesNow()) {
  if (ev.date < today) return 'past';
  if (ev.date > today) return 'future';
  if (ev.allDay) return 'now';
  const start = parseTimeMinutes(ev.startTime);
  const end = parseTimeMinutes(ev.endTime) ?? (start != null ? start + 60 : null);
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
    const start = parseTimeMinutes(ev.startTime);
    const end = parseTimeMinutes(ev.endTime);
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

/** Zeitfenster des Wochenstreifens: 7 bis 22 Uhr. Früheres und Späteres liegt am Rand. */
const GLANCE_START = 7 * 60;
const GLANCE_END = 22 * 60;
const GLANCE_MIN = 45; // kürzere Termine wären als Block nicht mehr zu sehen

/**
 * Wochenstreifen: je Tag die Termine als maßstäbliche Blöcke (Anteile 0 bis 1 des Zeitfensters)
 * und die Aufgaben mit Datum. `label` nennt dasselbe in Worten für Screenreader.
 */
export function weekGlance(events, tasks, fromIso, count = 7) {
  const span = GLANCE_END - GLANCE_START;
  return buildDays(events, fromIso, count).map(({ date, events: dayEvents }) => {
    const blocks = [];
    for (const ev of dayEvents) {
      const start = ev.allDay ? null : parseTimeMinutes(ev.startTime);
      if (start == null) continue;
      const end = parseTimeMinutes(ev.endTime);
      const length = Math.max(GLANCE_MIN, end != null && end > start ? end - start : 60);
      const top = Math.min(Math.max(start, GLANCE_START), GLANCE_END - GLANCE_MIN);
      const bottom = Math.min(Math.max(start + length, top + GLANCE_MIN), GLANCE_END);
      blocks.push({ id: ev.id, top: (top - GLANCE_START) / span, height: (bottom - top) / span });
    }
    const dayTasks = tasksOnDay(tasks, date);
    const { day, weekday, month } = dayParts(date);
    const counts = [
      dayEvents.length > 0 && (dayEvents.length === 1 ? '1 Termin' : `${dayEvents.length} Termine`),
      dayTasks.length > 0 && (dayTasks.length === 1 ? '1 Aufgabe' : `${dayTasks.length} Aufgaben`)
    ].filter(Boolean);
    return {
      date,
      day,
      weekday: weekday.slice(0, 2),
      allDay: dayEvents.some((ev) => ev.allDay),
      blocks,
      tasks: dayTasks.map(({ task, reason }) => ({ id: task.id, important: reason === 'important' })),
      label: `${weekday}, ${day}. ${month}: ${counts.join(', ') || 'frei'}`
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
