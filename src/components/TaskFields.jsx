import React from 'react';
import { Calendar, Folder, Inbox, MapPin, Repeat, Sun } from 'lucide-react';
import { Box, DateRow, SelectRow, SwitchRow, TextRow } from './ui/Rows';
import { RECURRENCE_OPTIONS } from '../utils/caldav';
import { dayLabel, toISODate } from '../utils/dates';
import { LIST_NAMES } from '../utils/today';

const LIST_OPTIONS = ['next', 'projects', 'waiting', 'someday'].map((value) => ({ value, label: LIST_NAMES[value] }));

/** Der Eingang aus Nextcloud gehört hier zur Liste */
const listOption = (status) => (status === 'inbox' ? 'next' : status);

/** Kein Muss: Wer sich Zeit und Ort vornimmt, macht es eher (docs/ENTSCHEIDUNGEN.md) */
export const WHEN_WHERE_HINT = 'z. B. nach dem Essen';

function recurrenceOptions(current = '') {
  const known = RECURRENCE_OPTIONS.some((o) => o.value === current);
  return known ? RECURRENCE_OPTIONS : [...RECURRENCE_OPTIONS, { value: current, label: 'Eigene Regel aus Tasks.org' }];
}

/**
 * Die Angaben einer Aufgabe, beim Anlegen und beim Bearbeiten dieselben in derselben Reihenfolge:
 * ausgesucht, Fertig bis (Frist), Machen am (fester Tag), dann Wann und wo, Projekt, Wiederholen, Liegt in.
 * `value` sind die Felder der Aufgabe, `on…` sagt, was geändert wurde. `children` steht am Ende der ersten Gruppe.
 */
export default function TaskFields({ value, done = false, picked, pickedLabel, projects, onPicked, onDue, onStart, onWhenWhere, onProject, onRepeat, onStatus, children }) {
  const { dueDate, startDate, whenWhere, projectId, rrule, status, goalDate } = value;
  const repeats = Boolean(value.hasRecurrence || rrule);
  const project = projects.some((p) => p.id === projectId) ? projectId : '';
  const isProject = status === 'projects';
  const today = toISODate();
  return (
    <>
      <Box className="mb-3.5">
        {!done && !isProject && <SwitchRow icon={Sun} label={pickedLabel} checked={picked} onChange={onPicked} />}
        <DateRow
          icon="flag"
          label="Fertig bis"
          value={dueDate}
          none="Keine Frist"
          clearable={!(repeats && !startDate)}
          empty={goalDate ? `${dayLabel(goalDate, today)}, vom Projekt` : 'Keine Frist'}
          onChange={onDue}
        />
        {!isProject && (
          <DateRow
            icon={Calendar}
            label="Machen am"
            value={startDate}
            none="Kein fester Tag"
            clearable={!(repeats && !dueDate)} // ohne Frist zählt die Wiederholung ab diesem Tag
            empty="Egal"
            hint={startDate && dueDate && startDate > dueDate ? 'Der Tag liegt nach der Frist.' : ''}
            onChange={onStart}
          />
        )}
        {children}
      </Box>

      <Box>
        {!isProject && (!done || whenWhere) && <TextRow icon={MapPin} label="Wann und wo" value={whenWhere} placeholder={WHEN_WHERE_HINT} onChange={onWhenWhere} />}
        {!isProject && projects.length > 0 && (
          <SelectRow icon={Folder} label="Projekt" value={project} options={[{ value: '', label: 'Keins' }, ...projects.map((p) => ({ value: p.id, label: p.title }))]} onChange={onProject} />
        )}
        {!isProject && <SelectRow icon={Repeat} label="Wiederholen" value={rrule || ''} options={recurrenceOptions(rrule || '')} onChange={onRepeat} />}
        {!done && (
          <SelectRow
            icon={Inbox}
            label="Liegt in"
            value={listOption(status)}
            options={LIST_OPTIONS}
            hint={status === 'someday' && (startDate || dueDate) ? 'Was in „Irgendwann“ liegt, kommt nicht von selbst auf „Heute“.' : ''}
            onChange={onStatus}
          />
        )}
      </Box>
    </>
  );
}
