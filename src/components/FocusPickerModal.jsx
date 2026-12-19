import React from 'react';
import { X, Star, Plus } from 'lucide-react';
import { formatCompactDate, toISODate, isDeferred, isActiveFocusToday } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const CONTEXT_LABEL_MAP = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));

export default function FocusPickerModal({
  open,
  onClose,
  tasks,
  onPickTask,
  onCreateNewFocusTask
}) {
  if (!open) return null;

  const today = toISODate();
  const candidates = tasks
    .filter(
      (t) =>
        t.status === 'next' &&
        !isDeferred(t, today) &&
        !isActiveFocusToday(t, today)
    )
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--scrim)] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-surface border-t sm:border border-subtle rounded-t-2xl sm:rounded-xl p-5 space-y-4 max-h-[82dvh] flex flex-col safe-bottom"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif text-lg text-primary">Tagesfokus wählen</h2>
            <p className="text-xs text-secondary mt-0.5">
              Wähle eine konkrete Aufgabe aus „Nächste“.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 -mr-2 items-center justify-center rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 min-h-[120px]">
          {candidates.length === 0 ? (
            <p className="py-10 text-center font-serif text-base text-secondary">
              Keine weiteren offenen Aufgaben in „Nächste“.
            </p>
          ) : (
            candidates.map((task) => {
              const meta = [];
              if (task.dueDate) meta.push(formatCompactDate(task.dueDate));
              if (task.contexts?.length > 0) {
                meta.push(task.contexts.map((c) => CONTEXT_LABEL_MAP[c] || c).join(' · '));
              }
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    onPickTask(task);
                    onClose();
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-canvas hover:bg-elevated border border-subtle flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-primary leading-snug truncate">
                      {task.title}
                    </p>
                    {meta.length > 0 && (
                      <p className="text-xs text-secondary font-mono tabular-nums mt-0.5">
                        {meta.join(' · ')}
                      </p>
                    )}
                  </div>
                  <Star className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.6} />
                </button>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-subtle">
          <button
            type="button"
            onClick={() => {
              onClose();
              onCreateNewFocusTask();
            }}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg bg-elevated text-primary border border-subtle hover:opacity-90 transition-opacity"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
            Neue Fokus-Aufgabe erfassen
          </button>
        </div>
      </div>
    </div>
  );
}
