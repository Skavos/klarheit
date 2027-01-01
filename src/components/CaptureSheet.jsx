import React, { useEffect, useState } from 'react';
import Sheet from './ui/Sheet';
import Segmented from './ui/Segmented';
import NameFields from './ui/NameFields';
import TaskFields from './TaskFields';
import { EventFields, useEventDraft } from './EventSheet';
import { writeDraft } from '../hooks/useDraft';
import { dayInWords, toISODate } from '../utils/dates';

const MODES = [
  { value: 'task', label: 'Aufgabe' },
  { value: 'event', label: 'Termin' }
];

const EMPTY = { title: '', details: '', isFocus: false, startDate: '', dueDate: '', whenWhere: '', status: '', projectId: '', rrule: '' };

/**
 * Ein Tipp auf + öffnet diese Seite: dieselben Angaben wie bei einer bestehenden Aufgabe, nichts davon muss sein.
 * day: der Tag, für den ausgesucht wird (nach „Tag abschließen“ morgen).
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
    setDraft(Object.fromEntries(Object.entries(EMPTY).map(([key, empty]) => [key, preset?.[key] || empty])));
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
  const { title, details, isFocus, startDate, dueDate, projectId, rrule } = draft;
  // Ohne eigene Wahl in die Liste, sortieren muss man nichts
  const status = draft.status && draft.status !== 'inbox' ? draft.status : 'next';
  const isProject = status === 'projects';
  const goalDate = (!isProject && projects.find((p) => p.id === projectId)?.dueDate) || '';
  const heading = preset?.heading || (mode === 'event' ? 'Neuer Termin' : isProject ? 'Neues Projekt' : 'Neue Aufgabe');

  // Der Titel zieht mit um, wenn aus der Aufgabe doch ein Termin wird
  const switchMode = (next) => {
    if (next === mode) return;
    if (next === 'event') eventDraft.set({ title });
    else set({ title: eventDraft.draft.title || '' });
    setMode(next);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === 'event') {
      if (!eventDraft.valid) return;
      onAddEvent(eventDraft.payload());
    } else {
      if (!title.trim()) return;
      onAddTask({ ...draft, status, ...(isFocus ? { focusDate: day } : {}), ...(isProject ? { isFocus: false, startDate: '', whenWhere: '', projectId: '', rrule: '' } : {}) });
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
        <button type="submit" disabled={mode === 'event' ? !eventDraft.valid : !title.trim()} className="btn btn-primary w-full">
          Hinzufügen
        </button>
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
            picked={isFocus}
            pickedLabel={`Für ${dayInWords(day, today)} ausgesucht`}
            onPicked={(on) => set({ isFocus: on, ...(on && draft.status === 'someday' ? { status: 'next' } : {}) })}
            onDue={(v) => set({ dueDate: v })}
            onStart={(v) => set({ startDate: v })}
            onWhenWhere={(v) => set({ whenWhere: v })}
            onProject={(v) => set({ projectId: v })}
            onRepeat={(v) => set({ rrule: v, ...(v && !startDate && !dueDate ? { startDate: today } : {}) })}
            onStatus={(v) => set({ status: v, ...(v === 'someday' ? { isFocus: false } : {}) })}
          />
        </>
      )}
    </Sheet>
  );
}
