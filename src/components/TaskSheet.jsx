import React, { useState } from 'react';
import { Trash2, Star } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Chip, { ChipRow } from './ui/Chip';
import Disclosure from './ui/Disclosure';
import TaskCheck from './ui/TaskCheck';
import { CONTEXT_TAGS, RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate, formatDate, isActiveFocusToday, isUpcomingFocus } from '../utils/dates';

export const LIST_OPTIONS = [
  { value: 'inbox', label: 'Inbox' },
  { value: 'next', label: 'Zu tun' },
  { value: 'projects', label: 'Projekt' },
  { value: 'waiting', label: 'Warten' },
  { value: 'someday', label: 'Später' }
];

/** „Aufgabe bearbeiten“ — speichert jede Änderung sofort („Schließen“ schließt nur; „Fertig“ klang wie erledigt). */
export default function TaskSheet({ task, projects = [], onClose, onUpdate, onDelete, onMove, onToggleDone, onToggleFocus }) {
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [waitingFor, setWaitingFor] = useState('');
  const [whenWhere, setWhenWhere] = useState('');
  const [planB, setPlanB] = useState('');

  const [loadedId, setLoadedId] = useState(null);
  const [showMore, setShowMore] = useState(false);

  // Lokale Textfelder nur beim Öffnen einer anderen Aufgabe neu befüllen (kein Cursor-Springen)
  if (task && task.id !== loadedId) {
    setLoadedId(task.id);
    setTitle(task.title || '');
    setDetails(task.details || '');
    setWaitingFor(task.waitingFor || '');
    setWhenWhere(task.whenWhere || '');
    setPlanB(task.planB || '');
    setShowMore(false);
  }

  if (!task) return null;

  const save = (patch) => onUpdate(task.id, patch);
  const isDone = task.status === 'done';

  const toggleContext = (ctxId) => {
    const cur = task.contexts || [];
    save({ contexts: cur.includes(ctxId) ? cur.filter((c) => c !== ctxId) : [...cur, ctxId] });
  };

  const presetValues = new Set(RECURRENCE_OPTIONS.map((o) => o.value));
  const currentRrule = task.rrule || '';
  const isCustomRrule = Boolean(currentRrule && !presetValues.has(currentRrule));

  const today = toISODate();
  const isImportant = isActiveFocusToday(task, today);
  const askWhen = !isDone && (isImportant || isUpcomingFocus(task, today) || Boolean(task.whenWhere));
  const projectTitle = projects.find((p) => p.id === task.projectId)?.title;
  const moreSummary = [
    ...(task.contexts || []).map((c) => CONTEXT_TAGS.find((t) => t.id === c)?.label || c),
    projectTitle,
    task.startDate ? `Ab ${formatDate(task.startDate)}` : '',
    task.hasRecurrence ? 'Wiederholt sich' : ''
  ]
    .filter(Boolean)
    .join(', ');

  const handleRecurrenceChange = (nextRrule) => {
    const patch = { rrule: nextRrule, hasRecurrence: Boolean(nextRrule) };
    if (nextRrule && !task.startDate && !task.dueDate) patch.startDate = today;
    save(patch);
  };

  // Kein Bestätigungsdialog: die Snackbar bietet 5 Sekunden „Rückgängig“ (auch für Nextcloud)
  const handleDelete = () => {
    onClose();
    onDelete(task);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Aufgabe"
      showClose={false}
      headerAside={
        !isDone && (
          <button
            type="button"
            onClick={() => onToggleFocus(task)}
            aria-pressed={isImportant}
            className={`chip mr-2 ${isImportant ? 'chip-active' : ''}`}
          >
            <Star className="h-3.5 w-3.5" strokeWidth={1.8} fill={isImportant ? 'currentColor' : 'none'} />
            Heute wichtig
          </button>
        )
      }
      footer={
        <div className="flex items-center justify-between gap-6">
          <button type="button" onClick={handleDelete} className="btn btn-danger">
            <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            Löschen
          </button>
          <button type="button" onClick={onClose} className="btn btn-primary min-w-[96px]">
            Schließen
          </button>
        </div>
      }
    >
      <Field label="Titel">
        {(id) => (
          <div className="flex items-stretch">
            <TaskCheck done={isDone} onToggle={() => onToggleDone(task)} label={isDone ? undefined : 'Erledigt'} className="!w-9" />
            <AutoTextarea
              id={id}
              singleLine
              value={title}
              onChange={(v) => {
                setTitle(v);
                if (v.trim()) save({ title: v });
              }}
              onBlur={() => !title.trim() && setTitle(task.title)}
              onEnter={(e) => e.currentTarget.blur()}
              className="input font-semibold"
            />
          </div>
        )}
      </Field>

      {/* Wenn-dann-Plan: nur für das Wichtige. Bei vielen Aufgaben zugleich hilft er nicht mehr (Dalton & Spiller 2012) */}
      {askWhen && (
        <Field label="Wann und wo?">
          {(id) => (
            <input
              id={id}
              type="text"
              value={whenWhere}
              onChange={(e) => {
                setWhenWhere(e.target.value);
                save({ whenWhere: e.target.value });
              }}
              placeholder="z. B. nach dem Frühstück am Schreibtisch"
              enterKeyHint="done"
              className="input"
            />
          )}
        </Field>
      )}

      {!isDone && task.planB && (
        <Field label="Falls etwas dazwischenkommt">
          {(id) => (
            <input
              id={id}
              type="text"
              value={planB}
              onChange={(e) => setPlanB(e.target.value)}
              onBlur={() => save({ planB })}
              enterKeyHint="done"
              className="input"
            />
          )}
        </Field>
      )}

      <DateField label="Fällig" value={task.dueDate || ''} placeholder={task.goalDate ? `${formatDate(task.goalDate)} (Projektziel)` : undefined} onChange={(v) => save({ dueDate: v, deferCount: 0 })} />

      <div>
        <span className="field-label">Liste</span>
        <ChipRow>
          {LIST_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              active={task.status === o.value}
              onClick={() => {
                if (task.status === o.value) return;
                // Wird sofort zur Projektansicht: mit Rückweg, falls es ein Vertipper war
                if (o.value === 'projects') onMove(task, { status: 'projects' }, 'Projekt angelegt');
                else save({ status: o.value });
              }}
            >
              {o.label}
            </Chip>
          ))}
        </ChipRow>
      </div>

      {task.status === 'waiting' && (
        <Field label="Wartet auf">
          {(id) => (
            <input
              id={id}
              type="text"
              value={waitingFor}
              onChange={(e) => {
                setWaitingFor(e.target.value);
                save({ waitingFor: e.target.value });
              }}
              placeholder="Name oder Sache"
              enterKeyHint="done"
              className="input"
            />
          )}
        </Field>
      )}

      <Field label="Notizen">
        {(id) => (
          <AutoTextarea
            id={id}
            minRows={2}
            value={details}
            onChange={(v) => {
              setDetails(v);
              save({ details: v });
            }}
            placeholder="Links, Details, Teilschritte"
            className="input leading-relaxed"
          />
        )}
      </Field>

      {/* Progressive Disclosure: Seltenes bleibt eingeklappt — sichtbar bleibt nur, was gesetzt ist */}
      <Disclosure open={showMore} onToggle={() => setShowMore((v) => !v)} label="Weitere Details" summary={moreSummary}>
          <div className="space-y-5 pb-1 pt-3">
            <div>
              <span className="field-label">Passt zu</span>
              <ChipRow>
                {CONTEXT_TAGS.map((ctx) => (
                  <Chip key={ctx.id} active={(task.contexts || []).includes(ctx.id)} onClick={() => toggleContext(ctx.id)}>
                    {ctx.label}
                  </Chip>
                ))}
              </ChipRow>
            </div>

            {projects.length > 0 && (
              <Field label="Projekt">
                {(id) => (
                  <select
                    id={id}
                    value={task.projectId || ''}
                    onChange={(e) => save({ projectId: e.target.value })}
                    className="input"
                  >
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

            <DateField
              label="Erst zeigen ab"
              value={task.startDate || ''}
              onChange={(v) => save({ startDate: v })}
            />

            <Field label="Wiederholung">
              {(id) => (
                <select id={id} value={currentRrule} onChange={(e) => handleRecurrenceChange(e.target.value)} className="input">
                  {RECURRENCE_OPTIONS.map((opt) => (
                    <option key={opt.value || 'none'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                  {isCustomRrule && <option value={currentRrule}>Eigene Regel aus Tasks.org</option>}
                </select>
              )}
            </Field>
          </div>
      </Disclosure>
    </Sheet>
  );
}
