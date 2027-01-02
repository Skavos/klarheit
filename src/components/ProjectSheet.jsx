import React, { useMemo, useState } from 'react';
import { CircleCheck } from 'lucide-react';
import Sheet from './ui/Sheet';
import NameFields from './ui/NameFields';
import AddRow from './ui/AddRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { ActRow, Box, DateRow } from './ui/Rows';
import TaskRow from './TaskRow';
import { useConfirm } from './ui/ConfirmDialog';
import { useLiveText } from '../hooks/useLiveText';
import { toISODate } from '../utils/dates';
import { groupTasks } from '../utils/today';

/** Ein Projekt: Titel, Notiz, Frist und seine Aufgaben, was zuerst dran ist oben. */
export default function ProjectSheet({ project, tasks, onClose, onUpdate, onAddTask, onToggleDone, onSelectTask, onDeleteProject, onCompleteProject, onMakeTask, onAddTyped, onMenu }) {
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

  const add = () => {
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

  // Rechts steht wie beim Suchen, wann oder wo. Die Frist vom Projekt steht schon oben
  const row = (t) => <TaskRow key={t.id} task={t} search showList above={project.dueDate} onToggleDone={onToggleDone} onSelect={onSelectTask} onMenu={onMenu} />;

  return (
    <Sheet open page onClose={close} title="Projekt">
      <NameFields
        title={title}
        onTitle={(v) => {
          const next = v.trim() ? v : titleBefore;
          setTitle(v, next);
          save({ title: next });
        }}
        onTitleBlur={() => !title.trim() && setTitle(titleBefore)}
        onEnter={(e) => e.currentTarget.blur()}
        details={details}
        onDetails={(v) => {
          setDetails(v);
          save({ details: v });
        }}
      />

      <Box>
        <DateRow icon="flag" label="Frist" gone empty="Keine" none="Keine Frist" value={project.dueDate} onChange={(v) => save({ dueDate: v })} />
        <ActRow icon={CircleCheck} label="Projekt abschließen" onClick={() => onCompleteProject(project)} />
      </Box>

      <Section as="h3" title="Aufgaben">
        <div className="rows">
          {groupTasks(open, today).flatMap((g) => g.tasks).map(row)}
          <AddRow value={text} onChange={setText} onAdd={add} placeholder="Neue Aufgabe" label="Neue Aufgabe im Projekt" />
        </div>
      </Section>
      {done.length > 0 && (
        <Disclosure className="mt-3" open={showDone} onToggle={() => setShowDone((v) => !v)} label={`${done.length} erledigt`}>
          <div className="rows">{done.map(row)}</div>
        </Disclosure>
      )}

      <div className="mt-5">
        {linked.length === 0 && (
          <button type="button" onClick={() => onMakeTask(project)} className="end-row">
            In eine Aufgabe umwandeln
          </button>
        )}
        <button type="button" onClick={handleDelete} className="end-row danger-row">
          Projekt löschen
        </button>
      </div>
    </Sheet>
  );
}
