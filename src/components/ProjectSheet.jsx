import React, { useMemo, useState } from 'react';
import { Trash2, Plus, CheckCircle2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import DateField from './ui/DateField';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import TaskRow from './TaskRow';
import { useConfirm } from './ui/ConfirmDialog';
import { findProjectSteps } from '../utils/caldav';
import { toISODate, plannedDay, isActiveFocusToday } from '../utils/dates';

const GROUPS = [
  { id: 'today', label: 'Heute wichtig' },
  { id: 'next', label: 'Zu tun' },
  { id: 'planned', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'someday', label: 'Später' }
];

function groupOf(task, today) {
  if (isActiveFocusToday(task, today)) return 'today';
  if (task.status === 'next') return plannedDay(task, today) ? 'planned' : 'next';
  return task.status;
}

/**
 * Projekt-Detailansicht: Titel, Notizen, Zieldatum (ohne Modus),
 * verknüpfte Aufgaben nach Status, Inline „Nächsten Schritt hinzufügen“, abgesichertes Löschen.
 */
export default function ProjectSheet({
  project,
  tasks,
  onClose,
  onUpdate,
  onAddTask,
  onToggleDone,
  onSelectTask,
  onDeleteProject,
  onCompleteProject,
  onMakeTask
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
          ? `„${project.title}“ wird gelöscht. ${n === 1 ? 'Die Aufgabe darin bleibt' : `Die ${n} Aufgaben darin bleiben`} erhalten, nur ohne Projekt.`
          : `„${project.title}“ wird gelöscht.`,
      confirmLabel: 'Projekt löschen'
    });
    if (!ok) return;
    onClose();
    onDeleteProject(project, linked);
  };

  const rowProps = (t) => ({
    task: t,
    variant: t.status === 'waiting' ? 'waiting' : 'task',
    onToggleDone,
    onSelect: onSelectTask
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title="Projekt"
      showClose={false}
      size="lg"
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
            className="input font-semibold"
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
            placeholder="Links, Absprachen, Ziel"
            className="input leading-relaxed"
          />
        )}
      </Field>

      <DateField label="Zieldatum" value={project.dueDate || ''} onChange={(v) => save({ dueDate: v })} />

      {/* Verknüpfte Aufgaben */}
      <Section
        as="h3"
        title="Aufgaben im Projekt"
        aside={`${openLinked.length} offen${doneLinked.length > 0 ? `, ${doneLinked.length} erledigt` : ''}`}
      >
        <div className="space-y-3">
        <form onSubmit={addStep} className="flex items-center gap-2">
          <input
            type="text"
            value={stepText}
            onChange={(e) => setStepText(e.target.value)}
            placeholder="Nächster Schritt"
            aria-label="Nächsten Schritt hinzufügen"
            enterKeyHint="done"
            className="input"
          />
          <button
            type="submit"
            disabled={!stepText.trim()}
            aria-label="Schritt anlegen"
            className="btn btn-primary w-[48px] shrink-0 px-0"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        </form>

        {openLinked.length === 0 && (
          <p className="text-sm text-secondary">Noch leer. Was wäre der erste kleine Schritt?</p>
        )}

        {GROUPS.map((g) => {
          const items = openLinked.filter((t) => groupOf(t, today) === g.id);
          if (items.length === 0) return null;
          return (
            <div key={g.id} className="space-y-1.5">
              <h4 className="text-sm font-medium text-secondary">{g.label}</h4>
              <div className="rack">
                {items.map((t) => (
                  <TaskRow key={t.id} {...rowProps(t)} plannedGroup={g.id === 'planned'} />
                ))}
              </div>
            </div>
          );
        })}

        {doneLinked.length > 0 && (
          <Disclosure open={showDone} onToggle={() => setShowDone((v) => !v)} label="Erledigte">
              <div className="rack">
                {doneLinked.map((t) => (
                  <TaskRow key={t.id} {...rowProps(t)} />
                ))}
              </div>
          </Disclosure>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="text-sm font-medium text-secondary">Gehört das dazu?</h4>
            <div className="rack">
              {suggestions.map((t) => (
                <div key={t.id} className="strip flex items-center justify-between gap-2 py-1">
                  <span className="min-w-0 break-words py-2 text-base leading-snug text-primary">{t.title}</span>
                  <button
                    type="button"
                    onClick={() => onUpdate(t.id, { projectId: project.id })}
                    className="btn btn-sm btn-ghost -mr-3 shrink-0"
                  >
                    Hinzufügen
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </Section>

      <button type="button" onClick={() => onCompleteProject(project)} className="btn btn-secondary w-full">
        <CheckCircle2 className="h-4 w-4 text-accent" strokeWidth={1.8} />
        Projekt abschließen
      </button>

      {/* Ein Vertipper bei „Liste“ in der Aufgabe lässt sich auch später noch zurücknehmen */}
      {linked.length === 0 && (
        <button type="button" onClick={() => onMakeTask(project)} className="btn btn-ghost w-full">
          Doch nur eine Aufgabe
        </button>
      )}
    </Sheet>
  );
}
