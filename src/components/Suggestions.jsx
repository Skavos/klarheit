import React, { useState } from 'react';
import PickRow from './ui/PickRow';
import { MAX_PICKED, SUGGESTED } from '../utils/today';

/** Höchstens drei: Ist es voll, sind die übrigen gesperrt, bis man eine abwählt. */
export const togglePick = (id) => (picks) => (picks.includes(id) ? picks.filter((x) => x !== id) : picks.length >= MAX_PICKED ? picks : [...picks, id]);

/**
 * Fünf Vorschläge auf einmal, überall gleich: auf „Heute“, beim Ändern und beim Tagesabschluss.
 *   list    [{ task, left }] in der Reihenfolge der Vorschläge
 *   later   [{ task, comes }] hat schon einen späteren Tag: erst mit „Andere zeigen“, nach den Vorschlägen
 *   first   steht immer oben: was schon ausgesucht war oder gerade dazukam
 * „Andere zeigen“ behält das Ausgesuchte und blättert weiter, am Ende wieder von vorn.
 */
export default function Suggestions({ list, later = [], first = [], picks, onToggle, projectNames = {}, children }) {
  const [page, setPage] = useState(picks); // nach einem Seitenwechsel steht das Angehakte vorn, nie unsichtbar auf einer anderen Seite
  const [seen, setSeen] = useState([]);

  const notFirst = ({ task }) => !first.some((t) => t.id === task.id);
  const others = list.filter(notFirst);
  const all = [...others, ...later.filter(notFirst)];
  const byId = Object.fromEntries(all.map((x) => [x.task.id, x]));
  // Was unterwegs verschwindet (abgehakt, gelöscht), wird aus der Reihe ersetzt
  const kept = page.filter((id) => byId[id]);
  const shown = [...kept, ...others.map(({ task }) => task.id).filter((id) => !kept.includes(id))].slice(0, Math.max(SUGGESTED, kept.length));

  const next = () => {
    const stay = shown.filter((id) => picks.includes(id));
    const before = [...seen, ...shown];
    const rest = all.map(({ task }) => task.id).filter((id) => !stay.includes(id));
    const fresh = rest.filter((id) => !before.includes(id));
    const more = [...fresh, ...rest.filter((id) => !fresh.includes(id))].slice(0, SUGGESTED - stay.length);
    setSeen(more.every((id) => fresh.includes(id)) ? before : []);
    setPage([...stay, ...more]);
  };

  const row = ({ task, left, comes }) => (
    <PickRow
      key={task.id}
      task={task}
      left={left}
      comes={comes}
      projectName={projectNames[task.projectId]}
      picked={picks.includes(task.id)}
      disabled={picks.length >= MAX_PICKED && !picks.includes(task.id)}
      onToggle={() => onToggle(task.id)}
    />
  );
  const more = all.length > shown.length && picks.length < MAX_PICKED;

  return (
    <>
      <div className="rack">
        {first.map((task) => row({ task }))}
        {shown.map((id) => row(byId[id]))}
      </div>
      {(all.length > shown.length || children) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          {all.length > shown.length ? (
            <button type="button" onClick={next} disabled={!more} className="word -ml-2.5 disabled:text-muted">
              Andere zeigen
            </button>
          ) : (
            <span />
          )}
          {children}
        </div>
      )}
    </>
  );
}
