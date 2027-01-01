import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import Suggestions, { togglePick } from './Suggestions';
import { toISODate, isActiveFocusToday, byDate } from '../utils/dates';
import { MAX_PICKED, plannedLater, suggestions } from '../utils/today';

/** Ändern, was für heute ausgesucht ist: Ausgesuchtes ist angehakt und lässt sich abwählen, darunter dieselben Vorschläge wie morgens. */
export default function FocusPickerSheet({ open, onClose, tasks, since, projectNames, onApply, onCreateNew }) {
  const today = toISODate();
  const [picks, setPicks] = useState([]);
  const [initial, setInitial] = useState([]);

  useEffect(() => {
    if (!open) return;
    const active = tasks.filter((t) => isActiveFocusToday(t, today)).sort(byDate).map((t) => t.id);
    setPicks(active);
    setInitial(active);
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const list = useMemo(() => (open ? suggestions(tasks, today, since) : []), [open, tasks, today, since]);
  const later = useMemo(() => (open ? plannedLater(tasks, today, since) : []), [open, tasks, today, since]);
  const first = initial.map((id) => tasks.find((t) => t.id === id && t.status !== 'done')).filter(Boolean);
  const changed = picks.length !== initial.length || picks.some((id) => !initial.includes(id));
  const apply = () => onApply(picks, initial.filter((id) => !picks.includes(id)));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Was zählt heute?"
      subtitle={picks.length >= MAX_PICKED ? 'Drei sind genug. Zum Tauschen eine abwählen.' : 'Höchstens drei.'}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (changed) apply();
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
      {first.length === 0 && list.length === 0 && later.length === 0 && <p className="py-6 text-[0.9375rem] text-secondary">In der Liste steht gerade nichts.</p>}
      <Suggestions list={list} later={later} first={first} picks={picks} onToggle={(id) => setPicks(togglePick(id))} projectNames={projectNames} />
    </Sheet>
  );
}
