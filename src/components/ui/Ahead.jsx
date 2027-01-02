import React from 'react';
import { Calendar } from 'lucide-react';
import { Flag, STROKE } from './Icons';
import { useHold } from '../../hooks/useHold';
import { dayShort, toISODate } from '../../utils/dates';

/** Etwas Kommendes, unter „Danach“ und in der Übersicht: schmal der Tag (`lead`), daneben, was ansteht. */
export default function Ahead({ row: { date, event, task, reason }, lead = dayShort(date, toISODate()), onSelectEvent, onSelectTask, onMenu }) {
  const hold = useHold(onMenu && task && task.status !== 'projects' ? () => onMenu(task) : null);
  return (
    <button type="button" {...hold} onClick={() => (event ? onSelectEvent(event) : onSelectTask(task))} className="row press holds py-[13px]">
      <span className="rail rail-quiet">{lead}</span>
      <span className="min-w-0 flex-1">
        <span className="title">{event ? event.title : task.title}</span>
        <span className="sub">
          <span>
            {event ? (
              !event.allDay && event.startTime ? event.startTime : 'Ganztägig'
            ) : reason === 'due' ? (
              <>
                <Flag /> Frist
              </>
            ) : (
              <>
                <Calendar size={14} strokeWidth={STROKE} className="shrink-0" aria-hidden="true" /> Aufgabe
              </>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
