import React from 'react';
import { Ring } from './TaskCheck';
import { rowNote } from '../../utils/why';
import { LIST_NAMES } from '../../utils/today';

/**
 * Zeile zum Aussuchen: rechts eine Angabe und der Kreis, die ganze Zeile ist antippbar.
 * Der Kreis links heißt überall „erledigt“, der rechts „ausgesucht“.
 */
export default function PickRow({ task, picked, disabled = false, projectName = '', left = '', comes = '', onToggle }) {
  const note = rowNote(task, { left, comes, projectName, list: task.status === 'waiting' ? LIST_NAMES.waiting : '' });
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={picked}
      disabled={disabled}
      className={`strip flex w-full items-start text-left ${picked ? 'font-semibold' : 'hover:bg-elevated'} ${disabled ? 'opacity-75' : ''}`}
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 py-[11px] pr-3.5">
        <span className="min-w-0 flex-[1_1_9rem] break-words text-[1.0625rem] leading-snug text-primary">{task.title}</span>
        {note.text && (
          <span className={`text-[0.9375rem] tabular-nums ${note.strong ? 'font-semibold text-primary' : 'font-normal text-muted'} ${note.name ? 'max-w-[40%] truncate' : 'shrink-0'}`}>{note.text}</span>
        )}
      </span>
      <Ring done={picked} className="mt-[11px]" />
    </button>
  );
}
