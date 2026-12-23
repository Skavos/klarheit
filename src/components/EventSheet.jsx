import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Checkbox from './ui/Checkbox';
import LinkText from './ui/LinkText';
import { useConfirm } from './ui/ConfirmDialog';
import { toISODate, addDays, daysBetween, formatDate, formatTimeRange, parseTimeMinutes } from '../utils/dates';
import { withEndDate } from '../utils/events';
import { getWritableCalendars, getDefaultWritableCalendar } from '../utils/caldav';

function pad(n) {
  return String(n).padStart(2, '0');
}

const DAY = 24 * 60;

function addMinutes(hhmm, minutes) {
  const total = (((parseTimeMinutes(hhmm) ?? 10 * 60) + minutes) % DAY + DAY) % DAY;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Vorschlag für einen neuen Termin: nächste volle Stunde; kurz vor Mitternacht morgen um 10 */
function suggestedStart(date) {
  const today = toISODate();
  if (date && date !== today) return { date, startTime: '10:00' };
  const next = new Date().getHours() + 1;
  return next < 24 ? { date: today, startTime: `${pad(next)}:00` } : { date: date || addDays(today, 1), startTime: date ? '23:00' : '10:00' };
}

/** Gemeinsamer Termin-Entwurf für „Neuer Termin“ (Capture-Sheet) und „Termin bearbeiten“. */
export function useEventDraft({ active, event = null, restored = null, defaultDate = '', calendars = [] }) {
  const defaultCal = getDefaultWritableCalendar(calendars);
  const [draft, setDraft] = useState({});
  const [initial, setInitial] = useState({});

  useEffect(() => {
    if (!active) return;
    const start = (fields) => {
      setDraft(fields);
      setInitial(fields);
    };
    if (restored) {
      setDraft(restored);
      setInitial({});
    } else if (event) {
      start({
        title: event.title || '',
        description: event.description || '',
        date: event.date || toISODate(),
        endDate: event.endDate || event.date || '',
        allDay: Boolean(event.allDay),
        startTime: event.startTime || '10:00',
        endTime: event.endTime || addMinutes(event.startTime || '10:00', 60),
        location: event.location || '',
        calendarHref: event.calendarHref || defaultCal?.href || ''
      });
    } else {
      const { date, startTime } = suggestedStart(defaultDate);
      start({
        title: '',
        description: '',
        date,
        endDate: date,
        allDay: false,
        startTime,
        endTime: addMinutes(startTime, 60),
        location: '',
        calendarHref: defaultCal?.href || ''
      });
    }
  }, [active, event, restored, defaultDate, defaultCal?.href]);

  const set = (patch) => setDraft((prev) => ({ ...prev, ...patch }));
  // Beginn oder Tag verschieben: die Dauer bleibt
  const setStart = (val) =>
    setDraft((prev) => {
      const before = parseTimeMinutes(prev.startTime);
      const after = parseTimeMinutes(val);
      if (before === null || after === null || !prev.endTime) return { ...prev, startTime: val };
      return { ...prev, startTime: val, endTime: addMinutes(prev.endTime, after - before) };
    });
  const setDate = (date) =>
    setDraft((prev) => ({ ...prev, date, endDate: date && prev.date ? addDays(date, Math.max(0, daysBetween(prev.date, prev.endDate || prev.date))) : date }));

  // Ein Termin ohne Dauer aus einer anderen App bleibt bearbeitbar
  const noLength = event?.startTime && event.startTime === event.endTime && draft.startTime === event.startTime;
  const valid = Boolean(draft.title?.trim() && draft.date && (draft.allDay || (draft.startTime && draft.endTime && (draft.startTime !== draft.endTime || noLength))));
  const changed = JSON.stringify(draft) !== JSON.stringify(initial);
  // Endet er an einem anderen Tag? Nur zur Anzeige; dieselbe Rechnung macht der Speicher
  const endsOn = draft.allDay || !draft.date || !draft.startTime || !draft.endTime ? draft.date : withEndDate({ ...draft }, event).endDate;

  const payload = () => ({
    title: (draft.title || '').trim(),
    description: (draft.description || '').trim(),
    date: draft.date,
    ...(draft.allDay ? { endDate: draft.endDate || draft.date } : {}),
    allDay: Boolean(draft.allDay),
    startTime: draft.allDay ? '' : draft.startTime,
    endTime: draft.allDay ? '' : draft.endTime,
    location: (draft.location || '').trim(),
    calendarHref: draft.calendarHref
  });

  return { draft, set, setStart, setDate, endsOn, valid, changed, payload };
}

/** Felder in realer Wichtigkeit: Titel → Datum & Ganztägig → Beginn/Ende → Ort → Beschreibung → Kalender. */
export function EventFields({ eventDraft, calendars = [], nextcloudConnected, autoFocusTitle = false, calendarLocked = false, lockedCalendarName = '' }) {
  const { draft, set, setStart, setDate, endsOn } = eventDraft;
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
            className="input font-semibold"
          />
        )}
      </Field>

      <div className="space-y-1">
        <DateField label="Datum" value={draft.date || ''} onChange={setDate} clearable={false} />
        <Checkbox checked={Boolean(draft.allDay)} onChange={(v) => set({ allDay: v, endDate: draft.date })} label="Ganztägig" />
      </div>

      {draft.allDay && (
        <DateField
          label="Letzter Tag"
          value={draft.endDate || draft.date || ''}
          onChange={(v) => set({ endDate: v && v > draft.date ? v : draft.date })}
          clearable={false}
          min={draft.date}
          shortcuts={false}
        />
      )}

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
                className="input tabular-nums"
              />
            )}
          </Field>
          <Field label={endsOn > draft.date ? `Ende, ${formatDate(endsOn, { weekday: true })}` : 'Ende'}>
            {(id) => (
              <input
                id={id}
                type="time"
                required
                value={draft.endTime || ''}
                onChange={(e) => set({ endTime: e.target.value })}
                className="input tabular-nums"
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
            placeholder="Freiwillig"
            enterKeyHint="done"
            className="input"
          />
        )}
      </Field>

      <Field label="Beschreibung">
        {(id) => (
          <AutoTextarea
            id={id}
            value={draft.description || ''}
            onChange={(v) => set({ description: v })}
            placeholder="Freiwillig"
            className="input"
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
        <p className="text-sm text-secondary">
          {nextcloudConnected
            ? `Kalender: ${lockedCalendarName || currentCal?.name || 'Personal'}`
            : 'Bleibt auf diesem Gerät (Nextcloud ist nicht verbunden)'}
        </p>
      )}
    </>
  );
}

/** Bestehenden Termin ansehen / bearbeiten. */
export default function EventSheet({ open, event, restored = null, onClose, onDiscard, onUpdateEvent, onDeleteEvent, calendars = [], nextcloudConnected = false }) {
  const confirm = useConfirm();
  const isReadOnly = Boolean(event && (event.isRecurring || !event.deletable));
  const eventDraft = useEventDraft({ active: open && Boolean(event) && !isReadOnly, event, restored, calendars });

  if (!open || !event) return null;

  if (isReadOnly) {
    return (
      <Sheet open onClose={onClose} title={event.title} eyebrow={<span className="section-title">{event.isRecurring ? 'Serientermin' : 'Termin'}</span>}>
        <div className="space-y-1 text-base tabular-nums text-primary">
          <p>
            {formatDate(event.date, { weekday: true, relative: true })}
            {event.endDate > event.date && ` bis ${formatDate(event.endDate, { weekday: true })}`}
            <span className="ml-3">{formatTimeRange(event)}</span>
          </p>
          {event.location && <p>{event.location}</p>}
        </div>
        {event.description && (
          <p className="whitespace-pre-wrap break-words border-t border-subtle pt-4 text-base leading-relaxed text-primary">
            <LinkText text={event.description} />
          </p>
        )}
        <p className="text-sm text-secondary">
          {event.isRecurring
            ? 'Serien änderst du in deiner Kalender-App (z. B. Fossify).'
            : 'Dieser Kalender lässt sich hier nur ansehen.'}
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
      onClose={() => {
        // Versehentlich zugetippt? Die Rückmeldung holt die Änderung zurück
        if (eventDraft.changed) onDiscard?.(event, eventDraft.draft);
        onClose();
      }}
      title="Termin bearbeiten"
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <div className="flex items-center justify-between gap-6">
          {event.deletable && onDeleteEvent ? (
            <button type="button" onClick={handleDelete} className="btn btn-danger -ml-4">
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
