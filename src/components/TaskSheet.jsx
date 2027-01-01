import React, { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import Sheet from './ui/Sheet';
import NameFields from './ui/NameFields';
import TaskCheck from './ui/TaskCheck';
import DatePage from './ui/DatePage';
import { ActRow } from './ui/Rows';
import TaskFields from './TaskFields';
import { useLiveText } from '../hooks/useLiveText';
import { toISODate, dayInWords, importantDay, parkPatch, projectPatch, projectText, startPatch } from '../utils/dates';
import { fixedOn } from '../utils/today';
import { whyHere } from '../utils/why';

/**
 * Eine Aufgabe auf ihrer eigenen Seite. Alles wird sofort gespeichert, der Pfeil führt nur zurück.
 * Oben sagt ein Satz, warum sie auf „Heute“ steht oder wann sie kommt: Man muss der Logik trauen können.
 */
export default function TaskSheet({ task, projects = [], onClose, onUpdate, onDelete, onMove, onMoveTask, onNotOn, onToggleDone, onPick, day }) {
  const [title, setTitle, titleBefore] = useLiveText(task?.id, task?.title);
  const [details, setDetails] = useLiveText(task?.id, task?.details);
  const [whenWhere, setWhenWhere] = useLiveText(task?.id, task?.whenWhere);
  const [moving, setMoving] = useState(false);

  if (!task) return null;

  const today = toISODate();
  const save = (patch) => onUpdate(task.id, patch);
  const isDone = task.status === 'done';
  const important = importantDay(task, day);
  const why = important ? '' : whyHere(task, today, day); // dass sie ausgesucht ist, sagt schon der Schalter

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
        picked={Boolean(important)}
        pickedLabel={`Für ${dayInWords(important || day, today)} ausgesucht`}
        onPicked={(on) => (on ? onPick(task) : save({ isFocus: false, focusDate: '' }))}
        onDue={(v) => save({ dueDate: v })}
        onStart={(v) => save(startPatch(task, v, today))}
        onWhenWhere={(v) => {
          setWhenWhere(v);
          save({ whenWhere: v });
        }}
        onProject={(v) => save({ projectId: v })}
        // Eine Serie braucht einen Tag, ab dem sie zählt; er steht dann oben bei „Machen am“
        onRepeat={(v) => save({ rrule: v, hasRecurrence: Boolean(v), series: '', ...(v && !task.startDate && !task.dueDate ? { startDate: today } : {}) })}
        onStatus={(v) => {
          // Wird sofort zur Projektansicht: mit Rückweg, falls es ein Vertipper war
          if (v === 'projects') onMove(task, projectPatch(), projectText(task));
          else save(v === 'someday' ? parkPatch() : { status: v });
        }}
      >
        {task.hasRecurrence && !isDone && <ActRow icon={CalendarClock} label="Nur dieses Mal verschieben" onClick={() => setMoving(true)} />}
      </TaskFields>

      {why && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 px-4">
          <p className="note min-w-0 flex-[1_1_12rem] py-2">{why}</p>
          {fixedOn(task, day) && (
            <button type="button" onClick={() => onNotOn(task, day)} className="word">
              {day === today ? 'Heute nicht' : 'Morgen nicht'}
            </button>
          )}
        </div>
      )}
      {task.otherCategories?.length > 0 && <p className="note px-4 py-2">Schlagwörter in Tasks.org: {task.otherCategories.join(', ')}</p>}

      <button
        type="button"
        onClick={() => {
          onClose();
          onDelete(task);
        }}
        className="danger-row mt-3"
      >
        Aufgabe löschen
      </button>

      <DatePage open={moving} onClose={() => setMoving(false)} title="Dieses Mal am" onChange={(d) => onMoveTask(task, d)} />
    </Sheet>
  );
}
