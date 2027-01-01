import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import { useDraft } from '../hooks/useDraft';
import Section from './ui/Section';
import Suggestions, { togglePick } from './Suggestions';
import { toISODate, addDays, sortEvents } from '../utils/dates';
import { MAX_PICKED, fixedTasks, plannedLater, suggestions } from '../utils/today';

/**
 * Tagesabschluss: sehen, was geschafft ist, und aussuchen, was morgen zählt. Was heute offen blieb, steht oben,
 * ist aber nicht vorausgewählt: Morgen fängt frisch an. Ein Plan für Unerledigtes entlastet den Kopf
 * (Masicampo & Baumeister 2011, Smit 2016, siehe docs/ENTSCHEIDUNGEN.md).
 */
export default function DayCloseSheet({ open, onClose, tasks, events, projectNames, onAddTask, onCloseDay }) {
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const [first, setFirst] = useState([]); // schon für morgen ausgesucht oder gerade dazugeschrieben
  const [picks, setPicks] = useState([]);
  const [text, setText] = useDraft('tagesabschluss');

  useEffect(() => {
    if (!open) return;
    const already = tasks.filter((t) => t.isFocus && t.focusDate === tomorrow && t.status !== 'done').map((t) => t.id);
    setFirst(already);
    setPicks(already);
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);
  const list = useMemo(() => (open ? suggestions(tasks, tomorrow, today) : []), [open, tasks, tomorrow, today]);
  const later = useMemo(() => (open ? plannedLater(tasks, tomorrow, today) : []), [open, tasks, tomorrow, today]);
  const fixed = useMemo(() => fixedTasks(tasks, tomorrow), [tasks, tomorrow]);
  const dayEvents = useMemo(() => events.filter((e) => e.date === tomorrow).sort(sortEvents), [events, tomorrow]);
  const firstTimed = dayEvents.find((e) => !e.allDay && e.startTime);

  if (!open) return null;

  const full = picks.length >= MAX_PICKED;

  const add = (e) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    const created = onAddTask({ title, status: 'next' });
    setFirst((prev) => [...prev, created.id]);
    if (!full) setPicks((prev) => [...prev, created.id]);
    setText('');
  };

  // Getippt, aber nicht auf + getippt: gehört trotzdem dazu
  const finish = () => {
    const title = text.trim();
    const created = title ? onAddTask({ title, status: 'next' }) : null;
    setText('');
    // Wie beim Plus bleibt die Aufgabe nach „Rückgängig“ in der Liste.
    onCloseDay(picks, full ? null : created);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Tag abschließen"
      footer={
        <button type="button" onClick={finish} className="btn btn-primary w-full">
          Fertig für heute
        </button>
      }
      bodyClassName="space-y-6"
    >
      {done.length > 0 && (
        <Section as="h3" title="Heute erledigt">
          <ul className="space-y-1">
            {done.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-start gap-2 text-[0.9375rem] leading-snug text-primary">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2.4} aria-hidden="true" />
                <span className="min-w-0 break-words">{t.title}</span>
              </li>
            ))}
            {done.length > 5 && <li className="pl-6 text-sm text-secondary">und {done.length - 5} weitere</li>}
          </ul>
        </Section>
      )}

      <Section as="h3" title="Was zählt morgen?" aside="höchstens drei">
        {(dayEvents.length > 0 || fixed.length > 0) && (
          <p className="row-text">
            {[
              dayEvents.length > 0 &&
                `${dayEvents.length === 1 ? '1 Termin' : `${dayEvents.length} Termine`}${firstTimed ? `, der erste um ${firstTimed.startTime}` : ''}.`,
              fixed.length > 0 && `Kommt von selbst: ${fixed.map(({ task, reason }) => `${task.title}${reason === 'due' ? ' (Frist)' : ''}`).join(', ')}.`
            ]
              .filter(Boolean)
              .join(' ')}
          </p>
        )}
        <Suggestions
          list={list}
          later={later}
          first={first.map((id) => tasks.find((t) => t.id === id && t.status !== 'done')).filter(Boolean)}
          picks={picks}
          onToggle={(id) => setPicks(togglePick(id))}
          projectNames={projectNames}
        />
        <form onSubmit={add} className="mt-2 flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Etwas Neues für morgen"
            aria-label="Etwas Neues für morgen"
            enterKeyHint="done"
            className="input"
          />
          <button type="submit" disabled={!text.trim()} aria-label="Hinzufügen" className="btn btn-secondary w-[48px] shrink-0 px-0">
            <Plus className="h-5 w-5" strokeWidth={2} />
          </button>
        </form>
      </Section>
    </Sheet>
  );
}
