import React, { useState, useEffect } from 'react';
import { X, Trash2 } from 'lucide-react';
import { toISODate, formatShortDate } from '../utils/dates';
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
  event = null,
  onClose,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  calendars = [],
  defaultDate = '',
  nextcloudConnected = false
}) {
  const writableCalendars = getWritableCalendars(calendars);
  const defaultCal = getDefaultWritableCalendar(calendars);

  const isExisting = Boolean(event);
  const isReadOnly = Boolean(event && (event.isRecurring || !event.deletable));

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(toISODate());
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [location, setLocation] = useState('');
  const [calendarHref, setCalendarHref] = useState('');

  useEffect(() => {
    if (!open) return;
    if (event) {
      setTitle(event.title || '');
      setDescription(event.description || '');
      setDate(event.date || toISODate());
      setAllDay(Boolean(event.allDay));
      setStartTime(event.startTime || '10:00');
      setEndTime(event.endTime || addOneHour(event.startTime || '10:00'));
      setLocation(event.location || '');
      setCalendarHref(event.calendarHref || defaultCal?.href || '');
    } else {
      const d = defaultDate || toISODate();
      const [s, e] = nextFullHourStrings(d);
      setTitle('');
      setDescription('');
      setDate(d);
      setAllDay(false);
      setStartTime(s);
      setEndTime(e);
      setLocation('');
      setCalendarHref(defaultCal?.href || '');
    }
  }, [open, event, defaultDate, defaultCal?.href]);

  if (!open) return null;

  const handleStartChange = (val) => {
    setStartTime(val);
    if (val && (!endTime || endTime <= val)) {
      setEndTime(addOneHour(val));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || isReadOnly) return;
    const payload = {
      title: title.trim(),
      description: description.trim(),
      date,
      allDay,
      startTime: allDay ? '' : startTime,
      endTime: allDay ? '' : endTime,
      location: location.trim(),
      calendarHref
    };
    if (isExisting && onUpdateEvent) {
      onUpdateEvent(event.id, payload);
    } else if (onAddEvent) {
      onAddEvent(payload);
    }
    onClose();
  };

  if (isReadOnly) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--scrim)] backdrop-blur-[2px]"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-md bg-surface border-t sm:border border-subtle rounded-t-2xl sm:rounded-xl p-5 space-y-4 max-h-[88dvh] overflow-y-auto safe-bottom"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-secondary">
              {event.isRecurring ? 'Serientermin' : 'Termin'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Schließen"
              className="flex h-11 w-11 -mr-2 items-center justify-center rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors"
            >
              <X className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-serif text-xl text-primary">{event.title}</h3>
            <p className="text-sm text-secondary tabular-nums">
              <span>{formatShortDate(event.date)}</span>
              {event.allDay ? (
                <span> · Ganztägig</span>
              ) : event.endTime ? (
                <>
                  <span> · </span>
                  <span className="font-mono tabular-nums">
                    {event.startTime}–{event.endTime}
                  </span>
                </>
              ) : event.startTime ? (
                <>
                  <span> · </span>
                  <span className="font-mono tabular-nums">{event.startTime}</span>
                </>
              ) : null}
            </p>
            {event.location && (
              <p className="text-sm text-secondary">{event.location}</p>
            )}
          </div>

          {event.description && (
            <div className="pt-3 border-t border-subtle">
              <p className="text-sm leading-relaxed text-primary whitespace-pre-wrap break-words">
                {event.description}
              </p>
            </div>
          )}

          <p className="pt-2 text-xs text-muted">
            {event.isRecurring
              ? 'Wiederkehrende Serien bearbeitest du sicher in Fossify Calendar.'
              : 'Schreibgeschützter Kalender-Eintrag.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--scrim)] backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-surface border-t sm:border border-subtle rounded-t-2xl sm:rounded-xl p-5 space-y-4 max-h-[88dvh] overflow-y-auto safe-bottom"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-secondary">
            {isExisting ? 'Termin bearbeiten' : 'Neuer Termin'}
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
          placeholder="Termin …"
          autoFocus={!isExisting}
          required
          className="w-full bg-transparent border-b border-subtle pb-2.5 text-base font-medium text-primary placeholder:text-muted focus:outline-none focus:border-focus"
        />

        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Beschreibung oder Notizen …"
          className="w-full bg-canvas border border-subtle rounded-lg p-3 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
        />

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-secondary mb-1">Datum</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-sm text-primary tabular-nums focus:outline-none focus:border-focus"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer select-none min-h-[36px]">
              <input
                type="checkbox"
                checked={allDay}
                onChange={(e) => setAllDay(e.target.checked)}
                className="h-4 w-4 accent-focus rounded"
              />
              Ganztägig
            </label>
          </div>
        </div>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-secondary mb-1">Beginn</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => handleStartChange(e.target.value)}
                className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-sm text-primary tabular-nums focus:outline-none focus:border-focus"
              />
            </div>
            <div>
              <label className="block text-secondary mb-1">Ende</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-2.5 py-2 bg-canvas border border-subtle rounded-lg text-sm text-primary tabular-nums focus:outline-none focus:border-focus"
              />
            </div>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-secondary mb-1">Ort</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="z. B. THD A115 oder Adresse"
              className="w-full px-3 py-2 bg-canvas border border-subtle rounded-lg text-sm text-primary placeholder:text-muted focus:outline-none focus:border-focus"
            />
          </div>

          {!isExisting && writableCalendars.length > 1 && (
            <div>
              <label className="block text-secondary mb-1">Kalender</label>
              <select
                value={calendarHref}
                onChange={(e) => setCalendarHref(e.target.value)}
                className="w-full px-3 py-2 bg-canvas border border-subtle rounded-lg text-sm text-primary focus:outline-none focus:border-focus"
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

        {/* Räumlich getrennt vom Schließen-Button */}
        <div className="pt-3 border-t border-subtle flex items-center justify-between gap-3">
          {isExisting && event?.deletable && onDeleteEvent ? (
            <button
              type="button"
              onClick={() => {
                onDeleteEvent(event);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] pr-2 text-xs text-muted hover:text-focus transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              Termin löschen
            </button>
          ) : (
            <span className="text-[11px] text-muted">
              {nextcloudConnected
                ? `Nextcloud · ${event?.calendarName || defaultCal?.name || 'Kalender'}`
                : 'Lokal gespeichert'}
            </span>
          )}
          <button
            type="submit"
            className="min-h-[42px] px-4 text-xs font-medium bg-focus text-on-accent rounded-lg hover:opacity-90 transition-opacity"
          >
            Speichern
          </button>
        </div>
      </form>
    </div>
  );
}
