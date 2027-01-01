import React from 'react';
import { Check, Plus } from 'lucide-react';
import Info from './Info';
import { rowInfo } from '../../utils/why';
import { LIST_NAMES } from '../../utils/today';

/** Ein Vorschlag: Ein Tipp irgendwo auf die Zeile sucht ihn aus. Der Kreis links heißt „erledigt“, darum steht hier keiner. */
export default function PickRow({ task, today, day, picked = false, disabled = false, projectName = '', left = '', onToggle }) {
  const info = rowInfo(task, { today, day, left, projectName, list: task.status === 'waiting' ? LIST_NAMES.waiting : '' });
  const Sign = picked ? Check : Plus;
  return (
    <button
      type="button"
      data-row={task.id}
      onClick={onToggle}
      aria-pressed={picked}
      disabled={disabled}
      className="row press items-center gap-3 py-[13px] [--cut:0px] disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="title">{task.title}</span>
        <Info items={info} />
      </span>
      <span className={`add ${picked ? 'add-on' : ''}`} aria-hidden="true">
        <Sign size={17} strokeWidth={2.4} />
      </span>
    </button>
  );
}
