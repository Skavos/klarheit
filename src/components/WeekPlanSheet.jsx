import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import { useDraft } from '../hooks/useDraft';
import PickRow from './ui/PickRow';
import Disclosure from './ui/Disclosure';
import { Rows, TextRow } from './ui/Rows';
import { WHEN_WHERE_HINT } from './TaskSheet';
import {
  toISODate,
  buildDays,
  dayInWords,
  dayParts,
  formatDate,
  importantDay,
  isDeferred,
  planWeekDays,
  suggestDays,
  wasImportant,
  deadlineOf,
  byDate
} from '../utils/dates';
import { MAX_PICKED, daysInWords, groupOf } from '../utils/today';

const TITLES = ['Was soll fertig werden?', 'Wann passt es?'];
const SHORT_LIST = 6;

/**
 * Woche planen: aussuchen, was fertig werden soll, dann jedem einen Tag geben. Die Termine stehen beim Tag dabei.
 * An dem Tag steht sie ausgesucht auf „Heute“; die Frist ändert sich nie. Höchstens drei am Tag, wie überall.
 * Wochenplanung und „Wann und wo“: siehe docs/ENTSCHEIDUNGEN.md.
 */
export default function WeekPlanSheet({ open, resume = false, onClose, onDiscard, from, tasks, events, projectNames, onAddTask, onPlan }) {
  const today = toISODate();
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState([]);
  const [initial, setInitial] = useState([]);
  const [plans, setPlans] = useState({}); // id → { date, whenWhere }
  const [added, setAdded] = useState([]);
  const [text, setText] = useDraft('wochenplanung');
  const [showAll, setShowAll] = useState(false);

  const weekDates = useMemo(() => planWeekDays(from), [from]);
  const lastDay = weekDates[weekDates.length - 1];

  useEffect(() => {
    // Aus Versehen zugetippt und weitergeplant: alles steht noch da
    if (!open || resume) return;
    const already = tasks.filter((t) => t.status !== 'projects' && weekDates.includes(importantDay(t, today))).map((t) => t.id);
    setStep(0);
    setPicks(already);
    setInitial(already);
    setPlans({});
    setAdded([]);
    setShowAll(false);
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Schon Eingeplantes, Übriges und nahe Fristen zuerst. Was ohnehin von selbst kommt, fehlt.
  const candidates = useMemo(() => {
    const rank = (t) => {
      if (initial.includes(t.id) || added.includes(t.id)) return 0;
      if (wasImportant(t, today) || importantDay(t, today)) return 1;
      return deadlineOf(t) && deadlineOf(t) <= lastDay ? 2 : 3;
    };
    return tasks
      .filter((t) => (['inbox', 'next'].includes(t.status) && groupOf(t, today) !== 'comes' && !isDeferred(t, lastDay)) || (!['done', 'projects', 'someday'].includes(t.status) && rank(t) < 2))
      .sort((a, b) => rank(a) - rank(b) || byDate(a, b));
  }, [tasks, initial, added, today, lastDay]);

  if (!open) return null;

  // Unterwegs geöffnet und abgehakt oder gelöscht? Dann ist es auch hier nicht mehr dabei
  const picked = picks.map((id) => tasks.find((t) => t.id === id && t.status !== 'done')).filter(Boolean);
  const full = picked.length >= weekDates.length * MAX_PICKED;
  const toggle = (id) => setPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const setPlan = (id, patch) => setPlans((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  const countOn = (date) => picked.filter((t) => plans[t.id]?.date === date).length;

  const addTyped = () => {
    const title = text.trim();
    if (!title) return null;
    const created = onAddTask({ title, status: 'next' });
    setAdded((prev) => [...prev, created.id]);
    if (!full) setPicks((prev) => [...prev, created.id]);
    setText('');
    return full ? null : created;
  };

  const add = (e) => {
    e.preventDefault();
    addTyped();
  };

  const planned = step === 1 || picks.length !== initial.length || picks.some((id) => !initial.includes(id));
  const close = () => {
    if (planned || text.trim()) onDiscard();
    onClose();
  };

  const finish = () =>
    onPlan(
      picked.map((t) => ({ id: t.id, date: plans[t.id].date, whenWhere: plans[t.id].whenWhere })),
      initial.filter((id) => !picks.includes(id))
    );

  const next = () => {
    if (step === 1) return finish();
    // Getippt, aber nicht auf + getippt: gehört trotzdem dazu
    const typed = addTyped();
    const chosen = typed ? [...picked, typed] : picked;
    if (chosen.length === 0) return finish();
    // Schon gewählte Tage bleiben beim Vor und Zurück; der Vorschlag rechnet sie mit
    const placed = chosen.map((t) => (plans[t.id] ? { ...t, isFocus: true, focusDate: plans[t.id].date, startDate: '' } : t));
    const booked = Object.fromEntries(buildDays(events, weekDates[0], weekDates.length).map((d) => [d.date, d.bookedMinutes]));
    const suggested = suggestDays(placed, weekDates, { today, booked, max: MAX_PICKED });
    setPlans((prev) => Object.fromEntries(chosen.map((t) => [t.id, prev[t.id] || { date: suggested[t.id], whenWhere: t.whenWhere || '' }])));
    setStep(1);
  };

  // Eine einzelne Zeile hinter „Mehr“ zu verstecken spart nichts
  const short = Math.max(SHORT_LIST, initial.length + added.length);
  const visible = showAll || candidates.length <= short + 1 ? candidates : candidates.slice(0, short);
  const inWords = step === 1 ? Object.fromEntries(daysInWords(events, [], weekDates[0], weekDates.length).map((d) => [d.date, d.events])) : {};

  return (
    <Sheet
      key={step}
      open
      onClose={close}
      fixedHeight
      size="lg"
      eyebrow={
        <p className="text-sm tabular-nums text-secondary">
          Woche planen, {formatDate(weekDates[0])} bis {formatDate(lastDay)}
        </p>
      }
      title={TITLES[step]}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          {step === 1 ? (
            <button type="button" onClick={() => setStep(0)} className="btn btn-ghost -ml-4">
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
              Zurück
            </button>
          ) : (
            <span />
          )}
          <button type="button" onClick={next} className="btn btn-primary min-w-[120px]">
            {step === 1 ? 'Übernehmen' : picked.length === 0 && !text.trim() ? 'Nichts einplanen' : 'Weiter'}
          </button>
        </div>
      }
    >
      {step === 0 && (
        <>
          <div className="rack">
            {visible.map((t) => (
              <PickRow key={t.id} task={t} projectName={projectNames[t.projectId]} picked={picks.includes(t.id)} disabled={full && !picks.includes(t.id)} onToggle={() => toggle(t.id)} />
            ))}
          </div>
          {visible.length < candidates.length && <Disclosure open={false} onToggle={() => setShowAll(true)} label="Mehr aus der Liste" />}
          <form onSubmit={add} className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Etwas Neues für die Woche"
              aria-label="Etwas Neues für die Woche"
              enterKeyHint="done"
              className="input"
            />
            <button type="submit" disabled={!text.trim()} aria-label="Hinzufügen" className="btn btn-secondary w-[48px] shrink-0 px-0">
              <Plus className="h-5 w-5" strokeWidth={2} />
            </button>
          </form>
        </>
      )}

      {step === 1 && (
        <>
          <p className="text-sm text-secondary">An diesem Tag steht sie auf „Heute“, höchstens drei am Tag.</p>
          {picked.map((t) => {
            const { date, whenWhere = '' } = plans[t.id] || {};
            // Steht der Tag schon, ändert sich nichts und es gibt nichts dazuzusagen
            const changes = importantDay(t, today) !== date;
            const deadline = deadlineOf(t);
            const notes = [
              inWords[date] && `Termine: ${inWords[date]}`,
              changes && isDeferred(t, date) && `Rückt von ${dayInWords(t.startDate, today)} auf diesen Tag.`,
              deadline && deadline < date && (t.dueDate
                ? `Die Frist ${deadline < today ? 'war' : 'ist'} schon ${dayInWords(deadline, today)}.`
                : `Die Frist vom Projekt ${deadline < today ? 'war' : 'ist'} schon ${dayInWords(deadline, today)}.`)
            ].filter(Boolean);
            return (
              <section key={t.id} className="space-y-2 pt-1">
                <h3 className="break-words text-base font-semibold leading-snug text-primary">{t.title}</h3>
                <div role="group" aria-label={`Tag für „${t.title}“`} className="flex flex-wrap gap-[3px]">
                  {weekDates.map((d) => {
                    const { weekday, day } = dayParts(d);
                    const active = date === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${weekday}, ${day}.`}
                        disabled={!active && countOn(d) >= MAX_PICKED}
                        onClick={() => setPlan(t.id, { date: d })}
                        className={`flex min-h-[52px] min-w-[2.5rem] flex-1 flex-col items-center justify-center rounded-lg text-sm leading-tight tabular-nums disabled:text-muted disabled:line-through ${
                          active ? 'bg-focus font-semibold text-on-accent' : 'bg-elevated text-primary'
                        }`}
                      >
                        <span>{weekday.slice(0, 2)}</span>
                        <span>{day}</span>
                      </button>
                    );
                  })}
                </div>
                {notes.map((n) => (
                  <p key={n} className="text-sm leading-snug text-secondary">
                    {n}
                  </p>
                ))}
                <Rows>
                  <TextRow label="Wann und wo" value={whenWhere} placeholder={WHEN_WHERE_HINT} onChange={(v) => setPlan(t.id, { whenWhere: v })} />
                </Rows>
              </section>
            );
          })}
        </>
      )}
    </Sheet>
  );
}
