import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Checkbox from './ui/Checkbox';
import LinkText from './ui/LinkText';
import { useConfirm } from './ui/ConfirmDialog';
import { toISODate, formatDate, formatTimeRange } from '../utils/dates';
import { getWritableCalendars, getDefaultWritableCalendar } from '../utils/caldav';

function pad(n) {
  return String(n).padStart(2, '0');
}

function nextFullHourStrings(targetDate) {
  if (targetDate !== toISODate()) return ['10:00', '11:00'];
  const nextH = Math.min(22, new Date().getHours() + 1);
  return [`${pad(nextH)}:00`, `${pad(Math.min(23, nextH + 1))}:00`];
}

function addOneHour(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return '11:00';
  const [h, m] = hhmm.split(':').map(Number);
  return `${pad(Math.min(23, (h || 0) + 1))}:${pad(m || 0)}`;
}

/** Gemeinsamer Termin-Entwurf für „Neuer Termin“ (Capture-Sheet) und „Termin bearbeiten“. */
export function useEventDraft({ active, event = null, defaultDate = '', calendars = [] }) {
  const defaultCal = getDefaultWritableCalendar(calendars);
  const [draft, setDraft] = useState({});

  useEffect(() => {
    if (!active) return;
    if (event) {
      setDraft({
        title: event.title || '',
        description: event.description || '',
        date: event.date || toISODate(),
        allDay: Boolean(event.allDay),
        startTime: event.startTime || '10:00',
        endTime: event.endTime || addOneHour(event.startTime || '10:00'),
        location: event.location || '',
        calendarHref: event.calendarHref || defaultCal?.href || ''
      });
    } else {
      const d = defaultDate || toISODate();
      const [s, e] = nextFullHourStrings(d);
      setDraft({
        title: '',
        description: '',
        date: d,
        allDay: false,
        startTime: s,
        endTime: e,
        location: '',
        calendarHref: defaultCal?.href || ''
      });
    }
  }, [active, event, defaultDate, defaultCal?.href]);

  const set = (patch) => setDraft((prev) => ({ ...prev, ...patch }));
  const setStart = (val) =>
    setDraft((prev) => ({
      ...prev,
      startTime: val,
      endTime: val && (!prev.endTime || prev.endTime <= val) ? addOneHour(val) : prev.endTime
    }));

  const valid = Boolean(draft.title?.trim() && draft.date && (draft.allDay || (draft.startTime && draft.endTime)));

  const payload = () => ({
    title: (draft.title || '').trim(),
    description: (draft.description || '').trim(),
    date: draft.date,
    allDay: Boolean(draft.allDay),
    startTime: draft.allDay ? '' : draft.startTime,
    endTime: draft.allDay ? '' : draft.endTime,
    location: (draft.location || '').trim(),
    calendarHref: draft.calendarHref
  });

  return { draft, set, setStart, valid, payload };
}

/** Felder in realer Wichtigkeit: Titel → Datum & Ganztägig → Beginn/Ende → Ort → Notizen → Kalender. */
export function EventFields({ eventDraft, calendars = [], nextcloudConnected, autoFocusTitle = false, calendarLocked = false, lockedCalendarName = '' }) {
  const { draft, set, setStart } = eventDraft;
  const writable = getWritableCalendars(calendars);
  const currentCal = writable.find((c) => c.href === draft.calendarHref) || getDefaultWritableCalendar(calendars);

  return (
    <>
      <Field label="Titel">
        {(id) => (
          <AutoTextarea
            id={id}
            singleLine
            value={draft.title || ''}
            onChange={(v) => set({ title: v })}
            onEnter="submit"
            placeholder="Was steht an?"
            autoFocus={autoFocusTitle}
            className="input text-base font-medium"
          />
        )}
      </Field>

      <div className="space-y-1">
        <DateField label="Datum" value={draft.date || ''} onChange={(v) => set({ date: v })} clearable={false} />
        <Checkbox checked={Boolean(draft.allDay)} onChange={(v) => set({ allDay: v })} label="Ganztägig" />
      </div>

      {!draft.allDay && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Beginn">
            {(id) => (
              <input
                id={id}
                type="time"
                required
                value={draft.startTime || ''}
                onChange={(e) => setStart(e.target.value)}
                className="input font-mono tabular-nums"
              />
            )}
          </Field>
          <Field label="Ende">
            {(id) => (
              <input
                id={id}
                type="time"
                required
                value={draft.endTime || ''}
                onChange={(e) => set({ endTime: e.target.value })}
                className="input font-mono tabular-nums"
              />
            )}
          </Field>
        </div>
      )}

      <Field label="Ort">
        {(id) => (
          <input
            id={id}
            type="text"
            value={draft.location || ''}
            onChange={(e) => set({ location: e.target.value })}
            placeholder="Optional"
            enterKeyHint="done"
            className="input"
          />
        )}
      </Field>

      <Field label="Notizen">
        {(id) => (
          <AutoTextarea
            id={id}
            value={draft.description || ''}
            onChange={(v) => set({ description: v })}
            placeholder="Optional"
            className="input text-sm"
          />
        )}
      </Field>

      {!calendarLocked && writable.length > 1 ? (
        <Field label="Kalender">
          {(id) => (
            <select id={id} value={draft.calendarHref || ''} onChange={(e) => set({ calendarHref: e.target.value })} className="input">
              {writable.map((c) => (
                <option key={c.href} value={c.href}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ) : (
        <p className="text-xs text-secondary">
          {nextcloudConnected
            ? `Kalender: ${lockedCalendarName || currentCal?.name || 'Personal'}`
            : 'Kalender: Lokal (ohne Nextcloud)'}
        </p>
      )}
    </>
  );
}

/** Bestehenden Termin ansehen / bearbeiten. */
export default function EventSheet({ open, event, onClose, onUpdateEvent, onDeleteEvent, calendars = [], nextcloudConnected = false }) {
  const confirm = useConfirm();
  const isReadOnly = Boolean(event && (event.isRecurring || !event.deletable));
  const eventDraft = useEventDraft({ active: open && Boolean(event) && !isReadOnly, event, calendars });

  if (!open || !event) return null;

  if (isReadOnly) {
    return (
      <Sheet open onClose={onClose} title={event.title} eyebrow={<span className="section-title">{event.isRecurring ? 'Serientermin' : 'Termin'}</span>}>
        <div className="space-y-1 text-sm tabular-nums text-secondary">
          <p>
            {formatDate(event.date, { weekday: true, relative: true })}
            <span className={`ml-3 ${event.allDay ? '' : 'font-mono'}`}>{formatTimeRange(event)}</span>
          </p>
          {event.location && <p>{event.location}</p>}
        </div>
        {event.description && (
          <p className="whitespace-pre-wrap break-words border-t border-subtle pt-4 text-sm leading-relaxed text-primary">
            <LinkText text={event.description} />
          </p>
        )}
        <p className="text-xs text-secondary">
          {event.isRecurring
            ? 'Wiederkehrende Serien bearbeitest du sicher in Fossify Calendar.'
            : 'Schreibgeschützter Kalender-Eintrag.'}
        </p>
      </Sheet>
    );
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!eventDraft.valid) return;
    onUpdateEvent(event.id, eventDraft.payload());
    onClose();
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Termin löschen?',
      message: `„${event.title}“ wird${nextcloudConnected ? ' auch in Nextcloud' : ''} gelöscht.`,
      confirmLabel: 'Termin löschen'
    });
    if (!ok) return;
    onClose();
    onDeleteEvent(event);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Termin bearbeiten"
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <div className="flex items-center justify-between gap-6">
          {event.deletable && onDeleteEvent ? (
            <button type="button" onClick={handleDelete} className="btn btn-danger">
              <Trash2 className="h-4 w-4" strokeWidth={1.7} />
              Löschen
            </button>
          ) : (
            <span />
          )}
          <button type="submit" disabled={!eventDraft.valid} className="btn btn-primary">
            Termin speichern
          </button>
        </div>
      }
    >
      <EventFields
        eventDraft={eventDraft}
        calendars={calendars}
        nextcloudConnected={nextcloudConnected}
        calendarLocked
        lockedCalendarName={event.calendarName}
      />
    </Sheet>
  );
}
