import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import { useDraft } from '../hooks/useDraft';
import PickRow from './ui/PickRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { MAX_IMPORTANT } from './TodayView';
import { toISODate, addDays, isActiveFocusToday, wasImportant, isDeferred, sortEvents } from '../utils/dates';

/**
 * Tagesabschluss: sehen, was geschafft ist, und festlegen, was morgen zählt.
 * Offenes von heute ist vorausgewählt; ein konkreter Plan für Unerledigtes entlastet den Kopf
 * (Masicampo & Baumeister 2011, Smit 2016, siehe docs/ENTSCHEIDUNGEN.md).
 */
export default function DayCloseSheet({ open, onClose, tasks, events, onAddTask, onCloseDay }) {
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const [picks, setPicks] = useState([]);
  const [text, setText] = useDraft('tagesabschluss');
  const [showMore, setShowMore] = useState(false);
  const [added, setAdded] = useState([]);

  useEffect(() => {
    if (!open) return;
    setShowMore(false);
    setAdded([]);
    setPicks(
      tasks
        .filter((t) => t.status !== 'done' && t.status !== 'projects' && (isActiveFocusToday(t, today) || (t.isFocus && t.focusDate === tomorrow)))
        // Was schon für morgen vorgemerkt ist, geht vor
        .sort((a, b) => (a.focusDate === tomorrow ? 0 : 1) - (b.focusDate === tomorrow ? 0 : 1))
        .slice(0, MAX_IMPORTANT)
        .map((t) => t.id)
    );
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);

  const { first, rest } = useMemo(() => {
    const firstList = [];
    const restList = [];
    for (const t of tasks) {
      if (['done', 'projects', 'someday'].includes(t.status)) continue;
      const near =
        added.includes(t.id) ||
        isActiveFocusToday(t, today) ||
        wasImportant(t, today) ||
        (t.isFocus && t.focusDate === tomorrow) ||
        t.startDate === tomorrow ||
        (t.dueDate && t.dueDate <= tomorrow && !isDeferred(t, tomorrow));
      if (near) firstList.push(t);
      else if (t.status === 'next' && !isDeferred(t, tomorrow)) restList.push(t);
    }
    return { first: firstList, rest: restList };
  }, [tasks, today, tomorrow, added]);

  const dayEvents = useMemo(
    () => events.filter((e) => e.date === tomorrow).sort(sortEvents),
    [events, tomorrow]
  );
  const firstTimed = dayEvents.find((e) => !e.allDay && e.startTime);

  if (!open) return null;

  const full = picks.length >= MAX_IMPORTANT;
  const toggle = (id) => setPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_IMPORTANT ? prev : [...prev, id]));

  const add = (e) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    const created = onAddTask({ title, status: 'next' });
    setAdded((prev) => [...prev, created.id]);
    if (!full) setPicks((prev) => [...prev, created.id]);
    setText('');
  };

  // Getippt, aber nicht auf + getippt: gehört trotzdem dazu
  const finish = () => {
    const title = text.trim();
    const created = title ? onAddTask({ title, status: 'next' }) : null;
    setText('');
    // Wie beim Plus bleibt die Aufgabe nach „Rückgängig“ in „Zu tun“.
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

      <Section as="h3" title="Morgen wichtig" aside={`${picks.length} von ${MAX_IMPORTANT}`}>
        {dayEvents.length > 0 && (
          <p className="row-text">
            Morgen {dayEvents.length === 1 ? 'ist 1 Termin' : `sind ${dayEvents.length} Termine`}
            {firstTimed ? `, der erste um ${firstTimed.startTime}` : ''}.
          </p>
        )}
        <div className="rack">
          {first.map((t) => (
            <PickRow key={t.id} task={t} picked={picks.includes(t.id)} disabled={full && !picks.includes(t.id)} onToggle={() => toggle(t.id)} />
          ))}
          {showMore &&
            rest.map((t) => (
              <PickRow key={t.id} task={t} picked={picks.includes(t.id)} disabled={full && !picks.includes(t.id)} onToggle={() => toggle(t.id)} />
            ))}
        </div>
        {rest.length > 0 && !showMore && (
          <Disclosure open={false} onToggle={() => setShowMore(true)} label="Mehr aus „Zu tun“" />
        )}
        <form onSubmit={add} className="flex items-center gap-2 border-t border-subtle pt-4">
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
