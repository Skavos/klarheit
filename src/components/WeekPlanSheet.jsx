import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import PickRow from './ui/PickRow';
import { DayList } from './ui/Calendar';
import { MAX_IMPORTANT } from './TodayView';
import {
  toISODate,
  addDays,
  buildDays,
  dayParts,
  formatDate,
  isActiveFocusToday,
  isStaleFocus,
  isUpcomingFocus,
  planWeekDays,
  suggestDays,
  tasksOnDay
} from '../utils/dates';

const TITLES = ['Das steht schon fest', 'Was soll fertig werden?', 'Wann passt es?'];
const SHORT_LIST = 6;

/**
 * Woche planen: Überblick → höchstens drei Vorhaben → Tag, Ort und Ausweichplan.
 * Kurzes Planen zu Wochenbeginn (Ziele, Schritte, Ausweichpläne) verringerte in einem Feldexperiment
 * Unerledigtes und Grübeln (Uhlig u. a. 2023, siehe docs/UX-PRUEFUNG.md).
 * Aufräumen der Listen ist davon getrennt und freiwillig.
 */
export default function WeekPlanSheet({ open, onClose, tasks, events, hiddenCalendars = [], onAddTask, onApply }) {
  const today = toISODate();
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState([]);
  const [initial, setInitial] = useState([]);
  const [plans, setPlans] = useState({}); // id → { date, whenWhere, planB }
  const [added, setAdded] = useState([]);
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);

  const weekDates = useMemo(() => planWeekDays(today), [today]);
  const lastDay = weekDates[weekDates.length - 1];

  const days = useMemo(
    () =>
      open
        ? buildDays(
            events.filter((e) => !hiddenCalendars.includes(e.calendarHref)),
            weekDates[0],
            weekDates.length
          ).map((d) => ({ ...d, tasks: tasksOnDay(tasks, d.date) }))
        : [],
    [open, events, hiddenCalendars, tasks, weekDates]
  );

  const plannedDay = (t) => {
    if (isActiveFocusToday(t, today)) return today;
    return isUpcomingFocus(t, today) ? t.focusDate : '';
  };

  useEffect(() => {
    if (!open) return;
    const already = tasks
      .filter((t) => weekDates.includes(plannedDay(t)))
      .slice(0, MAX_IMPORTANT)
      .map((t) => t.id);
    setStep(0);
    setPicks(already);
    setInitial(already);
    setPlans({});
    setAdded([]);
    setText('');
    setShowAll(false);
    // Nur beim Öffnen vorbelegen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Schon Eingeplantes, Übriges und bald Fälliges zuerst
  const candidates = useMemo(() => {
    const rank = (t) => {
      if (initial.includes(t.id) || added.includes(t.id)) return 0;
      if (isStaleFocus(t, today)) return 1;
      return t.dueDate && t.dueDate <= lastDay ? 2 : 3;
    };
    return tasks
      .filter((t) => t.status === 'next' && !(t.startDate > lastDay))
      .sort((a, b) => rank(a) - rank(b) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }, [tasks, initial, added, today, lastDay]);

  if (!open) return null;

  const full = picks.length >= MAX_IMPORTANT;
  const toggle = (id) => setPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_IMPORTANT ? prev : [...prev, id]));
  const picked = picks.map((id) => tasks.find((t) => t.id === id)).filter(Boolean);
  const setPlan = (id, patch) => setPlans((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const add = (e) => {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    const created = onAddTask({ title, status: 'next' });
    setAdded((prev) => [...prev, created.id]);
    if (!full) setPicks((prev) => [...prev, created.id]);
    setText('');
  };

  const apply = () => {
    onApply(
      picked.map((t) => ({ id: t.id, ...plans[t.id] })),
      initial.filter((id) => !picks.includes(id))
    );
    onClose();
  };

  const next = () => {
    if (step === 1 && picks.length === 0) return apply();
    if (step === 1) {
      const suggested = suggestDays(picked, tasks, weekDates, today);
      setPlans((prev) =>
        Object.fromEntries(
          picked.map((t) => [t.id, prev[t.id] || { date: suggested[t.id], whenWhere: t.whenWhere || '', planB: t.planB || '' }])
        )
      );
    }
    if (step === 2) return apply();
    setStep(step + 1);
  };

  const visible = showAll ? candidates : candidates.slice(0, SHORT_LIST);

  return (
    <Sheet
      open
      onClose={onClose}
      fixedHeight
      size="lg"
      eyebrow={
        <p className="text-sm tabular-nums text-secondary">
          {formatDate(weekDates[0])} bis {formatDate(lastDay)}, Schritt {step + 1} von 3
        </p>
      }
      title={TITLES[step]}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setStep(step - 1)} className={`btn btn-ghost -ml-3 ${step === 0 ? 'invisible' : ''}`}>
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            Zurück
          </button>
          <button type="button" onClick={next} className="btn btn-primary min-w-[120px]">
            {step === 2 ? 'Festlegen' : step === 1 && picks.length === 0 ? 'Ohne Auswahl fertig' : 'Weiter'}
          </button>
        </div>
      }
    >
      {step === 0 && <DayList days={days} />}

      {step === 1 && (
        <div className="space-y-3">
          <p className="text-sm text-secondary">Höchstens drei. Alles andere darf, muss aber nicht.</p>
          <div className="rack">
            {visible.map((t) => (
              <PickRow key={t.id} task={t} picked={picks.includes(t.id)} disabled={full && !picks.includes(t.id)} onToggle={() => toggle(t.id)} />
            ))}
          </div>
          {candidates.length > SHORT_LIST && !showAll && (
            <button type="button" onClick={() => setShowAll(true)} className="btn btn-sm btn-ghost -ml-3">
              Mehr anzeigen
              <ChevronDown className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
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
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {picked.map((t) => {
            const plan = plans[t.id] || {};
            return (
              <section key={t.id} className="strip space-y-3 p-3.5">
                <h3 className="break-words text-base font-semibold leading-snug text-primary">{t.title}</h3>
                <div role="group" aria-label={`Tag für „${t.title}“`} className="flex flex-wrap gap-[3px]">
                  {weekDates.map((d) => {
                    const { weekday, day } = dayParts(d);
                    const active = plan.date === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${weekday}, ${day}.`}
                        onClick={() => setPlan(t.id, { date: d })}
                        className={`flex min-h-[52px] min-w-[2.5rem] flex-1 flex-col items-center justify-center rounded-md text-sm leading-tight tabular-nums ${
                          active ? 'bg-focus font-semibold text-on-accent' : 'bg-elevated text-primary'
                        }`}
                      >
                        <span>{weekday.slice(0, 2)}</span>
                        <span>{day}</span>
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={plan.whenWhere || ''}
                  onChange={(e) => setPlan(t.id, { whenWhere: e.target.value })}
                  placeholder="Wann und wo? (freiwillig)"
                  aria-label={`Wann und wo: ${t.title}`}
                  enterKeyHint="next"
                  className="input"
                />
                {/* Erst wenn der eigentliche Plan steht; sonst sind es zu viele Felder auf einmal */}
                {((plan.whenWhere || '').trim() || plan.planB) && (
                  <input
                    type="text"
                    value={plan.planB || ''}
                    onChange={(e) => setPlan(t.id, { planB: e.target.value })}
                    placeholder="Falls etwas dazwischenkommt …"
                    aria-label={`Falls etwas dazwischenkommt: ${t.title}`}
                    enterKeyHint="done"
                    className="input"
                  />
                )}
              </section>
            );
          })}
        </div>
      )}
    </Sheet>
  );
}
