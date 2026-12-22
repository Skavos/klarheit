import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import TaskCheck from './ui/TaskCheck';
import { Rows, DateRow, SelectRow, SwitchRow, TextRow } from './ui/Rows';
import { LIST_NAMES } from './TaskMeta';
import { RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate, formatDate, dayInWords, isActiveFocusToday, isUpcomingFocus, parkPatch, startPatch } from '../utils/dates';

export const LIST_OPTIONS = Object.entries(LIST_NAMES).map(([value, label]) => ({ value, label }));

/** Kein Muss: Wer sich Zeit und Ort vornimmt, macht es eher (docs/UX-PRUEFUNG.md) */
export const WHEN_WHERE_HINT = 'z. B. nach dem Essen';

/** Beschriftung des Schalters: sagt den Tag dazu, wenn es nicht um heute geht. */
export function importantLabel(task, today = toISODate()) {
  if (!isUpcomingFocus(task, today)) return 'Heute wichtig';
  const day = dayInWords(task.focusDate, today);
  return day === 'morgen' ? 'Morgen wichtig' : `Wichtig am ${day}`;
}

export function recurrenceOptions(current = '') {
  const known = RECURRENCE_OPTIONS.some((o) => o.value === current);
  return known ? RECURRENCE_OPTIONS : [...RECURRENCE_OPTIONS, { value: current, label: 'Eigene Regel aus Tasks.org' }];
}

/**
 * Eine Aufgabe: Titel, Beschreibung, heute wichtig, Start, Fällig, Wann und wo, Liste, Projekt, Wiederholung.
 * Alles steht offen da und wird sofort gespeichert („Schließen“ schließt nur).
 */
export default function TaskSheet({ task, projects = [], onClose, onUpdate, onDelete, onMove, onToggleDone, onMakeImportant }) {
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [whenWhere, setWhenWhere] = useState('');
  const [loadedId, setLoadedId] = useState(null);

  // Textfelder nur beim Öffnen einer anderen Aufgabe neu befüllen (kein Cursor-Springen)
  if (task && task.id !== loadedId) {
    setLoadedId(task.id);
    setTitle(task.title || '');
    setDetails(task.details || '');
    setWhenWhere(task.whenWhere || '');
  }

  if (!task) return null;

  const today = toISODate();
  const save = (patch) => onUpdate(task.id, patch);
  const isDone = task.status === 'done';
  const important = isActiveFocusToday(task, today) || isUpcomingFocus(task, today);
  const serialStart = Boolean(task.hasRecurrence && !task.dueDate); // der Start IST der Serientag

  return (
    <Sheet
      open
      onClose={onClose}
      title="Aufgabe"
      showClose={false}
      footer={
        <div className="flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(task);
            }}
            className="btn btn-danger"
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
                setTitle(v);
                if (v.trim()) save({ title: v });
              }}
              onBlur={() => !title.trim() && setTitle(task.title)}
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
            label={importantLabel(task, today)}
            checked={important}
            onChange={(on) => (on ? onMakeImportant(task) : save({ isFocus: false, focusDate: '' }))}
          />
        )}
        <DateRow
          label="Start"
          value={task.startDate}
          clearable={!serialStart}
          onChange={(v) => save(startPatch(task, v, today))}
          hint={task.startDate && task.dueDate && task.startDate > task.dueDate ? 'Der Start liegt nach „Fällig“.' : ''}
        />
        <DateRow
          label="Fällig"
          value={task.dueDate}
          clearable={!(task.hasRecurrence && !task.startDate)}
          empty={task.goalDate ? `Projekt: ${formatDate(task.goalDate)}` : undefined}
          onChange={(v) => save({ dueDate: v })}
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
            label="Liste"
            value={task.status}
            options={LIST_OPTIONS}
            hint={task.status === 'someday' && (task.startDate || task.dueDate) ? 'Was in „Später“ liegt, steht nicht auf „Heute“.' : ''}
            onChange={(v) => {
              // Wird sofort zur Projektansicht: mit Rückweg, falls es ein Vertipper war
              if (v === 'projects') onMove(task, { status: 'projects' }, 'Ist jetzt ein Projekt');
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
          // Eine Serie braucht einen Tag, ab dem sie zählt; er steht dann oben bei „Start“
          onChange={(v) => save({ rrule: v, hasRecurrence: Boolean(v), series: '', ...(v && !task.startDate && !task.dueDate ? { startDate: today } : {}) })}
        />
      </Rows>

      {task.otherCategories?.length > 0 && <p className="text-sm text-secondary">Schlagwörter in Tasks.org: {task.otherCategories.join(', ')}</p>}
    </Sheet>
  );
}
