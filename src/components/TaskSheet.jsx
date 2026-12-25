import React from 'react';
import { Trash2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import TaskCheck from './ui/TaskCheck';
import { Rows, DateRow, SelectRow, SwitchRow, TextRow } from './ui/Rows';
import { useLiveText } from '../hooks/useLiveText';
import { RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate, formatDate, dayInWords, isActiveFocusToday, isUpcomingFocus, parkPatch, projectPatch, projectText, startPatch } from '../utils/dates';
import { LIST_NAMES } from '../utils/today';

export const LIST_OPTIONS = ['next', 'projects', 'waiting', 'someday'].map((value) => ({ value, label: LIST_NAMES[value] }));

/** Der Eingang aus Nextcloud gehört hier zur Liste */
export const listOption = (status) => (status === 'inbox' ? 'next' : status);

/** Kein Muss: Wer sich Zeit und Ort vornimmt, macht es eher (docs/ENTSCHEIDUNGEN.md) */
export const WHEN_WHERE_HINT = 'z. B. nach dem Essen';

/** Beschriftung des Schalters: sagt den Tag dazu, wenn es nicht um heute geht. */
export function pickedLabel(task, today = toISODate()) {
  return `Für ${isUpcomingFocus(task, today) ? dayInWords(task.focusDate, today) : 'heute'} ausgesucht`;
}

export function recurrenceOptions(current = '') {
  const known = RECURRENCE_OPTIONS.some((o) => o.value === current);
  return known ? RECURRENCE_OPTIONS : [...RECURRENCE_OPTIONS, { value: current, label: 'Eigene Regel aus Tasks.org' }];
}

/**
 * Eine Aufgabe: Titel, Beschreibung, für heute ausgesucht, Frist, fester Tag, Wann und wo, Liegt in, Projekt, Wiederholung.
 * Alles steht offen da und wird sofort gespeichert („Schließen“ schließt nur).
 */
export default function TaskSheet({ task, projects = [], onClose, onUpdate, onDelete, onMove, onToggleDone, onPick }) {
  const [title, setTitle, titleBefore] = useLiveText(task?.id, task?.title);
  const [details, setDetails] = useLiveText(task?.id, task?.details);
  const [whenWhere, setWhenWhere] = useLiveText(task?.id, task?.whenWhere);

  if (!task) return null;

  const today = toISODate();
  const save = (patch) => onUpdate(task.id, patch);
  const isDone = task.status === 'done';
  const important = isActiveFocusToday(task, today) || isUpcomingFocus(task, today);
  const serialStart = Boolean(task.hasRecurrence && !task.dueDate); // der feste Tag IST der Serientag

  return (
    <Sheet
      open
      onClose={onClose}
      title="Aufgabe"
      footer={
        <div className="flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(task);
            }}
            className="btn btn-danger -ml-4"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            Löschen
          </button>
          <button type="button" onClick={onClose} className="btn btn-primary min-w-[96px]">
            Schließen
          </button>
        </div>
      }
    >
      <Field label="Titel">
        {(id) => (
          <div className="flex items-stretch">
            <TaskCheck done={isDone} onToggle={() => onToggleDone(task)} label={isDone ? undefined : 'Erledigt'} className="!w-9" />
            <AutoTextarea
              id={id}
              singleLine
              value={title}
              onChange={(v) => {
                // Leer geht nicht: Dann gilt der Titel von vorher, nicht der letzte Buchstabe beim Löschen
                const next = v.trim() ? v : titleBefore;
                setTitle(v, next);
                save({ title: next });
              }}
              onBlur={() => !title.trim() && setTitle(titleBefore)}
              onEnter={(e) => e.currentTarget.blur()}
              className="input font-semibold"
            />
          </div>
        )}
      </Field>

      <Field label="Beschreibung">
        {(id) => (
          <AutoTextarea
            id={id}
            minRows={2}
            value={details}
            onChange={(v) => {
              setDetails(v);
              save({ details: v });
            }}
            className="input leading-relaxed"
          />
        )}
      </Field>

      <Rows>
        {!isDone && (
          <SwitchRow
            label={pickedLabel(task, today)}
            checked={important}
            onChange={(on) => (on ? onPick(task) : save({ isFocus: false, focusDate: '' }))}
          />
        )}
        <DateRow
          label="Frist"
          value={task.dueDate}
          clearable={!(task.hasRecurrence && !task.startDate)}
          empty={task.goalDate ? `Vom Projekt: ${formatDate(task.goalDate)}` : 'Keine Frist'}
          onChange={(v) => save({ dueDate: v })}
        />
        <DateRow
          label="Fester Tag"
          empty="Keiner"
          value={task.startDate}
          clearable={!serialStart}
          onChange={(v) => save(startPatch(task, v, today))}
          hint={task.startDate && task.dueDate && task.startDate > task.dueDate ? 'Der Tag liegt nach der Frist.' : ''}
        />
        {(!isDone || whenWhere) && (
          <TextRow
            label="Wann und wo"
            value={whenWhere}
            placeholder={WHEN_WHERE_HINT}
            onChange={(v) => {
              setWhenWhere(v);
              save({ whenWhere: v });
            }}
          />
        )}
        {!isDone && (
          <SelectRow
            label="Liegt in"
            value={listOption(task.status)}
            options={LIST_OPTIONS}
            hint={task.status === 'someday' && (task.startDate || task.dueDate) ? 'Was in „Irgendwann“ liegt, kommt nicht von selbst auf „Heute“.' : ''}
            onChange={(v) => {
              // Wird sofort zur Projektansicht: mit Rückweg, falls es ein Vertipper war
              if (v === 'projects') onMove(task, projectPatch(), projectText(task));
              else save(v === 'someday' ? parkPatch() : { status: v });
            }}
          />
        )}
        {projects.length > 0 && (
          <SelectRow
            label="Projekt"
            value={projects.some((p) => p.id === task.projectId) ? task.projectId : ''}
            options={[{ value: '', label: 'Keines' }, ...projects.map((p) => ({ value: p.id, label: p.title }))]}
            onChange={(v) => save({ projectId: v })}
          />
        )}
        <SelectRow
          label="Wiederholt sich"
          value={task.rrule || ''}
          options={recurrenceOptions(task.rrule || '')}
          // Eine Serie braucht einen Tag, ab dem sie zählt; er steht dann oben bei „Fester Tag“
          onChange={(v) => save({ rrule: v, hasRecurrence: Boolean(v), series: '', ...(v && !task.startDate && !task.dueDate ? { startDate: today } : {}) })}
        />
      </Rows>

      {task.otherCategories?.length > 0 && <p className="text-sm text-secondary">Schlagwörter in Tasks.org: {task.otherCategories.join(', ')}</p>}
    </Sheet>
  );
}
