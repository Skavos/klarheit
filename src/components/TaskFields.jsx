import React from 'react';
import { Calendar, Folder, Hourglass, MapPin, Repeat } from 'lucide-react';
import { Box, DateRow, SelectRow, SwitchRow, TextRow } from './ui/Rows';
import { RECURRENCE_OPTIONS } from '../utils/caldav';
import { dayLabel, toISODate } from '../utils/dates';
import { LIST_NAMES, whenOf } from '../utils/today';

function recurrenceOptions(current = '') {
  const known = RECURRENCE_OPTIONS.some((o) => o.value === current);
  return known ? RECURRENCE_OPTIONS : [...RECURRENCE_OPTIONS, { value: current, label: 'Eigene Regel aus Tasks.org' }];
}

/**
 * Die Angaben einer Aufgabe, beim Anlegen und beim Bearbeiten dieselben in derselben Reihenfolge:
 * Wann (wann ich sie mache), Frist (bis wann sie fertig sein muss), dann Projekt, Wiederholen, Ort, Warten.
 * `value` sind die Felder der Aufgabe, `on…` sagt, was geändert wurde. `children` steht am Ende der ersten Gruppe.
 * „Ort“ heißt in Nextcloud weiter „Wann und wo“, dort steht es in der Beschreibung.
 */
export default function TaskFields({ value, done = false, projects, onWhen, onDue, onProject, onRepeat, onPlace, onWaiting, children }) {
  const { dueDate, startDate, whenWhere, projectId, rrule, status, goalDate } = value;
  const repeats = Boolean(value.hasRecurrence || rrule);
  const project = projects.some((p) => p.id === projectId) ? projectId : '';
  const isProject = status === 'projects';
  const today = toISODate();
  const when = whenOf(value, today);
  const someday = when === 'someday';
  return (
    <>
      <Box className="mb-3.5">
        {!isProject && (
          <DateRow
            icon={Calendar}
            label="Wann"
            gone
            someday={someday}
            value={someday ? '' : when}
            none="Kein Tag"
            clearable={!(repeats && !dueDate)} // ohne Frist zählt die Wiederholung ab diesem Tag
            empty="Kein Tag"
            hint={startDate && dueDate && !someday && startDate > dueDate ? 'Der Tag liegt nach der Frist.' : ''}
            onChange={onWhen}
          />
        )}
        <DateRow
          icon="flag"
          label="Frist"
          gone={!done}
          value={dueDate}
          none="Keine Frist"
          clearable={!(repeats && !startDate)}
          empty={goalDate ? `${dayLabel(goalDate, today)}, vom Projekt` : 'Keine'}
          hint={someday && dueDate ? 'In „Irgendwann“ erinnert nichts an die Frist.' : ''}
          onChange={onDue}
        />
        {children}
      </Box>

      {!isProject && (
        <Box>
          {projects.length > 0 && (
            <SelectRow icon={Folder} label="Projekt" value={project} options={[{ value: '', label: 'Keins' }, ...projects.map((p) => ({ value: p.id, label: p.title }))]} onChange={onProject} />
          )}
          <SelectRow icon={Repeat} label="Wiederholen" value={rrule || ''} options={recurrenceOptions(rrule || '')} onChange={onRepeat} />
          {(!done || whenWhere) && <TextRow icon={MapPin} label="Ort" value={whenWhere} placeholder="Egal" onChange={onPlace} />}
          {!done && <SwitchRow icon={Hourglass} label={LIST_NAMES.waiting} checked={status === 'waiting'} onChange={onWaiting} />}
        </Box>
      )}
    </>
  );
}
