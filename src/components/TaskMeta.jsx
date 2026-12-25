import React from 'react';
import { MetaRow, MetaItem } from './ui/Meta';
import { addDays, formatDate, isActiveFocusToday, isUpcomingFocus, wasImportant, toISODate } from '../utils/dates';

export const LIST_NAMES = { inbox: 'Eingang', next: 'Zu tun', projects: 'Projekte', waiting: 'Warten', someday: 'Irgendwann' };

/**
 * Zusatz unter dem Titel, überall gleich: EINE Zeile. Erst die Tage (dunkel), dann „Wann und wo“, Liste,
 * Projekt und der Anfang der Beschreibung (grau). Ein Tag steht allein da („morgen“), eine Frist heißt immer „Frist“.
 */
export default function TaskMeta({ task, projectName = '', showList = false, forDay = '', className = '' }) {
  const today = toISODate();
  const soon = addDays(today, 7);
  // heute, morgen, Do., 24. Dez.; der Wochentag hilft nur in den nächsten sieben Tagen
  const inWords = (date) =>
    formatDate(date, { relative: true, weekday: date > today && date <= soon }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());

  const when = [];
  if (task.status !== 'done') {
    const { startDate, dueDate, focusDate } = task;
    const important = isUpcomingFocus(task, today) || wasImportant(task, today);
    if (important && focusDate !== forDay) when.push(`${/^\D*$/.test(inWords(focusDate)) ? '' : 'am '}${inWords(focusDate)} wichtig`);
    // Ein vergangener Start hilft nur, wenn sonst nichts erklärt, warum die Aufgabe dasteht
    const explained = Boolean(dueDate) || important || isActiveFocusToday(task, today);
    if (startDate && startDate !== forDay && !(important && startDate === focusDate) && (startDate > today || !explained)) when.push(startDate < today ? `seit ${inWords(startDate)}` : inWords(startDate));
    if (dueDate && dueDate !== forDay) when.push(`Frist ${dueDate < today ? 'war ' : ''}${inWords(dueDate)}`);
    else if (!dueDate && task.goalDate) when.push(`Frist ${task.goalDate < today ? 'war ' : ''}${inWords(task.goalDate)}`);
  }
  const list = showList && task.status !== 'next' ? LIST_NAMES[task.status === 'done' ? task.originList : task.status] : '';
  const text = (task.details || '').split('\n').map((l) => l.trim()).find(Boolean);

  return (
    <MetaRow className={className}>
      {when.map((w) => (
        <MetaItem key={w} strong>
          {w}
        </MetaItem>
      ))}
      {task.whenWhere?.trim() && task.status !== 'done' && <MetaItem>{task.whenWhere.trim()}</MetaItem>}
      {list && <MetaItem>{list}</MetaItem>}
      {projectName && <MetaItem>{projectName}</MetaItem>}
      {text && <MetaItem>{text}</MetaItem>}
    </MetaRow>
  );
}
