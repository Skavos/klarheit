import React from 'react';
import { Check } from 'lucide-react';
import TaskMeta from '../TaskMeta';

/** Zeile zum Auswählen (Mehrfachauswahl): Haken rechts, ganze Zeile antippbar. */
export default function PickRow({ task, picked, disabled = false, projectName = '', showContexts = false, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={picked}
      disabled={disabled}
      className={`strip flex w-full items-stretch text-left ${picked ? 'font-semibold' : 'hover:bg-elevated'} ${disabled ? 'opacity-75' : ''}`}
    >
      <span className="flex min-h-[52px] min-w-0 flex-1 flex-col justify-center py-2.5 pr-2">
        <span className="block break-words text-base leading-snug text-primary">{task.title}</span>
        <TaskMeta task={task} projectName={projectName} showContexts={showContexts} />
      </span>
      <span className="flex w-[40px] shrink-0 items-center justify-end" aria-hidden="true">
        <span className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 ${picked ? 'border-focus bg-focus text-on-accent' : 'border-strong'}`}>
          {picked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
      </span>
    </button>
  );
}
