import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Clock,
  FolderKanban,
  Archive,
  Trash2,
  Check
} from 'lucide-react';
import { addDays, toISODate } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

export default function InboxView({
  tasks,
  onAddTask,
  onUpdateTask,
  onToggleDone,
  onDeleteTask
}) {
  const [quickTitle, setQuickTitle] = useState('');
  const [clarifyingId, setClarifyingId] = useState(null);
  const [clarifyMode, setClarifyMode] = useState('next'); // next | waiting | planned
  const [stepTitle, setStepTitle] = useState('');
  const [selectedContexts, setSelectedContexts] = useState([]);
  const [waitingPerson, setWaitingPerson] = useState('');
  const [startDate, setStartDate] = useState(addDays(toISODate(), 1));

  const inboxTasks = tasks.filter((t) => t.status === 'inbox');

  const handleQuickSubmit = (e) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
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
    <div className="space-y-6">
      <form onSubmit={handleQuickSubmit} className="flex gap-2">
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Gedanken kurz festhalten …"
          className="flex-1 bg-transparent border-b border-paper-border dark:border-obsidian-border focus:border-ink dark:focus:border-chalk py-2 text-[15px] text-ink dark:text-chalk placeholder:text-ink-muted dark:placeholder:text-chalk-muted focus:outline-none transition-colors"
        />
        <button
          type="submit"
          disabled={!quickTitle.trim()}
          className="px-3 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded disabled:opacity-30 transition-opacity"
        >
          Erfassen
        </button>
      </form>

      {inboxTasks.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm text-ink-secondary dark:text-chalk-secondary">
            Inbox ist leer. Kopf frei.
          </p>
        </div>
      ) : (
        <div className="border-t border-paper-border dark:border-obsidian-border divide-y divide-paper-border dark:divide-obsidian-border">
          {inboxTasks.map((task) => {
            const isEditing = clarifyingId === task.id;
            return (
              <div key={task.id} className="py-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[15px] text-ink dark:text-chalk leading-snug">
                    {task.title}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleDone(task)}
                      title="Sofort erledigt (2-Minuten-Regel)"
                      className="p-1 text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                    >
                      <Check className="h-4 w-4" strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(task)}
                      title="Löschen"
                      className="p-1 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>

                {!isEditing ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openClarify(task, 'next')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk hover:bg-paper-subtle dark:hover:bg-obsidian-subtle transition-colors"
                    >
                      <ArrowRight className="h-3 w-3" strokeWidth={1.8} />
                      Nächster Schritt
                    </button>
                    <button
                      type="button"
                      onClick={() => openClarify(task, 'planned')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk transition-colors"
                    >
                      <CalendarClock className="h-3 w-3" strokeWidth={1.7} />
                      Planen
                    </button>
                    <button
                      type="button"
                      onClick={() => openClarify(task, 'waiting')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk transition-colors"
                    >
                      <Clock className="h-3 w-3" strokeWidth={1.7} />
                      Warten auf
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(task.id, { status: 'projects' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk transition-colors"
                    >
                      <FolderKanban className="h-3 w-3" strokeWidth={1.7} />
                      Projekt
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTask(task.id, { status: 'someday' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-paper-border dark:border-obsidian-border rounded text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk transition-colors"
                    >
                      <Archive className="h-3 w-3" strokeWidth={1.7} />
                      Irgendwann
                    </button>
                  </div>
                ) : (
                  <div className="p-3 rounded-md bg-paper-surface dark:bg-obsidian-surface border border-paper-border dark:border-obsidian-border space-y-3">
                    {clarifyMode === 'next' && (
                      <>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-secondary dark:text-chalk-secondary mb-1">
                            Was ist der kleinste konkrete erste Schritt?
                          </label>
                          <input
                            type="text"
                            value={stepTitle}
                            onChange={(e) => setStepTitle(e.target.value)}
                            autoFocus
                            className="w-full px-2.5 py-1.5 text-sm bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
                          />
                        </div>

                        <div>
                          <span className="block text-[11px] text-ink-muted dark:text-chalk-muted mb-1.5">
                            Energie / Kontext (optional, synct als Tag mit Tasks.org)
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {CONTEXT_TAGS.map((ctx) => {
                              const active = selectedContexts.includes(ctx.id);
                              return (
                                <button
                                  key={ctx.id}
                                  type="button"
                                  onClick={() => toggleCtx(ctx.id)}
                                  className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                                    active
                                      ? 'border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-obsidian'
                                      : 'border-paper-border dark:border-obsidian-border text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk'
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
                        <label className="block text-[11px] font-medium text-ink-secondary dark:text-chalk-secondary mb-1">
                          Ab wann soll die Aufgabe wieder auftauchen?
                        </label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-sm bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
                        />
                      </div>
                    )}

                    {clarifyMode === 'waiting' && (
                      <div>
                        <label className="block text-[11px] font-medium text-ink-secondary dark:text-chalk-secondary mb-1">
                          Auf wen oder was wartest du?
                        </label>
                        <input
                          type="text"
                          value={waitingPerson}
                          onChange={(e) => setWaitingPerson(e.target.value)}
                          placeholder="Name oder Rückmeldung"
                          autoFocus
                          className="w-full px-2.5 py-1.5 text-sm bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setClarifyingId(null)}
                        className="px-2.5 py-1 text-xs text-ink-secondary dark:text-chalk-secondary"
                      >
                        Abbrechen
                      </button>
                      <button
                        type="button"
                        onClick={() => commitClarify(task)}
                        className="px-3 py-1 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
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
    </div>
  );
}
