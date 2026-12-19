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
    setShowMore(
      Boolean((preset?.status && preset.status !== 'inbox') || preset?.projectId)
    );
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
      isFocus: Boolean(preset?.isFocus),
      contexts,
      startDate,
      dueDate
    });
    setTitle('');
    onClose();
  };

  const destLabel =
    {
      inbox: 'Inbox',
      next: 'Nächste',
      projects: 'Projekte',
      someday: 'Irgendwann'
    }[startDate && startDate > toISODate() && status === 'inbox' ? 'next' : status] ||
    'Liste';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--scrim)] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-surface border-t sm:border border-subtle rounded-t-2xl sm:rounded-xl p-5 space-y-4 safe-bottom"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-secondary">
            {preset?.heading || 'Schnellerfassung'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 -mr-2 items-center justify-center rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors"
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
          className="w-full bg-transparent border-b border-subtle pb-2.5 text-base text-primary placeholder:text-muted focus:outline-none focus:border-focus"
        />

        {showMore && (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-secondary mb-1">Liste</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 bg-canvas border border-subtle rounded-lg text-primary focus:outline-none focus:border-focus"
              >
                <option value="inbox">Inbox</option>
                <option value="next">Nächste</option>
                <option value="projects">Projekte</option>
                <option value="someday">Irgendwann</option>
              </select>
            </div>

            {status !== 'projects' && projects.length > 0 && (
              <div>
                <label className="block text-secondary mb-1">Projekt</label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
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
              <span className="block text-secondary mb-1.5">Modus</span>
              <div className="flex flex-wrap gap-1.5">
                {CONTEXT_TAGS.map((ctx) => {
                  const active = contexts.includes(ctx.id);
                  return (
                    <button
                      key={ctx.id}
                      type="button"
                      onClick={() => toggleCtx(ctx.id)}
                      className={`px-3 min-h-[36px] rounded-lg border transition-colors ${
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-secondary mb-1">Startdatum</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-primary font-mono tabular-nums focus:outline-none focus:border-focus"
                />
              </div>
              <div>
                <label className="block text-secondary mb-1">Fällig</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-primary font-mono tabular-nums focus:outline-none focus:border-focus"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="min-h-[40px] pr-2 text-xs text-secondary hover:text-primary transition-colors"
          >
            {showMore ? 'Weniger' : '+ Optionen'}
          </button>
          <button
            type="submit"
            className="min-h-[42px] px-4 text-xs font-medium bg-focus text-on-accent rounded-lg hover:opacity-90 transition-opacity"
          >
            In {destLabel} speichern
          </button>
        </div>
      </form>
    </div>
  );
}
