import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import PickRow from './ui/PickRow';
import Disclosure from './ui/Disclosure';
import { MAX_IMPORTANT } from './TodayView';
import { toISODate, plannedDay, isActiveFocusToday, byDeadline } from '../utils/dates';

/**
 * „Was zählt heute?“: Ausgesuchtes ist angehakt und lässt sich abwählen, so ist Ändern und Tauschen dasselbe
 * wie Aussuchen (genauso im Wochenplan und beim Tagesabschluss).
 */
export default function FocusPickerSheet({ open, onClose, tasks, projects = [], onApply, onCreateNew }) {
  const today = toISODate();
  const [picks, setPicks] = useState([]);
  const [initial, setInitial] = useState([]);
  const [showPlanned, setShowPlanned] = useState(false);

  useEffect(() => {
    if (!open) return;
    const active = tasks.filter((t) => isActiveFocusToday(t, today)).sort(byDeadline).map((t) => t.id);
    setPicks(active);
    setInitial(active);
    setShowPlanned(false);
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const { candidates, planned } = useMemo(() => {
    const free = tasks.filter((t) => t.status === 'next' && !initial.includes(t.id));
    return {
      candidates: [
        ...initial.map((id) => tasks.find((t) => t.id === id)).filter(Boolean),
        ...free.filter((t) => !plannedDay(t, today)).sort(byDeadline)
      ],
      planned: free.filter((t) => plannedDay(t, today)).sort((a, b) => plannedDay(a, today).localeCompare(plannedDay(b, today)))
    };
  }, [tasks, initial, today]);
  const projectMap = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p.title])), [projects]);
  const full = picks.length >= MAX_IMPORTANT;
  const changed = picks.length !== initial.length || picks.some((id) => !initial.includes(id));
  const apply = () => onApply(picks, initial.filter((id) => !picks.includes(id)));

  const toggle = (id) =>
    setPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_IMPORTANT ? prev : [...prev, id]));

  const row = (task) => (
    <PickRow
      key={task.id}
      task={task}
      picked={picks.includes(task.id)}
      disabled={full && !picks.includes(task.id)}
      projectName={task.projectId ? projectMap[task.projectId] : ''}
      showContexts
      onToggle={() => toggle(task.id)}
    />
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Was zählt heute?"
      subtitle={full ? 'Drei sind genug. Zum Tauschen eine abwählen.' : 'Höchstens drei. Lieber eine, die wirklich fertig wird.'}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={full}
            onClick={() => {
              apply();
              onCreateNew();
            }}
            className="btn btn-ghost -ml-4"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Neue Aufgabe
          </button>
          <button type="button" disabled={!changed} onClick={apply} className="btn btn-primary">
            Übernehmen
          </button>
        </div>
      }
    >
      {candidates.length === 0 && planned.length === 0 && (
        <p className="py-6 text-[0.9375rem] text-secondary">In „Zu tun“ steht gerade nichts.</p>
      )}
      <div className="rack">
        {candidates.map(row)}
        {showPlanned && planned.map(row)}
      </div>
      {planned.length > 0 && !showPlanned && <Disclosure open={false} onToggle={() => setShowPlanned(true)} label={`${planned.length} für später geplant`} />}
    </Sheet>
  );
}
