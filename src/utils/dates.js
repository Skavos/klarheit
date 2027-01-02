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
  // Ohne Jahr ist der nächste gemeint, der kommt. Bei Vergangenem genügt das nur kurz
  const showYear = dt.getFullYear() !== Number(today.slice(0, 4)) && (diff > 330 || diff < -60);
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

const near = (isoDate, today) => Math.abs(daysBetween(today, isoDate)) < 7;
/** '29. Januar', weit weg mit Jahr */
const longDate = (isoDate, today) => {
  const dt = parseISO(isoDate);
  const diff = daysBetween(today, isoDate);
  const year = dt.getFullYear() !== Number(today.slice(0, 4)) && (diff > 330 || diff < -60) ? ` ${dt.getFullYear()}` : '';
  return `${dt.getDate()}. ${MONTHS_LONG[dt.getMonth()]}${year}`;
};

/** Ganz ausgeschrieben: 'Freitag, 29. Januar' */
export const fullDay = (isoDate, today = toISODate()) => `${WEEKDAYS_LONG[parseISO(isoDate).getDay()]}, ${longDate(isoDate, today)}`;

/** Mitten im Satz: 'heute', 'morgen', 'gestern', 'Mittwoch', '29. Januar' */
export function dayWords(isoDate, today = toISODate()) {
  const diff = daysBetween(today, isoDate);
  if (diff === 0) return 'heute';
  if (diff === 1) return 'morgen';
  if (diff === -1) return 'gestern';
  return near(isoDate, today) ? WEEKDAYS_LONG[parseISO(isoDate).getDay()] : longDate(isoDate, today);
}

/** Als Wert in einer Zeile: 'Heute', 'Mittwoch', '29. Januar' */
export function dayLabel(isoDate, today = toISODate()) {
  const words = dayWords(isoDate, today);
  return words[0].toUpperCase() + words.slice(1);
}

/** Überschrift einer Tagesseite: { title: 'Heute', line: 'Montag, 11. Januar' } oder { title: 'Mittwoch', line: '13. Januar' } */
export function dayHeading(isoDate, today = toISODate()) {
  const diff = daysBetween(today, isoDate);
  if (diff === 0 || diff === 1) return { title: diff === 0 ? 'Heute' : 'Morgen', line: formatHeaderDate(parseISO(isoDate)) };
  return { title: WEEKDAYS_LONG[parseISO(isoDate).getDay()], line: longDate(isoDate, today) };
}

/** Schmale Spalte links: 'Heute', 'Di', '29.1.' */
export function dayShort(isoDate, today = toISODate()) {
  if (isoDate === today) return 'Heute';
  const dt = parseISO(isoDate);
  return near(isoDate, today) ? WEEKDAYS_LONG[dt.getDay()].slice(0, 2) : `${dt.getDate()}.${dt.getMonth() + 1}.`;
}

/** Tag für den Kopfstreifen: { day: 15, weekday: 'Dienstag', month: 'Dezember', week: 51 } (KW nach ISO 8601) */
export function dayParts(isoDate) {
  const dt = parseISO(isoDate);
  const thursday = addDays(isoDate, 3 - ((dt.getDay() + 6) % 7));
  const week = Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
  return { day: dt.getDate(), weekday: WEEKDAYS_LONG[dt.getDay()], month: MONTHS_LONG[dt.getMonth()], week };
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
 * Aufgaben eines Projekts ohne eigene Frist zeigen die des Projekts als `goalDate`.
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

/** Bis wann: die eigene Frist, sonst die des Projekts */
export function deadlineOf(task) {
  return task.dueDate || task.goalDate || '';
}

/** Nach Datum: erst Fristen, dann feste Tage, alles andere ans Ende */
export function byDate(a, b) {
  const begins = (t) => (t.isFocus && t.focusDate) || t.startDate;
  const key = (t) => deadlineOf(t) || (begins(t) ? `9998${begins(t)}` : '9999');
  return key(a).localeCompare(key(b));
}

/*
 * Eine Aufgabe hat höchstens zwei Tage und eine Markierung. Alle drei sind freiwillig.
 *   Heute       (isFocus + focusDate) für einen Tag ausgesucht. Ändert nie einen der beiden Tage.
 *   Fester Tag  (startDate)  nur, wenn sie an genau diesem Tag dran ist.
 *   Frist       (dueDate)    bis wann sie wirklich fertig sein muss. Ändert sich nur, wenn man sie selbst ändert.
 * Was davon wann auf „Heute“ steht, steht in today.js.
 */

/** Ihr fester Tag kommt erst noch. Ein Projekt hat nur „Frist“ */
export function isDeferred(task, today = toISODate()) {
  return Boolean(task.startDate && task.startDate > today && task.status !== 'done' && task.status !== 'projects');
}

export function isActiveFocusToday(task, today = toISODate()) {
  if (!task.isFocus || task.status === 'done') return false;
  return !task.focusDate || task.focusDate === today;
}

/** Für einen kommenden Tag ausgesucht („Tag abschließen“, „Woche planen“) */
export function isUpcomingFocus(task, today = toISODate()) {
  return Boolean(task.isFocus && task.status !== 'done' && task.focusDate && task.focusDate > today);
}

/** War für einen früheren Tag ausgesucht und ist noch offen */
export function wasImportant(task, today = toISODate()) {
  return Boolean(task.isFocus && task.status !== 'done' && task.focusDate && task.focusDate < today);
}

/** „am 28. Dez.“ in Rückmeldungen: 'morgen' · 'Mo., 28. Dez.' */
export function dayInWords(date, today = toISODate()) {
  return formatDate(date, { relative: true, weekday: true, today }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());
}

/** „Fester Tag“ in der Aufgabe: so ist sie ab jetzt gemeint, bei einer Serie jedes Mal. */
export function startPatch(task, date, today = toISODate()) {
  const important = isActiveFocusToday(task, today) || isUpcomingFocus(task, today);
  return {
    startDate: date,
    // Die Serie zählt ab dem neuen Tag; mit Frist ändert sich nur, wie lange vorher sie auftaucht
    ...(task.hasRecurrence ? { series: task.dueDate ? withoutLead(task) : '' } : {}),
    // War sie schon ausgesucht, gilt das ab jetzt für den neuen Tag: Sonst stünde sie an beiden
    ...(important && date && (date > today || isUpcomingFocus(task, today)) ? { isFocus: true, focusDate: date > today ? date : today } : {})
  };
}

/**
 * „Anderer Tag“: nur der feste Tag ändert sich, bei einer Serie nur dieses eine Mal. Die Frist bleibt, auch wenn sie
 * vorbei ist. An dem Tag steht sie von selbst auf „Heute“, darum ist sie nicht länger ausgesucht.
 */
export function movePatch(task, date) {
  return {
    startDate: date,
    ...(task.hasRecurrence ? { series: task.dueDate ? seriesKeepingLead(task) : seriesAfterMove(task, date) } : {}),
    ...(task.isFocus ? { isFocus: false, focusDate: '' } : {})
  };
}

/** Was ausgesucht wird, ist nicht mehr „Irgendwann“ */
const wakes = (task) => (task.status === 'someday' ? { status: 'next' } : {});

/** Für heute ausgesucht. Frist und fester Tag bleiben: Bleibt sie offen, kommt sie an ihrem festen Tag trotzdem. */
export function importantPatch(task, today = toISODate()) {
  return { ...wakes(task), isFocus: true, focusDate: today };
}

export function importantText(task, today = toISODate(), day = today) {
  return `Für ${dayInWords(day, today)} ausgesucht${task.status === 'someday' ? ', nicht mehr in „Irgendwann“' : ''}`;
}

/** Für einen Tag ausgesucht: für morgen oder mit „Woche planen“ */
export function planPatch(task, date, today = toISODate()) {
  if (date <= today) return importantPatch(task, today);
  return { ...wakes(task), isFocus: true, focusDate: date };
}

/** Für welchen Tag eine Aufgabe ausgesucht ist: heute, ein kommender oder keiner */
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
 * Vorschlag, welche Aufgabe an welchem Tag: { id: Tag }. Was für diese Tage schon ausgesucht ist, behält seinen Tag.
 * Sonst der leerste ab dem festen Tag und bis zur Frist: erst zählen Aufgaben, dann Termine (`booked`: Tag → Minuten).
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
  // Die früheste Frist zuerst: sonst belegt anderes den letzten Tag vor der Frist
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

/** Nach „Irgendwann“: Beide Tage bleiben stehen, nur ausgesucht ist sie nicht mehr. */
export function parkPatch() {
  return { status: 'someday', isFocus: false, focusDate: '' };
}

/*
 * „Wann“ ist eine Frage mit einer Antwort: heute, ein anderer Tag, irgendwann oder kein Tag. Gespeichert bleibt es, wie
 * Nextcloud und Tasks.org es kennen: heute = ausgesucht, ein anderer Tag = fester Tag, irgendwann = die Liste dort.
 */

/** „Wann“ geändert. `day` ist der Tag, den die erste Seite zeigt. Heute ausgesucht lässt einen späteren festen Tag stehen: Bleibt sie offen, kommt sie dann trotzdem. */
export function whenPatch(task, value, { today = toISODate(), day = today } = {}) {
  if (value === 'someday') return parkPatch();
  if (!value) return { ...wakes(task), ...startPatch(task, '', today), isFocus: false, focusDate: '' };
  // Eine Serie zählt ab dem neuen Tag, auch wenn er heute ist. Für heute weggelegt und doch wieder heute: nur dieses Mal
  if ((!task.hasRecurrence || task.skipped?.includes(value)) && (value === today || value === day)) return planPatch(task, value, today);
  return { ...wakes(task), ...startPatch(task, value, today) };
}

/** Aus einer Aufgabe wird ein Projekt: Was es dort nicht gibt, bliebe sonst unsichtbar bestehen (und belegte z. B. einen Platz auf „Heute“). */
export function projectPatch() {
  return { status: 'projects', isFocus: false, focusDate: '', startDate: '', projectId: '', hasRecurrence: false, rrule: '', series: '' };
}

export function projectText(task) {
  const lost = [task.startDate && 'Tag', task.hasRecurrence && 'Wiederholung'].filter(Boolean);
  return `Ist jetzt ein Projekt${lost.length > 0 ? `, ohne ${lost.join(' und ')}` : ''}`;
}

/** Wie viel vom Ausgesuchten heute schon erledigt ist */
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
 * Tagesabschluss → was sich mit einer neuen Fassung geändert hat → Sicherung.
 */
export function pickPrompt({ evening, dayClosed, hasTasks, news, backupDue }) {
  if (evening && !dayClosed && hasTasks) return 'close';
  if (news) return 'news';
  if (backupDue) return 'backup';
  return null;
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
// So weit werden Termine geladen: bis zum letzten Tag im Kalender, auch wenn die Seite sonntags schon morgen zeigt
export const DAYS_AHEAD = 28;

export function buildDays(events, fromIso, count) {
  const days = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(fromIso, i);
    const dayEvents = events.filter((e) => e.date === date).sort(sortEvents);
    days.push({ date, events: dayEvents, bookedMinutes: calcBookedMinutes(dayEvents) });
  }
  return days;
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

/** Neuer fester Tag in der Aufgabe selbst: gemerkter Vorlauf gilt nicht mehr, der eigentliche Serientag schon. */
function withoutLead(task) {
  const [origin, shownThen, kept] = (task.series || '').split('/');
  return kept === undefined ? task.series || '' : origin === shownThen ? '' : `${origin}/${shownThen}`;
}

/** „Anderer Tag“ bei einer Serie ohne Frist: der ursprüngliche Tag bleibt gemerkt. */
function seriesAfterMove(task, newDate) {
  return task.startDate ? `${seriesAnchor(task, task.startDate)}/${newDate}` : '';
}
