import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { toISODate } from '../utils/dates';
import { getWritableCalendars, getDefaultWritableCalendar } from '../utils/caldav';

function nextFullHourStrings(targetDate) {
  const today = toISODate();
  if (targetDate !== today) return ['10:00', '11:00'];
  const now = new Date();
  const nextH = Math.min(22, now.getHours() + 1);
  const endH = Math.min(23, nextH + 1);
  return [
    `${String(nextH).padStart(2, '0')}:00`,
    `${String(endH).padStart(2, '0')}:00`
  ];
}

function addOneHour(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return '11:00';
  const [h, m] = hhmm.split(':').map(Number);
  const nextH = Math.min(23, (h || 0) + 1);
  return `${String(nextH).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
}

export default function EventModal({
  open,
  onClose,
  onAddEvent,
  calendars = [],
  defaultDate = '',
  nextcloudConnected = false
}) {
  const writableCalendars = getWritableCalendars(calendars);
  const defaultCal = getDefaultWritableCalendar(calendars);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toISODate());
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [calendarHref, setCalendarHref] = useState('');

  useEffect(() => {
    if (!open) return;
    const d = defaultDate || toISODate();
    const [s, e] = nextFullHourStrings(d);
    setTitle('');
    setDate(d);
    setAllDay(false);
    setStartTime(s);
    setEndTime(e);
    setLocation('');
    setCalendarHref(defaultCal?.href || '');
  }, [open, defaultDate, defaultCal?.href]);

  if (!open) return null;

  const handleStartChange = (val) => {
    setStartTime(val);
    if (val && (!endTime || endTime <= val)) {
      setEndTime(addOneHour(val));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      title: title.trim(),
      date,
      allDay,
      startTime: allDay ? '' : startTime,
      endTime: allDay ? '' : endTime,
      location: location.trim(),
      calendarHref
    });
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
          placeholder="Termin …"
          autoFocus
          required
          className="w-full bg-transparent border-b border-paper-border dark:border-obsidian-border pb-2 text-base text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
        />

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
              Datum
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk tabular-nums"
            />
          </div>

          <div className="flex items-end pb-1.5">
            <label className="inline-flex items-center gap-2 text-sm text-ink dark:text-chalk cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="h-4 w-4 accent-ink dark:accent-chalk rounded"
              />
              Ganztägig
            </label>
          </div>
        </div>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Beginn
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => handleStartChange(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk tabular-nums"
              />
            </div>
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Ende
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk tabular-nums"
              />
            </div>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
              Ort (optional)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="z. B. THD A115 oder Adresse"
              className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk placeholder:text-ink-muted focus:outline-none focus:border-ink dark:focus:border-chalk"
            />
          </div>

          {writableCalendars.length > 1 && (
            <div>
              <label className="block text-ink-secondary dark:text-chalk-secondary mb-1">
                Kalender
              </label>
              <select
                value={calendarHref}
                onChange={(e) => setCalendarHref(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-paper dark:bg-obsidian border border-paper-border dark:border-obsidian-border rounded text-sm text-ink dark:text-chalk"
              >
                {writableCalendars.map((c) => (
                  <option key={c.href} value={c.href}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-ink-muted dark:text-chalk-muted">
            {nextcloudConnected
              ? `Synct direkt mit Nextcloud (${defaultCal?.name || 'Kalender'})`
              : 'Lokal gespeichert'}
          </span>
          <button
            type="submit"
            className="px-4 py-1.5 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
          >
            Speichern
          </button>
        </div>
      </form>
    </div>
  );
}
