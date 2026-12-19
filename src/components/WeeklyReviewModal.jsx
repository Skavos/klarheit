import React, { useState } from 'react';
import { X, Check, ArrowRight, Plus, Trash2, Link2 } from 'lucide-react';
import {
  toISODate,
  addDays,
  daysBetween,
  isStaleTask,
  taskAgeDays,
  formatShortDate,
  calcBookedMinutes,
  formatDurationHours
} from '../utils/dates';
import { findProjectSteps } from '../utils/caldav';

const STEPS = [
  '1. Inbox leeren',
  '2. Überfälliges & Altlasten',
  '3. Aktive Projekte prüfen',
  '4. Warten auf prüfen',
  '5. Kommende 7 Tage'
];

export default function WeeklyReviewModal({
  open,
  onClose,
  tasks,
  events,
  lastReviewAt,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onFinishReview
}) {
  const [step, setStep] = useState(0);
  const [projectDraftId, setProjectDraftId] = useState(null);
  const [nextStepText, setNextStepText] = useState('');
  const [addedStepsFor, setAddedStepsFor] = useState({});

  const today = toISODate();
  const weekEnd = addDays(today, 7);

  if (!open) return null;

  const inbox = tasks.filter((t) => t.status === 'inbox');
  const staleOrOverdue = tasks.filter(
    (t) =>
      t.status !== 'done' &&
      ((t.dueDate && t.dueDate < today) || isStaleTask(t, today) || (t.deferCount || 0) >= 2)
  );
  const projects = tasks.filter((t) => t.status === 'projects');
  const waiting = tasks.filter((t) => t.status === 'waiting');
  const upcomingEvents = events
    .filter((e) => e.date >= today && e.date <= weekEnd)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  const totalWeekMinutes = upcomingEvents.reduce((sum, ev) => {
    const mins = calcBookedMinutes([ev]);
    return sum + mins;
  }, 0);
  const plannedSoon = tasks
    .filter(
      (t) =>
        t.status !== 'done' &&
        t.startDate &&
        t.startDate > today &&
        t.startDate <= weekEnd
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const daysSinceLastReview = lastReviewAt ? daysBetween(lastReviewAt, today) : null;

  const handleAddProjectNextStep = (e, project) => {
    e.preventDefault();
    if (!nextStepText.trim()) return;
    onAddTask({
      title: nextStepText.trim(),
      status: 'next',
      projectId: project.id
    });
    setAddedStepsFor((prev) => ({ ...prev, [project.id]: true }));
    setProjectDraftId(null);
    setNextStepText('');
  };

  const finish = () => {
    onFinishReview();
    setStep(0);
    setAddedStepsFor({});
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-paper-surface dark:bg-obsidian-surface border-t sm:border border-paper-border dark:border-obsidian-border sm:rounded-lg p-5 space-y-5 max-h-[88vh] flex flex-col safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent dark:text-accent-dark">
                5-Minuten-Wochencheck
              </span>
              {daysSinceLastReview !== null && (
                <span className="text-[11px] text-ink-muted dark:text-chalk-muted tabular-nums">
                  · zuletzt {daysSinceLastReview === 0 ? 'heute' : `vor ${daysSinceLastReview} Tagen`}
                </span>
              )}
            </div>
            <h3 className="text-base font-semibold text-ink dark:text-chalk mt-0.5">
              {STEPS[step]}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* 5-Schritt-Fortschrittsbalken */}
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={STEPS[idx]}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step
                  ? 'bg-ink dark:bg-chalk'
                  : 'bg-paper-border dark:bg-obsidian-border'
              }`}
            />
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 min-h-[200px]">
          {/* Schritt 1: Inbox */}
          {step === 0 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Entscheide zügig: Nächster Schritt, Parken, unter 2 Min. abhaken oder streichen.
              </p>
              {inbox.length === 0 ? (
                <p className="py-8 text-sm text-center text-ink-muted dark:text-chalk-muted">
                  Inbox ist bereits leer.
                </p>
              ) : (
                inbox.map((t) => (
                  <div
                    key={t.id}
                    className="py-2.5 border-b border-paper-border dark:border-obsidian-border flex items-center justify-between gap-2"
                  >
                    <span className="text-sm text-ink dark:text-chalk min-w-0 truncate">
                      {t.title}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateTask(t.id, { status: 'next' })}
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                      >
                        Nächste
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateTask(t.id, { status: 'someday' })}
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary"
                      >
                        Parken
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateTask(t.id, { status: 'done' })}
                        title="Sofort erledigt"
                        className="p-1 text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(t)}
                        title="Löschen"
                        className="p-1 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {/* Schritt 2: Überfälliges & Altlasten */}
          {step === 1 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Ballast ehrlich abbauen: neu einplanen, in Irgendwann parken oder streichen – ohne Schuldgefühle.
              </p>
              {staleOrOverdue.length === 0 ? (
                <p className="py-8 text-sm text-center text-ink-muted dark:text-chalk-muted">
                  Alles aktuell. Keine Altlasten.
                </p>
              ) : (
                staleOrOverdue.map((t) => (
                  <div
                    key={t.id}
                    className="py-2.5 border-b border-paper-border dark:border-obsidian-border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-ink dark:text-chalk truncate">{t.title}</p>
                      <p className="text-xs text-ink-muted dark:text-chalk-muted tabular-nums">
                        {[
                          t.dueDate && t.dueDate < today
                            ? `Fällig: ${formatShortDate(t.dueDate)}`
                            : `Seit ${taskAgeDays(t, today)} Tagen offen`,
                          (t.deferCount || 0) >= 2 ? `${t.deferCount}× verschoben` : ''
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTask(t.id, {
                            dueDate: addDays(today, 1),
                            deferCount: (t.deferCount || 0) + 1
                          })
                        }
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                      >
                        Morgen
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTask(t.id, {
                            status: 'someday',
                            isFocus: false,
                            dueDate: '',
                            deferCount: 0
                          })
                        }
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary"
                      >
                        Parken
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(t)}
                        title="Streichen"
                        className="p-1 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {/* Schritt 3: Aktive Projekte prüfen (mit Live-Erkennung verknüpfter Schritte!) */}
          {step === 2 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Vorhandene nächste & geplante Schritte werden automatisch angezeigt. Konzentriere dich nur auf Projekte ohne nächsten Schritt.
              </p>
              {projects.length === 0 ? (
                <p className="py-8 text-sm text-center text-ink-muted dark:text-chalk-muted">
                  Keine offenen Projekte in der Liste „Projekte“.
                </p>
              ) : (
                projects.map((p) => {
                  const isDrafting = projectDraftId === p.id;
                  const stepInfo = findProjectSteps(p, tasks, today);
                  const previewSteps = [
                    ...stepInfo.activeNext.map((s) => ({ ...s, kind: 'next' })),
                    ...stepInfo.plannedOrWaiting.map((s) => ({
                      ...s,
                      kind: s.task.status === 'waiting' ? 'waiting' : 'planned'
                    }))
                  ];
                  return (
                    <div
                      key={p.id}
                      className="py-2.5 border-b border-paper-border dark:border-obsidian-border space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <p className="text-sm font-medium text-ink dark:text-chalk truncate">
                              {p.title}
                            </p>
                            {p.dueDate && (
                              <span className="text-[11px] tabular-nums text-ink-muted dark:text-chalk-muted shrink-0">
                                {formatShortDate(p.dueDate)}
                              </span>
                            )}
                          </div>

                          {!stepInfo.hasAnyStep && !addedStepsFor[p.id] ? (
                            <p className="mt-1 text-xs font-medium text-accent dark:text-accent-dark">
                              Kein nächster Schritt
                            </p>
                          ) : (
                            <div className="mt-1 space-y-1">
                              {previewSteps.slice(0, 3).map(({ task: st, explicit, kind }) => (
                                <div
                                  key={st.id}
                                  className="flex items-center justify-between gap-2 text-xs text-ink-secondary dark:text-chalk-secondary"
                                >
                                  <span className="truncate">
                                    ↳{' '}
                                    {kind === 'planned' && st.startDate
                                      ? `Geplant (${formatShortDate(st.startDate)}): `
                                      : kind === 'waiting'
                                        ? 'Warten: '
                                        : ''}
                                    {st.title}
                                  </span>
                                  {!explicit && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateTask(st.id, { projectId: p.id })
                                      }
                                      title="Fest mit diesem Projekt verknüpfen (in Nextcloud speichern)"
                                      className="inline-flex items-center gap-0.5 text-[11px] text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk shrink-0"
                                    >
                                      <Link2 className="h-3 w-3" strokeWidth={1.7} />
                                      Verknüpfen
                                    </button>
                                  )}
                                </div>
                              ))}
                              {previewSteps.length > 3 && (
                                <p className="text-[11px] text-ink-muted dark:text-chalk-muted">
                                  + {previewSteps.length - 3} weitere Schritte
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setProjectDraftId(isDrafting ? null : p.id);
                              setNextStepText('');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                          >
                            <Plus className="h-3 w-3" strokeWidth={1.8} />
                            Schritt
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateTask(p.id, { status: 'done' })}
                            title="Projekt abschließen"
                            className="p-1 text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={1.8} />
                          </button>
                        </div>
                      </div>

                      {isDrafting && (
                        <form
                          onSubmit={(e) => handleAddProjectNextStep(e, p)}
                          className="flex gap-1.5"
                        >
                          <input
                            type="text"
                            value={nextStepText}
                            onChange={(e) => setNextStepText(e.target.value)}
                            placeholder={`Kleinster nächster Schritt für „${p.title}“ …`}
                            autoFocus
                            className="flex-1 px-2 py-1 text-xs bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
                          />
                          <button
                            type="submit"
                            className="px-2.5 py-1 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
                          >
                            Anlegen
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}

          {/* Schritt 4: Warten auf */}
          {step === 3 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Muss irgendwo kurz nachgehakt werden – oder ist etwas bereits erledigt?
              </p>
              {waiting.length === 0 ? (
                <p className="py-8 text-sm text-center text-ink-muted dark:text-chalk-muted">
                  Keine offenen „Warten auf“-Einträge.
                </p>
              ) : (
                waiting.map((t) => (
                  <div
                    key={t.id}
                    className="py-2.5 border-b border-paper-border dark:border-obsidian-border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-ink dark:text-chalk truncate">{t.title}</p>
                      <p className="text-xs text-ink-muted dark:text-chalk-muted tabular-nums">
                        {t.waitingFor || 'Offen'} · {taskAgeDays(t, today)} Tage
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTask(t.id, {
                            status: 'next',
                            title: t.title.startsWith('Nachhaken:')
                              ? t.title
                              : `Nachhaken: ${t.title}`
                          })
                        }
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
                      >
                        Nachhaken
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateTask(t.id, { status: 'done' })}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                      >
                        <Check className="h-3 w-3" />
                        Erledigt
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {/* Schritt 5: Kommende 7 Tage */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <div className="flex items-baseline justify-between mb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary dark:text-chalk-secondary">
                    Termine (7 Tage)
                  </p>
                  {totalWeekMinutes > 0 && (
                    <span className="text-[11px] tabular-nums text-ink-muted dark:text-chalk-muted">
                      ca. {formatDurationHours(totalWeekMinutes)} geblockt
                    </span>
                  )}
                </div>
                {upcomingEvents.length === 0 ? (
                  <p className="text-sm text-ink-muted dark:text-chalk-muted">Keine Termine.</p>
                ) : (
                  upcomingEvents.map((e) => (
                    <div
                      key={e.id}
                      className="py-1.5 text-sm flex justify-between gap-3 border-b border-paper-border dark:border-obsidian-border last:border-b-0"
                    >
                      <span className="text-ink dark:text-chalk truncate">{e.title}</span>
                      <span className="text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary shrink-0">
                        {formatShortDate(e.date)}
                        {!e.allDay && e.startTime ? ` · ${e.startTime}` : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary dark:text-chalk-secondary mb-2">
                  Wiedervorlagen (7 Tage)
                </p>
                {plannedSoon.length === 0 ? (
                  <p className="text-sm text-ink-muted dark:text-chalk-muted">
                    Keine geplanten Aufgaben in den nächsten 7 Tagen.
                  </p>
                ) : (
                  plannedSoon.map((t) => (
                    <div
                      key={t.id}
                      className="py-1.5 text-sm flex justify-between gap-3 border-b border-paper-border dark:border-obsidian-border last:border-b-0"
                    >
                      <span className="text-ink dark:text-chalk truncate">{t.title}</span>
                      <span className="text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary shrink-0">
                        Ab {formatShortDate(t.startDate)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-paper-border dark:border-obsidian-border">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="text-xs text-ink-secondary dark:text-chalk-secondary disabled:opacity-30"
          >
            Zurück
          </button>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
            >
              Weiter
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.8} />
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-medium bg-accent text-white rounded"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2} />
              Wochencheck abschließen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
