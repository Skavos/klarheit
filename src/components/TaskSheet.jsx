import React, { useState } from 'react';
import { Trash2, Star, ChevronDown } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Chip, { ChipRow } from './ui/Chip';
import { useConfirm } from './ui/ConfirmDialog';
import { CONTEXT_TAGS, RECURRENCE_OPTIONS } from '../utils/caldav';
import { toISODate, formatDate } from '../utils/dates';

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
  const [showMore, setShowMore] = useState(false);

  // Lokale Textfelder nur beim Öffnen einer anderen Aufgabe neu befüllen (kein Cursor-Springen)
  if (task && task.id !== loadedId) {
    setLoadedId(task.id);
    setTitle(task.title || '');
    setDetails(task.details || '');
    setWaitingFor(task.waitingFor || '');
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

      <DateField label="Fällig" value={task.dueDate || ''} onChange={(v) => save({ dueDate: v, deferCount: 0 })} />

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

      {/* Progressive Disclosure: Seltenes bleibt eingeklappt — sichtbar bleibt nur, was gesetzt ist */}
      <div className="border-t border-subtle pt-1">
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          aria-expanded={showMore}
          className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-secondary">Weitere Details</span>
            {!showMore && moreSummary && <span className="block truncate text-xs text-muted">{moreSummary}</span>}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-secondary transition-transform ${showMore ? 'rotate-180' : ''}`}
            strokeWidth={1.8}
          />
        </button>

        {showMore && (
          <div className="space-y-5 pb-1 pt-3">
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
              label="Startdatum (taucht erst dann auf)"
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
                  {isCustomRrule && <option value={currentRrule}>Benutzerdefiniert (Tasks.org)</option>}
                </select>
              )}
            </Field>
          </div>
        )}
      </div>
    </Sheet>
  );
}
