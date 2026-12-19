import React, { useState, useEffect } from 'react';
import { X, Trash2, Star } from 'lucide-react';

export default function TaskDrawer({
  task,
  buckets,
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35"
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
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleFocus(form)}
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
            <button
              type="button"
              onClick={() => {
                onDelete(task.id);
                onClose();
              }}
              className="p-1.5 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={onClose}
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

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              GTD-Liste
            </label>
            <select
              value={form.status}
              onChange={(e) => save({ status: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
            >
              <option value="inbox">Inbox</option>
              <option value="next">Nächste Schritte</option>
              <option value="waiting">Warten auf</option>
              <option value="someday">Irgendwann</option>
              <option value="done">Erledigt</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              PARA-Bereich
            </label>
            <select
              value={form.bucketId}
              onChange={(e) => save({ bucketId: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
            >
              <option value="">Keiner</option>
              {buckets.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Startdatum (Wiedervorlage)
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
              Fällig am (ohne Uhrzeit)
            </label>
            <input
              type="date"
              value={form.dueDate || ''}
              onChange={(e) => save({ dueDate: e.target.value })}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
            />
          </div>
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
      </div>
    </div>
  );
}
