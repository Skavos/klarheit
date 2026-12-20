import React, { useEffect, useMemo, useState } from 'react';
import { Check, ArrowRight, ArrowLeft, Plus, Link2, ChevronDown, Star, Archive, CalendarClock } from 'lucide-react';
import Sheet from './ui/Sheet';
import TaskCheck from './ui/TaskCheck';
import { DayList } from './ui/Calendar';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskMeta from './TaskMeta';
import {
  toISODate,
  addDays,
  daysBetween,
  isStaleTask,
  isDeferred,
  isActiveFocusToday,
  taskAgeDays,
  formatDate,
  formatDaysAgo,
  formatSince,
  formatDurationHours,
  buildDays
} from '../utils/dates';
import { findProjectSteps } from '../utils/caldav';

const STEPS = ['Inbox leeren', 'Überfälliges & Altlasten', 'Aktive Projekte prüfen', 'Warten prüfen', 'Kommende 7 Tage'];
const RESTING_DAYS = 14;

function EmptyStep({ title, hint, onNext, nextLabel }) {
  return (
    <div className="flex h-full flex-col items-center justify-center space-y-3 px-4 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-focus-soft text-accent">
        <Check className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <p className="font-serif text-lg text-primary">{title}</p>
      {hint && <p className="text-xs text-secondary">{hint}</p>}
      {onNext && (
        <button type="button" onClick={onNext} className="btn btn-secondary">
          {nextLabel}
          <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
        </button>
      )}
    </div>
  );
}

function ReviewItem({ children, actions }) {
  return (
    <div className="rounded-xl border border-subtle bg-canvas p-1.5">
      {children}
      {actions && <div className="flex flex-wrap gap-x-1.5 gap-y-2 px-1.5 pb-1.5 pt-1">{actions}</div>}
    </div>
  );
}

export default function WeeklyReviewSheet({
  open,
  onClose,
  tasks,
  events,
  hiddenCalendars = [],
  lastReviewAt,
  onAddTask,
  onUpdateTask,
  onToggleDone,
  onSelectTask,
  onFollowUp,
  onApplyWeekFocus,
  onFinishReview
}) {
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(null);
  const [projectDraftId, setProjectDraftId] = useState(null);
  const [nextStepText, setNextStepText] = useState('');
  const [showHealthy, setShowHealthy] = useState(false);
  const [showSomeday, setShowSomeday] = useState(false);
  const [focusPicks, setFocusPicks] = useState([]);

  const today = toISODate();
  const weekEndIncl = addDays(today, 6);

  const inbox = useMemo(() => tasks.filter((t) => t.status === 'inbox'), [tasks]);
  const staleOrOverdue = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status !== 'done' &&
          t.status !== 'projects' &&
          ((t.dueDate && t.dueDate < today) || isStaleTask(t, today) || (t.deferCount || 0) >= 2)
      ),
    [tasks, today]
  );

  const projectAnalysis = useMemo(() => {
    const open = tasks.filter((t) => t.status === 'projects');
    const missing = [];
    const healthy = [];
    for (const p of open) {
      const info = findProjectSteps(p, tasks, today);
      const linked = tasks.filter((t) => t.projectId === p.id);
      const lastActivity = [p, ...linked]
        .map((t) => (t.completedAt || t.updatedAt || t.createdAt || '').slice(0, 10))
        .filter(Boolean)
        .sort()
        .pop();
      const restingDays = lastActivity ? daysBetween(lastActivity, today) : 0;
      const entry = { project: p, info, restingDays, resting: restingDays > RESTING_DAYS };
      if (!info.hasAnyStep) missing.push(entry);
      else healthy.push(entry);
    }
    return { total: open.length, missing, healthy, resting: healthy.filter((e) => e.resting) };
  }, [tasks, today]);

  const somedayTasks = useMemo(() => tasks.filter((t) => t.status === 'someday'), [tasks]);

  const waiting = useMemo(
    () => tasks.filter((t) => t.status === 'waiting').sort((a, b) => taskAgeDays(b, today) - taskAgeDays(a, today)),
    [tasks, today]
  );

  const weekDays = useMemo(
    () => buildDays(events.filter((e) => !hiddenCalendars.includes(e.calendarHref)), today, 7),
    [events, hiddenCalendars, today]
  );
  const weekMinutes = weekDays.reduce((s, d) => s + d.bookedMinutes, 0);

  const dueSoon = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'done' && t.dueDate && t.dueDate >= today && t.dueDate <= weekEndIncl)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [tasks, today, weekEndIncl]
  );

  const plannedSoon = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'done' && t.startDate && t.startDate > today && t.startDate <= weekEndIncl)
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [tasks, today, weekEndIncl]
  );

  const focusCandidates = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'next' && !isDeferred(t, today))
        .sort((a, b) => {
          const fa = isActiveFocusToday(a, today) ? 0 : 1;
          const fb = isActiveFocusToday(b, today) ? 0 : 1;
          if (fa !== fb) return fa - fb;
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
        })
        .slice(0, 12),
    [tasks, today]
  );

  // Beim Öffnen: leere Schritte (Inbox, Überfälliges) ohne Klick-Reibung überspringen
  useEffect(() => {
    if (!open) return;
    setFinished(null);
    setShowHealthy(false);
    setShowSomeday(false);
    setProjectDraftId(null);
    setStep(inbox.length > 0 ? 0 : staleOrOverdue.length > 0 ? 1 : 2);
    setFocusPicks(tasks.filter((t) => isActiveFocusToday(t, today)).slice(0, 3).map((t) => t.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const daysSinceLastReview = lastReviewAt ? daysBetween(lastReviewAt, today) : null;
  const isEmptyStep = (i) => (i === 0 && inbox.length === 0) || (i === 1 && staleOrOverdue.length === 0);
  const goNext = () => {
    let n = step + 1;
    while (n < STEPS.length - 1 && isEmptyStep(n)) n += 1;
    setStep(n);
  };

  const addProjectStep = (e, project) => {
    e.preventDefault();
    if (!nextStepText.trim()) return;
    onAddTask({ title: nextStepText.trim(), status: 'next', projectId: project.id });
    setProjectDraftId(null);
    setNextStepText('');
  };

  const toggleFocusPick = (id) =>
    setFocusPicks((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id]));

  const finish = () => {
    onApplyWeekFocus(focusPicks);
    onFinishReview();
    const weekAgo = addDays(today, -6);
    const doneCount = tasks.filter((t) => t.status === 'done' && t.completedAt && t.completedAt >= weekAgo).length;
    setFinished({ doneCount });
  };

  const close = () => {
    setStep(0);
    setFinished(null);
    onClose();
  };

  const eyebrow = (
    <div className="flex items-center gap-2">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-focus" />
      <span className="section-title">Wochencheck</span>
      {daysSinceLastReview !== null && (
        <span className="text-xs tabular-nums text-secondary">zuletzt {formatDaysAgo(daysSinceLastReview)}</span>
      )}
    </div>
  );

  // Peak-End: ruhige Abschlusskarte
  if (finished) {
    return (
      <Sheet
        open
        onClose={close}
        title="Wochencheck erledigt"
        eyebrow={eyebrow}
        showClose={false}
        footer={
          <button type="button" onClick={close} className="btn btn-primary w-full">
            Schließen
          </button>
        }
      >
        <div className="flex flex-col items-center space-y-3 py-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-focus-soft text-accent">
            <Check className="h-6 w-6" strokeWidth={2.2} />
          </span>
          <p className="font-serif text-xl text-primary">
            {finished.doneCount === 1 ? '1 Aufgabe' : `${finished.doneCount} Aufgaben`} diese Woche geschafft.
          </p>
          <p className="text-sm text-secondary">Kopf frei.</p>
        </div>
      </Sheet>
    );
  }

  const progress = (
    <div className="-mx-1 grid grid-cols-5 gap-1" role="tablist" aria-label="Schritte">
      {STEPS.map((label, idx) => (
        <button
          key={label}
          type="button"
          role="tab"
          aria-selected={idx === step}
          aria-label={`Schritt ${idx + 1}: ${label}`}
          onClick={() => setStep(idx)}
          className="flex h-11 items-center px-1"
        >
          <span
            className={`block w-full rounded-full transition-all ${
              idx === step ? 'h-1.5 bg-focus' : idx < step ? 'h-1 bg-focus' : 'h-1 bg-strong'
            }`}
          />
        </button>
      ))}
    </div>
  );

  return (
    <Sheet
      open
      onClose={close}
      fixedHeight
      size="lg"
      eyebrow={eyebrow}
      title={`${step + 1}. ${STEPS[step]}`}
      bodyClassName="space-y-2.5"
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className={`btn btn-ghost -ml-3 ${step === 0 ? 'invisible' : ''}`}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
            Zurück
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={goNext} className="btn btn-secondary">
              Weiter
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </button>
          ) : (
            <button type="button" onClick={finish} className="btn btn-primary">
              <Check className="h-4 w-4" strokeWidth={2.2} />
              Wochencheck abschließen
            </button>
          )}
        </div>
      }
    >
      {progress}

      {/* 1 · Inbox */}
      {step === 0 &&
        (inbox.length === 0 ? (
          <EmptyStep title="Inbox ist leer." hint="Nichts Ungeklärtes offen." onNext={goNext} nextLabel="Weiter" />
        ) : (
          <>
            <p className="pb-1 text-xs text-secondary">Entscheide zügig: nächster Schritt, parken oder unter 2 Min. abhaken.</p>
            {inbox.map((t) => (
              <ReviewItem
                key={t.id}
                actions={
                  <>
                    <button type="button" onClick={() => onUpdateTask(t.id, { status: 'next' })} className="btn btn-sm btn-secondary">
                      <ArrowRight className="h-3.5 w-3.5 text-accent" strokeWidth={1.8} />
                      Nächste
                    </button>
                    <button type="button" onClick={() => onUpdateTask(t.id, { status: 'someday' })} className="btn btn-sm btn-ghost">
                      <Archive className="h-3.5 w-3.5" strokeWidth={1.7} />
                      Parken
                    </button>
                  </>
                }
              >
                <div className="flex items-start">
                  <TaskCheck onToggle={() => onToggleDone(t)} label={`„${t.title}“ sofort erledigt`} />
                  <button type="button" onClick={() => onSelectTask(t)} className="min-h-[44px] min-w-0 flex-1 break-words py-2.5 pr-2 text-left text-sm text-primary">
                    {t.title}
                  </button>
                </div>
              </ReviewItem>
            ))}
          </>
        ))}

      {/* 2 · Überfälliges & Altlasten */}
      {step === 1 &&
        (staleOrOverdue.length === 0 ? (
          <EmptyStep title="Alles aktuell. Keine Altlasten." onNext={goNext} nextLabel="Weiter" />
        ) : (
          <>
            <p className="pb-1 text-xs text-secondary">Ballast ehrlich abbauen: neu planen oder schuldfrei parken.</p>
            {staleOrOverdue.map((t) => (
              <ReviewItem
                key={t.id}
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(t.id, { dueDate: addDays(today, 1), deferCount: (t.deferCount || 0) + 1 })}
                      className="btn btn-sm btn-secondary"
                    >
                      <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.7} />
                      Morgen
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(t.id, { status: 'someday', isFocus: false, dueDate: '', deferCount: 0 })}
                      className="btn btn-sm btn-ghost"
                    >
                      <Archive className="h-3.5 w-3.5" strokeWidth={1.7} />
                      Parken
                    </button>
                  </>
                }
              >
                <button type="button" onClick={() => onSelectTask(t)} className="block w-full px-2 py-2 text-left">
                  <span className="block break-words text-sm text-primary">{t.title}</span>
                  <MetaRow>
                    {t.dueDate && t.dueDate < today ? (
                      <MetaItem tone="warning">Fällig seit {formatDate(t.dueDate, { weekday: true })}</MetaItem>
                    ) : (
                      <MetaItem tone="warning">{formatSince(taskAgeDays(t, today))} unverändert</MetaItem>
                    )}
                    {(t.deferCount || 0) >= 2 && <MetaItem>{t.deferCount}× verschoben</MetaItem>}
                  </MetaRow>
                </button>
              </ReviewItem>
            ))}
          </>
        ))}

      {/* 3 · Aktive Projekte */}
      {step === 2 && (
        <div className="space-y-3">
          {projectAnalysis.total === 0 ? (
            <EmptyStep title="Keine offenen Projekte." />
          ) : (
            <>
              {projectAnalysis.missing.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs text-secondary">
                    {projectAnalysis.missing.length === 1
                      ? 'Dieses Projekt hat noch keinen nächsten Schritt:'
                      : `Diese ${projectAnalysis.missing.length} Projekte brauchen einen nächsten Schritt:`}
                  </p>
                  {projectAnalysis.missing.map(({ project: p, restingDays, resting }) => {
                    const drafting = projectDraftId === p.id;
                    return (
                      <ReviewItem
                        key={p.id}
                        actions={
                          !drafting && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setProjectDraftId(p.id);
                                  setNextStepText('');
                                }}
                                className="btn btn-sm bg-focus-soft text-accent"
                              >
                                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                                Schritt
                              </button>
                              <button type="button" onClick={() => onToggleDone(p)} className="btn btn-sm btn-ghost">
                                <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                Abschließen
                              </button>
                            </>
                          )
                        }
                      >
                        <button type="button" onClick={() => onSelectTask(p)} className="block w-full px-2 py-2 text-left">
                          <span className="block break-words text-sm font-medium text-primary">{p.title}</span>
                          <MetaRow>
                            <MetaItem tone="warning">Kein nächster Schritt</MetaItem>
                            {resting && <MetaItem>{formatSince(restingDays)} ruhig</MetaItem>}
                            {p.dueDate && <MetaItem>Ziel {formatDate(p.dueDate)}</MetaItem>}
                          </MetaRow>
                        </button>
                        {drafting && (
                          <form onSubmit={(e) => addProjectStep(e, p)} className="flex gap-2 px-1.5 pb-1.5">
                            <input
                              type="text"
                              value={nextStepText}
                              onChange={(e) => setNextStepText(e.target.value)}
                              placeholder="Kleinster nächster Schritt …"
                              aria-label={`Nächster Schritt für ${p.title}`}
                              enterKeyHint="done"
                              autoFocus
                              className="input"
                            />
                            <button type="submit" disabled={!nextStepText.trim()} className="btn btn-primary shrink-0">
                              Anlegen
                            </button>
                          </form>
                        )}
                      </ReviewItem>
                    );
                  })}
                </div>
              )}

              {projectAnalysis.resting.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs text-secondary">Ruhen seit über {RESTING_DAYS} Tagen — noch aktuell?</p>
                  {projectAnalysis.resting.map(({ project: p, restingDays }) => (
                    <ReviewItem
                      key={p.id}
                      actions={
                        <>
                          <button type="button" onClick={() => onSelectTask(p)} className="btn btn-sm btn-secondary">
                            Öffnen
                          </button>
                          <button type="button" onClick={() => onUpdateTask(p.id, { status: 'someday' })} className="btn btn-sm btn-ghost">
                            <Archive className="h-3.5 w-3.5" strokeWidth={1.7} />
                            Nach „Später“
                          </button>
                        </>
                      }
                    >
                      <div className="px-2 py-2">
                        <span className="block break-words text-sm text-primary">{p.title}</span>
                        <MetaRow>
                          <MetaItem tone="warning">{formatSince(restingDays)} ruhig</MetaItem>
                        </MetaRow>
                      </div>
                    </ReviewItem>
                  ))}
                </div>
              )}

              {projectAnalysis.healthy.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-subtle bg-canvas">
                  <button
                    type="button"
                    onClick={() => setShowHealthy((v) => !v)}
                    aria-expanded={showHealthy}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-3 text-left hover:bg-elevated/60"
                  >
                    <span className="inline-flex items-center gap-2 text-xs text-secondary">
                      <Check className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2.2} />
                      {projectAnalysis.missing.length === 0
                        ? `Alle ${projectAnalysis.healthy.length} Projekte haben einen nächsten Schritt`
                        : `${projectAnalysis.healthy.length} versorgte Projekte`}
                    </span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${showHealthy ? 'rotate-180' : ''}`} />
                  </button>
                  {showHealthy && (
                    <div className="space-y-2 border-t border-subtle px-3 pb-3 pt-2">
                      {projectAnalysis.healthy.map(({ project: p, info }) => (
                        <div key={p.id} className="space-y-1 rounded-lg bg-surface p-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="break-words text-sm text-primary">{p.title}</p>
                            {p.dueDate && <span className="shrink-0 text-xs tabular-nums text-secondary">{formatDate(p.dueDate)}</span>}
                          </div>
                          {info.all.slice(0, 3).map(({ task: st, explicit }) => (
                            <div key={st.id} className="flex items-center justify-between gap-2 text-xs text-secondary">
                              <span className="min-w-0 truncate">↳ {st.title}</span>
                              {!explicit && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateTask(st.id, { projectId: p.id })}
                                  className="btn btn-sm btn-ghost shrink-0"
                                >
                                  <Link2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                  Verknüpfen
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {somedayTasks.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-subtle bg-canvas">
              <button
                type="button"
                onClick={() => setShowSomeday((v) => !v)}
                aria-expanded={showSomeday}
                className="flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-3 text-left hover:bg-elevated/60"
              >
                <span className="text-xs text-secondary">Später-Liste kurz ansehen ({somedayTasks.length})</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-secondary transition-transform ${showSomeday ? 'rotate-180' : ''}`} />
              </button>
              {showSomeday && (
                <div className="divide-y divide-subtle border-t border-subtle">
                  {somedayTasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-2 py-1 pl-3.5 pr-1.5">
                      <span className="min-w-0 break-words py-2 text-sm text-primary">{t.title}</span>
                      <button type="button" onClick={() => onUpdateTask(t.id, { status: 'next' })} className="btn btn-sm btn-ghost shrink-0">
                        Aktivieren
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4 · Warten prüfen */}
      {step === 3 &&
        (waiting.length === 0 ? (
          <EmptyStep title="Keine offenen „Warten“-Einträge." onNext={goNext} nextLabel="Weiter" />
        ) : (
          <>
            <p className="pb-1 text-xs text-secondary">Muss irgendwo kurz nachgehakt werden – oder ist etwas bereits erledigt?</p>
            {waiting.map((t) => (
              <ReviewItem
                key={t.id}
                actions={
                  <div className="grid w-full grid-cols-2 gap-2">
                    <button type="button" onClick={() => onFollowUp(t)} className="btn btn-secondary">
                      Nachhaken
                    </button>
                    <button type="button" onClick={() => onToggleDone(t)} className="btn btn-ghost border border-subtle">
                      <Check className="h-4 w-4" strokeWidth={2} />
                      Erledigt
                    </button>
                  </div>
                }
              >
                <button type="button" onClick={() => onSelectTask(t)} className="block w-full px-2 py-2 text-left">
                  <span className="block break-words text-sm text-primary">{t.title}</span>
                  <TaskMeta task={t} variant="waiting" />
                </button>
              </ReviewItem>
            ))}
          </>
        ))}

      {/* 5 · Kommende 7 Tage → Brücke ins Handeln */}
      {step === 4 && (
        <div className="space-y-6">
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between">
              <h3 className="section-title">Termine</h3>
              {weekMinutes > 0 && (
                <span className="text-xs tabular-nums text-secondary">{formatDurationHours(weekMinutes, { approx: true })} belegt</span>
              )}
            </div>
            <DayList days={weekDays} />
          </section>

          <section className="space-y-2">
            <h3 className="section-title">Anstehende Fälligkeiten (nächste 7 Tage)</h3>
            {dueSoon.length === 0 ? (
              <p className="text-sm text-secondary">Nichts fällig in den nächsten 7 Tagen.</p>
            ) : (
              <div className="card divide-y divide-subtle overflow-hidden bg-canvas">
                {dueSoon.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTask(t)}
                    className="flex min-h-[44px] w-full items-baseline justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-elevated"
                  >
                    <span className="min-w-0 break-words text-sm text-primary">
                      {t.status === 'projects' && <span className="mr-1.5 text-xs text-secondary">Projekt</span>}
                      {t.title}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-secondary">
                      {formatDate(t.dueDate, { weekday: true, relative: true })}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {plannedSoon.length > 0 && (
            <section className="space-y-2">
              <h3 className="section-title">Wiedervorlagen</h3>
              <div className="card divide-y divide-subtle overflow-hidden bg-canvas">
                {plannedSoon.map((t) => (
                  <div key={t.id} className="flex min-h-[44px] items-baseline justify-between gap-3 px-3.5 py-2.5">
                    <span className="min-w-0 break-words text-sm text-primary">{t.title}</span>
                    <span className="shrink-0 text-xs tabular-nums text-secondary">{formatDate(t.startDate, { weekday: true })}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h3 className="section-title">Fokus für den Wochenstart</h3>
              <span className="text-xs tabular-nums text-secondary">{focusPicks.length} / 3</span>
            </div>
            <p className="text-xs text-secondary">Optional: bis zu drei Aufgaben für den Start vormerken.</p>
            {focusCandidates.length === 0 ? (
              <p className="text-sm text-secondary">Keine offenen Aufgaben in „Nächste“.</p>
            ) : (
              <div className="card divide-y divide-subtle overflow-hidden bg-canvas">
                {focusCandidates.map((t) => {
                  const picked = focusPicks.includes(t.id);
                  const disabled = !picked && focusPicks.length >= 3;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleFocusPick(t.id)}
                      aria-pressed={picked}
                      disabled={disabled}
                      className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left transition-colors hover:bg-elevated ${
                        disabled ? 'opacity-50' : ''
                      }`}
                    >
                      <span className="min-w-0 break-words text-sm text-primary">{t.title}</span>
                      <Star
                        className={`h-[18px] w-[18px] shrink-0 ${picked ? 'text-accent' : 'text-secondary'}`}
                        strokeWidth={1.7}
                        fill={picked ? 'currentColor' : 'none'}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </Sheet>
  );
}
