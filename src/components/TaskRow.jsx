import React from 'react';
import { Check } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import LinkText from './ui/LinkText';
import Info from './ui/Info';
import { isActiveFocusToday, toISODate } from '../utils/dates';
import { LIST_NAMES } from '../utils/today';
import { rowInfo } from '../utils/why';
import { useHold } from '../hooks/useHold';

/**
 * Eine Aufgabe, überall gleich: Kreis, Titel, darunter höchstens zwei Angaben. Ein Tipp öffnet sie, ein langer Druck das Menü.
 * Der Kreis und Links im Titel liegen über der antippbaren Zeile.
 */
export default function TaskRow({
  task,
  day = toISODate(), // Tag, um den es auf der Seite geht
  projectName = '',
  above = '', // Frist, die schon darüber beim Projekt steht
  search = false,
  showList = false, // Liste dazuschreiben, wenn sie nicht aus der Überschrift hervorgeht
  onToggleDone,
  onSelect,
  onMenu,
  onUnpick // beim Aussuchen: rechts ein Haken, der sie wieder abwählt
}) {
  const today = toISODate();
  const done = task.status === 'done';
  const from = done ? task.originList : task.status;
  const list = showList && LIST_NAMES[from] !== LIST_NAMES.next ? LIST_NAMES[from] : '';
  const picked = !done && isActiveFocusToday(task, day);
  const hold = useHold(onMenu && !done && task.status !== 'projects' ? () => onMenu(task) : null);
  return (
    <div data-row={task.id} {...hold} className={`row holds ${done ? 'done' : ''} ${picked ? 'picked' : ''}`}>
      <TaskCheck done={done} onToggle={() => onToggleDone(task)} label={done ? undefined : `„${task.title}“ abhaken`} />
      <button type="button" onClick={() => onSelect(task)} aria-label={`${task.title} öffnen`} className="hit" />
      <div className="row-text">
        <span className="title">
          <LinkText text={task.title} />
        </span>
        <Info items={rowInfo(task, { today, day, above, search, list, projectName })} />
      </div>
      {onUnpick && picked && (
        <button type="button" onClick={() => onUnpick(task)} aria-label={`„${task.title}“ nicht mehr ausgesucht`} className="relative z-10 grid min-w-[44px] shrink-0 place-items-center justify-items-end self-stretch">
          <span className="add add-on">
            <Check size={17} strokeWidth={2.4} aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}
