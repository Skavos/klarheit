import React, { useEffect, useState } from 'react';
import Sheet from './ui/Sheet';
import Segmented from './ui/Segmented';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Chip, { ChipRow } from './ui/Chip';
import { Rows, DateRow, SelectRow, SwitchRow, TextRow } from './ui/Rows';
import { EventFields, useEventDraft } from './EventSheet';
import { writeDraft } from '../hooks/useDraft';
import { LIST_OPTIONS, WHEN_WHERE_HINT, pickedLabel, recurrenceOptions } from './TaskSheet';
import { toISODate, dayInWords, formatDate } from '../utils/dates';
import { onDay } from '../utils/today';

const MODES = [
  { value: 'task', label: 'Aufgabe' },
  { value: 'event', label: 'Termin' }
];

/** Wird es ein Projekt, sagt das auch der Umschalter. */
const PROJECT_MODES = [{ ...MODES[0], label: 'Projekt' }, MODES[1]];

const SAVE_LABEL = { next: 'In die Liste', projects: 'Projekt anlegen', waiting: 'In „Warten“', someday: 'In „Irgendwann“' };

const EMPTY = { title: '', details: '', isFocus: false, startDate: '', dueDate: '', whenWhere: '', status: '', projectId: '', rrule: '' };

/**
 * Ein Tipp auf + öffnet dieses Fenster. Dieselben Angaben wie in der Aufgabe: das Häufige als Knöpfe,
 * unter „Mehr“ alles als Zeilen.
 * day: der Tag, den die erste Seite zeigt (nach „Tag abschließen“ morgen); dafür sucht der erste Knopf aus.
 * preset: { mode, title, details, status, projectId, isFocus, startDate, dueDate, rrule, heading, eventDate, event }
 * (event: Entwurf eines Termins, der weitergeschrieben wird)
 * (title: vorausgefüllt, z. B. beim Teilen aus einer anderen App)
 */
export default function CaptureSheet({ open, onClose, onDiscard, preset = null, projects = [], calendars = [], nextcloudConnected, day, onAddTask, onAddEvent }) {
  const [mode, setMode] = useState('task');
  const [draft, setDraft] = useState(EMPTY);
  const [showMore, setShowMore] = useState(false);
  const [picking, setPicking] = useState(''); // '' | 'startDate' | 'dueDate'
  const set = (patch) => setDraft((prev) => ({ ...prev, ...patch }));

  const eventDraft = useEventDraft({ active: open, restored: preset?.event || null, defaultDate: preset?.eventDate || '', calendars });

  useEffect(() => {
    if (!open) return;
    setMode(preset?.mode || 'task');
    setDraft(Object.fromEntries(Object.entries(EMPTY).map(([key, empty]) => [key, preset?.[key] || empty])));
    setShowMore(Boolean(preset?.details || preset?.rrule || preset?.whenWhere));
    setPicking('');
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
  const { title, details, isFocus, startDate, dueDate, whenWhere, projectId, rrule } = draft;
  // Ohne eigene Wahl in die Liste, sortieren muss man nichts. Der Knopf sagt, wohin es geht.
  const status = draft.status && draft.status !== 'inbox' ? draft.status : 'next';
  const isProject = status === 'projects';
  const goalDate = (!isProject && projects.find((p) => p.id === projectId)?.dueDate) || '';
  const heading = preset?.heading || (mode === 'event' ? 'Neuer Termin' : isProject ? 'Neues Projekt' : 'Neue Aufgabe');

  // Der Titel zieht mit um, wenn aus der Aufgabe doch ein Termin wird
  const switchMode = (next) => {
    if (next === 'event') eventDraft.set({ title });
    else set({ title: eventDraft.draft.title || '' });
    setMode(next);
  };

  // Ausgesucht und ein fester Tag, der erst danach kommt, schließen sich aus: das zuletzt Gewählte gilt
  const setStart = (value) => set({ startDate: value, ...(value > day ? { isFocus: false } : {}) });
  const setPicked = (on) => set({ isFocus: on, ...(on && startDate > day ? { startDate: '' } : {}), ...(on && draft.status === 'someday' ? { status: 'next' } : {}) });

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

  const canSubmit = mode === 'event' ? eventDraft.valid : Boolean(title.trim());

  const dateChip = (key, label, value) => (
    <Chip active={Boolean(value)} aria-expanded={picking === key} aria-pressed={undefined} onClick={() => setPicking(picking === key ? '' : key)}>
      {value ? `${label}: ${dayInWords(value, today)}` : label}
    </Chip>
  );

  return (
    <Sheet
      open={open}
      onClose={() => {
        // Versehentlich zugetippt? Der Text ist nicht weg, die Rückmeldung holt ihn zurück
        if (unsaved) onDiscard?.(unsaved);
        onClose();
      }}
      title={heading}
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <div className="flex items-center justify-between gap-3">
          {mode === 'task' ? (
            <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="btn btn-ghost -ml-4">
              {showMore ? 'Weniger' : 'Mehr'}
            </button>
          ) : (
            <span />
          )}
          <button type="submit" disabled={!canSubmit} className="btn btn-primary">
            {mode === 'event' ? 'Termin speichern' : onDay({ ...draft, status, hasRecurrence: Boolean(rrule), focusDate: day }, day) && !isProject ? (day === today ? 'Auf „Heute“' : 'Für morgen') : SAVE_LABEL[status]}
          </button>
        </div>
      }
    >
      {!preset?.heading && <Segmented options={isProject ? PROJECT_MODES : MODES} value={mode} onChange={switchMode} label="Art" />}

      {mode === 'event' ? (
        <EventFields eventDraft={eventDraft} calendars={calendars} nextcloudConnected={nextcloudConnected} autoFocusTitle />
      ) : (
        <>
          <Field label="Titel">
            {(id) => (
              <AutoTextarea
                key={`title-${mode}`}
                id={id}
                singleLine
                value={title}
                onChange={(v) => set({ title: v })}
                onEnter="submit"
                placeholder={isProject ? 'Was soll am Ende fertig sein?' : 'Was ist zu tun?'}
                autoFocus
                className="input"
              />
            )}
          </Field>

          {showMore ? (
            <>
              <Field label="Beschreibung">
                {(id) => <AutoTextarea id={id} minRows={2} value={details} onChange={(v) => set({ details: v })} className="input leading-relaxed" />}
              </Field>
              <Rows>
                {!isProject && <SwitchRow label={pickedLabel({}, today, day)} checked={isFocus} onChange={setPicked} />}
                <DateRow label="Frist" value={dueDate} empty={goalDate ? `Vom Projekt: ${formatDate(goalDate)}` : 'Keine Frist'} onChange={(v) => set({ dueDate: v })} />
                {!isProject && <DateRow label="Fester Tag" empty="Keiner" value={startDate} clearable={!(rrule && !dueDate)} onChange={setStart} />}
                {!isProject && <TextRow label="Wann und wo" value={whenWhere} placeholder={WHEN_WHERE_HINT} onChange={(v) => set({ whenWhere: v })} />}
                <SelectRow label="Liegt in" value={status} options={LIST_OPTIONS} onChange={(v) => set({ status: v, ...(v === 'someday' ? { isFocus: false } : {}) })} />
                {!isProject && projects.length > 0 && (
                  <SelectRow
                    label="Projekt"
                    value={projectId}
                    options={[{ value: '', label: 'Keines' }, ...projects.map((p) => ({ value: p.id, label: p.title }))]}
                    onChange={(v) => set({ projectId: v })}
                  />
                )}
                {!isProject && (
                  <SelectRow
                    label="Wiederholt sich"
                    value={rrule}
                    options={recurrenceOptions(rrule)}
                    onChange={(v) => set({ rrule: v, ...(v && !startDate && !dueDate ? { startDate: today } : {}) })}
                  />
                )}
              </Rows>
            </>
          ) : (
            <div className="space-y-3.5">
              <ChipRow>
                {!isProject && (
                  <Chip active={isFocus} onClick={() => setPicked(!isFocus)}>
                    {day === today ? 'Heute' : 'Morgen'}
                  </Chip>
                )}
                {dateChip('dueDate', 'Frist', dueDate)}
                {!isProject && dateChip('startDate', 'Fester Tag', startDate)}
              </ChipRow>
              {picking && (
                <DateField
                  key={picking}
                  mode="pick"
                  label={picking === 'startDate' ? 'Fester Tag' : 'Frist'}
                  skipToday={picking === 'startDate'}
                  value={draft[picking]}
                  onChange={(d) => {
                    if (!d) return;
                    if (picking === 'startDate') setStart(d);
                    else set({ dueDate: d });
                    setPicking('');
                  }}
                  onClear={
                    draft[picking]
                      ? () => {
                          set({ [picking]: '' });
                          setPicking('');
                        }
                      : undefined
                  }
                />
              )}
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}
