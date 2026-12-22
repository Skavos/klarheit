import React, { useEffect, useState } from 'react';
import Sheet from './ui/Sheet';
import Segmented from './ui/Segmented';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Chip, { ChipRow } from './ui/Chip';
import { EventFields, useEventDraft } from './EventSheet';
import { LIST_OPTIONS } from './TaskSheet';
import { toISODate, addDays, formatDate } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const MODES = [
  { value: 'task', label: 'Aufgabe' },
  { value: 'event', label: 'Termin' }
];

/** Wird es ein Projekt, sagt das auch der Umschalter. */
const PROJECT_MODES = [{ ...MODES[0], label: 'Projekt' }, MODES[1]];

const LIST_NAME = { inbox: 'Inbox', next: '„Zu tun“', planned: '„Zu tun“', waiting: '„Warten“', someday: '„Später“' };

/**
 * Unified Capture: ein Tipp auf + öffnet sofort dieses Sheet.
 * preset: { mode, title, status, projectId, isFocus, heading, startDate, dueDate, contexts, waitingFor, eventDate, event }
 * (event: Entwurf eines Termins, der weitergeschrieben wird)
 * (title: vorausgefüllt, z. B. beim Teilen aus einer anderen App)
 */
export default function CaptureSheet({ open, onClose, onDiscard, preset = null, projects = [], calendars = [], nextcloudConnected, onAddTask, onAddEvent }) {
  const [mode, setMode] = useState('task');
  const [title, setTitle] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [status, setStatus] = useState('inbox');
  const [forToday, setForToday] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [contexts, setContexts] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [waitingFor, setWaitingFor] = useState('');

  const eventDraft = useEventDraft({ active: open, restored: preset?.event || null, defaultDate: preset?.eventDate || '', calendars });

  useEffect(() => {
    if (!open) return;
    setMode(preset?.mode || 'task');
    setTitle(preset?.title || '');
    setStatus(preset?.status || 'inbox');
    setForToday(Boolean(preset?.isFocus));
    setProjectId(preset?.projectId || '');
    setContexts(preset?.contexts || []);
    setStartDate(preset?.startDate || '');
    setDueDate(preset?.dueDate || '');
    setWaitingFor(preset?.waitingFor || '');
    setShowMore(preset?.status === 'waiting');
  }, [open, preset]);

  const today = toISODate();
  const isFutureStart = Boolean(startDate && startDate > today);
  const effectiveStatus = (isFutureStart || forToday) && status === 'inbox' ? 'next' : status;
  const tomorrow = addDays(today, 1);
  const destKey = effectiveStatus === 'next' && isFutureStart ? 'planned' : effectiveStatus;
  const isProject = status === 'projects';
  const goalDate = (!isProject && status !== 'someday' && projects.find((p) => p.id === projectId)?.dueDate) || '';
  const lockedToTask = Boolean(preset?.heading);

  const taskCta = isProject
    ? 'Projekt anlegen'
    : forToday && ['inbox', 'next'].includes(status)
      ? 'Für heute speichern'
      : startDate === tomorrow
        ? 'Für morgen speichern'
        : `In ${destKey === 'inbox' ? 'die ' : ''}${LIST_NAME[destKey] || 'Inbox'}`;
  const heading =
    preset?.heading || (mode === 'event' ? 'Neuer Termin' : isProject ? 'Neues Projekt' : 'Neue Aufgabe');

  // Der Titel zieht mit um, wenn aus der Aufgabe doch ein Termin wird
  const switchMode = (next) => {
    if (next === 'event') eventDraft.set({ title });
    else setTitle(eventDraft.draft.title || '');
    setMode(next);
  };
  const pickStart = (date) => {
    setStartDate(date);
    if (date > today) setForToday(false);
  };

  const toggleCtx = (id) => setContexts((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (mode === 'event') {
      if (!eventDraft.valid) return;
      onAddEvent(eventDraft.payload());
      onClose();
      return;
    }
    if (!title.trim()) return;
    onAddTask({
      title,
      status: effectiveStatus,
      projectId: isProject ? '' : projectId,
      isFocus: forToday && ['inbox', 'next'].includes(status),
      contexts: isProject ? [] : contexts,
      startDate,
      dueDate,
      waitingFor: effectiveStatus === 'waiting' ? waitingFor.trim() : ''
    });
    onClose();
  };

  const canSubmit = mode === 'event' ? eventDraft.valid : Boolean(title.trim());

  return (
    <Sheet
      open={open}
      onClose={() => {
        // Versehentlich zugetippt? Der Text ist nicht weg, die Snackbar holt ihn zurück
        if (mode === 'task' && title.trim() && title !== preset?.title)
          onDiscard?.({ ...preset, mode, event: null, title, status, projectId, isFocus: forToday, startDate, dueDate, contexts, waitingFor });
        if (mode === 'event' && eventDraft.draft.title?.trim()) onDiscard?.({ ...preset, mode, event: eventDraft.draft });
        onClose();
      }}
      title={heading}
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <div className="flex items-center justify-between gap-3">
          {mode === 'task' ? (
            <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="btn btn-ghost -ml-3">
              {showMore ? 'Weniger' : 'Details'}
            </button>
          ) : (
            <span />
          )}
          <button type="submit" disabled={!canSubmit} className="btn btn-primary">
            {mode === 'event' ? 'Termin speichern' : taskCta}
          </button>
        </div>
      }
    >
      {!lockedToTask && <Segmented options={isProject ? PROJECT_MODES : MODES} value={mode} onChange={switchMode} label="Art" />}

      {mode === 'event' ? (
        <EventFields eventDraft={eventDraft} calendars={calendars} nextcloudConnected={nextcloudConnected} autoFocusTitle />
      ) : (
        <>
          <Field label={isProject ? 'Projekttitel' : 'Titel'}>
            {(id) => (
              <AutoTextarea
                key={`title-${mode}`}
                id={id}
                singleLine
                value={title}
                onChange={setTitle}
                onEnter="submit"
                placeholder={
                  isProject
                    ? 'Was soll am Ende fertig sein?'
                    : preset?.status === 'next'
                      ? 'Was genau ist zu tun?'
                      : 'Was hast du im Kopf?'
                }
                autoFocus
                className="input"
              />
            )}
          </Field>

          {/* Häufigster Zusatz mit einem Tipp; ohne Auswahl landet alles in der Inbox */}
          {!isProject && ['inbox', 'next'].includes(status) && (
            <ChipRow>
              <Chip
                active={forToday}
                onClick={() => {
                  setForToday((v) => !v);
                  setStartDate('');
                }}
              >
                {showMore ? 'Heute wichtig' : 'Heute'}
              </Chip>
              {/* Aufgeklappt steht „Morgen“ schon bei „Erst zeigen ab“ */}
              {!showMore && (
                <Chip
                  active={startDate === tomorrow}
                  onClick={() => {
                    setForToday(false);
                    setStartDate(startDate === tomorrow ? '' : tomorrow);
                  }}
                >
                  Morgen
                </Chip>
              )}
            </ChipRow>
          )}

          {showMore && (
            <>
              <DateField label={isProject ? 'Zieldatum' : 'Fällig'} value={dueDate} onChange={setDueDate} placeholder={goalDate ? `${formatDate(goalDate)} (Projektziel)` : undefined} />

              <div>
                <span className="field-label">Liste</span>
                <ChipRow>
                  {LIST_OPTIONS.map((o) => (
                    <Chip key={o.value} active={status === o.value} onClick={() => setStatus(o.value)}>
                      {o.label}
                    </Chip>
                  ))}
                </ChipRow>
              </div>

              {status === 'waiting' && (
                <Field label="Wartet auf">
                  {(id) => (
                    <input
                      id={id}
                      type="text"
                      value={waitingFor}
                      onChange={(e) => setWaitingFor(e.target.value)}
                      placeholder="Name oder Sache"
                      enterKeyHint="done"
                      className="input"
                    />
                  )}
                </Field>
              )}

              {!isProject && (
                <div>
                  <span className="field-label">Passt zu</span>
                  <ChipRow>
                    {CONTEXT_TAGS.map((ctx) => (
                      <Chip key={ctx.id} active={contexts.includes(ctx.id)} onClick={() => toggleCtx(ctx.id)}>
                        {ctx.label}
                      </Chip>
                    ))}
                  </ChipRow>
                </div>
              )}

              {!isProject && projects.length > 0 && (
                <Field label="Projekt">
                  {(id) => (
                    <select id={id} value={projectId} onChange={(e) => setProjectId(e.target.value)} className="input">
                      <option value="">Keines</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              )}

              {!isProject && <DateField label="Erst zeigen ab" value={startDate} onChange={pickStart} />}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
