import { addDays, buildDays, byDate, dayParts, daysBetween, deadlineOf, formatDate, importantDay, isActiveFocusToday, isDeferred, isUpcomingFocus, parseISO, seriesLead, toISODate } from './dates.js';
import { seriesDayAfter } from './caldav.js';

/*
 * Was auf „Heute“ steht und was in der Liste liegt. Jeder Tag fängt frisch an:
 *   ausgesucht   gilt für genau diesen Tag, drei sind ein Richtwert
 *   von selbst   Frist an diesem Tag, fester Tag, oder ein Tag der Wiederholung. Auch das nur an diesem Tag.
 * Alles andere liegt in der Liste. Jede offene Aufgabe steht damit immer an genau einer Stelle (`groupOf`, Test).
 * Was an einem Tag offen blieb, steht am nächsten einmal oben in den Vorschlägen und danach nur noch in der Liste.
 */

/** Eingang und „Next Actions“ aus Nextcloud sind hier eine Liste. Umsortiert wird dabei nichts. */
export const LIST_NAMES = { inbox: 'Liste', next: 'Liste', projects: 'Projekte', waiting: 'Warten', someday: 'Irgendwann' };

/** 'In der Liste' · 'In „Warten“' */
export const inList = (status) => (LIST_NAMES[status] === LIST_NAMES.next ? 'In der Liste' : `In „${LIST_NAMES[status]}“`);

/** „Heute nicht“: { Tag: [ids] } aus den Einstellungen. Hängt nur für die Anzeige an der Aufgabe, gespeichert wird es dort nie. */
export function withSkips(tasks, skipped = {}) {
  const days = {};
  for (const [day, ids] of Object.entries(skipped || {})) for (const id of ids) (days[id] ||= []).push(day);
  return Object.keys(days).length === 0 ? tasks : tasks.map((t) => (days[t.id] ? { ...t, skipped: days[t.id] } : t));
}

const KEEP_SKIPS = 7;

export function addSkip(skipped, id, day, today = toISODate()) {
  const recent = Object.entries(skipped || {}).filter(([d]) => d >= addDays(today, -KEEP_SKIPS));
  const next = Object.fromEntries(recent);
  return { ...next, [day]: [...new Set([...(next[day] || []), id])] };
}

const dayBefore = (day) => addDays(day, -1);

/** Ist es ein Tag der Serie? Auch, wenn das letzte Mal noch offen ist: Montags heißt jeden Montag. */
function inSeries(task, day) {
  if (!task.hasRecurrence) return false;
  if (seriesDayAfter(task, dayBefore(day)) === day) return true;
  const lead = task.dueDate ? seriesLead(task) : 0;
  return Boolean(lead) && seriesDayAfter(task, dayBefore(addDays(day, lead))) === addDays(day, lead);
}

function standsOn(task, day) {
  if (task.status === 'done' || task.status === 'someday') return '';
  if (task.dueDate === day) return 'due';
  // Ein Projekt hat nur „Frist“; was darin zu tun ist, sind seine Aufgaben
  if (task.status === 'projects') return '';
  if (task.startDate === day) return task.hasRecurrence ? 'series' : 'start';
  return inSeries(task, day) ? 'series' : '';
}

/** Steht sie an diesem Tag von selbst auf „Heute“, und warum? 'due' | 'start' | 'series' | '' */
export function fixedOn(task, day) {
  return task.skipped?.includes(day) ? '' : standsOn(task, day);
}

export function onDay(task, day) {
  return isActiveFocusToday(task, day) || Boolean(fixedOn(task, day));
}

/** Was an diesem Tag auf der Seite steht: erst was muss, dann das Ausgesuchte, dann was für den Tag eingetragen ist */
export function pageTasks(tasks, day) {
  const rank = (t) => (t.dueDate === day ? 0 : isActiveFocusToday(t, day) ? 1 : fixedOn(t, day) === 'start' ? 2 : 3);
  return tasks.filter((t) => onDay(t, day)).sort((a, b) => rank(a) - rank(b) || byDate(a, b));
}

/** Der erste Tag ab `from`, an dem sie auf „Heute“ steht, sonst '' */
export function nextOnToday(task, from = toISODate()) {
  const days = [task.isFocus && task.focusDate, task.startDate, task.dueDate].filter((d) => d && d >= from);
  if (task.hasRecurrence) {
    const lead = task.dueDate ? seriesLead(task) || 0 : 0;
    for (const early of new Set([0, lead])) {
      let day = seriesDayAfter(task, dayBefore(addDays(from, early)));
      // Für diesen Tag weggelegt? Dann gilt das nächste Mal
      if (day && !onDay(task, addDays(day, -early))) day = seriesDayAfter(task, day);
      if (day) days.push(addDays(day, -early));
    }
  }
  return days.filter((d) => onDay(task, d)).sort()[0] || '';
}

/** Was bei „Wann“ steht: 'someday', ein Tag oder '' (kein Tag). Bei einer Serie ist es das nächste Mal. */
export function whenOf(task, today = toISODate()) {
  if (task.status === 'someday') return 'someday';
  const picked = importantDay(task, today);
  if (picked || !task.startDate) return picked;
  const away = task.skipped?.includes(task.startDate);
  // Mit Frist gilt der Tag einer Serie nur für dieses Mal
  const next = task.hasRecurrence && !task.dueDate && (away || task.startDate < today) ? nextOnToday(task, today) : '';
  return next || (away ? '' : task.startDate);
}

/**
 * Aufgaben eines kommenden Tages: [{ task, reason }], Ausgesuchtes zuerst. Eine Wiederholung steht nur beim
 * nächsten Mal da, sonst wäre jeder Tag voll davon. Gezählt ab `from`, dem Tag, den die erste Seite zeigt.
 */
export function tasksOnDay(tasks, date, from = toISODate()) {
  const rank = { important: 0, due: 1, start: 2, series: 3 };
  return tasks
    .map((task) => ({ task, reason: isActiveFocusToday(task, date) ? 'important' : fixedOn(task, date) }))
    .filter(({ task, reason }) => reason && (reason !== 'series' || task.startDate === date || nextOnToday(task, from) === date))
    .sort((a, b) => rank[a.reason] - rank[b.reason]);
}

/** Ist bis zu diesem Tag noch etwas mit Frist offen, auch Weggelegtes? Nur wenn nicht, darf die Seite „nichts fällig“ sagen. */
export function anyDue(tasks, day) {
  return tasks.some((t) => t.status !== 'done' && t.dueDate && t.dueDate <= day);
}

/** Offene Fristen, die nicht an diesem Tag auf der Seite stehen, die früheste zuerst. Auch Überfälliges und Weggelegtes. */
function otherDeadlines(tasks, day) {
  const goals = new Map(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.dueDate]));
  return tasks
    .filter((t) => t.dueDate && !['done', 'someday'].includes(t.status) && !onDay(t, day))
    // Hat das Projekt dieselbe Frist, genügt das Projekt
    .filter((t) => goals.get(t.projectId) !== t.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** Was bis zu diesem Tag fertig sein müsste und nicht schon auf der Seite steht: Verstrichenes und für den Tag Weggelegtes */
export function overdue(tasks, day = toISODate()) {
  return otherDeadlines(tasks, day).filter((t) => t.dueDate <= day);
}

export const CALENDAR_WEEKS = 4;

const fromMonday = (date) => (parseISO(date).getDay() + 6) % 7;

/** Der letzte Tag im Kalender oben */
export const calendarEnd = (day = toISODate()) => addDays(day, CALENDAR_WEEKS * 7 - 1 - fromMonday(day));

/**
 * Der Kalender oben: vier Wochen ab dem Montag dieser Woche. `day` ist der Tag, den die erste Seite zeigt, davor ist alles vorbei.
 * [{ date, text, label, past, due, entered, weekend }]. Zwei Zeichen: `due` Fahne = Frist, `entered` Punkt = etwas eingetragen.
 */
export function calendarDays(events, tasks, day = toISODate(), today = toISODate()) {
  return buildDays(events, addDays(day, -fromMonday(day)), CALENDAR_WEEKS * 7).map(({ date, events: dayEvents }) => {
    const past = date < day;
    const onIt = past ? [] : tasksOnDay(tasks, date, day);
    const due = onIt.some(({ task }) => task.dueDate === date);
    const entered = !past && (dayEvents.length > 0 || onIt.some(({ task }) => task.dueDate !== date));
    const number = Number(date.slice(8));
    return {
      date,
      text: number === 1 ? `1.${Number(date.slice(5, 7))}.` : String(number),
      label: [formatDate(date, { weekday: true, today }), due && 'Frist', entered && 'etwas eingetragen'].filter(Boolean).join(', '),
      past,
      due,
      entered,
      weekend: fromMonday(date) > 4
    };
  });
}

const AHEAD = 4;

/**
 * „Danach“: was am nächsten Tag ansteht, dann die nächsten Fristen, der Reihe nach. { rows: [{ key, date, event? , task?, reason? }], more }
 * Vier Zeilen. Fristen am nächsten Tag und die nächste danach fehlen nie. `more`: so viel steht am nächsten Tag noch.
 */
export function nextUp(events, tasks, day = toISODate()) {
  const next = addDays(day, 1);
  const rows = [];
  const there = (task) => rows.some((r) => r.task?.id === task.id);
  const open = otherDeadlines(tasks, day);
  for (const event of buildDays(events, next, 1)[0].events) rows.push({ key: event.id, date: next, event });
  for (const { task, reason } of tasksOnDay(tasks, next, day)) {
    if (!there(task)) rows.push({ key: task.id, date: next, task, reason: task.dueDate === next ? 'due' : reason, must: Boolean(task.dueDate) });
  }
  const later = open.filter((t) => t.dueDate > next && !there(t));
  // Was ohnehin wiederkommt, ist keine Frist, an die man denken muss, außer es gibt sonst keine
  const once = later.filter((t) => !t.hasRecurrence);
  const shown = once.length > 0 || tasks.some((t) => t.dueDate === next && there(t)) ? once : later.slice(0, 1);
  shown.forEach((task, i) => rows.push({ key: task.id, date: task.dueDate, task, reason: 'due', must: i === 0 }));
  let free = Math.max(0, AHEAD - rows.filter((r) => r.must).length);
  const kept = rows.filter((r) => r.must || free-- > 0);
  return { rows: kept.map(({ must, ...r }) => r), more: rows.filter((r) => r.date === next && !kept.includes(r)).length };
}

/**
 * Der Kalender als Reihe: jeder Tag ab `day`, an dem etwas ist, und was erst danach kommt.
 * { days: [{ date, rows: [{ key, date, event?, task?, reason? }] }], later: [{ key, date, task, reason }] }
 * Dieselben Regeln wie die Zeichen darüber: Wo eine Fahne oder ein Punkt steht, steht hier auch eine Zeile, sonst nicht.
 */
export function agenda(events, tasks, day = toISODate()) {
  const end = calendarEnd(day);
  const days = buildDays(events, day, daysBetween(day, end) + 1)
    .map(({ date, events: dayEvents }) => ({
      date,
      rows: [
        ...dayEvents.map((event) => ({ key: `${event.id}-${date}`, date, event })),
        // Fristen zuerst, wie auf „Heute“
        ...tasksOnDay(tasks, date, day)
          .map(({ task, reason }) => ({ key: `${task.id}-${date}`, date, task, reason: task.dueDate === date ? 'due' : reason }))
          .sort((a, b) => (b.reason === 'due') - (a.reason === 'due'))
      ]
    }))
    .filter(({ rows }) => rows.length > 0);
  const later = tasks
    .map((task) => ({ key: task.id, date: nextOnToday(task, day), task }))
    .filter(({ date }) => date > end)
    .map((r) => ({ ...r, reason: r.task.dueDate === r.date ? 'due' : 'start' }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return { days, later };
}

/** Kommende Tage in Worten: [{ date, day: 'Mi 16', events: '8:30 Seminar, 10:00 Übung', tasks: 'Miete überweisen' }] */
export function daysInWords(events, tasks, fromIso, count = 3, today = toISODate()) {
  return buildDays(events, fromIso, count).map(({ date, events: dayEvents }) => {
    const { day, weekday } = dayParts(date);
    return {
      date,
      day: `${weekday.slice(0, 2)} ${day}`,
      events: dayEvents
        .map((ev) => (ev.allDay || !ev.startTime ? ev.title : `${ev.startTime.replace(/^0/, '')}\u00a0${ev.title}`))
        .join(', '),
      tasks: tasksOnDay(tasks, date, today)
        .map(({ task }) => task.title)
        .join(', ')
    };
  });
}

/**
 * Gruppen der Liste und der Aufgaben eines Projekts. Jede Aufgabe steht in genau einer.
 *   Geplant: hat einen kommenden Tag. Sie steht im Kalender und nicht in der Liste.
 */
export const LIST_GROUPS = [
  { id: 'today', label: 'Heute' },
  { id: 'due', label: 'Mit Frist' },
  { id: 'free', label: 'Ohne Frist' },
  { id: 'comes', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'someday', label: 'Irgendwann' }
];

export function groupOf(task, today = toISODate()) {
  if (onDay(task, today)) return 'today';
  if (task.status === 'someday' || task.status === 'waiting') return task.status;
  // Eine Wiederholung kommt an ihrem Tag. Ist sie vom letzten Mal noch offen, liegt sie sichtbar in der Liste.
  const missed = (task.dueDate || task.startDate || today) < today;
  if (task.hasRecurrence && !missed && nextOnToday(task, today)) return 'comes';
  if (deadlineOf(task)) return 'due';
  return isDeferred(task, today) || isUpcomingFocus(task, today) ? 'comes' : 'free';
}

/** Am selben Tag Aufgeschriebenes nach der Uhrzeit aus Nextcloud. Was dort noch nicht angekommen ist, ist das Neueste. */
const createdStamp = (task) => (task.rawIcs ? /^CREATED[^:\r\n]*:(\S+)/m.exec(task.rawIcs)?.[1] || '' : '9');
const newestFirst = (a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') || createdStamp(b).localeCompare(createdStamp(a));

export function groupTasks(tasks, today = toISODate()) {
  const order = {
    today: (a, b) => isActiveFocusToday(b, today) - isActiveFocusToday(a, today) || byDate(a, b),
    due: (a, b) => deadlineOf(a).localeCompare(deadlineOf(b)),
    free: newestFirst,
    comes: (a, b) => nextOnToday(a, today).localeCompare(nextOnToday(b, today)),
    waiting: byDate,
    someday: byDate
  };
  return LIST_GROUPS.map((g) => ({ ...g, tasks: tasks.filter((t) => groupOf(t, today) === g.id).sort(order[g.id]) })).filter((g) => g.tasks.length > 0);
}

/**
 * Die Liste, wie sie dasteht: { due, free, comes, waiting, someday }. In `due` und `free` ist jede Zeile entweder
 * { task } oder { project, steps, next }: Was zu einem Projekt gehört, steht zusammen, das Datum nur einmal.
 * Ein Projekt steht dort, wo seine früheste Frist hingehört, auch wenn die nur eine seiner Aufgaben hat.
 *   next   das Nächste, wenn von einem Projekt gerade nichts in der Liste liegt, sonst null
 */
export function listByProject(tasks, day = toISODate()) {
  const open = tasks.filter((t) => t.status !== 'done' && t.status !== 'projects');
  const groups = Object.fromEntries(groupTasks(open, day).map((g) => [g.id, g.tasks]));
  const steps = new Map(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, []]));
  const rows = (id) =>
    (groups[id] || []).flatMap((task) => {
      if (!steps.has(task.projectId)) return [{ task, date: deadlineOf(task) }];
      steps.get(task.projectId).push(task);
      return [];
    });
  const due = rows('due');
  const free = rows('free');
  const projects = tasks.filter((t) => steps.has(t.id)).sort(newestFirst);
  for (const project of projects) {
    const own = steps.get(project.id);
    const date = [project.dueDate, ...own.map((t) => t.dueDate)].filter(Boolean).sort()[0] || '';
    const next = own.length > 0 ? null : groupTasks(open.filter((t) => t.projectId === project.id), day)[0]?.tasks[0] || null;
    (date ? due : free).push({ project, steps: own, next, date });
  }
  due.sort((a, b) => a.date.localeCompare(b.date));
  return { due, free, comes: groups.comes || [], waiting: groups.waiting || [], someday: groups.someday || [] };
}

/** Der letzte Tag in [since, day), an dem sie auf „Heute“ stand und offen blieb, sonst '' */
export function leftFrom(task, day, since = dayBefore(day)) {
  const first = [since, addDays(day, -KEEP_SKIPS)].sort().pop();
  for (let d = dayBefore(day); d >= first; d = dayBefore(d)) {
    // Weggelegtes hat dort gestanden; ausgesucht war es, wenn es den Tag noch trägt
    if (task.skipped?.includes(d) || (task.isFocus && task.focusDate === d) || standsOn(task, d)) return d;
  }
  return '';
}

const NEAR = 7;
export const SUGGESTED = 5;
/** So viel sucht man sich für einen Tag aus. Ein Richtwert: Danach geht das Aussuchen von selbst zu, mehr geht trotzdem. */
export const MAX_PICKED = 3;

/**
 * Vorschläge zum Aussuchen für einen Tag: [{ task, left }], das Naheliegende zuerst. `since`: der Tag, an dem die App
 * zuletzt offen war.
 *   1. was seitdem offen blieb (drei, der Rest nach den Fristen)
 *   2. was bis in einer Woche eine Frist hat oder in der letzten hatte
 *   3. was seitdem neu dazukam
 *   4. alles Übrige, jeden Tag fünf andere: So kommt jede einmal dran, und keine steht jeden Morgen da
 * Was an diesem Tag ohnehin von selbst dasteht oder an einem anderen Tag kommt, fehlt hier.
 */
export function suggestions(tasks, day = toISODate(), since = dayBefore(day)) {
  const near = (d) => Boolean(d && d >= addDays(day, -NEAR) && d <= addDays(day, NEAR));
  const groups = { left: [], near: [], fresh: [], rest: [] };
  for (const task of tasks) {
    if (!['inbox', 'next', 'waiting'].includes(task.status) || onDay(task, day) || task.skipped?.includes(day)) continue;
    if (isUpcomingFocus(task, day)) continue;
    // Eine Wiederholung kommt von selbst wieder; vorgeschlagen wird nur eine, die noch offen ist
    const soon = (near(task.dueDate) && (!task.hasRecurrence || task.dueDate < day)) || (task.goalDate >= day && near(task.goalDate));
    const left = leftFrom(task, day, since);
    if (!left && isDeferred(task, day)) continue; // kommt an ihrem festen Tag von selbst
    if (left) groups.left.push({ task, left });
    else if (soon) groups.near.push({ task, left });
    else if (task.status === 'waiting' || task.hasRecurrence) continue;
    else groups[task.createdAt >= since ? 'fresh' : 'rest'].push({ task, left });
  }
  groups.left.sort((a, b) => b.left.localeCompare(a.left) || byDate(a.task, b.task));
  groups.near.sort((a, b) => byDate(a.task, b.task));
  groups.fresh.sort((a, b) => newestFirst(a.task, b.task));
  groups.rest.sort((a, b) => (a.task.createdAt || '').localeCompare(b.task.createdAt || '') || a.task.id.localeCompare(b.task.id));
  const { rest } = groups;
  const turn = rest.length > 0 ? (daysBetween('2026-01-01', day) * SUGGESTED) % rest.length : 0;
  return [...groups.left.slice(0, 3), ...groups.near, ...groups.left.slice(3), ...groups.fresh, ...rest.slice(turn), ...rest.slice(0, turn)];
}

/**
 * Was beim Aussuchen hinter den Vorschlägen kommt: hat schon einen späteren Tag, das Nächste zuerst.
 * [{ task, comes }], `comes` ist dieser Tag. Ohne sie sah es aus, als fehlten Aufgaben.
 */
export function plannedLater(tasks, day = toISODate(), since = dayBefore(day)) {
  const suggested = new Set(suggestions(tasks, day, since).map(({ task }) => task.id));
  return tasks
    .filter((t) => ['inbox', 'next'].includes(t.status) && !suggested.has(t.id) && !onDay(t, day) && !t.skipped?.includes(day))
    .map((task) => ({ task, comes: nextOnToday(task, day) }))
    .filter((x) => x.comes)
    .sort((a, b) => a.comes.localeCompare(b.comes));
}

/** Tage ohne Änderung */
export function restingDays(task, today = toISODate()) {
  return Math.max(0, daysBetween((task.updatedAt || task.createdAt || today).slice(0, 10), today));
}

/** So lange ohne Änderung, dann fragt „Aufräumen“ nach. „Behalten“ zählt als Antwort und gibt wieder so lange Ruhe. */
export const RESTING = { inbox: 14, next: 14, projects: 14, waiting: 7, someday: 30 };

/**
 * „Aufräumen“: nur, was eine Entscheidung braucht, das Älteste zuerst. Was heute oder später von selbst
 * auf „Heute“ kommt, ist entschieden.
 *   lying     die Frist ist vorbei, oder in der Liste ohne Frist hat sich lange nichts getan
 *   projects  [{ project, open, rest }] ohne offene Aufgabe, Frist vorbei, oder lange nichts passiert
 */
export function tidyGroups(tasks, today = toISODate()) {
  const rests = (t) => restingDays(t, today) >= RESTING[t.status];
  const byRest = (a, b) => restingDays(b, today) - restingDays(a, today);
  const decided = (t) => Boolean(nextOnToday(t, today));
  const late = (t) => Boolean(t.dueDate && t.dueDate < today);
  const undecided = tasks.filter((t) => ['inbox', 'next', 'waiting'].includes(t.status) && !decided(t));
  // „Irgendwann“ steht nie auf „Heute“: Kommt dort eine Frist näher, fragt das Aufräumen, ob es so bleibt
  const dueSoon = (t) => Boolean(t.dueDate && t.dueDate <= addDays(today, RESTING.someday) && restingDays(t, today) > 0);
  return {
    lying: undecided
      .filter((t) => late(t) || (t.status !== 'waiting' && !t.dueDate && rests(t)))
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
