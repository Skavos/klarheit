import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import PickRow from './ui/PickRow';
import { MAX_IMPORTANT } from './TodayView';
import { toISODate, isDeferred, isActiveFocusToday, wasImportant, openOnToday, byDate } from '../utils/dates';

/** „Heute wichtig“ aussuchen: mehrere auf einmal, bis die freien Plätze voll sind. Was heute ohnehin ansteht, zuerst. */
export default function FocusPickerSheet({ open, onClose, tasks, projects = [], takenSlots = 0, onApply, onCreateNew }) {
  const today = toISODate();
  const [picks, setPicks] = useState([]);
  const free = Math.max(1, MAX_IMPORTANT - takenSlots);

  useEffect(() => {
    if (open) setPicks([]);
  }, [open]);

  const candidates = useMemo(() => {
    const open = new Set(openOnToday(tasks, today).map(({ task }) => task.id));
    const rank = (t) => (wasImportant(t, today) ? 0 : open.has(t.id) ? 1 : 2);
    return tasks
      .filter((t) => (t.status === 'next' || (open.has(t.id) && t.status !== 'projects')) && !isDeferred(t, today) && !isActiveFocusToday(t, today))
      .sort((a, b) => rank(a) - rank(b) || byDate(a, b));
  }, [tasks, today]);
  const projectMap = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p.title])), [projects]);
  const full = picks.length >= free;

  const toggle = (id) =>
    setPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= free ? prev : [...prev, id]));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Heute wichtig"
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
              onToggle={() => toggle(task.id)}
            />
          ))}
        </div>
      )}
    </Sheet>
  );
}
