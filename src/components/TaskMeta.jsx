import React from 'react';
import { MetaRow, MetaItem } from './ui/Meta';
import { CONTEXT_TAGS } from '../utils/caldav';
import { formatDate, formatSince, isUpcomingFocus, taskAgeDays, toISODate } from '../utils/dates';

const CONTEXT_LABEL = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));

/** Einheitliche Zusatzzeile einer Aufgabe. showContexts nur dort, wo danach ausgewählt wird. */
export default function TaskMeta({ task, variant = 'task', projectName = '', showContexts = false, showPlanned = false, forDay = '', className = '' }) {
  const today = toISODate();
  const isDone = task.status === 'done';
  const overdue = !isDone && task.dueDate && task.dueDate < today;
  const waiting = variant === 'waiting';

  let due = '';
  if (task.dueDate && task.dueDate !== forDay) {
    if (overdue) due = `fällig seit ${formatDate(task.dueDate, { relative: true, weekday: true })}`.replace('Gestern', 'gestern');
    else {
      const day = formatDate(task.dueDate, { relative: true, weekday: true });
      due = `fällig ${day === 'Heute' || day === 'Morgen' ? day.toLowerCase() : day}`;
    }
  }

  // Geerbt vom Projekt: anders benannt als eine eigene Frist
  if (!due && !isDone && task.goalDate && task.goalDate !== forDay)
    due = `Projektziel ${formatDate(task.goalDate, { relative: true, weekday: true })}`.replace(/(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());

  // Auf einen Tag gelegt und liegen geblieben: sagen, warum es noch dasteht
  if (showPlanned && !task.dueDate && task.startDate && task.startDate < today && !task.hasRecurrence)
    due = `geplant für ${formatDate(task.startDate, { relative: true, weekday: true })}`.replace('Gestern', 'gestern');

  return (
    <MetaRow className={className}>
      {waiting && (task.waitingFor || '').trim() && <MetaItem strong>{task.waitingFor.trim()}</MetaItem>}
      {!isDone && !waiting && (task.whenWhere || '').trim() && <MetaItem strong>{task.whenWhere.trim()}</MetaItem>}
      {isUpcomingFocus(task, today) && task.focusDate !== forDay && (
        <MetaItem strong>wichtig {formatDate(task.focusDate, { relative: true, weekday: true }).replace('Morgen', 'morgen')}</MetaItem>
      )}
      {due && <MetaItem>{due}</MetaItem>}
      {waiting && <MetaItem>{formatSince(taskAgeDays(task, today)).replace('Seit', 'seit')}</MetaItem>}
      {projectName && <MetaItem>{projectName}</MetaItem>}
      {showContexts && (task.contexts || []).map((c) => <MetaItem key={c}>{CONTEXT_LABEL[c] || c}</MetaItem>)}
    </MetaRow>
  );
}
