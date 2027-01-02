import React, { useEffect, useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import Segmented from './ui/Segmented';
import NameFields from './ui/NameFields';
import TaskFields from './TaskFields';
import { EventFields, useEventDraft } from './EventSheet';
import { writeDraft } from '../hooks/useDraft';
import { Flag, STROKE } from './ui/Icons';
import { fullDay, toISODate } from '../utils/dates';
import { findDay, findTime } from '../utils/typedDay';

const MODES = [
  { value: 'task', label: 'Aufgabe' },
  { value: 'event', label: 'Termin' }
];

const EMPTY = { title: '', details: '', isFocus: false, focusDate: '', startDate: '', dueDate: '', whenWhere: '', status: '', projectId: '', rrule: '' };

/** Was im Titel schon steht, nur als Angebot: Erst ein Tipp trägt es ein und nimmt die Wörter aus dem Titel. */
function Offer({ due = false, label, onClick }) {
  return (
    // Der Finger nimmt dem Titel die Schreibmarke nicht weg, sonst ginge die Tastatur zu
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick} className="offer press">
      <span className="lead">{due ? <Flag size={20} /> : <Calendar size={20} strokeWidth={STROKE} aria-hidden="true" />}</span>
      <span className="min-w-0 flex-1 py-2">{label}</span>
      <span className="add" aria-hidden="true">
        <Plus size={17} strokeWidth={2.4} />
      </span>
    </button>
  );
}

/**
 * Ein Tipp auf + öffnet diese Seite: dieselben Angaben wie bei einer bestehenden Aufgabe, nichts davon muss sein.
 * day: der Tag, den die erste Seite zeigt (nach „Tag abschließen“ morgen).
 * preset: { mode, title, details, status, projectId, isFocus, startDate, dueDate, rrule, heading, eventDate, event }
 * (event: Entwurf eines Termins, der weitergeschrieben wird)
 * (title: vorausgefüllt, z. B. beim Teilen aus einer anderen App)
 */
export default function CaptureSheet({ open, onClose, onDiscard, preset = null, projects = [], calendars = [], nextcloudConnected, day, onAddTask, onAddEvent }) {
  const [mode, setMode] = useState('task');
  const [draft, setDraft] = useState(EMPTY);
  const set = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const eventDraft = useEventDraft({ active: open, restored: preset?.event || null, defaultDate: preset?.eventDate || '', calendars });

  useEffect(() => {
    if (!open) return;
    setMode(preset?.mode || 'task');
    const next = Object.fromEntries(Object.entries(EMPTY).map(([key, empty]) => [key, preset?.[key] || empty]));
    // Ein liegen gebliebener Entwurf von gestern meint mit „Heute“ den Tag, an dem man weiterschreibt
    setDraft(next.isFocus && !(next.focusDate >= toISODate()) ? { ...next, focusDate: day } : next);
    // Nur beim Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preset]);

  // Was noch nicht gespeichert ist. Das Vorausgefüllte zählt mit: Auch ein geteilter Text soll nicht verschwinden
  const { title: evTitle, location, description } = eventDraft.draft;
  const unsaved = !open
    ? null
    : mode === 'task'
      ? (draft.title.trim() || draft.details.trim() || draft.whenWhere.trim()) && { ...preset, ...draft, mode, event: null }
      : (evTitle?.trim() || location?.trim() || description?.trim()) && { ...preset, mode, event: eventDraft.draft };
  useEffect(() => writeDraft('neu', unsaved || null));

  const today = toISODate();
  const { title, details, isFocus, focusDate, startDate, dueDate, projectId, rrule } = draft;
  // Ohne eigene Wahl in die Liste, sortieren muss man nichts
  const status = draft.status && draft.status !== 'inbox' ? draft.status : 'next';
  const isProject = status === 'projects';
  const goalDate = (!isProject && projects.find((p) => p.id === projectId)?.dueDate) || '';
  const heading = preset?.heading || (mode === 'event' ? 'Neuer Termin' : isProject ? 'Neues Projekt' : 'Neue Aufgabe');

  // „Wann“ hat eine Antwort: heute ausgesucht, ein fester Tag, irgendwann oder keine
  const setWhen = (v) => {
    const now = !rrule && (v === today || v === day);
    set({
      isFocus: now,
      focusDate: now ? v : '',
      startDate: now || v === 'someday' ? '' : v,
      status: v === 'someday' ? 'someday' : status === 'someday' ? 'next' : status
    });
  };

  // Der Titel zieht mit um, wenn aus der Aufgabe doch ein Termin wird
  const switchMode = (next) => {
    if (next === mode) return;
    if (next === 'event') eventDraft.set({ title });
    else set({ title: eventDraft.draft.title || '' });
    setMode(next);
  };

  const offer = () => {
    if (mode === 'task') {
      const found = findDay(title, today);
      if (!found) return null;
      const due = found.due || isProject;
      const take = () => {
        set({ title: found.rest, ...(due ? { dueDate: found.date } : {}) });
        if (!due) setWhen(found.date);
      };
      return <Offer due={due} label={`${due ? 'Frist' : 'Wann'}: ${fullDay(found.date, today)}`} onClick={take} />;
    }
    const typed = eventDraft.draft.title || '';
    const dayFound = findDay(typed, today);
    const on = dayFound && !dayFound.due ? dayFound : null;
    const time = findTime(on ? on.rest : typed);
    if (!on && !time) return null;
    const take = () => {
      if (on) eventDraft.setDate(on.date);
      if (time) eventDraft.setStart(time.start);
      eventDraft.set({ title: (time || on).rest, ...(time ? { allDay: false } : {}), ...(time?.end ? { endTime: time.end } : {}) });
    };
    const clock = time && (time.end ? `${time.start} bis ${time.end}` : `${time.start} Uhr`);
    return <Offer label={[on && fullDay(on.date, today), clock].filter(Boolean).join(', ')} onClick={take} />;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === 'event') {
      if (!eventDraft.valid) return;
      onAddEvent(eventDraft.payload());
    } else {
      if (!title.trim()) return;
      onAddTask({ ...draft, status, ...(isProject ? { isFocus: false, focusDate: '', startDate: '', whenWhere: '', projectId: '', rrule: '' } : {}) });
    }
    onClose();
  };

  return (
    <Sheet
      open={open}
      page
      onClose={() => {
        // Versehentlich zugetippt? Der Text ist nicht weg, die Rückmeldung holt ihn zurück
        if (unsaved) onDiscard?.(unsaved);
        onClose();
      }}
      title={heading}
      head={!preset?.heading && !isProject && <Segmented options={MODES} value={mode} onChange={switchMode} label="Art" />}
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <>
          {offer()}
          <button type="submit" disabled={mode === 'event' ? !eventDraft.valid : !title.trim()} className="btn btn-primary w-full">
            Hinzufügen
          </button>
        </>
      }
    >
      {mode === 'event' ? (
        <EventFields eventDraft={eventDraft} calendars={calendars} nextcloudConnected={nextcloudConnected} autoFocusTitle />
      ) : (
        <>
          <NameFields
            title={title}
            onTitle={(v) => set({ title: v })}
            onEnter="submit"
            placeholder={isProject ? 'Was soll am Ende fertig sein?' : 'Was ist zu tun?'}
            autoFocus
            details={details}
            onDetails={(v) => set({ details: v })}
          />
          <TaskFields
            value={{ ...draft, status, goalDate }}
            projects={projects}
            onWhen={setWhen}
            onDue={(v) => set({ dueDate: v })}
            onProject={(v) => set({ projectId: v })}
            // Eine Serie braucht einen Tag, ab dem sie zählt
            onRepeat={(v) => set({ rrule: v, ...(v && isFocus ? { startDate: focusDate, isFocus: false, focusDate: '' } : v && !startDate && !dueDate ? { startDate: today } : {}) })}
            onPlace={(v) => set({ whenWhere: v })}
            onWaiting={(on) => set({ status: on ? 'waiting' : 'next' })}
          />
        </>
      )}
    </Sheet>
  );
}
