import React, { useEffect, useState } from 'react';
import { CheckSquare, CalendarDays } from 'lucide-react';
import Sheet from './ui/Sheet';
import Segmented from './ui/Segmented';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Chip, { ChipRow } from './ui/Chip';
import { EventFields, useEventDraft } from './EventSheet';
import { LIST_OPTIONS } from './TaskSheet';
import { toISODate } from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const MODES = [
  { value: 'task', label: 'Aufgabe', icon: CheckSquare },
  { value: 'event', label: 'Termin', icon: CalendarDays }
];

const LIST_NAME = { inbox: 'Inbox', next: '„Nächste“', planned: '„Geplant“', waiting: '„Warten“', someday: '„Später“' };

/**
 * Unified Capture: ein Tipp auf + öffnet sofort dieses Sheet.
 * preset: { mode, title, status, projectId, isFocus, heading, startDate, eventDate }
 * (title: vorausgefüllt, z. B. beim Teilen aus einer anderen App)
 */
export default function CaptureSheet({ open, onClose, preset = null, projects = [], calendars = [], nextcloudConnected, onAddTask, onAddEvent }) {
  const [mode, setMode] = useState('task');
  const [title, setTitle] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [status, setStatus] = useState('inbox');
  const [projectId, setProjectId] = useState('');
  const [contexts, setContexts] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [waitingFor, setWaitingFor] = useState('');

  const eventDraft = useEventDraft({ active: open && mode === 'event', defaultDate: preset?.eventDate || '', calendars });

  useEffect(() => {
    if (!open) return;
    setMode(preset?.mode || 'task');
    setTitle(preset?.title || '');
    setStatus(preset?.status || 'inbox');
    setProjectId(preset?.projectId || '');
    setContexts([]);
    setStartDate(preset?.startDate || '');
    setDueDate('');
    setWaitingFor('');
    setShowMore(Boolean((preset?.status && preset.status !== 'inbox') || preset?.projectId || preset?.startDate));
  }, [open, preset]);

  const today = toISODate();
  const isFutureStart = Boolean(startDate && startDate > today);
  const effectiveStatus = isFutureStart && status === 'inbox' ? 'next' : status;
  const destKey = effectiveStatus === 'next' && isFutureStart ? 'planned' : effectiveStatus;
  const isProject = status === 'projects';
  const lockedToTask = Boolean(preset?.heading);

  const taskCta = isProject ? 'Projekt anlegen' : `In ${LIST_NAME[destKey] || 'Inbox'} speichern`;
  const heading =
    preset?.heading || (mode === 'event' ? 'Neuer Termin' : isProject ? 'Neues Projekt' : 'Neue Aufgabe');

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
      isFocus: Boolean(preset?.isFocus),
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
      onClose={onClose}
      title={heading}
      as="form"
      formProps={{ onSubmit: handleSubmit }}
      footer={
        <div className="flex items-center justify-between gap-3">
          {mode === 'task' ? (
            <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="btn btn-ghost -ml-3">
              {showMore ? 'Weniger Details' : '+ Weitere Details'}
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
      {!lockedToTask && <Segmented options={MODES} value={mode} onChange={setMode} label="Art" />}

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
                    ? 'Welches Ergebnis willst du erreichen?'
                    : preset?.status === 'next'
                      ? 'Kleinster konkreter nächster Schritt …'
                      : 'Aufgabe oder Gedanke …'
                }
                autoFocus
                className="input text-base"
              />
            )}
          </Field>

          {showMore && (
            <>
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
                      placeholder="Person oder Abhängigkeit"
                      enterKeyHint="done"
                      className="input"
                    />
                  )}
                </Field>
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

              {!isProject && (
                <div>
                  <span className="field-label">Modus</span>
                  <ChipRow>
                    {CONTEXT_TAGS.map((ctx) => (
                      <Chip key={ctx.id} active={contexts.includes(ctx.id)} onClick={() => toggleCtx(ctx.id)}>
                        {ctx.label}
                      </Chip>
                    ))}
                  </ChipRow>
                </div>
              )}

              {!isProject && <DateField label="Startdatum" value={startDate} onChange={setStartDate} />}
              <DateField label={isProject ? 'Zieldatum' : 'Fällig'} value={dueDate} onChange={setDueDate} />
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
