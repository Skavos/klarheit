import React, { useMemo, useState } from 'react';
import { Trash2, Plus, CheckCircle2 } from 'lucide-react';
import Sheet from './ui/Sheet';
import Field from './ui/Field';
import AutoTextarea from './ui/AutoTextarea';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { Rows, DateRow } from './ui/Rows';
import TaskRow from './TaskRow';
import { useConfirm } from './ui/ConfirmDialog';
import { useLiveText } from '../hooks/useLiveText';
import { toISODate } from '../utils/dates';
import { groupTasks } from '../utils/today';

/** Ein Projekt: Titel, Beschreibung, Frist und seine Aufgaben, in denselben Gruppen wie in der Liste. */
export default function ProjectSheet({ project, tasks, onClose, onUpdate, onAddTask, onToggleDone, onSelectTask, onDeleteProject, onCompleteProject, onMakeTask, onAddTyped }) {
  const confirm = useConfirm();
  const [title, setTitle, titleBefore] = useLiveText(project?.id, project?.title);
  const [details, setDetails] = useLiveText(project?.id, project?.details);
  const [text, setText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const today = toISODate();

  const [loadedId, setLoadedId] = useState(null);

  if (project && project.id !== loadedId) {
    setLoadedId(project.id);
    setText('');
    setShowDone(false);
  }

  const linked = useMemo(() => (project ? tasks.filter((t) => t.projectId === project.id && t.id !== project.id) : []), [tasks, project]);
  const open = linked.filter((t) => t.status !== 'done');
  const done = linked.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  if (!project) return null;

  const save = (patch) => onUpdate(project.id, patch);

  const add = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAddTask({ title: text.trim(), status: 'next', projectId: project.id });
    setText('');
  };

  // Getippt, aber nicht auf + getippt: trotzdem anlegen, mit Rückmeldung und Rückweg
  const close = () => {
    if (text.trim()) onAddTyped({ title: text.trim(), status: 'next', projectId: project.id });
    onClose();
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

  const rows = (list, group = '') => (
    <div className="rack">
      {list.map((t) => (
        <TaskRow key={t.id} task={t} group={group} onToggleDone={onToggleDone} onSelect={onSelectTask} />
      ))}
    </div>
  );

  return (
    <Sheet
      open
      onClose={close}
      title="Projekt"
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-6">
          <button type="button" onClick={handleDelete} className="btn btn-danger -ml-4">
            <Trash2 className="h-4 w-4" strokeWidth={1.7} />
            Löschen
          </button>
          <button type="button" onClick={close} className="btn btn-primary min-w-[96px]">
            Schließen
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
              const next = v.trim() ? v : titleBefore;
              setTitle(v, next);
              save({ title: next });
            }}
            onBlur={() => !title.trim() && setTitle(titleBefore)}
            onEnter={(e) => e.currentTarget.blur()}
            className="input font-semibold"
          />
        )}
      </Field>

      <Field label="Beschreibung">
        {(id) => (
          <AutoTextarea
            id={id}
            minRows={2}
            value={details}
            onChange={(v) => {
              setDetails(v);
              save({ details: v });
            }}
            className="input leading-relaxed"
          />
        )}
      </Field>

      <Rows>
        <DateRow label="Frist" empty="Keine Frist" value={project.dueDate} onChange={(v) => save({ dueDate: v })} />
      </Rows>

      <div className="space-y-3">
        <form onSubmit={add} className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Neue Aufgabe im Projekt"
            aria-label="Neue Aufgabe im Projekt"
            enterKeyHint="done"
            className="input"
          />
          <button type="submit" disabled={!text.trim()} aria-label="Aufgabe anlegen" className="btn btn-primary w-[48px] shrink-0 px-0">
            <Plus className="h-4 w-4" strokeWidth={2} />
          </button>
        </form>

        {open.length === 0 && <p className="text-sm text-secondary">Keine offenen Aufgaben.</p>}
        {groupTasks(open, today).map((g) => (
          <Section key={g.id} as="h3" title={g.label}>
            {rows(g.tasks, g.id)}
          </Section>
        ))}
        {done.length > 0 && (
          <Disclosure open={showDone} onToggle={() => setShowDone((v) => !v)} label={`${done.length} erledigt`}>
            {rows(done)}
          </Disclosure>
        )}
      </div>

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
