import React, { useMemo, useState } from 'react';
import { Trash2, Plus, Link2, ChevronDown, CheckCircle2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import TaskRow from './TaskRow';
import { useConfirm } from './ui/ConfirmDialog';
import { findProjectSteps } from '../utils/caldav';
import { toISODate, isDeferred } from '../utils/dates';

const GROUPS = [
  { id: 'next', label: 'Nächste Schritte' },
  { id: 'planned', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'someday', label: 'Später' }
];

function groupOf(task, today) {
  if (task.status === 'next') return isDeferred(task, today) ? 'planned' : 'next';
  return task.status;
}

/**
 * Projekt-Detailansicht: Titel, Notizen, Zieldatum (ohne Modus & Fokus-Stern),
 * verknüpfte Aufgaben nach Status, Inline „Nächsten Schritt hinzufügen“, abgesichertes Löschen.
 */
export default function ProjectSheet({
  project,
  tasks,
  onClose,
  onUpdate,
  onAddTask,
  onToggleDone,
  onToggleFocus,
  onSelectTask,
  onDeferTask,
  onDeleteProject,
  onCompleteProject
}) {
  const confirm = useConfirm();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [stepText, setStepText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const today = toISODate();

  const [loadedId, setLoadedId] = useState(null);

  if (project && project.id !== loadedId) {
    setLoadedId(project.id);
    setTitle(project.title || '');
    setDetails(project.details || '');
    setStepText('');
    setShowDone(false);
  }

  const linked = useMemo(
    () => (project ? tasks.filter((t) => t.projectId === project.id && t.id !== project.id) : []),
    [tasks, project]
  );
  const openLinked = linked.filter((t) => t.status !== 'done');
  const doneLinked = linked
    .filter((t) => t.status === 'done')
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  const suggestions = useMemo(
    () => (project ? findProjectSteps(project, tasks, today).all.filter((s) => !s.explicit).map((s) => s.task) : []),
    [project, tasks, today]
  );

  if (!project) return null;

  const save = (patch) => onUpdate(project.id, patch);

  const addStep = (e) => {
    e?.preventDefault();
    const text = stepText.trim();
    if (!text) return;
    onAddTask({ title: text, status: 'next', projectId: project.id });
    setStepText('');
  };

  const handleDelete = async () => {
    const n = linked.length;
    const ok = await confirm({
      title: 'Projekt löschen?',
      message:
        n > 0
          ? `„${project.title}“ wird gelöscht. ${n === 1 ? 'Die verknüpfte Aufgabe bleibt' : `Die ${n} verknüpften Aufgaben bleiben`} erhalten — nur ohne Projekt.`
          : `„${project.title}“ wird gelöscht. Es sind keine Aufgaben verknüpft.`,
      confirmLabel: 'Projekt löschen'
    });
    if (!ok) return;
    onClose();
    onDeleteProject(project, linked);
  };

  const rowProps = (t) => ({
    task: t,
    flat: true,
    variant: t.status === 'waiting' ? 'waiting' : 'task',
    onToggleDone,
    onToggleFocus: t.status === 'waiting' ? undefined : onToggleFocus,
    onSelect: onSelectTask,
    onDeferTask
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title="Projekt bearbeiten"
      showClose={false}
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-6">
          <button type="button" onClick={handleDelete} className="btn btn-danger">
            <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            Projekt löschen
          </button>
          <button type="button" onClick={onClose} className="btn btn-primary min-w-[96px]">
            Fertig
          </button>
        </div>
      }
    >
      <Field label="Projekttitel">
        {(id) => (
          <AutoTextarea
            id={id}
            singleLine
            value={title}
            onChange={(v) => {
              setTitle(v);
              if (v.trim()) save({ title: v });
            }}
            onBlur={() => !title.trim() && setTitle(project.title)}
            onEnter={(e) => e.currentTarget.blur()}
            className="input font-serif text-lg"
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
            placeholder="Ziel, Kontext, Links …"
            className="input text-sm leading-relaxed"
          />
        )}
      </Field>

      <DateField label="Zieldatum" value={project.dueDate || ''} onChange={(v) => save({ dueDate: v })} />

      {/* Verknüpfte Aufgaben */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="section-title">Aufgaben im Projekt</h3>
          <span className="text-xs tabular-nums text-secondary">
            {openLinked.length} offen{doneLinked.length > 0 ? `, ${doneLinked.length} erledigt` : ''}
          </span>
        </div>

        <form onSubmit={addStep} className="flex items-center gap-2">
          <input
            type="text"
            value={stepText}
            onChange={(e) => setStepText(e.target.value)}
            placeholder="+ Nächsten Schritt hinzufügen"
            aria-label="Nächsten Schritt hinzufügen"
            enterKeyHint="done"
            className="input"
          />
          <button
            type="submit"
            disabled={!stepText.trim()}
            aria-label="Schritt anlegen"
            className="btn btn-primary w-11 shrink-0 px-0"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        </form>

        {openLinked.length === 0 && (
          <p className="text-sm text-secondary">Noch kein Schritt verknüpft. Was ist der kleinste nächste Schritt?</p>
        )}

        {GROUPS.map((g) => {
          const items = openLinked.filter((t) => groupOf(t, today) === g.id);
          if (items.length === 0) return null;
          return (
            <div key={g.id} className="space-y-1.5">
              <h4 className="text-xs font-medium text-secondary">{g.label}</h4>
              <div className="card divide-y divide-subtle overflow-hidden bg-canvas">
                {items.map((t) => (
                  <TaskRow key={t.id} {...rowProps(t)} />
                ))}
              </div>
            </div>
          );
        })}

        {doneLinked.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              aria-expanded={showDone}
              className="btn btn-sm btn-ghost -ml-3"
            >
              {showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen (${doneLinked.length})`}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showDone ? 'rotate-180' : ''}`} strokeWidth={1.8} />
            </button>
            {showDone && (
              <div className="card mt-1.5 divide-y divide-subtle overflow-hidden bg-canvas">
                {doneLinked.map((t) => (
                  <TaskRow key={t.id} {...rowProps(t)} onToggleFocus={undefined} />
                ))}
              </div>
            )}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="text-xs font-medium text-secondary">Passt vielleicht dazu</h4>
            <div className="card divide-y divide-subtle overflow-hidden bg-canvas">
              {suggestions.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-1 pl-3.5 pr-1">
                  <span className="min-w-0 break-words py-2 text-sm text-primary">{t.title}</span>
                  <button
                    type="button"
                    onClick={() => onUpdate(t.id, { projectId: project.id })}
                    className="btn btn-sm btn-ghost shrink-0"
                  >
                    <Link2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                    Verknüpfen
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <button type="button" onClick={() => onCompleteProject(project)} className="btn btn-secondary w-full">
        <CheckCircle2 className="h-4 w-4 text-accent" strokeWidth={1.8} />
        Projekt abschließen
      </button>
    </Sheet>
  );
}
