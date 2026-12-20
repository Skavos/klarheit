import React, { useState } from 'react';
import { Star, ArrowRight, Repeat, CalendarClock } from 'lucide-react';
import TaskCheck from './ui/TaskCheck';
import DateField from './ui/DateField';
import AutoTextarea from './ui/AutoTextarea';
import LinkText from './ui/LinkText';
import TaskMeta from './TaskMeta';
import { formatSince, toISODate } from '../utils/dates';

/**
 * Einheitliche Aufgabenzeile (Heute, Nächste, Warten, Projekt-Detail, Erledigt).
 * Stretched-Button-Muster: die ganze Zeile öffnet den Editor, Links & Aktionen liegen darüber.
 */
export default function TaskRow({
  task,
  variant = 'task', // 'task' | 'waiting'
  projectName = '',
  onToggleDone,
  onToggleFocus,
  onSelect,
  onDeferTask,
  onUpdateTask,
  staleAction = null,
  flat = false
}) {
  const [deferOpen, setDeferOpen] = useState(false);
  const [breakingDown, setBreakingDown] = useState(false);
  const [smallerTitle, setSmallerTitle] = useState(task.title);

  const today = toISODate();
  const isDone = task.status === 'done';
  const isOverdue = !isDone && variant === 'task' && task.dueDate && task.dueDate < today;
  const isChronicDefer =
    !isDone && variant === 'task' && (task.deferCount || 0) >= 2 && (isOverdue || task.dueDate === today);
  const canPlan = isOverdue && !isChronicDefer && onDeferTask;

  const handleSaveSmallerStep = (e) => {
    e?.preventDefault();
    const cleaned = smallerTitle.trim();
    if (!cleaned || !onUpdateTask) return;
    onUpdateTask(task.id, { title: cleaned, deferCount: 0, dueDate: today });
    setBreakingDown(false);
  };

  const parkLater = () => onUpdateTask?.(task.id, { status: 'someday', isFocus: false, dueDate: '' });

  return (
    <div className={flat ? 'px-1.5 py-1.5' : 'card px-1.5 py-1.5'}>
      <div className="relative flex items-start">
        <TaskCheck done={isDone} onToggle={() => onToggleDone(task)} />

        {/* Stretched-Button: gesamte Zeile öffnet den Editor */}
        <button
          type="button"
          onClick={() => onSelect(task)}
          aria-label={`${task.title} bearbeiten`}
          className="absolute inset-0 rounded-lg"
        />

        <div className="pointer-events-none min-w-0 flex-1 py-2.5 pr-1">
          <p
            className={`break-words text-[15px] leading-snug ${
              isDone ? 'text-muted line-through' : 'text-primary'
            }`}
          >
            <LinkText text={task.title} />
            {task.hasRecurrence && (
              <Repeat
                className="-mt-0.5 ml-1.5 inline-block h-3.5 w-3.5 text-muted"
                strokeWidth={1.7}
                aria-label="Wiederkehrend"
              />
            )}
          </p>
          <TaskMeta task={task} variant={variant} projectName={projectName} />
        </div>

        {!isDone && onToggleFocus && (
          <button
            type="button"
            onClick={() => onToggleFocus(task)}
            aria-label={task.isFocus ? 'Aus dem Fokus nehmen' : 'In den Fokus nehmen'}
            aria-pressed={Boolean(task.isFocus)}
            className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors ${
              task.isFocus ? 'text-accent' : 'text-muted hover:text-secondary'
            }`}
          >
            <Star className="h-[18px] w-[18px]" strokeWidth={1.7} fill={task.isFocus ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Überfällig: schuldfreies „Planen“ unter dem Titel — Titel behält die volle Breite */}
      {canPlan && (
        <div className="pb-1 pl-11">
          <button
            type="button"
            onClick={() => setDeferOpen((v) => !v)}
            aria-expanded={deferOpen}
            className={`btn btn-sm -ml-3 ${deferOpen ? 'bg-elevated text-primary' : 'btn-ghost'}`}
          >
            <CalendarClock className="h-3.5 w-3.5" strokeWidth={1.7} />
            Planen
          </button>
        </div>
      )}

      {/* Schuldfreies Neu-Planen: 1-Tap-Chips + Datum + Später */}
      {deferOpen && canPlan && (
        <div className="space-y-2 pb-2 pl-11 pr-2">
          <DateField
            value=""
            clearable={false}
            pickLabel="Anderes Datum"
            onChange={(d) => {
              if (!d) return;
              setDeferOpen(false);
              onDeferTask(task, d);
            }}
          />
          {onUpdateTask && (
            <button type="button" onClick={parkLater} className="btn btn-sm btn-ghost -ml-3">
              In „Später“ parken
            </button>
          )}
        </div>
      )}

      {/* Prokrastinations-Unterbrecher ab ≥ 2 Verschiebungen */}
      {isChronicDefer && (
        <div className="mx-2 mb-2 ml-11 space-y-2.5 rounded-lg border border-subtle bg-canvas p-3">
          <p className="text-xs leading-relaxed text-secondary">
            Bereits <span className="font-medium tabular-nums text-warning">{task.deferCount}×</span> verschoben —
            zu groß oder nicht mehr relevant?
          </p>
          {!breakingDown ? (
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
              <button
                type="button"
                onClick={() => {
                  setSmallerTitle(task.title);
                  setBreakingDown(true);
                }}
                className="btn btn-sm btn-secondary"
              >
                Kleinerer Schritt
              </button>
              {onUpdateTask && (
                <button type="button" onClick={parkLater} className="btn btn-sm btn-ghost">
                  Später
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveSmallerStep} className="space-y-2">
              <AutoTextarea
                singleLine
                value={smallerTitle}
                onChange={setSmallerTitle}
                onEnter={handleSaveSmallerStep}
                placeholder="Kleinster 5-Minuten-Schritt …"
                aria-label="Kleinerer Schritt"
                autoFocus
                className="input"
              />
              <div className="flex justify-end gap-1.5">
                <button type="button" onClick={() => setBreakingDown(false)} className="btn btn-sm btn-ghost">
                  Abbrechen
                </button>
                <button type="submit" className="btn btn-sm btn-primary">
                  Speichern
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Sanfte Altlast-Erinnerung */}
      {staleAction && !isChronicDefer && (
        <div className="flex items-center justify-between gap-2 pb-1 pl-11 pr-1 text-xs">
          <span className="tabular-nums text-warning">{formatSince(staleAction.days)} unverändert</span>
          <button type="button" onClick={staleAction.onPark} className="btn btn-sm btn-ghost">
            In Später parken
            <ArrowRight className="h-3 w-3" strokeWidth={1.8} />
          </button>
        </div>
      )}
    </div>
  );
}
