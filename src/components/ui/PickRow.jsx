import React from 'react';
import { Check, Plus } from 'lucide-react';
import Info from './Info';
import { rowInfo } from '../../utils/why';
import { LIST_NAMES } from '../../utils/today';
import { useHold } from '../../hooks/useHold';

/** Ein Vorschlag: Ein Tipp irgendwo auf die Zeile sucht ihn aus. Der Kreis links heißt „erledigt“, darum steht hier keiner. */
export default function PickRow({ task, today, day, picked = false, projectName = '', left = '', onToggle, onMenu }) {
  const hold = useHold(onMenu ? () => onMenu(task) : null);
  const info = rowInfo(task, { today, day, left, projectName, list: task.status === 'waiting' ? LIST_NAMES.waiting : '' });
  const Sign = picked ? Check : Plus;
  return (
    <button
      type="button"
      data-row={task.id}
      {...hold}
      onClick={onToggle}
      aria-pressed={picked}
      className="row press holds items-center gap-3 py-[13px] [--cut:0px]"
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
