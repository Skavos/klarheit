import React, { useState } from 'react';
import { Repeat } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import DateField from './ui/DateField';
import AutoTextarea from './ui/AutoTextarea';
import LinkText from './ui/LinkText';
import TaskMeta from './TaskMeta';
import { toISODate } from '../utils/dates';

/**
 * Eine Zeile, überall gleich: links Kasten, daneben Text. Alles Weitere steht mit Worten in der Aufgabe.
 * Stretched-Button-Muster: die Mitte öffnet den Editor, Links und Aktionen liegen darüber.
 * `reschedule`: unter „Steht auch an“ steht rechts „Verschieben“ (nur auf „Heute“).
 */
export default function TaskRow({
  task,
  variant = 'task', // 'task' | 'waiting' | 'someday' (mit Notiz)
  projectName = '',
  showContexts = false,
  reschedule = false,
  plannedGroup = false, // steht unter der Überschrift „Geplant“: der Tag allein genügt
  forDay = '', // Tag, um den es gerade geht, wenn nicht heute (Tag ist abgeschlossen)
  onToggleDone,
  onSelect,
  onDeferTask,
  onPark,
  onDelete,
  onUpdateTask
}) {
  const [open, setOpen] = useState(false);
  const [smaller, setSmaller] = useState(null); // null = zu, sonst Text

  const today = toISODate();
  const isDone = task.status === 'done';
  const canMove = reschedule && !isDone && onDeferTask;
  const isLate = Boolean((task.dueDate && task.dueDate < today) || (!task.dueDate && task.startDate && task.startDate < today));
  const oftenMoved = (task.deferCount || 0) >= 2;

  const saveSmaller = (e) => {
    e?.preventDefault();
    const title = (smaller || '').trim();
    if (!title) return;
    onUpdateTask(task.id, { title, deferCount: 0, dueDate: today });
    setSmaller(null);
    setOpen(false);
  };

  return (
    <div className="strip">
      <div className="relative flex flex-wrap items-stretch">
        <TaskCheck done={isDone} onToggle={() => onToggleDone(task)} label={isDone ? undefined : `„${task.title}“ abhaken`} />

        <button
          type="button"
          onClick={() => onSelect(task)}
          aria-label={`${task.title} bearbeiten`}
          className="absolute inset-0"
        />

        <div className="pointer-events-none flex min-w-0 flex-[1_1_7.5rem] flex-col justify-center py-2.5 pr-2">
          <p className={`break-words text-base leading-snug ${isDone ? 'text-muted line-through' : 'text-primary'}`}>
            <LinkText text={task.title} />
            {task.hasRecurrence && (
              <Repeat className="-mt-0.5 ml-1.5 inline-block h-3.5 w-3.5 text-muted" strokeWidth={2} aria-label="Wiederholt sich" />
            )}
          </p>
          <TaskMeta task={task} variant={variant} projectName={projectName} showContexts={showContexts} forDay={forDay} showPlanned={reschedule} plannedGroup={plannedGroup} />
          {variant === 'someday' && task.details && (
            <p className="mt-0.5 line-clamp-2 break-words text-sm leading-snug text-secondary">
              <LinkText text={task.details} />
            </p>
          )}
        </div>

        {canMove && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={`„${task.title}“ verschieben`}
            className="text-btn"
          >
            Verschieben
          </button>
        )}
      </div>

      {open && canMove && (
        <div className="space-y-2 pb-3 pl-14">
          {smaller === null ? (
            <>
              <DateField
                mode="pick"
                skipToday={!isLate}
                onChange={(d) => {
                  if (!d) return;
                  setOpen(false);
                  onDeferTask(task, d);
                }}
              />
              <div className="-ml-3 flex flex-wrap items-center">
                <button type="button" onClick={() => onPark(task)} className="btn btn-sm btn-ghost">
                  In „Später“ legen
                </button>
                <button type="button" onClick={() => onDelete(task)} className="btn btn-sm btn-danger">
                  Löschen
                </button>
              </div>
              {oftenMoved && onUpdateTask && (
                <div className="border-t border-subtle pt-3">
                  <p className="text-sm leading-snug text-secondary">
                    Schon {task.deferCount}-mal verschoben. Oft hilft ein kleinerer erster Schritt.
                  </p>
                  <button type="button" onClick={() => setSmaller(task.title)} className="btn btn-sm btn-ghost -ml-3 text-accent">
                    Kleiner machen
                  </button>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={saveSmaller} className="space-y-2">
              <AutoTextarea
                singleLine
                value={smaller}
                onChange={setSmaller}
                onEnter={saveSmaller}
                aria-label="Kleinerer erster Schritt"
                placeholder="Was geht in fünf Minuten?"
                autoFocus
                className="input"
              />
              <div className="flex justify-end gap-1.5">
                <button type="button" onClick={() => setSmaller(null)} className="btn btn-sm btn-ghost">
                  Abbrechen
                </button>
                <button type="submit" className="btn btn-sm btn-primary">
                  Für heute speichern
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
