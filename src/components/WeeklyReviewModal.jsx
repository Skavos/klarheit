import React, { useState } from 'react';
import { X, Check, ArrowRight } from 'lucide-react';
import {
  toISODate,
  addDays,
  isStaleTask,
  taskAgeDays,
  formatShortDate
} from '../utils/dates';

const STEPS = [
  '1. Inbox leeren',
  '2. Überfälliges & Altes',
  '3. Warten auf prüfen',
  '4. Kommende 7 Tage'
];

export default function WeeklyReviewModal({
  open,
  onClose,
  tasks,
  events,
  onUpdateTask,
  onFinishReview
}) {
  const [step, setStep] = useState(0);
  const today = toISODate();
  const weekEnd = addDays(today, 7);

  if (!open) return null;

  const inbox = tasks.filter((t) => t.status === 'inbox');
  const staleOrOverdue = tasks.filter(
    (t) =>
      t.status !== 'done' &&
      ((t.dueDate && t.dueDate < today) || isStaleTask(t, today))
  );
  const waiting = tasks.filter((t) => t.status === 'waiting');
  const upcomingEvents = events
    .filter((e) => e.date >= today && e.date <= weekEnd)
    .sort((a, b) => a.date.localeCompare(b.date));
  const plannedSoon = tasks
    .filter((t) => t.status !== 'done' && t.startDate && t.startDate > today && t.startDate <= weekEnd)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  const finish = () => {
    onFinishReview();
    setStep(0);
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
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent dark:text-accent-dark">
              5-Minuten-Wochencheck
            </span>
            <h3 className="text-base font-semibold text-ink dark:text-chalk mt-0.5">
              {STEPS[step]}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* Minimaler Fortschrittsbalken */}
        <div className="grid grid-cols-4 gap-1.5">
          {STEPS.map((_, idx) => (
            <div
              key={idx}
              className={`h-1 rounded-full ${
                idx <= step
                  ? 'bg-ink dark:bg-chalk'
                  : 'bg-paper-border dark:bg-obsidian-border'
              }`}
            />
          ))}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 min-h-[180px]">
          {step === 0 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Entscheide kurz für jeden Eintrag: Nächster Schritt, Irgendwann oder Erledigt.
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
                    <span className="text-sm text-ink dark:text-chalk">{t.title}</span>
                    <div className="flex gap-1.5 shrink-0">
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
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {step === 1 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Ballast abbauen: verschieben, parken oder abhaken – ohne Schuldgefühle.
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
                      <p className="text-xs text-ink-muted dark:text-chalk-muted">
                        {t.dueDate && t.dueDate < today
                          ? `Fällig: ${formatShortDate(t.dueDate)}`
                          : `Seit ${taskAgeDays(t, today)} Tagen offen`}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateTask(t.id, { dueDate: addDays(today, 1) })}
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                      >
                        Morgen
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTask(t.id, { status: 'someday', isFocus: false, dueDate: '' })
                        }
                        className="px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary"
                      >
                        Irgendwann
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {step === 2 && (
            <>
              <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
                Muss irgendwo kurz nachgehakt werden?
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
                    <div>
                      <p className="text-sm text-ink dark:text-chalk">{t.title}</p>
                      <p className="text-xs text-ink-muted dark:text-chalk-muted">
                        {t.waitingFor || 'Offen'} · {taskAgeDays(t, today)} Tage
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(t.id, { status: 'done' })}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                    >
                      <Check className="h-3 w-3" />
                      Erledigt
                    </button>
                  </div>
                ))
              )}
            </>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary dark:text-chalk-secondary mb-2">
                  Termine (7 Tage)
                </p>
                {upcomingEvents.length === 0 ? (
                  <p className="text-sm text-ink-muted dark:text-chalk-muted">Keine Termine.</p>
                ) : (
                  upcomingEvents.map((e) => (
                    <div
                      key={e.id}
                      className="py-1.5 text-sm flex justify-between border-b border-paper-border dark:border-obsidian-border last:border-b-0"
                    >
                      <span className="text-ink dark:text-chalk">{e.title}</span>
                      <span className="text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary">
                        {formatShortDate(e.date)}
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
                      className="py-1.5 text-sm flex justify-between border-b border-paper-border dark:border-obsidian-border last:border-b-0"
                    >
                      <span className="text-ink dark:text-chalk">{t.title}</span>
                      <span className="text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary">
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
