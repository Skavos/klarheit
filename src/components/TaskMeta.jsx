import React from 'react';
import { FolderKanban, CalendarDays, UserRound, CalendarClock, Hourglass } from 'lucide-react';
import { MetaRow, MetaItem, MetaChip } from './ui/Meta';
import { CONTEXT_TAGS } from '../utils/caldav';
import { formatDate, formatSince, taskAgeDays, toISODate } from '../utils/dates';

export const CONTEXT_LABEL = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));

/** Einheitliche, typisierte Metadaten einer Aufgabe (überall gleich). */
export default function TaskMeta({ task, variant = 'task', projectName = '', hideDue = false, className = '' }) {
  const today = toISODate();
  const isDone = task.status === 'done';
  const overdue = !isDone && task.dueDate && task.dueDate < today;

  if (variant === 'waiting') {
    const age = taskAgeDays(task, today);
    const waitingFor = (task.waitingFor || '').trim();
    return (
      <MetaRow className={className}>
        {projectName && <MetaItem icon={FolderKanban}>{projectName}</MetaItem>}
        {waitingFor && <MetaItem icon={UserRound}>{waitingFor}</MetaItem>}
        {task.startDate && task.startDate > today && (
          <MetaItem icon={CalendarClock}>Ab {formatDate(task.startDate)}</MetaItem>
        )}
        {task.dueDate && (
          <MetaItem icon={CalendarDays} tone={overdue ? 'accent' : 'default'}>
            Fällig {formatDate(task.dueDate)}
          </MetaItem>
        )}
        <MetaItem icon={Hourglass} tone={age > 14 ? 'warning' : 'muted'}>
          {formatSince(age)}
        </MetaItem>
      </MetaRow>
    );
  }

  return (
    <MetaRow className={className}>
      {projectName && <MetaItem icon={FolderKanban}>{projectName}</MetaItem>}
      {!hideDue && task.dueDate && (
        <MetaItem icon={CalendarDays} tone={overdue ? 'accent' : 'default'}>
          {formatDate(task.dueDate, { relative: true, weekday: true })}
        </MetaItem>
      )}
      {(task.contexts || []).map((c) => (
        <MetaChip key={c}>{CONTEXT_LABEL[c] || c}</MetaChip>
      ))}
    </MetaRow>
  );
}
