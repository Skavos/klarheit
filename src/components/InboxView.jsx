import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  CalendarClock,
  Clock,
  FolderKanban,
  Archive,
  Check
} from 'lucide-react';
import { addDays, toISODate } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

export default function InboxView({
  tasks,
  onAddTask,
  onUpdateTask,
  onToggleDone,
  onSelectTask
}) {
  const [quickTitle, setQuickTitle] = useState('');
  const [clarifyingId, setClarifyingId] = useState(null);
  const [clarifyMode, setClarifyMode] = useState('next'); // next | waiting | planned
  const [stepTitle, setStepTitle] = useState('');
  const [selectedContexts, setSelectedContexts] = useState([]);
  const [waitingPerson, setWaitingPerson] = useState('');
  const [startDate, setStartDate] = useState(addDays(toISODate(), 1));

  const inboxTasks = tasks.filter((t) => t.status === 'inbox');
  const hasText = Boolean(quickTitle.trim());

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    if (!hasText) return;
    onAddTask({ title: quickTitle, status: 'inbox' });
    setQuickTitle('');
  };

  const openClarify = (task, mode) => {
    setClarifyingId(task.id);
    setClarifyMode(mode);
    setStepTitle(task.title);
    setSelectedContexts(task.contexts || []);
    setWaitingPerson(task.waitingFor || '');
    setStartDate(task.startDate || addDays(toISODate(), 2));
  };

  const toggleCtx = (ctxId) => {
    setSelectedContexts((prev) =>
      prev.includes(ctxId) ? prev.filter((c) => c !== ctxId) : [...prev, ctxId]
    );
  };

  const commitClarify = (task) => {
    if (clarifyMode === 'next') {
      onUpdateTask(task.id, {
        title: stepTitle.trim() || task.title,
        status: 'next',
        startDate: '',
        contexts: selectedContexts
      });
    } else if (clarifyMode === 'waiting') {
      onUpdateTask(task.id, {
        title: stepTitle.trim() || task.title,
        status: 'waiting',
        waitingFor: waitingPerson.trim() || 'Rückmeldung'
      });
    } else if (clarifyMode === 'planned') {
      onUpdateTask(task.id, {
        title: stepTitle.trim() || task.title,
        status: 'next',
        startDate: startDate || addDays(toISODate(), 1)
      });
    }
    setClarifyingId(null);
  };

  return (
    <div className="space-y-6 pb-20 sm:pb-4">
      {/* Desktop-Eingabe oben; auf Mobile ergonomisch in der Daumenzone direkt über Bottom-Nav */}
      <form
        onSubmit={handleQuickSubmit}
        className="hidden sm:flex items-center gap-2 p-1.5 pl-4 rounded-xl bg-surface border border-subtle focus-within:border-focus/50 transition-colors"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Gedanken kurz festhalten …"
          className="flex-1 bg-transparent py-2 text-[15px] text-primary placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          disabled={!hasText}
          aria-label="In Inbox erfassen"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
            hasText
              ? 'bg-focus text-on-accent'
              : 'bg-elevated text-muted cursor-default'
          }`}
        >
          <ArrowUp className="h-4 w-4" strokeWidth={2} />
        </button>
      </form>

      {inboxTasks.length === 0 ? (
        <div className="py-24 sm:py-20 text-center space-y-2">
          <p className="font-serif text-xl text-secondary">
            Inbox ist leer. Kopf frei.
          </p>
          <p className="text-xs text-muted">
            Alles Neue landet unten mit einem Tippen hier.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {inboxTasks.map((task) => {
            const isEditing = clarifyingId === task.id;
            return (
              <div
                key={task.id}
                className="rounded-xl bg-surface border border-subtle p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectTask && onSelectTask(task)}
                    className="flex-1 text-left text-[15px] text-primary leading-snug hover:opacity-80 py-1"
                  >
                    {task.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleDone(task)}
                    title="Sofort erledigt (2-Minuten-Regel)"
                    aria-label="Sofort erledigt"
                    className="-mr-1.5 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted hover:text-primary hover:bg-elevated transition-colors"
                  >
                    <Check className="h-4 w-4" strokeWidth={1.7} />
                  </button>
                </div>

                {!isEditing ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openClarify(task, 'next')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium bg-elevated border border-subtle rounded-lg text-primary hover:opacity-90 transition-opacity"
                    >
                      <ArrowRight className="h-3.5 w-3.5 text-focus" strokeWidth={1.8} />
                      Nächster Schritt
                    </button>
                    <button
                      type="button"
                      onClick={() => openClarify(task, 'planned')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs bg-canvas border border-subtle rounded-lg text-secondary hover:text-primary transition-colors"
                    >
                      <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Planen
                    </button>
                    <button
                      type="button"
                      onClick={() => openClarify(task, 'waiting')}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs bg-canvas border border-subtle rounded-lg text-secondary hover:text-primary transition-colors"
                    >
                      <Clock className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Warten
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(task.id, { status: 'projects' })}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs bg-canvas border border-subtle rounded-lg text-secondary hover:text-primary transition-colors"
                    >
                      <FolderKanban className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Projekt
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(task.id, { status: 'someday' })}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs bg-canvas border border-subtle rounded-lg text-secondary hover:text-primary transition-colors"
                    >
                      <Archive className="h-3.5 w-3.5" strokeWidth={1.6} />
                      Irgendwann
                    </button>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-canvas border border-subtle space-y-3">
                    {clarifyMode === 'next' && (
                      <>
                        <div>
                          <label className="block text-xs text-secondary mb-1.5">
                            Kleinster konkreter erster Schritt
                          </label>
                          <input
                            type="text"
                            value={stepTitle}
                            onChange={(e) => setStepTitle(e.target.value)}
                            autoFocus
                            className="w-full px-3 py-2 text-sm bg-surface border border-subtle rounded-lg text-primary focus:outline-none focus:border-focus"
                          />
                        </div>

                        <div>
                          <span className="block text-xs text-muted mb-1.5">
                            Modus (optional)
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {CONTEXT_TAGS.map((ctx) => {
                              const active = selectedContexts.includes(ctx.id);
                              return (
                                <button
                                  key={ctx.id}
                                  type="button"
                                  onClick={() => toggleCtx(ctx.id)}
                                  className={`px-3 min-h-[36px] text-xs rounded-lg border transition-colors ${
                                    active
                                      ? 'bg-focus-soft border-focus/40 text-focus font-medium'
                                      : 'bg-surface border-subtle text-secondary hover:text-primary'
                                  }`}
                                >
                                  {ctx.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    {clarifyMode === 'planned' && (
                      <div>
                        <label className="block text-xs text-secondary mb-1.5">
                          Ab wann soll die Aufgabe wieder auftauchen?
                        </label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-surface border border-subtle rounded-lg text-primary font-mono tabular-nums focus:outline-none focus:border-focus"
                        />
                      </div>
                    )}

                    {clarifyMode === 'waiting' && (
                      <div>
                        <label className="block text-xs text-secondary mb-1.5">
                          Auf wen oder was wartest du?
                        </label>
                        <input
                          type="text"
                          value={waitingPerson}
                          onChange={(e) => setWaitingPerson(e.target.value)}
                          placeholder="Name oder Rückmeldung"
                          autoFocus
                          className="w-full px-3 py-2 text-sm bg-surface border border-subtle rounded-lg text-primary placeholder:text-muted focus:outline-none focus:border-focus"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setClarifyingId(null)}
                        className="px-3 min-h-[36px] text-xs text-secondary hover:text-primary"
                      >
                        Abbrechen
                      </button>
                      <button
                        type="submit"
                        onClick={() => commitClarify(task)}
                        className="px-3.5 min-h-[36px] text-xs font-medium bg-focus text-on-accent rounded-lg"
                      >
                        Verschieben
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile: Eingabeleiste in der Daumenzone direkt über der Bottom-Navigation (Fitts's Law) */}
      <div className="sm:hidden fixed inset-x-0 bottom-14 z-20 px-4 pb-3 pt-2 bg-gradient-to-t from-canvas via-canvas/95 to-transparent">
        <form
          onSubmit={handleQuickSubmit}
          className="flex items-center gap-2 p-1.5 pl-4 rounded-xl bg-surface border border-subtle shadow-md focus-within:border-focus/50 transition-colors"
        >
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Gedanken festhalten …"
            className="flex-1 bg-transparent py-2 text-[15px] text-primary placeholder:text-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={!hasText}
            aria-label="In Inbox erfassen"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors ${
              hasText
                ? 'bg-focus text-on-accent'
                : 'bg-elevated text-muted cursor-default'
            }`}
          >
            <ArrowUp className="h-4 w-4" strokeWidth={2} />
          </button>
        </form>
      </div>
    </div>
  );
}
