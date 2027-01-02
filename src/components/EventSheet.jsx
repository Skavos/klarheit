import React, { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Repeat, Sun } from 'lucide-react';
import Sheet from './ui/Sheet';
import NameFields from './ui/NameFields';
import LinkText from './ui/LinkText';
import { Box, DateRow, InfoRow, SelectRow, SwitchRow, TextRow, TimeRow } from './ui/Rows';
import { useConfirm } from './ui/ConfirmDialog';
import { toISODate, addDays, dayLabel, daysBetween, formatDate, formatTimeRange, parseTimeMinutes } from '../utils/dates';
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

/** Die Angaben eines Termins, in denselben Zeilen wie bei einer Aufgabe: Titel, Notiz, wann, dann wo und in welchem Kalender. */
export function EventFields({ eventDraft, calendars = [], nextcloudConnected, autoFocusTitle = false, calendarLocked = false, lockedCalendarName = '' }) {
  const { draft, set, setStart, setDate, endsOn } = eventDraft;
  const writable = getWritableCalendars(calendars);
  const currentCal = writable.find((c) => c.href === draft.calendarHref) || getDefaultWritableCalendar(calendars);

  return (
    <>
      <NameFields
        title={draft.title || ''}
        onTitle={(v) => set({ title: v })}
        onEnter="submit"
        placeholder="Was steht an?"
        autoFocus={autoFocusTitle}
        details={draft.description || ''}
        onDetails={(v) => set({ description: v })}
      />

      <Box className="mb-3.5">
        <DateRow icon={Calendar} label={draft.allDay ? 'Erster Tag' : 'Tag'} value={draft.date || ''} clearable={false} onChange={setDate} />
        <SwitchRow icon={Sun} label="Ganztägig" checked={Boolean(draft.allDay)} onChange={(v) => set({ allDay: v, endDate: draft.date })} />
        {draft.allDay ? (
          <DateRow icon={Calendar} label="Letzter Tag" value={draft.endDate || draft.date || ''} clearable={false} min={draft.date} onChange={(v) => set({ endDate: v && v > draft.date ? v : draft.date })} />
        ) : (
          <>
            <TimeRow icon={Clock} label="Beginn" value={draft.startTime || ''} onChange={setStart} />
            <TimeRow icon={Clock} label={endsOn > draft.date ? `Ende, ${formatDate(endsOn, { weekday: true })}` : 'Ende'} value={draft.endTime || ''} onChange={(v) => set({ endTime: v })} />
          </>
        )}
      </Box>

      <Box>
        <TextRow icon={MapPin} label="Ort" value={draft.location || ''} placeholder="Egal" onChange={(v) => set({ location: v })} />
        {!calendarLocked && writable.length > 1 && (
          <SelectRow icon={Calendar} label="Kalender" value={draft.calendarHref || ''} options={writable.map((c) => ({ value: c.href, label: c.name }))} onChange={(v) => set({ calendarHref: v })} />
        )}
        {(calendarLocked || writable.length <= 1) && nextcloudConnected && <InfoRow icon={Calendar} label="Kalender" value={lockedCalendarName || currentCal?.name || 'Personal'} />}
      </Box>
      {!nextcloudConnected && <p className="note px-4 pt-2.5">Bleibt auf diesem Gerät, Nextcloud ist nicht verbunden.</p>}
    </>
  );
}

/** Bestehenden Termin ansehen oder bearbeiten. */
export default function EventSheet({ open, event, restored = null, onClose, onDiscard, onUpdateEvent, onDeleteEvent, calendars = [], nextcloudConnected = false }) {
  const confirm = useConfirm();
  const isReadOnly = Boolean(event && (event.isRecurring || !event.deletable));
  const eventDraft = useEventDraft({ active: open && Boolean(event) && !isReadOnly, event, restored, calendars });

  if (!open || !event) return null;

  if (isReadOnly) {
    return (
      <Sheet open onClose={onClose} title={event.title}>
        <Box>
          <InfoRow icon={Calendar} label="Tag" value={`${dayLabel(event.date)}${event.endDate > event.date ? ` bis ${formatDate(event.endDate)}` : ''}`} />
          <InfoRow icon={Clock} label="Zeit" value={formatTimeRange(event)} />
          {event.location && (
            <InfoRow icon={MapPin} label="Ort">
              <LinkText text={event.location} />
            </InfoRow>
          )}
          {event.calendarName && <InfoRow icon={event.isRecurring ? Repeat : Calendar} label={event.isRecurring ? 'Serie in' : 'Kalender'} value={event.calendarName} />}
        </Box>
        {event.description && (
          <p className="whitespace-pre-wrap break-words px-4 pt-4 leading-relaxed text-primary">
            <LinkText text={event.description} />
          </p>
        )}
        <p className="note px-4 pt-3">{event.isRecurring ? 'Serien änderst du in deiner Kalender-App (z. B. Fossify).' : 'Dieser Kalender lässt sich hier nur ansehen.'}</p>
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
      page
      onClose={() => {
        // Versehentlich zugetippt? Die Rückmeldung holt die Änderung zurück
        if (eventDraft.changed) onDiscard?.(event, eventDraft.draft);
        onClose();
      }}
      title="Termin"
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <button type="submit" disabled={!eventDraft.valid || !eventDraft.changed} className="btn btn-primary w-full">
          Termin speichern
        </button>
      }
    >
      <EventFields eventDraft={eventDraft} calendars={calendars} nextcloudConnected={nextcloudConnected} calendarLocked lockedCalendarName={event.calendarName} />
      {event.deletable && onDeleteEvent && (
        <button type="button" onClick={handleDelete} className="end-row danger-row mt-4">
          Termin löschen
        </button>
      )}
    </Sheet>
  );
}
