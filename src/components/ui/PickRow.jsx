import React from 'react';
import TaskMeta from '../TaskMeta';
import { Ring } from './TaskCheck';

/** Zeile zum Auswählen (Mehrfachauswahl): Kreis rechts, ganze Zeile antippbar. */
export default function PickRow({ task, picked, disabled = false, projectName = '', onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={picked}
      disabled={disabled}
      className={`strip flex w-full items-stretch text-left ${picked ? 'font-semibold' : 'hover:bg-elevated'} ${disabled ? 'opacity-75' : ''}`}
    >
      <span className="min-w-0 flex-1 py-[11px] pr-3">
        <span className="block break-words text-[1.0625rem] leading-snug text-primary">{task.title}</span>
        <TaskMeta task={task} projectName={projectName} showList />
      </span>
      <Ring done={picked} className="mt-[11px]" />
    </button>
  );
}
