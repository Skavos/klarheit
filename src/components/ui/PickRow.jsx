import React from 'react';
import { Star } from 'lucide-react';
import TaskMeta from '../TaskMeta';

/** Streifen zum Auswählen (Mehrfachauswahl): gleicher Stern wie in den Listen, ganze Zeile antippbar. */
export default function PickRow({ task, picked, disabled = false, projectName = '', showContexts = false, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={picked}
      disabled={disabled}
      className={`strip flex w-full items-stretch text-left ${picked ? 'strip-held' : 'hover:bg-elevated'} ${disabled ? 'opacity-60' : ''}`}
    >
      <span className="flex min-h-[52px] min-w-0 flex-1 flex-col justify-center py-2.5 pl-3.5 pr-2">
        <span className="block break-words text-base leading-snug text-primary">{task.title}</span>
        <TaskMeta task={task} projectName={projectName} showContexts={showContexts} />
      </span>
      <span className={`strip-cell flex w-[48px] shrink-0 items-center justify-center ${picked ? 'text-accent' : 'text-muted'}`}>
        <Star className="h-5 w-5" strokeWidth={1.8} fill={picked ? 'currentColor' : 'none'} aria-hidden="true" />
      </span>
    </button>
  );
}
