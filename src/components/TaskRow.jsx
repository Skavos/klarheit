import React, { useState } from 'react';
import { Repeat } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import DateField from './ui/DateField';
import LinkText from './ui/LinkText';
import TaskMeta from './TaskMeta';
import { useReveal } from '../hooks/useReveal';
import { parkText, toISODate } from '../utils/dates';

/**
 * Eine Zeile, überall gleich: links Kasten, daneben Titel, darunter Tage und Beschreibung.
 * Stretched-Button-Muster: die Mitte öffnet die Aufgabe, Links und Aktionen liegen darüber.
 * `onMoveTask`: unter „Steht auch an“ steht rechts „Verschieben“ (nur auf „Heute“).
 */
export default function TaskRow({
  task,
  projectName = '',
  showList = false, // Liste dazuschreiben, wenn sie nicht aus der Überschrift hervorgeht
  forDay = '', // Tag, um den es gerade geht, wenn nicht heute (Tag ist abgeschlossen)
  onToggleDone,
  onSelect,
  onMoveTask,
  onPark,
  onDelete
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useReveal(open);
  const today = toISODate();
  const isDone = task.status === 'done';
  const canMove = !isDone && onMoveTask;

  return (
    <div className="strip">
      <div className="relative flex flex-wrap items-stretch">
        <TaskCheck done={isDone} onToggle={() => onToggleDone(task)} label={isDone ? undefined : `„${task.title}“ abhaken`} />

        <button type="button" onClick={() => onSelect(task)} aria-label={`${task.title} öffnen`} className="absolute inset-0" />

        <div className="pointer-events-none flex min-w-0 flex-[1_1_7.5rem] flex-col justify-center py-2.5 pr-2">
          <p className={`break-words text-base leading-snug ${isDone ? 'text-muted line-through' : 'text-primary'}`}>
            <LinkText text={task.title} />
            {task.hasRecurrence && (
              <Repeat className="-mt-0.5 ml-1.5 inline-block h-3.5 w-3.5 text-muted" strokeWidth={2} aria-label="Wiederholt sich" />
            )}
          </p>
          <TaskMeta task={task} projectName={projectName} showList={showList} forDay={forDay} />
        </div>

        {canMove && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`„${task.title}“ verschieben`} className="text-btn">
            Verschieben
          </button>
        )}
      </div>

      {open && canMove && (
        <div ref={panelRef} className="reveal space-y-2 pb-3 pl-14">
          <DateField
            mode="pick"
            skipToday
            label={task.hasRecurrence ? 'Start, nur dieses Mal' : 'Start'}
            onChange={(d) => {
              if (!d) return;
              setOpen(false);
              onMoveTask(task, d);
            }}
          />
          <div className="-ml-3 flex flex-wrap items-center">
            {task.status !== 'someday' && (
              <button type="button" onClick={() => onPark(task)} className="btn btn-sm btn-ghost">
                {parkText(task, today, { asAction: true })}
              </button>
            )}
            <button type="button" onClick={() => onDelete(task)} className="btn btn-sm btn-danger">
              Löschen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
