import React, { useState, useEffect } from 'react';
import { X, Trash2, Star } from 'lucide-react';
import { CONTEXT_TAGS, TIME_SLOTS, RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate, daysBetween } from '../utils/dates';

export default function TaskDrawer({
  task,
  projects = [],
  onClose,
  onUpdate,
  onDelete,
  onToggleFocus
}) {
  const [form, setForm] = useState(task);

  useEffect(() => {
    setForm(task);
  }, [task]);

  if (!task || !form) return null;

  const save = (patch) => {
    const next = { ...form, ...patch };
    setForm(next);
    onUpdate(task.id, patch);
  };

  const toggleContext = (ctxId) => {
    const cur = form.contexts || [];
    const next = cur.includes(ctxId) ? cur.filter((c) => c !== ctxId) : [...cur, ctxId];
    save({ contexts: next });
  };

  const presetValues = new Set(RECURRENCE_OPTIONS.map((o) => o.value));
  const currentRrule = form.rrule || '';
  const isCustomRrule = Boolean(currentRrule && !presetValues.has(currentRrule));

  const today = toISODate();
  const focusDays =
    form.isFocus && form.status !== 'done'
      ? daysBetween(form.focusStartedAt || form.createdAt || today, today)
      : 0;
  const showTaskAversionHint = focusDays > 3;

  const handleRecurrenceChange = (nextRrule) => {
    const patch = {
      rrule: nextRrule,
      hasRecurrence: Boolean(nextRrule)
    };
    if (nextRrule && !form.startDate && !form.dueDate) {
      patch.startDate = toISODate();
    }
    save(patch);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[var(--scrim)] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-surface border-t sm:border border-subtle rounded-t-2xl sm:rounded-xl p-5 space-y-4 max-h-[88dvh] overflow-y-auto safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-secondary">Aufgabe bearbeiten</h2>
          <div className="flex items-center gap-0.5 -mr-2">
            {form.status !== 'done' && (
              <button
                type="button"
                onClick={() => onToggleFocus(form)}
                aria-label="Fokus umschalten"
                className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
                  form.isFocus
                    ? 'text-focus'
                    : 'text-muted hover:text-primary hover:bg-elevated'
                }`}
              >
                <Star
                  className="h-4 w-4"
                  strokeWidth={1.7}
                  fill={form.isFocus ? 'currentColor' : 'none'}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors"
            >
              <X className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={form.title}
          onChange={(e) => save({ title: e.target.value })}
          className="w-full bg-transparent text-base font-medium text-primary border-b border-subtle pb-2.5 focus:outline-none focus:border-focus"
        />

        <textarea
          value={form.details}
          onChange={(e) => save({ details: e.target.value })}
          rows={3}
          placeholder="Notizen oder Teilschritte …"
          className="w-full bg-canvas border border-subtle rounded-lg p-3 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
        />

        {/* Sanfte Hilfe gegen Task Aversion (nur im Detail-Drawer ab > 3 Tagen im Fokus) */}
        {showTaskAversionHint && (
          <p className="text-xs text-warning leading-relaxed">
            Liegt schon ein paar Tage im Fokus – kleineren Startschritt formulieren?
          </p>
        )}

        {/* Modus-Chips */}
        <div>
          <span className="block text-xs text-secondary mb-2">Modus</span>
          <div className="flex flex-wrap gap-1.5">
            {CONTEXT_TAGS.map((ctx) => {
              const active = (form.contexts || []).includes(ctx.id);
              return (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => toggleContext(ctx.id)}
                  className={`px-3 min-h-[38px] text-xs rounded-lg border transition-colors ${
                    active
                      ? 'bg-focus-soft border-focus/40 text-focus font-medium'
                      : 'bg-canvas border-subtle text-secondary hover:text-primary'
                  }`}
                >
                  {ctx.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optionales Zeitfenster (Implementation Intentions — reibungsfrei ohne starres Timeblocking) */}
        {form.status !== 'projects' && form.status !== 'done' && (
          <div>
            <span className="block text-xs text-secondary mb-2">Zeitfenster</span>
            <div className="flex flex-wrap gap-1.5">
              {TIME_SLOTS.map((slot) => {
                const active = form.timeSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => save({ timeSlot: active ? '' : slot.id })}
                    className={`px-3 min-h-[38px] text-xs rounded-lg border transition-colors ${
                      active
                        ? 'bg-elevated border-focus/40 text-primary font-medium'
                        : 'bg-canvas border-subtle text-secondary hover:text-primary'
                    }`}
                  >
                    {slot.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="col-span-2">
            <label className="block text-xs text-secondary mb-1">Liste</label>
            <select
              value={form.status}
              onChange={(e) => save({ status: e.target.value })}
              className="w-full px-3 py-2 bg-canvas border border-subtle rounded-lg text-primary focus:outline-none focus:border-focus"
            >
              <option value="inbox">Inbox</option>
              <option value="next">Nächste</option>
              <option value="projects">Projekte</option>
              <option value="waiting">Warten</option>
              <option value="someday">Später</option>
              <option value="done">Erledigt</option>
            </select>
          </div>

          {form.status !== 'projects' && projects.length > 0 && (
            <div className="col-span-2">
              <label className="block text-xs text-secondary mb-1">Projekt</label>
              <select
                value={form.projectId || ''}
                onChange={(e) => save({ projectId: e.target.value })}
                className="w-full px-3 py-2 bg-canvas border border-subtle rounded-lg text-primary focus:outline-none focus:border-focus"
              >
                <option value="">Keines</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs text-secondary mb-1">Startdatum</label>
            <input
              type="date"
              value={form.startDate || ''}
              onChange={(e) => save({ startDate: e.target.value })}
              className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-primary tabular-nums focus:outline-none focus:border-focus"
            />
          </div>

          <div>
            <label className="block text-xs text-secondary mb-1">Fällig</label>
            <input
              type="date"
              value={form.dueDate || ''}
              onChange={(e) => save({ dueDate: e.target.value, deferCount: 0 })}
              className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-primary tabular-nums focus:outline-none focus:border-focus"
            />
          </div>

          {form.status !== 'projects' && (
            <div className="col-span-2">
              <label className="block text-xs text-secondary mb-1">Wiederholung</label>
              <select
                value={currentRrule}
                onChange={(e) => handleRecurrenceChange(e.target.value)}
                className="w-full px-3 py-2 bg-canvas border border-subtle rounded-lg text-primary focus:outline-none focus:border-focus"
              >
                {RECURRENCE_OPTIONS.map((opt) => (
                  <option key={opt.value || 'none'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {isCustomRrule && (
                  <option value={currentRrule}>Benutzerdefiniert (Tasks.org)</option>
                )}
              </select>
            </div>
          )}
        </div>

        {form.status === 'waiting' && (
          <div>
            <label className="block text-xs text-secondary mb-1">Wartet auf</label>
            <input
              type="text"
              value={form.waitingFor || ''}
              onChange={(e) => save({ waitingFor: e.target.value })}
              placeholder="Person oder Abhängigkeit"
              className="w-full px-3 py-2 text-sm bg-canvas border border-subtle rounded-lg text-primary placeholder:text-muted focus:outline-none focus:border-focus"
            />
          </div>
        )}

        {/* Räumlich getrennt vom Schließen-Button */}
        <div className="pt-3 border-t border-subtle flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onDelete(task);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] pr-2 text-xs text-muted hover:text-focus transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            Aufgabe löschen
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 text-xs font-medium bg-elevated border border-subtle text-primary rounded-lg hover:opacity-90 transition-opacity"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  );
}
