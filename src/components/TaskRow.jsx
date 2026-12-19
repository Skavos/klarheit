import React, { useState } from 'react';
import { Check, Star, ArrowRight, Repeat, CalendarClock, Plus } from 'lucide-react';
import { formatShortDate, toISODate, addDays } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const CONTEXT_LABEL_MAP = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));

export default function TaskRow({
  task,
  projectName = '',
  projectStatus = null,
  onToggleDone,
  onToggleFocus,
  onSelect,
  onDeferTask,
  onUpdateTask,
  onDeleteTask,
  onSpawnNextAction,
  showStartDate = false,
  staleAction = null
}) {
  const [deferMenuOpen, setDeferMenuOpen] = useState(false);
  const [breakingDown, setBreakingDown] = useState(false);
  const [smallerTitle, setSmallerTitle] = useState(task.title);

  const today = toISODate();
  const isDone = task.status === 'done';
  const isOverdue = !isDone && task.dueDate && task.dueDate < today;
  const isChronicDefer = !isDone && (task.deferCount || 0) >= 2 && (isOverdue || task.dueDate === today);

  const metaParts = [];
  if (projectName) metaParts.push(projectName);
  if (showStartDate && task.startDate) {
    metaParts.push(`Ab ${formatShortDate(task.startDate)}`);
  } else if (task.dueDate) {
    metaParts.push(formatShortDate(task.dueDate));
  }
  if (task.status === 'waiting' && task.waitingFor) {
    metaParts.push(`Wartet auf: ${task.waitingFor}`);
  }
  if (task.contexts?.length > 0) {
    metaParts.push(task.contexts.map((c) => CONTEXT_LABEL_MAP[c] || c).join(' · '));
  }

  const handleDeferChoice = (days) => {
    setDeferMenuOpen(false);
    if (!onDeferTask) return;
    onDeferTask(task, addDays(today, days));
  };

  const handleSaveSmallerStep = (e) => {
    e.preventDefault();
    const cleaned = smallerTitle.trim();
    if (!cleaned || !onUpdateTask) return;
    onUpdateTask(task.id, {
      title: cleaned,
      deferCount: 0,
      dueDate: today
    });
    setBreakingDown(false);
  };

  return (
    <div className="group py-3 border-b border-paper-border dark:border-obsidian-border last:border-b-0">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleDone(task)}
          aria-label={isDone ? 'Als offen markieren' : 'Abhaken'}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
            isDone
              ? 'border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-obsidian'
              : 'border-ink-muted/70 hover:border-ink dark:border-chalk-muted dark:hover:border-chalk'
          }`}
        >
          {isDone && <Check className="h-3 w-3" strokeWidth={2.5} />}
        </button>

        <button
          type="button"
          onClick={() => onSelect(task)}
          className="min-w-0 flex-1 text-left"
        >
          <p
            className={`text-[15px] leading-snug ${
              isDone
                ? 'line-through text-ink-muted dark:text-chalk-muted'
                : 'text-ink dark:text-chalk'
            }`}
          >
            {task.title}
            {task.hasRecurrence && (
              <Repeat
                className="inline-block h-3 w-3 ml-1.5 -mt-0.5 text-ink-muted dark:text-chalk-muted"
                strokeWidth={1.7}
                title="Wiederkehrende Aufgabe (Tasks.org)"
              />
            )}
          </p>
          {metaParts.length > 0 && (
            <p
              className={`mt-0.5 text-xs tabular-nums ${
                isOverdue
                  ? 'text-accent dark:text-accent-dark font-medium'
                  : 'text-ink-secondary dark:text-chalk-secondary'
              }`}
            >
              {metaParts.join(' · ')}
            </p>
          )}
          {projectStatus && (
            <p
              className={`mt-1 text-xs truncate ${
                !projectStatus.hasAnyStep
                  ? 'text-accent dark:text-accent-dark'
                  : 'text-ink-muted dark:text-chalk-muted'
              }`}
            >
              {projectStatus.summary}
            </p>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {onSpawnNextAction && !isDone && (
            <button
              type="button"
              onClick={() => onSpawnNextAction(task)}
              title="Nächsten Schritt für dieses Projekt anlegen"
              className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk border border-paper-border dark:border-obsidian-border rounded transition-colors"
            >
              <Plus className="h-3 w-3" strokeWidth={1.8} />
              Schritt
            </button>
          )}

          {isOverdue && !isChronicDefer && onDeferTask && (
            <button
              type="button"
              onClick={() => setDeferMenuOpen((v) => !v)}
              title="Bewusst neu terminieren"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border rounded transition-colors ${
                deferMenuOpen
                  ? 'border-ink text-ink dark:border-chalk dark:text-chalk'
                  : 'border-paper-border dark:border-obsidian-border text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
              }`}
            >
              <CalendarClock className="h-3 w-3" strokeWidth={1.6} />
              Planen
            </button>
          )}

          {!isDone && onToggleFocus && (
            <button
              type="button"
              onClick={() => onToggleFocus(task)}
              aria-label={task.isFocus ? 'Fokus entfernen' : 'Als Fokus markieren'}
              className={`p-1.5 rounded transition-colors ${
                task.isFocus
                  ? 'text-accent dark:text-accent-dark'
                  : 'text-ink-muted/50 hover:text-ink-secondary dark:text-chalk-muted/60 dark:hover:text-chalk-secondary'
              }`}
            >
              <Star
                className="h-4 w-4"
                strokeWidth={1.6}
                fill={task.isFocus ? 'currentColor' : 'none'}
              />
            </button>
          )}
        </div>
      </div>

      {/* Bewusste Verschiebe-Auswahl (statt blindem 1-Klick-Morgen) */}
      {deferMenuOpen && isOverdue && !isChronicDefer && (
        <div className="mt-2 ml-8 flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => handleDeferChoice(1)}
            className="px-2 py-1 border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk hover:bg-paper-subtle dark:hover:bg-obsidian-subtle"
          >
            Morgen
          </button>
          <button
            type="button"
            onClick={() => handleDeferChoice(7)}
            className="px-2 py-1 border border-paper-border dark:border-obsidian-border rounded text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            +7 Tage
          </button>
          {onUpdateTask && (
            <button
              type="button"
              onClick={() => {
                setDeferMenuOpen(false);
                onUpdateTask(task.id, { status: 'someday', isFocus: false, dueDate: '' });
              }}
              className="px-2 py-1 border border-paper-border dark:border-obsidian-border rounded text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
            >
              Irgendwann
            </button>
          )}
        </div>
      )}

      {/* Prokrastinations-Unterbrecher nach >= 2 Verschiebungen */}
      {isChronicDefer && (
        <div className="mt-2.5 ml-8 p-2.5 rounded bg-paper-surface dark:bg-obsidian-surface border border-paper-border dark:border-obsidian-border space-y-2">
          <p className="text-xs text-ink-secondary dark:text-chalk-secondary">
            Bereits <strong className="text-ink dark:text-chalk">{task.deferCount}× verschoben</strong> — zu groß, nicht wichtig oder streichen?
          </p>
          {!breakingDown ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSmallerTitle(task.title);
                  setBreakingDown(true);
                }}
                className="px-2.5 py-1 font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
              >
                Kleinerer 1. Schritt
              </button>
              {onUpdateTask && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTask(task.id, { status: 'someday', isFocus: false, dueDate: '' })
                  }
                  className="px-2 py-1 border border-paper-border dark:border-obsidian-border rounded text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
                >
                  Irgendwann
                </button>
              )}
              {onDeleteTask && (
                <button
                  type="button"
                  onClick={() => onDeleteTask(task)}
                  className="px-2 py-1 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
                >
                  Streichen
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveSmallerStep} className="flex gap-1.5">
              <input
                type="text"
                value={smallerTitle}
                onChange={(e) => setSmallerTitle(e.target.value)}
                placeholder="Kleinster machbarer 5-Minuten-Schritt …"
                autoFocus
                className="flex-1 px-2 py-1 text-xs bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk focus:outline-none focus:border-ink dark:focus:border-chalk"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
              >
                OK
              </button>
            </form>
          )}
        </div>
      )}

      {/* Sanfte Altlast-Erinnerung */}
      {staleAction && !isChronicDefer && (
        <div className="mt-2 ml-8 flex items-center justify-between gap-2 text-xs text-ink-secondary dark:text-chalk-secondary">
          <span>Seit {staleAction.days} Tagen unverändert</span>
          <button
            type="button"
            onClick={staleAction.onPark}
            className="inline-flex items-center gap-1 font-medium text-ink dark:text-chalk hover:underline"
          >
            In Irgendwann parken
            <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
