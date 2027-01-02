import React, { useState } from 'react';
import { CalendarClock, CalendarMinus } from 'lucide-react';
import Sheet from './ui/Sheet';
import NameFields from './ui/NameFields';
import TaskCheck from './ui/TaskCheck';
import DatePage from './ui/DatePage';
import { ActRow } from './ui/Rows';
import TaskFields from './TaskFields';
import { useLiveText } from '../hooks/useLiveText';
import { toISODate, projectPatch, projectText, whenPatch } from '../utils/dates';
import { onDay } from '../utils/today';
import { whyHere } from '../utils/why';

/**
 * Eine Aufgabe auf ihrer eigenen Seite. Alles wird sofort gespeichert, der Pfeil führt nur zurück.
 * Sagen „Wann“ und „Frist“ nicht genug, steht darunter ein Satz, wann sie kommt: Man muss der Logik trauen können.
 */
export default function TaskSheet({ task, projects = [], onClose, onUpdate, onDelete, onMove, onMoveTask, onNotOn, onToggleDone, day }) {
  const [title, setTitle, titleBefore] = useLiveText(task?.id, task?.title);
  const [details, setDetails] = useLiveText(task?.id, task?.details);
  const [whenWhere, setWhenWhere] = useLiveText(task?.id, task?.whenWhere);
  const [moving, setMoving] = useState(false);

  if (!task) return null;

  const today = toISODate();
  const save = (patch) => onUpdate(task.id, patch);
  const isDone = task.status === 'done';
  const why = whyHere(task, today, day);

  return (
    <Sheet open page onClose={onClose} title="Aufgabe">
      <NameFields
        lead={<TaskCheck done={isDone} onToggle={() => onToggleDone(task)} label={isDone ? undefined : 'Erledigt'} className="-ml-1 !w-[44px] !pl-[5px] !pt-[10px]" />}
        title={title}
        onTitle={(v) => {
          // Leer geht nicht: Dann gilt der Titel von vorher, nicht der letzte Buchstabe beim Löschen
          const next = v.trim() ? v : titleBefore;
          setTitle(v, next);
          save({ title: next });
        }}
        onTitleBlur={() => !title.trim() && setTitle(titleBefore)}
        onEnter={(e) => e.currentTarget.blur()}
        details={details}
        onDetails={(v) => {
          setDetails(v);
          save({ details: v });
        }}
      />

      <TaskFields
        value={{ ...task, whenWhere }}
        done={isDone}
        projects={projects}
        onWhen={(v) => save(whenPatch(task, v, { today, day }))}
        onDue={(v) => save({ dueDate: v })}
        onProject={(v) => save({ projectId: v })}
        // Eine Serie braucht einen Tag, ab dem sie zählt; er steht dann oben bei „Wann“
        onRepeat={(v) => save({ rrule: v, hasRecurrence: Boolean(v), series: '', ...(v && !task.startDate && !task.dueDate ? { startDate: today } : {}) })}
        onPlace={(v) => {
          setWhenWhere(v);
          save({ whenWhere: v });
        }}
        onWaiting={(on) => save({ status: on ? 'waiting' : 'next' })}
      >
        {onDay(task, day) && <ActRow icon={CalendarMinus} label={day === today ? 'Heute nicht' : 'Morgen nicht'} onClick={() => onNotOn(task, day)} />}
        {task.hasRecurrence && !isDone && <ActRow icon={CalendarClock} label="Nur dieses Mal verschieben" onClick={() => setMoving(true)} />}
      </TaskFields>

      {why && <p className="note px-4 pt-3">{why}</p>}
      {task.otherCategories?.length > 0 && <p className="note px-4 py-2">Schlagwörter in Tasks.org: {task.otherCategories.join(', ')}</p>}

      <div className="mt-4">
        {/* Wird sofort zur Projektansicht: mit Rückweg, falls es ein Vertipper war */}
        {!isDone && (
          <button type="button" onClick={() => onMove(task, projectPatch(), projectText(task))} className="end-row">
            In ein Projekt umwandeln
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete(task);
          }}
          className="end-row danger-row"
        >
          Aufgabe löschen
        </button>
      </div>

      <DatePage open={moving} onClose={() => setMoving(false)} title="Dieses Mal am" onChange={(d) => onMoveTask(task, d)} />
    </Sheet>
  );
}
