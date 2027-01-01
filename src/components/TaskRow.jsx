import React from 'react';
import { Repeat } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import LinkText from './ui/LinkText';
import OtherDay from './ui/OtherDay';
import DayMark, { Note } from './ui/DayMark';
import { MetaRow, MetaItem } from './ui/Meta';
import { useReveal } from '../hooks/useReveal';
import { useOpenRow } from '../hooks/useOpenRow';
import { formatDate, isActiveFocusToday, toISODate } from '../utils/dates';
import { LIST_NAMES, onDay } from '../utils/today';
import { rowNote, whyHere } from '../utils/why';

/**
 * Eine Zeile, überall gleich: Kreis, Titel, rechts höchstens eine Angabe.
 * Antippen klappt sie auf: warum sie hier steht, was eingetragen ist, wohin sie soll. Nur Erledigtes öffnet gleich das Fenster.
 * Dort stehen nur die drei häufigen Aktionen. Seltenes (Irgendwann, Löschen) hat seinen Platz unter „Bearbeiten“ und in „Aufräumen“.
 * Stretched-Button-Muster: die Mitte klappt auf, Links und der Kreis liegen darüber.
 * `big`: für diesen Tag ausgesucht.
 */
export default function TaskRow({
  task,
  projectName = '',
  big = false,
  group = '', // Gruppe der Liste, in der sie steht
  search = false,
  above = '', // Frist, die schon darüber beim Projekt steht
  showList = false, // Liste dazuschreiben, wenn sie nicht aus der Überschrift hervorgeht
  reason = '', // warum sie von selbst auf der ersten Seite steht: 'due' | 'start' | 'series'
  forDay = '', // Tag, um den es gerade geht, wenn nicht heute (Tag ist abgeschlossen)
  onToggleDone,
  onSelect,
  onPick,
  onNotOn,
  onMoveTask,
  onWake
}) {
  const [opened, setOpened] = useOpenRow(task.id);
  const isDone = task.status === 'done';
  const canOpen = !isDone && task.status !== 'projects' && Boolean(onMoveTask);
  const open = opened && canOpen;
  const panelRef = useReveal(open);
  const today = toISODate();
  const day = forDay || today;
  const asleep = task.status === 'someday';
  const from = isDone ? task.originList : task.status;
  const list = showList && LIST_NAMES[from] !== LIST_NAMES.next ? LIST_NAMES[from] : '';
  const note = rowNote(task, { today, forDay, group, search, above, list, projectName, reason });

  const act = (fn) => {
    setOpened(false);
    fn();
  };
  // Alles Weitere, was eingetragen ist. Bei großen Zeilen steht das meiste schon unter dem Titel
  const facts = [
    // Ausgesucht, obwohl ihr fester Tag erst kommt: Der gilt weiter
    task.startDate > day && isActiveFocusToday(task, day) && `Fester Tag ${formatDate(task.startDate, { weekday: true, today })}`,
    !big && task.dueDate && `Frist ${formatDate(task.dueDate, { weekday: true, today })}`,
    !big && !task.dueDate && task.goalDate && `Frist vom Projekt ${formatDate(task.goalDate, { today })}`,
    !big && task.whenWhere?.trim(),
    !big && projectName,
    list
  ].filter(Boolean);

  return (
    <div className={`strip ${open ? 'strip-open' : ''}`}>
      <div className="relative flex items-stretch">
        <TaskCheck done={isDone} big={big} onToggle={() => onToggleDone(task)} label={isDone ? undefined : `„${task.title}“ abhaken`} />

        <button
          type="button"
          onClick={() => (canOpen ? setOpened(!open) : onSelect(task))}
          aria-expanded={canOpen ? open : undefined}
          aria-label={canOpen ? task.title : `${task.title} öffnen`}
          className="absolute inset-0"
        />

        <div className={`pointer-events-none relative flex min-w-0 flex-1 ${big ? 'flex-col py-2' : 'flex-wrap items-baseline gap-x-3 py-[11px]'}`}>
          <p className={`strike min-w-0 break-words ${big ? 'task-big' : 'flex-[1_1_9rem] text-[1.0625rem] leading-snug'} ${isDone ? 'text-muted line-through' : 'text-primary'}`}>
            <LinkText text={task.title} />
            {task.hasRecurrence && <Repeat className="-mt-0.5 ml-1.5 inline-block h-3.5 w-3.5 text-muted" strokeWidth={2} aria-label="Wiederholt sich" />}
          </p>
          {big ? (
            <MetaRow expanded={open} className="!text-[0.9375rem]">
              {note.text && !note.name && (
                <MetaItem strong>
                  {note.text}
                  {note.mark && <DayMark kind={note.mark} />}
                </MetaItem>
              )}
              {task.whenWhere?.trim() && <MetaItem>{task.whenWhere.trim()}</MetaItem>}
              {projectName && <MetaItem>{projectName}</MetaItem>}
            </MetaRow>
          ) : (
            <Note note={note} />
          )}
        </div>
      </div>

      {open && (
        <div ref={panelRef} className="reveal pb-2 pl-[44px]">
          <p className="text-[0.9375rem] leading-snug text-primary">{whyHere(task, today, day)}</p>
          {facts.length > 0 && (
            <p className="mt-1 text-[0.9375rem] leading-snug text-secondary">
              {facts.map((f) => (
                <span key={f} className="mr-3">
                  {f}{' '}
                </span>
              ))}
            </p>
          )}
          {task.details?.trim() && (
            <p className="pointer-events-auto mt-1 line-clamp-3 whitespace-pre-line break-words text-[0.9375rem] leading-snug text-secondary">
              <LinkText text={task.details.trim()} />
            </p>
          )}
          <div className="words mt-0.5">
            {onDay(task, day) ? (
              <button type="button" onClick={() => act(() => onNotOn(task, day))} className="word">
                {day === today ? 'Heute nicht' : 'Morgen nicht'}
              </button>
            ) : (
              <button type="button" onClick={() => act(() => onPick(task))} className="word">
                {day === today ? 'Heute' : 'Morgen'}
              </button>
            )}
            {asleep ? (
              <button type="button" onClick={() => act(() => onWake(task))} className="word">
                In die Liste
              </button>
            ) : (
              <OtherDay task={task} onChange={(d) => act(() => onMoveTask(task, d))} />
            )}
            <button type="button" onClick={() => onSelect(task)} className="word">
              Bearbeiten
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
