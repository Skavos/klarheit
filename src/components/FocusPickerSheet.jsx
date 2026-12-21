import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import PickRow from './ui/PickRow';
import { MAX_IMPORTANT } from './TodayView';
import { toISODate, isDeferred, isActiveFocusToday, isUpcomingFocus } from '../utils/dates';

/** „Was zählt heute?“ — mehrere auf einmal aussuchen, bis die freien Plätze voll sind. */
export default function FocusPickerSheet({ open, onClose, tasks, projects = [], takenSlots = 0, onApply, onCreateNew }) {
  const today = toISODate();
  const [picks, setPicks] = useState([]);
  const free = Math.max(1, MAX_IMPORTANT - takenSlots);

  useEffect(() => {
    if (open) setPicks([]);
  }, [open]);

  const candidates = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'next' && !isDeferred(t, today) && !isActiveFocusToday(t, today) && !isUpcomingFocus(t, today))
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')),
    [tasks, today]
  );
  const projectMap = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p.title])), [projects]);
  const full = picks.length >= free;

  const toggle = (id) =>
    setPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= free ? prev : [...prev, id]));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Was zählt heute?"
      subtitle={
        free === MAX_IMPORTANT
          ? 'Höchstens drei. Lieber eine, die wirklich fertig wird.'
          : `Noch ${free === 1 ? 'ein Platz' : `${free} Plätze`} frei.`
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onApply(picks);
              onCreateNew();
            }}
            className="btn btn-ghost -ml-3"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Neue Aufgabe
          </button>
          <button type="button" disabled={picks.length === 0} onClick={() => onApply(picks)} className="btn btn-primary">
            Übernehmen
          </button>
        </div>
      }
    >
      {candidates.length === 0 ? (
        <p className="py-6 text-[0.9375rem] text-secondary">In „Zu tun“ steht gerade nichts.</p>
      ) : (
        <div className="rack">
          {candidates.map((task) => (
            <PickRow
              key={task.id}
              task={task}
              picked={picks.includes(task.id)}
              disabled={full && !picks.includes(task.id)}
              projectName={task.projectId ? projectMap[task.projectId] : ''}
              showContexts
              onToggle={() => toggle(task.id)}
            />
          ))}
        </div>
      )}
    </Sheet>
  );
}
