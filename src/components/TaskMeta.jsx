import React from 'react';
import { MetaRow, MetaItem } from './ui/Meta';
import { CONTEXT_TAGS } from '../utils/caldav';
import { addDays, formatDate, formatSince, isActiveFocusToday, plannedDay, taskAgeDays, toISODate } from '../utils/dates';

const CONTEXT_LABEL = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));

/**
 * Zusatz unter dem Titel, überall gleich: EINE Zeile, erst das Wann (dunkel), dann ein Stichwort dazu (grau).
 * Gezeigt wird nur, was hier beim Entscheiden hilft; alles Übrige steht einen Tipp weiter in der Aufgabe.
 */
export default function TaskMeta({ task, variant = 'task', projectName = '', showContexts = false, showPlanned = false, plannedGroup = false, forDay = '', className = '' }) {
  const today = toISODate();
  const isDone = task.status === 'done';
  const waiting = variant === 'waiting';
  const soon = addDays(today, 7);

  // heute, morgen, Do., 24. Dez.; der Wochentag hilft nur in den nächsten sieben Tagen
  const inWords = (date) =>
    formatDate(date, { relative: true, weekday: date > today && date <= soon }).replace(/^(Gestern|Heute|Morgen)$/, (d) => d.toLowerCase());

  const when = [];
  if (!isDone) {
    const asks = task.status === 'waiting'; // bei Wartendem heißt der geplante Tag: dann nachfragen
    const planned = plannedDay(task, today);
    // Für heute schon entschieden: Eine ferne Frist hilft dann nicht mehr
    const decided = isActiveFocusToday(task, today) || Boolean(forDay && task.isFocus && task.focusDate === forDay);
    const matters = (date) => date && date !== forDay && (!decided || date <= soon);

    if (planned && planned !== forDay) when.push(plannedGroup ? inWords(planned).replace(/^morgen$/, 'Morgen') : `${asks ? 'nachfragen' : 'geplant für'} ${inWords(planned)}`);
    if (asks && isActiveFocusToday(task, today)) when.push(waiting ? 'nachfragen heute' : 'nachfragen');
    if (matters(task.dueDate)) {
      // Neben einem geplanten Tag zählt die Frist nur, wenn sie vorher abläuft
      if (!planned || task.dueDate < planned) when.push(`fällig ${task.dueDate < today ? 'seit ' : ''}${inWords(task.dueDate)}`);
    } else if (!planned && matters(task.goalDate)) when.push(`Ziel ${inWords(task.goalDate)}`);
    // Auf heute oder früher gelegt: sagen, warum es dasteht
    if (showPlanned && !task.dueDate && task.startDate && (task.startDate === today || (task.startDate < today && !task.hasRecurrence)))
      when.push(`geplant für ${inWords(task.startDate)}`);
    // Sonst verschwände Geplantes nach einer Woche ohne ein Wort von „Heute“
    if (!showPlanned && task.status === 'next' && task.startDate && task.startDate < today && !task.dueDate && !task.hasRecurrence && !decided)
      when.push(`war geplant für ${inWords(task.startDate)}`);
  }

  const whenWhere = !isDone && !waiting ? (task.whenWhere || '').trim() : '';
  const contexts = showContexts ? (task.contexts || []).map((c) => CONTEXT_LABEL[c] || c).join(', ') : '';

  return (
    <MetaRow className={className}>
      {waiting && (task.waitingFor || '').trim() && <MetaItem strong>{task.waitingFor.trim()}</MetaItem>}
      {when.map((w) => (
        <MetaItem key={w} strong>
          {w}
        </MetaItem>
      ))}
      {waiting && <MetaItem>{formatSince(taskAgeDays(task, today)).replace('Seit', 'seit')}</MetaItem>}
      {contexts && <MetaItem>{contexts}</MetaItem>}
      {(whenWhere || projectName) && <MetaItem>{whenWhere || projectName}</MetaItem>}
    </MetaRow>
  );
}
