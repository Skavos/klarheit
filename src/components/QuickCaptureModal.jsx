import React, { useState } from 'react';
import { X } from 'lucide-react';
import { toISODate } from '../utils/dates';

export default function QuickCaptureModal({ open, onClose, onAddTask, buckets }) {
  const [title, setTitle] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [status, setStatus] = useState('inbox');
  const [bucketId, setBucketId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddTask({
      title,
      status: startDate && startDate > toISODate() ? 'next' : status,
      bucketId,
      startDate,
      dueDate
    });
    setTitle('');
    setStartDate('');
    setDueDate('');
    setBucketId('');
    setStatus('inbox');
    setShowMore(false);
    onClose();
  };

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
            Schnellerfassung
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Aufgabe oder Gedanke …"
          autoFocus
          required
          className="w-full bg-transparent border-b border-paper-border dark:border-obsidian-border pb-2 text-base text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
        />

        {showMore && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Ziel
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
              >
                <option value="inbox">Inbox</option>
                <option value="next">Nächste Schritte</option>
                <option value="someday">Irgendwann</option>
              </select>
            </div>
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                PARA
              </label>
              <select
                value={bucketId}
                onChange={(e) => setBucketId(e.target.value)}
                className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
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
                Fällig am
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="text-xs text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            {showMore ? 'Weniger Optionen' : '+ Datum / Bereich'}
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            In {status === 'inbox' && !startDate ? 'Inbox' : 'Liste'} speichern
          </button>
        </div>
      </form>
    </div>
  );
}
