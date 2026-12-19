import React, { useState } from 'react';
import { X, Download } from 'lucide-react';
import { toISODate } from '../utils/dates';
import { downloadEventICS } from '../utils/ics';

export default function EventModal({ open, onClose, onAddEvent }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toISODate());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('Privat');
  const [exportICS, setExportICS] = useState(true);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const created = onAddEvent({
      title,
      date,
      startTime,
      endTime,
      allDay,
      location,
      category
    });
    if (exportICS) {
      downloadEventICS(created);
    }
    setTitle('');
    setLocation('');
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
            Neuer Termin
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Titel des Termins"
          autoFocus
          required
          className="w-full bg-transparent border-b border-paper-border dark:border-obsidian-border pb-2 text-base text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
        />

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Datum
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
              Kategorie
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
            >
              <option value="Privat">Privat</option>
              <option value="Arbeit">Arbeit</option>
              <option value="Studium">Studium</option>
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-ink-secondary dark:text-chalk-secondary">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="accent-ink dark:accent-chalk"
          />
          Ganztägig
        </label>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
                Beginn
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-secondary dark:text-chalk-secondary mb-1">
                Ende
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk tabular-nums"
              />
            </div>
          </div>
        )}

        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ort oder Link (optional)"
          className="w-full px-2.5 py-1.5 text-sm bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-ink dark:text-chalk"
        />

        <label className="flex items-center gap-2 text-xs text-ink-secondary dark:text-chalk-secondary pt-1">
          <input
            type="checkbox"
            checked={exportICS}
            onChange={(e) => setExportICS(e.target.checked)}
            className="accent-ink dark:accent-chalk"
          />
          <span>
            Direkt als <code className="font-mono">.ics</code> laden (öffnet am Handy deine Kalender-App)
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-ink-secondary dark:text-chalk-secondary"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            {exportICS && <Download className="h-3.5 w-3.5" strokeWidth={1.8} />}
            Speichern
          </button>
        </div>
      </form>
    </div>
  );
}
