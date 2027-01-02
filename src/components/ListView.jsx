import React, { useMemo, useState } from 'react';
import { Archive, ChevronRight, CircleCheck, Hourglass, Plus } from 'lucide-react';
import Sheet from './ui/Sheet';
import TaskRow from './TaskRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import Info from './ui/Info';
import { Pie, STROKE } from './ui/Icons';
import { toISODate } from '../utils/dates';
import { LIST_NAMES, listByProject } from '../utils/today';
import { rowInfo, whereNow } from '../utils/why';
import { searchTasks } from '../utils/search';

const DONE_STEP = 20;
const MAX_RESULTS = 40;

/** Was die Suche findet, auch Erledigtes. */
function Results({ tasks, query, row, onAdd }) {
  const results = useMemo(() => searchTasks(tasks, query), [tasks, query]);
  if (results.length === 0)
    return (
      <>
        <p className="empty !pb-5">{`Nichts zu „${query.trim()}“ gefunden`}</p>
        <button type="button" onClick={() => onAdd(query.trim())} className="btn btn-secondary">
          Als neue Aufgabe
        </button>
      </>
    );
  return (
    <div className="rows">
      {results.slice(0, MAX_RESULTS).map((task) => row(task, { search: true, showList: true }))}
      {results.length > MAX_RESULTS && <p className="note py-3">Und {results.length - MAX_RESULTS} weitere. Ein genaueres Wort hilft.</p>}
    </div>
  );
}

/** Ein Projekt mit dem, was davon in der Liste liegt. Der Name öffnet das Projekt, seine Frist steht nur hier. */
function ProjectBlock({ project, part, steps, next, today, day, row, onSelect, onAdd }) {
  return (
    <div className="project">
      <div className="row picked">
        <button type="button" onClick={() => onSelect(project)} aria-label={`${project.title}, Projekt öffnen`} className="hit" />
        <span className="lead h-12">
          <Pie part={part} />
        </span>
        <div className="row-text">
          <span className="title">{project.title}</span>
          <Info items={rowInfo(project, { today, day })} />
          {steps.length === 0 && <span className="note mt-0.5 block">{next ? `${next.title}, ${whereNow(next, today, day)}` : 'Keine offenen Aufgaben'}</span>}
        </div>
      </div>
      {steps.map((task) => row(task, { projectName: '', above: project.dueDate }))}
      {steps.length === 0 && !next && (
        <button type="button" onClick={() => onAdd(project)} aria-label={`Neue Aufgabe in „${project.title}“`} className="row press act">
          <span className="lead">
            <Plus size={21} strokeWidth={STROKE} aria-hidden="true" />
          </span>
          Neue Aufgabe
        </button>
      )}
    </div>
  );
}

/** Seltenes am Ende: Name und was darin liegt, ohne hineinzuschauen. Ein Tipp öffnet es als Fenster. */
function Drawer({ icon: Icon, label, tasks, onOpen }) {
  return (
    <button type="button" onClick={onOpen} className="row press items-center py-[11px]">
      <span className="lead">
        <Icon size={21} strokeWidth={STROKE} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="title">{label}</span>
        <span className="sub !block truncate">
          {tasks
            .slice(0, 5)
            .map((t) => t.title)
            .join(', ')}
        </span>
      </span>
      <ChevronRight size={17} strokeWidth={STROKE} className="ml-2 shrink-0 text-muted" aria-hidden="true" />
    </button>
  );
}

const DRAWERS = [
  { id: 'waiting', label: LIST_NAMES.waiting, icon: Hourglass },
  { id: 'someday', label: LIST_NAMES.someday, icon: Archive },
  { id: 'done', label: 'Erledigt', icon: CircleCheck }
];

/**
 * Die Liste: alles, was keinen Tag hat. Was einen hat, steht im Kalender und an seinem Tag auf „Heute“. Fristen oben, der Rest darunter, alles offen, Projekte mit
 * ihren Aufgaben zusammen. Seltenes liegt am Ende hinter je einer Zeile. Eingang und „Next Actions“ aus Nextcloud
 * stehen hier zusammen. Steht oben etwas im Suchfeld, zeigt die Seite stattdessen, was dazu passt.
 */
export default function ListView({ tasks, projectNames, query, day, onSelectTask, onMenu, onToggleDone, onAddToProject, onNewProject, onAdd }) {
  const [drawer, setDrawer] = useState(''); // was gerade als Fenster offen ist
  const [doneLimit, setDoneLimit] = useState(DONE_STEP);
  const today = toISODate();

  // Nach „Tag abschließen“ zeigt die erste Seite morgen: Was heute offen blieb, liegt dann schon hier
  const lists = useMemo(
    () => ({
      ...listByProject(tasks, day),
      done: tasks.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
    }),
    [tasks, day]
  );
  // Wie viel von einem Projekt schon fertig ist
  const parts = useMemo(() => {
    const count = {};
    for (const t of tasks) {
      if (!t.projectId) continue;
      const c = (count[t.projectId] ||= { done: 0, all: 0 });
      c.all += 1;
      if (t.status === 'done') c.done += 1;
    }
    return Object.fromEntries(Object.entries(count).map(([id, c]) => [id, c.done / c.all]));
  }, [tasks]);

  const row = (task, extra) => <TaskRow key={task.id} task={task} day={day} projectName={projectNames[task.projectId] || ''} onSelect={onSelectTask} onMenu={onMenu} onToggleDone={onToggleDone} {...extra} />;

  if (query.trim()) return <Results tasks={tasks} query={query} row={row} onAdd={onAdd} />;

  const rows = (id) =>
    lists[id].map(({ task, project, steps, next }) =>
      project ? (
        <ProjectBlock key={project.id} part={parts[project.id]} {...{ project, steps, next, today, day, row }} onSelect={onSelectTask} onAdd={onAddToProject} />
      ) : (
        row(task)
      )
    );
  const drawers = DRAWERS.filter((d) => lists[d.id].length > 0);
  const opened = DRAWERS.find((d) => d.id === drawer);
  const inside = opened ? lists[drawer].slice(0, drawer === 'done' ? doneLimit : undefined) : [];

  return (
    <>
      {lists.due.length === 0 && lists.free.length === 0 && <p className="empty">Die Liste ist leer</p>}
      {lists.due.length > 0 && (
        <Section title="Mit Frist" className="mt-1">
          <div className="rows">{rows('due')}</div>
        </Section>
      )}
      {lists.free.length > 0 && (
        <Section title="Ohne Frist" className={lists.due.length > 0 ? undefined : 'mt-1'}>
          <div className="rows">{rows('free')}</div>
        </Section>
      )}
      <button type="button" onClick={onNewProject} className="row press act after:hidden">
        <span className="lead">
          <Plus size={21} strokeWidth={STROKE} aria-hidden="true" />
        </span>
        Neues Projekt
      </button>

      {drawers.length > 0 && (
        <Section title="Abgelegt">
          <div className="rows">
            {drawers.map((d) => (
              <Drawer key={d.id} icon={d.icon} label={d.label} tasks={lists[d.id]} onOpen={() => setDrawer(d.id)} />
            ))}
          </div>
        </Section>
      )}

      <Sheet open={Boolean(opened)} onClose={() => setDrawer('')} title={opened?.label} size="lg">
        {inside.length === 0 && <p className="note px-4 pb-4">Hier ist gerade nichts.</p>}
        <div className="rows px-4">{inside.map((task) => row(task))}</div>
        {drawer === 'done' && lists.done.length > doneLimit && <Disclosure className="px-4" open={false} onToggle={() => setDoneLimit((n) => n + DONE_STEP)} label="Ältere zeigen" />}
      </Sheet>
    </>
  );
}
