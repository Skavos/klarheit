import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { toISODate } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

export default function QuickCaptureModal({
  open,
  onClose,
  onAddTask,
  projects = [],
  preset = null
}) {
  const [title, setTitle] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [status, setStatus] = useState('inbox');
  const [projectId, setProjectId] = useState('');
  const [contexts, setContexts] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(preset?.title || '');
    setStatus(preset?.status || 'inbox');
    setProjectId(preset?.projectId || '');
    setContexts([]);
    setStartDate('');
    setDueDate('');
    setShowMore(Boolean((preset?.status && preset.status !== 'inbox') || preset?.projectId));
  }, [open, preset]);

  if (!open) return null;

  const toggleCtx = (ctxId) => {
    setContexts((prev) =>
      prev.includes(ctxId) ? prev.filter((c) => c !== ctxId) : [...prev, ctxId]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title,
      status: startDate && startDate > toISODate() && status === 'inbox' ? 'next' : status,
      projectId: status === 'projects' ? '' : projectId,
      contexts,
      startDate,
      dueDate
    });
    setTitle('');
    onClose();
  };

  const destLabel = {
    inbox: 'Inbox',
    next: 'Nächste',
    projects: 'Projekte',
    someday: 'Irgendwann'
  }[startDate && startDate > toISODate() && status === 'inbox' ? 'next' : status] || 'Liste';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-paper-surface dark:bg-obsidian-surface border-t sm:border border-paper-border dark:border-obsidian-border sm:rounded-lg p-5 space-y-4 safe-bottom"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
            {preset?.heading || 'Schnellerfassung'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            preset?.status === 'next'
              ? 'Kleinster konkreter nächster Schritt …'
              : 'Aufgabe oder Gedanke …'
          }
          autoFocus
          required
          className="w-full bg-transparent border-b border-paper-border dark:border-obsidian-border pb-2 text-base text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
        />

        {showMore && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Ziel-Liste
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
              >
                <option value="inbox">Inbox</option>
                <option value="next">Nächste Schritte</option>
                <option value="projects">Projekte</option>
                <option value="someday">Irgendwann</option>
              </select>
            </div>

            {status !== 'projects' && projects.length > 0 && (
              <div>
                <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                  Projekt (optional)
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
                >
                  <option value="">— Kein Projekt —</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <span className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Energie & Kontext
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CONTEXT_TAGS.map((ctx) => {
                  const active = contexts.includes(ctx.id);
                  return (
                    <button
                      key={ctx.id}
                      type="button"
                      onClick={() => toggleCtx(ctx.id)}
                      className={`px-2 py-0.5 rounded border transition-colors ${
                        active
                          ? 'border-ink bg-ink text-paper dark:border-chalk dark:bg-chalk dark:text-obsidian'
                          : 'border-paper-border dark:border-obsidian-border text-ink-secondary dark:text-chalk-secondary'
                      }`}
                    >
                      {ctx.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                  Startdatum
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
                />
              </div>
              <div>
                <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                  Fällig (Deadline)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="text-xs text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            {showMore ? 'Weniger Optionen' : '+ Liste / Energie / Datum'}
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            In {destLabel} speichern
          </button>
        </div>
      </form>
    </div>
  );
}
