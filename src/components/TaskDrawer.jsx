import React, { useState, useEffect } from 'react';
import { X, Trash2, Star } from 'lucide-react';
import { CONTEXT_TAGS, RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate } from '../utils/dates';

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

  const handleRecurrenceChange = (nextRrule) => {
    const patch = {
      rrule: nextRrule,
      hasRecurrence: Boolean(nextRrule)
    };
    // Ensure recurring task has an anchor date for Nextcloud & Tasks.org
    if (nextRrule && !form.startDate && !form.dueDate) {
      patch.startDate = toISODate();
    }
    save(patch);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/35"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-paper-surface dark:bg-obsidian-surface border-t sm:border border-paper-border dark:border-obsidian-border sm:rounded-lg p-5 space-y-4 max-h-[88vh] overflow-y-auto safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
            Aufgabe bearbeiten
          </span>
          <div className="flex items-center gap-1.5">
            {form.status !== 'done' && (
              <button
                type="button"
                onClick={() => onToggleFocus(form)}
                aria-label="Fokus umschalten"
                className={`p-1.5 rounded ${
                  form.isFocus
                    ? 'text-accent dark:text-accent-dark'
                    : 'text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk'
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
              className="p-1.5 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
            >
              <X className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={form.title}
          onChange={(e) => save({ title: e.target.value })}
          className="w-full bg-transparent text-base font-medium text-ink dark:text-chalk border-b border-paper-border dark:border-obsidian-border pb-2 focus:outline-none focus:border-ink dark:focus:border-chalk"
        />

        <textarea
          value={form.details}
          onChange={(e) => save({ details: e.target.value })}
          rows={3}
          placeholder="Notizen oder Teilschritte …"
          className="w-full bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded p-2.5 text-sm text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none"
        />

        {/* Modus-Chips (syncen als Tags mit Tasks.org) */}
        <div>
          <span className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1.5">
            Modus
          </span>
          <div className="flex flex-wrap gap-1.5">
            {CONTEXT_TAGS.map((ctx) => {
              const active = (form.contexts || []).includes(ctx.id);
              return (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => toggleContext(ctx.id)}
                  className={`px-2.5 py-1 text-xs rounded border transition-colors ${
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

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="col-span-2">
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Liste
            </label>
            <select
              value={form.status}
              onChange={(e) => save({ status: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
            >
              <option value="inbox">Inbox</option>
              <option value="next">Nächste</option>
              <option value="projects">Projekte</option>
              <option value="waiting">Warten</option>
              <option value="someday">Irgendwann</option>
              <option value="done">Erledigt</option>
            </select>
          </div>

          {form.status !== 'projects' && projects.length > 0 && (
            <div className="col-span-2">
              <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
                Projekt
              </label>
              <select
                value={form.projectId || ''}
                onChange={(e) => save({ projectId: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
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
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Startdatum
            </label>
            <input
              type="date"
              value={form.startDate || ''}
              onChange={(e) => save({ startDate: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Fällig
            </label>
            <input
              type="date"
              value={form.dueDate || ''}
              onChange={(e) => save({ dueDate: e.target.value, deferCount: 0 })}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
            />
          </div>

          {form.status !== 'projects' && (
            <div className="col-span-2">
              <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
                Wiederholung
              </label>
              <select
                value={currentRrule}
                onChange={(e) => handleRecurrenceChange(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
              >
                {RECURRENCE_OPTIONS.map((opt) => (
                  <option key={opt.value || 'none'} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {isCustomRrule && (
                  <option value={currentRrule}>
                    Benutzerdefiniert (Tasks.org)
                  </option>
                )}
              </select>
            </div>
          )}
        </div>

        {form.status === 'waiting' && (
          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Wartet auf
            </label>
            <input
              type="text"
              value={form.waitingFor || ''}
              onChange={(e) => save({ waitingFor: e.target.value })}
              placeholder="Person oder Abhängigkeit"
              className="w-full px-2.5 py-1.5 text-sm bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
            />
          </div>
        )}

        {/* Räumlich getrennt vom Schließen-Button (Poka-Yoke / Fitts's Law) */}
        <div className="pt-3 border-t border-paper-border dark:border-obsidian-border flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onDelete(task);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            Aufgabe löschen
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  );
}
