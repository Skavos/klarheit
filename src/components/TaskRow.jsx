import React, { useState } from 'react';
import {
  Check,
  Star,
  ArrowRight,
  Repeat,
  CalendarClock
} from 'lucide-react';
import {
  formatShortDate,
  formatDayCount,
  toISODate,
  addDays,
  taskAgeDays
} from '../utils/dates';
import { CONTEXT_TAGS, TIME_SLOTS } from '../utils/caldav';

const CONTEXT_LABEL_MAP = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));
const TIME_SLOT_LABEL_MAP = Object.fromEntries(TIME_SLOTS.map((s) => [s.id, s.label]));

export default function TaskRow({
  task,
  variant = 'task', // 'task' | 'waiting'
  projectName = '',
  onToggleDone,
  onToggleFocus,
  onSelect,
  onDeferTask,
  onUpdateTask,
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
  if (projectName) metaParts.push({ text: projectName });
  if (task.dueDate) {
    metaParts.push({ text: formatShortDate(task.dueDate), overdue: isOverdue });
  }
  if (variant === 'waiting') {
    if (task.waitingFor) metaParts.push({ text: task.waitingFor });
    if (task.startDate && task.startDate > today) {
      metaParts.push({ text: `Ab ${formatShortDate(task.startDate)}` });
    }
    metaParts.push({
      text: formatDayCount(ageDays),
      warning: isLongWaiting
    });
  }
  if (variant !== 'waiting' && task.contexts?.length > 0) {
    metaParts.push({
      text: task.contexts.map((c) => CONTEXT_LABEL_MAP[c] || c).join(' · ')
    });
  }
  if (variant !== 'waiting' && task.timeSlot && TIME_SLOT_LABEL_MAP[task.timeSlot]) {
    metaParts.push({ text: TIME_SLOT_LABEL_MAP[task.timeSlot] });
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
    <div className="rounded-xl bg-surface border border-subtle px-3.5 py-3 transition-colors">
      <div className="flex items-start gap-2.5">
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
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums text-secondary">
              {metaParts.map((part, idx) => (
                <span
                  key={idx}
                  className={
                    part.overdue
                      ? 'text-focus font-medium'
                      : part.warning
                        ? 'text-warning font-medium'
                        : ''
                  }
                >
                  {idx > 0 && <span className="mr-2 text-muted">·</span>}
                  {part.text}
                </span>
              ))}
            </p>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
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
                task.isFocus ? 'text-focus' : 'text-muted hover:text-secondary'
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
              Später
            </button>
          )}
        </div>
      )}

      {/* Prokrastinations-Unterbrecher ab >= 2 Verschiebungen */}
      {isChronicDefer && (
        <div className="mt-3 ml-9 p-3 rounded-lg bg-canvas border border-subtle space-y-2.5">
          <p className="text-xs text-secondary">
            Bereits{' '}
            <span className="tabular-nums text-warning font-medium">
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
                  Später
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
          <span className="tabular-nums text-warning">
            Seit {formatDayCount(staleAction.days)} offen
          </span>
          <button
            type="button"
            onClick={staleAction.onPark}
            className="inline-flex items-center gap-1 font-medium text-primary hover:text-focus transition-colors py-1"
          >
            In Später parken
            <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
