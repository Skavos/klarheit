import { addDays, buildDays, byDate, dayParts, daysBetween, deadlineOf, formatDate, isActiveFocusToday, isDeferred, isUpcomingFocus, parseISO, seriesLead, toISODate } from './dates.js';
import { seriesDayAfter } from './caldav.js';

/*
 * Was auf „Heute“ steht und was in der Liste liegt. Jeder Tag fängt frisch an:
 *   ausgesucht   höchstens drei, gelten für genau diesen Tag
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

/** Unter dem Ausgesuchten: Fristen zuerst */
export function fixedTasks(tasks, day) {
  const rank = { due: 0, start: 1, series: 2 };
  return tasks
    .map((task) => ({ task, reason: isActiveFocusToday(task, day) ? '' : fixedOn(task, day) }))
    .filter((x) => x.reason)
    .sort((a, b) => rank[a.reason] - rank[b.reason]);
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

/**
 * Aufgaben eines kommenden Tages: [{ task, reason }], Ausgesuchtes zuerst. Eine Wiederholung steht nur beim
 * nächsten Mal da, sonst wäre jeder Tag voll davon.
 */
export function tasksOnDay(tasks, date, today = toISODate()) {
  const rank = { important: 0, due: 1, start: 2, series: 3 };
  return tasks
    .map((task) => ({ task, reason: isActiveFocusToday(task, date) ? 'important' : fixedOn(task, date) }))
    .filter(({ task, reason }) => reason && (reason !== 'series' || task.startDate === date || nextOnToday(task, today) === date))
    .sort((a, b) => rank[a.reason] - rank[b.reason]);
}

/** Ist bis zu diesem Tag noch etwas mit Frist offen, auch Weggelegtes? Nur wenn nicht, darf die Seite „nichts fällig“ sagen. */
export function anyDue(tasks, day) {
  return tasks.some((t) => t.status !== 'done' && t.dueDate && t.dueDate <= day);
}

/** Was an einem kommenden Tag gezeichnet wird: 'due' volles Kästchen, 'fixed' leeres, '' nichts. Eine Frist geht vor. */
const markOf = (onIt, date) => (onIt.some(({ task }) => task.dueDate === date) ? 'due' : onIt.length > 0 ? 'fixed' : '');

/** Offene Fristen, die nicht an diesem Tag auf der Seite stehen, die früheste zuerst. Auch Überfälliges und Weggelegtes. */
function otherDeadlines(tasks, day) {
  const goals = new Map(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.dueDate]));
  return tasks
    .filter((t) => t.dueDate && !['done', 'someday'].includes(t.status) && !onDay(t, day))
    // Hat das Projekt dieselbe Frist, genügt das Projekt
    .filter((t) => goals.get(t.projectId) !== t.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export const CALENDAR_WEEKS = 4;

/**
 * Der Kalender auf der ersten Seite: vier Wochen ab dem Montag dieser Woche.
 * [{ date, text, label, past, current, opens, mark, hasEvent }]. `day` ist der Tag, um den es auf der Seite geht: Was an ihm
 * dran ist, steht schon darüber. Gezeichnet werden nur Fristen von ihm.
 */
export function calendarDays(events, tasks, day = toISODate(), today = toISODate()) {
  const monday = addDays(day, -((parseISO(day).getDay() + 6) % 7));
  return buildDays(events, monday, CALENDAR_WEEKS * 7).map(({ date, events: dayEvents }) => {
    const past = date < day;
    const onIt = past ? [] : tasksOnDay(tasks, date, today);
    const mark = markOf(onIt, date);
    const hasEvent = !past && dayEvents.length > 0;
    const number = Number(date.slice(8));
    return {
      date,
      text: number === 1 ? `1.${Number(date.slice(5, 7))}.` : String(number),
      label: [formatDate(date, { weekday: true, today }), mark === 'due' && 'Frist', mark === 'fixed' && 'Fester Tag', hasEvent && 'Termin'].filter(Boolean).join(', '),
      past,
      current: date === day,
      opens: date > day,
      mark: date === day && mark !== 'due' ? '' : mark,
      hasEvent
    };
  });
}

const DEADLINES = 2;

/**
 * Unter dem Kalender in Worten, der Reihe nach: verstrichene Fristen, der nächste Tag, die nächsten Fristen.
 * Zwei Fristen, immer auch die nächste, und alle vom nächsten Tag. [{ key, date, when: 'Fr 19', text, mark, task? }]
 */
export function comingUp(events, tasks, day = toISODate(), { today = toISODate(), above = [] } = {}) {
  const next = addDays(day, 1);
  const when = (date) => {
    if (date < today) return `war ${formatDate(date, { today })}`;
    if (date === today && day === today) return 'heute';
    if (date >= addDays(today, 7)) return formatDate(date, { today });
    const { weekday, day: number } = dayParts(date);
    return `${weekday.slice(0, 2)} ${number}`;
  };
  // Was ab morgen von selbst wiederkommt, ist keine Frist, an die man denken muss, außer es ist gleich so weit
  // oder es gibt sonst nichts: „Keine weiteren Fristen“ soll stimmen
  const all = otherDeadlines(tasks, day).filter((t) => !above.includes(t.id));
  const once = all.filter((t) => !(t.hasRecurrence && t.dueDate > next));
  const open = once.length > 0 ? once : all.slice(0, 1);
  // Auch hinter viel Verstrichenem steht, was als Nächstes kommt
  const first = open.find((t) => t.dueDate > day);
  const deadlines = open.filter((t, i) => i < DEADLINES || t === first || t.dueDate === next).map((task) => ({ key: task.id, date: task.dueDate, when: when(task.dueDate), text: task.title, mark: 'due', task }));

  const onIt = tasksOnDay(tasks, next, today).filter(({ task }) => task.dueDate !== next);
  const inWords = daysInWords(events, onIt.map(({ task }) => task), next, 1, today)[0];
  const tomorrow = [
    inWords.events && { key: 'termine', date: next, when: when(next), text: inWords.events, mark: 'event' },
    inWords.tasks && { key: 'aufgaben', date: next, when: when(next), text: inWords.tasks, mark: 'fixed', ...(onIt.length === 1 ? { task: onIt[0].task } : {}) }
  ].filter(Boolean);
  return [...deadlines.filter((d) => d.date < next), ...tomorrow, ...deadlines.filter((d) => d.date >= next)];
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
 *   Kommt von selbst: hat einen kommenden Tag. Dort muss man nicht hineinschauen, sie erscheint an ihrem Tag.
 */
export const LIST_GROUPS = [
  { id: 'today', label: 'Heute' },
  { id: 'due', label: 'Mit Frist' },
  { id: 'free', label: 'Ohne Frist' },
  { id: 'comes', label: 'Kommt von selbst' },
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
/** So viel sucht man sich für einen Tag aus */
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
