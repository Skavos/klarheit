import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import PickRow from './ui/PickRow';
import Disclosure from './ui/Disclosure';
import { MAX_IMPORTANT } from './TodayView';
import { toISODate, isDeferred, isActiveFocusToday, wasImportant, openOnToday, byDate } from '../utils/dates';

/**
 * „Heute wichtig“ aussuchen und ändern: Ausgesuchtes ist angehakt und lässt sich abwählen, so geht Tauschen
 * genauso wie Aussuchen (wie in „Woche planen“ und „Tag abschließen“). Was heute ohnehin ansteht, zuerst.
 */
export default function FocusPickerSheet({ open, onClose, tasks, projects = [], onApply, onCreateNew }) {
  const today = toISODate();
  const [picks, setPicks] = useState([]);
  const [initial, setInitial] = useState([]);
  const [showLater, setShowLater] = useState(false);

  useEffect(() => {
    if (!open) return;
    const active = tasks.filter((t) => isActiveFocusToday(t, today)).sort(byDate).map((t) => t.id);
    setPicks(active);
    setInitial(active);
    setShowLater(false);
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const { candidates, later } = useMemo(() => {
    const open = new Set(openOnToday(tasks, today).map(({ task }) => task.id));
    const rank = (t) => (wasImportant(t, today) ? 0 : open.has(t.id) ? 1 : 2);
    const others = tasks.filter((t) => (t.status === 'next' || (open.has(t.id) && t.status !== 'projects')) && !initial.includes(t.id));
    return {
      candidates: [
        ...initial.map((id) => tasks.find((t) => t.id === id)).filter(Boolean),
        ...others.filter((t) => !isDeferred(t, today)).sort((a, b) => rank(a) - rank(b) || byDate(a, b))
      ],
      later: others.filter((t) => isDeferred(t, today)).sort((a, b) => a.startDate.localeCompare(b.startDate))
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
      onToggle={() => toggle(task.id)}
    />
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Heute wichtig"
      subtitle={full ? 'Drei sind genug. Zum Tauschen eine abwählen.' : 'Höchstens drei. Lieber eine, die wirklich fertig wird.'}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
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
      {candidates.length === 0 && later.length === 0 && (
        <p className="py-6 text-[0.9375rem] text-secondary">In „Zu tun“ steht gerade nichts.</p>
      )}
      <div className="rack">
        {candidates.map(row)}
        {showLater && later.map(row)}
      </div>
      {later.length > 0 && !showLater && <Disclosure open={false} onToggle={() => setShowLater(true)} label={later.length === 1 ? '1 startet später' : `${later.length} starten später`} />}
    </Sheet>
  );
}
