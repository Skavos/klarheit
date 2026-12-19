import React, { useState } from 'react';
import {
  Check,
  Star,
  ArrowRight,
  Repeat,
  CalendarClock,
  Plus,
  Calendar,
  Square,
  Clock,
  CornerDownRight
} from 'lucide-react';
import {
  formatShortDate,
  formatCompactDate,
  formatDayCount,
  toISODate,
  addDays,
  taskAgeDays
} from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const CONTEXT_LABEL_MAP = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));

export default function TaskRow({
  task,
  variant = 'task', // 'task' | 'planned' | 'project' | 'waiting'
  projectName = '',
  projectStepInfo = null,
  onToggleDone,
  onToggleFocus,
  onSelect,
  onDeferTask,
  onUpdateTask,
  onSpawnNextAction,
  staleAction = null
}) {
  const [deferMenuOpen, setDeferMenuOpen] = useState(false);
  const [breakingDown, setBreakingDown] = useState(false);
  const [smallerTitle, setSmallerTitle] = useState(task.title);

  const today = toISODate();
  const isDone = task.status === 'done';
  const isOverdue = !isDone && variant === 'task' && task.dueDate && task.dueDate < today;
  const isChronicDefer =
    !isDone &&
    variant === 'task' &&
    (task.deferCount || 0) >= 2 &&
    (isOverdue || task.dueDate === today);

  const ageDays = variant === 'waiting' ? taskAgeDays(task, today) : 0;
  const isLongWaiting = variant === 'waiting' && ageDays > 14;

  const metaParts = [];
  if (projectName) metaParts.push({ text: projectName, mono: false });
  if (variant !== 'planned' && task.dueDate) {
    metaParts.push({ text: formatShortDate(task.dueDate), mono: true, overdue: isOverdue });
  }
  if (variant === 'waiting') {
    if (task.waitingFor) metaParts.push({ text: task.waitingFor, mono: false });
    metaParts.push({
      text: formatDayCount(ageDays),
      mono: true,
      warning: isLongWaiting
    });
  }
  if (task.contexts?.length > 0) {
    metaParts.push({
      text: task.contexts.map((c) => CONTEXT_LABEL_MAP[c] || c).join(' · '),
      mono: false
    });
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

  const showProjectAddStep =
    variant === 'project' &&
    !isDone &&
    onSpawnNextAction &&
    projectStepInfo &&
    !projectStepInfo.hasAnyStep;

  return (
    <div className="rounded-xl bg-surface border border-subtle px-3.5 py-3 transition-colors">
      <div className="flex items-start gap-2.5">
        {/* Linke Affordance — nur bei echten ausführbaren Tasks eine Checkbox! */}
        {variant === 'planned' ? (
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center text-muted"
          >
            <Calendar className="h-4 w-4" strokeWidth={1.6} />
          </span>
        ) : variant === 'project' ? (
          <button
            type="button"
            onClick={() => onSelect(task)}
            aria-label="Projekt öffnen"
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center text-secondary hover:text-primary transition-colors"
          >
            <Square className="h-4 w-4" strokeWidth={1.6} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onToggleDone(task)}
            aria-label={isDone ? 'Als offen markieren' : 'Abhaken'}
            className="-ml-1.5 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg group"
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                isDone
                  ? 'border-focus bg-focus text-on-accent'
                  : 'border-muted group-hover:border-primary'
              }`}
            >
              {isDone && <Check className="h-3 w-3" strokeWidth={2.5} />}
            </span>
          </button>
        )}

        {/* Hauptinhalt */}
        <button
          type="button"
          onClick={() => onSelect(task)}
          className="min-w-0 flex-1 text-left py-0.5"
        >
          <p
            className={`text-[15px] leading-snug ${
              isDone ? 'line-through text-muted' : 'text-primary'
            }`}
          >
            {task.title}
            {task.hasRecurrence && (
              <Repeat
                className="inline-block h-3.5 w-3.5 ml-1.5 -mt-0.5 text-muted"
                strokeWidth={1.6}
                title="Wiederkehrende Aufgabe"
              />
            )}
          </p>

          {metaParts.length > 0 && (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-secondary">
              {metaParts.map((part, idx) => (
                <span
                  key={idx}
                  className={`${part.mono ? 'font-mono tabular-nums' : ''} ${
                    part.overdue
                      ? 'text-focus font-medium'
                      : part.warning
                        ? 'text-warning font-medium'
                        : ''
                  }`}
                >
                  {idx > 0 && <span className="mr-2 text-muted">·</span>}
                  {part.text}
                </span>
              ))}
            </p>
          )}

          {/* Projekt-Status ohne abgeschnittenes Präfix: Icon + voller Titel + kompaktes Datums-Tag rechts */}
          {variant === 'project' && projectStepInfo && (
            <div className="mt-2">
              {!projectStepInfo.hasAnyStep ? (
                <p className="text-xs text-focus">Kein nächster Schritt</p>
              ) : (
                (() => {
                  const isNext = projectStepInfo.activeNext.length > 0;
                  const entry = isNext
                    ? projectStepInfo.activeNext[0].task
                    : projectStepInfo.plannedOrWaiting[0].task;
                  const totalSteps =
                    projectStepInfo.activeNext.length +
                    projectStepInfo.plannedOrWaiting.length;
                  const isWaitingStep = entry.status === 'waiting';
                  const compactDate =
                    !isNext && entry.startDate
                      ? formatCompactDate(entry.startDate)
                      : entry.dueDate
                        ? formatCompactDate(entry.dueDate)
                        : '';
                  return (
                    <div className="flex items-center justify-between gap-2 text-xs text-secondary">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        {isWaitingStep ? (
                          <Clock className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.6} />
                        ) : !isNext ? (
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-muted" strokeWidth={1.6} />
                        ) : (
                          <CornerDownRight
                            className="h-3.5 w-3.5 shrink-0 text-muted"
                            strokeWidth={1.6}
                          />
                        )}
                        <span className="truncate">{entry.title}</span>
                        {totalSteps > 1 && (
                          <span className="font-mono tabular-nums text-muted shrink-0">
                            +{totalSteps - 1}
                          </span>
                        )}
                      </span>
                      {compactDate && (
                        <span className="font-mono tabular-nums text-[11px] text-muted bg-elevated px-1.5 py-0.5 rounded shrink-0">
                          {compactDate}
                        </span>
                      )}
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </button>

        {/* Rechte Aktionen (min. 44px Touch-Target bei Icons) */}
        <div className="flex items-center gap-1 shrink-0">
          {showProjectAddStep && (
            <button
              type="button"
              onClick={() => onSpawnNextAction(task)}
              className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-xs font-medium text-focus bg-focus-soft rounded-lg hover:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
              Schritt
            </button>
          )}

          {isOverdue && !isChronicDefer && onDeferTask && (
            <button
              type="button"
              onClick={() => setDeferMenuOpen((v) => !v)}
              title="Neu planen"
              className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] text-xs rounded-lg border transition-colors ${
                deferMenuOpen
                  ? 'bg-elevated border-subtle text-primary'
                  : 'bg-canvas border-subtle text-secondary hover:text-primary'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.6} />
              Planen
            </button>
          )}

          {!isDone && onToggleFocus && (
            <button
              type="button"
              onClick={() => onToggleFocus(task)}
              aria-label={task.isFocus ? 'Fokus entfernen' : 'Als Fokus markieren'}
              className={`-mr-1.5 -mt-1 flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
                task.isFocus
                  ? 'text-focus'
                  : 'text-muted hover:text-secondary'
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

      {/* Bewusste Verschiebe-Auswahl */}
      {deferMenuOpen && isOverdue && !isChronicDefer && (
        <div className="mt-2.5 pl-9 flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => handleDeferChoice(1)}
            className="px-3 min-h-[36px] bg-elevated border border-subtle rounded-lg text-primary"
          >
            Morgen
          </button>
          <button
            type="button"
            onClick={() => handleDeferChoice(7)}
            className="px-3 min-h-[36px] bg-canvas border border-subtle rounded-lg text-secondary hover:text-primary"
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
              className="px-3 min-h-[36px] bg-canvas border border-subtle rounded-lg text-secondary hover:text-primary"
            >
              Irgendwann
            </button>
          )}
        </div>
      )}

      {/* Prokrastinations-Unterbrecher ab >= 2 Verschiebungen */}
      {isChronicDefer && (
        <div className="mt-3 ml-9 p-3 rounded-lg bg-canvas border border-subtle space-y-2.5">
          <p className="text-xs text-secondary">
            Bereits{' '}
            <span className="font-mono tabular-nums text-warning font-medium">
              {task.deferCount}×
            </span>{' '}
            verschoben — zu groß oder nicht mehr relevant?
          </p>
          {!breakingDown ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSmallerTitle(task.title);
                  setBreakingDown(true);
                }}
                className="px-3 min-h-[36px] font-medium bg-elevated border border-subtle text-primary rounded-lg"
              >
                Kleinerer Schritt
              </button>
              {onUpdateTask && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTask(task.id, { status: 'someday', isFocus: false, dueDate: '' })
                  }
                  className="px-3 min-h-[36px] bg-surface border border-subtle rounded-lg text-secondary hover:text-primary"
                >
                  Irgendwann
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelect(task)}
                className="px-2.5 min-h-[36px] text-muted hover:text-primary"
              >
                Öffnen
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveSmallerStep} className="flex gap-2">
              <input
                type="text"
                value={smallerTitle}
                onChange={(e) => setSmallerTitle(e.target.value)}
                placeholder="Kleinster 5-Minuten-Schritt …"
                autoFocus
                className="flex-1 px-2.5 py-2 text-xs bg-surface border border-subtle rounded-lg text-primary placeholder:text-muted focus:outline-none focus:border-focus"
              />
              <button
                type="submit"
                className="px-3 min-h-[36px] text-xs font-medium bg-focus text-on-accent rounded-lg"
              >
                Speichern
              </button>
            </form>
          )}
        </div>
      )}

      {/* Sanfte Altlast-Erinnerung */}
      {staleAction && !isChronicDefer && (
        <div className="mt-2.5 pl-9 flex items-center justify-between gap-2 text-xs text-secondary">
          <span className="font-mono tabular-nums text-warning">
            Seit {formatDayCount(staleAction.days)} offen
          </span>
          <button
            type="button"
            onClick={staleAction.onPark}
            className="inline-flex items-center gap-1 font-medium text-primary hover:text-focus transition-colors py-1"
          >
            In Irgendwann parken
            <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
