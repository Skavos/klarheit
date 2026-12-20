import React, { useState } from 'react';
import { Trash2, Star } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Chip, { ChipRow } from './ui/Chip';
import { useConfirm } from './ui/ConfirmDialog';
import { CONTEXT_TAGS, TIME_SLOTS, RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate, daysBetween } from '../utils/dates';

export const LIST_OPTIONS = [
  { value: 'inbox', label: 'Inbox' },
  { value: 'next', label: 'Nächste' },
  { value: 'projects', label: 'Projekte' },
  { value: 'waiting', label: 'Warten' },
  { value: 'someday', label: 'Später' }
];

/** „Aufgabe bearbeiten“ — speichert jede Änderung sofort (Fertig schließt nur). */
export default function TaskSheet({ task, projects = [], onClose, onUpdate, onDelete, onToggleFocus }) {
  const confirm = useConfirm();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [waitingFor, setWaitingFor] = useState('');

  const [loadedId, setLoadedId] = useState(null);

  // Lokale Textfelder nur beim Öffnen einer anderen Aufgabe neu befüllen (kein Cursor-Springen)
  if (task && task.id !== loadedId) {
    setLoadedId(task.id);
    setTitle(task.title || '');
    setDetails(task.details || '');
    setWaitingFor(task.waitingFor || '');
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
  const focusDays = task.isFocus && !isDone ? daysBetween(task.focusStartedAt || task.createdAt || today, today) : 0;

  const handleRecurrenceChange = (nextRrule) => {
    const patch = { rrule: nextRrule, hasRecurrence: Boolean(nextRrule) };
    if (nextRrule && !task.startDate && !task.dueDate) patch.startDate = today;
    save(patch);
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Aufgabe löschen?',
      message: `„${task.title}“ wird gelöscht${task.href ? ' — auch in Nextcloud' : ''}. Direkt danach kannst du es noch rückgängig machen.`,
      confirmLabel: 'Aufgabe löschen'
    });
    if (!ok) return;
    onClose();
    onDelete(task);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Aufgabe bearbeiten"
      showClose={false}
      headerAside={
        !isDone && (
          <button
            type="button"
            onClick={() => onToggleFocus(task)}
            aria-pressed={Boolean(task.isFocus)}
            className={`btn btn-sm mr-2 border ${
              task.isFocus ? 'chip-active border-focus' : 'border-strong bg-canvas text-secondary hover:text-primary'
            }`}
          >
            <Star className="h-3.5 w-3.5" strokeWidth={1.8} fill={task.isFocus ? 'currentColor' : 'none'} />
            {task.isFocus ? 'Im Fokus' : 'Fokus'}
          </button>
        )
      }
      footer={
        <div className="flex items-center justify-between gap-6">
          <button type="button" onClick={handleDelete} className="btn btn-danger">
            <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            Aufgabe löschen
          </button>
          <button type="button" onClick={onClose} className="btn btn-primary min-w-[96px]">
            Fertig
          </button>
        </div>
      }
    >
      <Field label="Titel">
        {(id) => (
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
            className="input text-base font-medium"
          />
        )}
      </Field>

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
            placeholder="Notizen oder Teilschritte …"
            className="input text-sm leading-relaxed"
          />
        )}
      </Field>

      {focusDays > 3 && (
        <p className="text-xs leading-relaxed text-warning">
          Liegt schon ein paar Tage im Fokus – kleineren Startschritt formulieren?
        </p>
      )}

      <div>
        <span className="field-label">Modus</span>
        <ChipRow>
          {CONTEXT_TAGS.map((ctx) => (
            <Chip key={ctx.id} active={(task.contexts || []).includes(ctx.id)} onClick={() => toggleContext(ctx.id)}>
              {ctx.label}
            </Chip>
          ))}
        </ChipRow>
      </div>

      {!isDone && (
        <div>
          <span className="field-label">Zeitfenster</span>
          <ChipRow>
            {TIME_SLOTS.map((slot) => (
              <Chip
                key={slot.id}
                active={task.timeSlot === slot.id}
                onClick={() => save({ timeSlot: task.timeSlot === slot.id ? '' : slot.id })}
              >
                {slot.label}
              </Chip>
            ))}
          </ChipRow>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 min-[400px]:grid-cols-2 min-[400px]:gap-3">
        <Field label="Liste">
          {(id) => (
            <select id={id} value={task.status} onChange={(e) => save({ status: e.target.value })} className="input">
              {LIST_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
              <option value="done">Erledigt</option>
            </select>
          )}
        </Field>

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
              placeholder="Person oder Abhängigkeit"
              enterKeyHint="done"
              className="input"
            />
          )}
        </Field>
      )}

      <DateField label="Startdatum" value={task.startDate || ''} onChange={(v) => save({ startDate: v })} />
      <DateField label="Fällig" value={task.dueDate || ''} onChange={(v) => save({ dueDate: v, deferCount: 0 })} />

      <Field label="Wiederholung">
        {(id) => (
          <select id={id} value={currentRrule} onChange={(e) => handleRecurrenceChange(e.target.value)} className="input">
            {RECURRENCE_OPTIONS.map((opt) => (
              <option key={opt.value || 'none'} value={opt.value}>
                {opt.label}
              </option>
            ))}
            {isCustomRrule && <option value={currentRrule}>Benutzerdefiniert (Tasks.org)</option>}
          </select>
        )}
      </Field>
    </Sheet>
  );
}
