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
import { CONTEXT_TAGS, RECURRENCE_OPTIONS } from '../utils/caldav';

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
  const [details, setDetails] = useState('');
  const [rrule, setRrule] = useState('');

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
    setDetails(preset?.details || '');
    setRrule(preset?.rrule || '');
    setShowMore(preset?.status === 'waiting');
  }, [open, preset]);

  const today = toISODate();
  const canPlan = ['inbox', 'next'].includes(status);
  const isFutureStart = Boolean(canPlan && startDate && startDate > today);
  const effectiveStatus = (isFutureStart || forToday || rrule) && status === 'inbox' ? 'next' : status;
  const tomorrow = addDays(today, 1);
  const destKey = effectiveStatus === 'next' && isFutureStart ? 'planned' : effectiveStatus;
  const isProject = status === 'projects';
  const goalDate = (!isProject && status !== 'someday' && projects.find((p) => p.id === projectId)?.dueDate) || '';
  const lockedToTask = Boolean(preset?.heading);

  const taskCta = isProject
    ? 'Projekt anlegen'
    : forToday && canPlan
      ? 'Für heute speichern'
      : isFutureStart
        ? `Für ${startDate === tomorrow ? 'morgen' : formatDate(startDate, { weekday: true })} speichern`
        : `In ${destKey === 'inbox' ? 'die ' : ''}${LIST_NAME[destKey] || 'Inbox'}`;
  const heading =
    preset?.heading || (mode === 'event' ? 'Neuer Termin' : isProject ? 'Neues Projekt' : 'Neue Aufgabe');

  // Der Titel zieht mit um, wenn aus der Aufgabe doch ein Termin wird
  const switchMode = (next) => {
    if (next === 'event') eventDraft.set({ title });
    else setTitle(eventDraft.draft.title || '');
    setMode(next);
  };
  // „Geplant für“ wie in der Aufgabe: heute heißt ausgesucht, ein späterer Tag legt sie dorthin
  const pickDay = (date) => {
    setForToday(date === today);
    setStartDate(date === today ? '' : date);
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
      isFocus: forToday && canPlan,
      contexts: isProject ? [] : contexts,
      // Eine Serie braucht einen Tag, von dem aus sie weiterläuft
      startDate: canPlan ? startDate || (rrule && !dueDate ? today : '') : '',
      dueDate,
      details: details.trim(),
      rrule: canPlan ? rrule : '',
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
          onDiscard?.({ ...preset, mode, event: null, title, status, projectId, isFocus: forToday, startDate, dueDate, contexts, waitingFor, details, rrule });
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

          {/* Häufigster Zusatz mit einem Tipp; aufgeklappt dasselbe als Feld mit jedem Datum */}
          {canPlan && showMore && <DateField label="Geplant für" value={forToday ? today : startDate} min={today} onChange={pickDay} />}
          {canPlan && !showMore && (
            <ChipRow>
              <Chip active={forToday} onClick={() => pickDay(forToday ? '' : today)}>
                Heute
              </Chip>
              <Chip active={startDate === tomorrow} onClick={() => pickDay(startDate === tomorrow ? '' : tomorrow)}>
                Morgen
              </Chip>
            </ChipRow>
          )}

          {showMore && (
            <>
              <DateField label={isProject ? 'Zieldatum' : 'Fällig am'} value={dueDate} onChange={setDueDate} placeholder={goalDate ? `${formatDate(goalDate)} (Projektziel)` : undefined} />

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

              <Field label="Notizen">
                {(id) => (
                  <AutoTextarea id={id} minRows={2} value={details} onChange={setDetails} placeholder="Links, Details, Teilschritte" className="input leading-relaxed" />
                )}
              </Field>

              {canPlan && (
                <Field label="Wiederholung">
                  {(id) => (
                    <select id={id} value={rrule} onChange={(e) => setRrule(e.target.value)} className="input">
                      {RECURRENCE_OPTIONS.map((opt) => (
                        <option key={opt.value || 'none'} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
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

            </>
          )}
        </>
      )}
    </Sheet>
  );
}
