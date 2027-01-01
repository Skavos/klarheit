import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import Sheet from './ui/Sheet';
import { useCloseRow } from '../hooks/useOpenRow';
import TaskRow from './TaskRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { Note } from './ui/DayMark';
import { toISODate } from '../utils/dates';
import { LIST_NAMES, listByProject } from '../utils/today';
import { rowNote, whereNow } from '../utils/why';
import { searchTasks } from '../utils/search';

const DONE_STEP = 20;
const MAX_RESULTS = 40;

/** Suche über alles, auch Erledigtes. */
function Search({ tasks, rowProps, onClose }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);
  useEffect(() => inputRef.current?.focus(), []);
  const results = useMemo(() => searchTasks(tasks, query), [tasks, query]);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Titel oder Beschreibung"
          aria-label="Suchen"
          enterKeyHint="search"
          className="input pr-12"
        />
        <button type="button" onClick={onClose} aria-label="Suche schließen" className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-secondary">
          <X className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </div>
      {query.trim() && results.length === 0 && <p className="plain text-[0.9375rem] text-secondary">Nichts gefunden.</p>}
      <div className={results.length > 0 && query.trim() ? 'card rack' : ''}>
        {results.slice(0, MAX_RESULTS).map((task) => (
          <TaskRow key={task.id} {...rowProps(task)} search showList />
        ))}
      </div>
      {results.length > MAX_RESULTS && <p className="plain text-sm text-secondary">Und {results.length - MAX_RESULTS} weitere. Ein genaueres Wort hilft.</p>}
    </div>
  );
}

/** Ein Projekt mit dem, was davon in der Liste liegt. Der Name öffnet das Projekt, die Frist steht nur hier. */
function ProjectBlock({ project, steps, next, today, forDay, rowProps, onSelect, onAdd }) {
  const note = rowNote(project, { today, forDay, group: 'due' });
  return (
    <div className="py-2">
      <button type="button" onClick={() => onSelect(project)} aria-label={`${project.title}, Projekt öffnen`} className="flex min-h-[44px] w-full flex-wrap items-baseline gap-x-3 py-[11px] text-left hover:bg-elevated">
        <span className="min-w-0 flex-[1_1_9rem] break-words text-[1.0625rem] font-bold leading-snug text-primary">{project.title}</span>
        <Note note={note} />
      </button>
      {steps.length > 0 ? (
        <div className="rack steps">
          {steps.map((task) => (
            // Die Frist vom Projekt steht nur oben, an der Aufgabe nur eine andere
            <TaskRow key={task.id} {...rowProps(task)} projectName="" group="due" above={project.dueDate} />
          ))}
        </div>
      ) : (
        <div className="-mt-1.5 flex flex-wrap items-center justify-between gap-x-3 pl-4">
          <p className="py-1 text-[0.9375rem] leading-snug text-muted">{next ? `${next.title}, ${whereNow(next, today, forDay || today)}` : 'Keine offenen Aufgaben'}</p>
          {!next && (
            <button type="button" onClick={() => onAdd(project)} aria-label={`Neue Aufgabe in „${project.title}“`} className="word tap -mr-2.5 ml-auto">
              Neue Aufgabe
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Seltenes am Ende: Name und was darin liegt, ohne hineinzuschauen. Ein Tipp öffnet es als Fenster. */
function Drawer({ label, tasks, onOpen }) {
  return (
    <button type="button" onClick={onOpen} aria-label={`${label} öffnen`} className="flex min-h-[44px] w-full items-baseline gap-3 py-[11px] text-left text-[0.9375rem] leading-snug hover:bg-elevated">
      <span className="w-[8.25rem] shrink-0 font-semibold text-primary">{label}</span>
      <span className="min-w-0 flex-1 truncate text-muted">
        {tasks
          .slice(0, 5)
          .map((t) => t.title)
          .join(', ')}
      </span>
    </button>
  );
}

const DRAWERS = [
  { id: 'waiting', label: LIST_NAMES.waiting },
  { id: 'comes', label: 'Kommt von selbst' },
  { id: 'someday', label: LIST_NAMES.someday },
  { id: 'done', label: 'Erledigte' }
];

/**
 * Die Liste: alles, was nicht auf der ersten Seite steht. Fristen oben, der Rest darunter, alles offen, Projekte mit
 * ihren Aufgaben zusammen. Seltenes liegt am Ende hinter je einer Zeile. Eingang und „Next Actions“ aus Nextcloud
 * stehen hier zusammen.
 */
export default function ListView({ tasks, projectNames, searching, onCloseSearch, onSelectTask, onAddToProject, onNewProject, rowActions }) {
  const [drawer, setDrawer] = useState(''); // was gerade als Fenster offen ist
  const closeRow = useCloseRow();
  const [doneLimit, setDoneLimit] = useState(DONE_STEP);
  const today = toISODate();
  // Nach „Tag abschließen“ zeigt die erste Seite morgen: Was heute offen blieb, liegt dann schon hier
  const { forDay } = rowActions;

  const lists = useMemo(
    () => ({
      ...listByProject(tasks, forDay || today),
      done: tasks.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
    }),
    [tasks, forDay, today]
  );

  const rowProps = (task) => ({ task, projectName: projectNames[task.projectId] || '', onSelect: onSelectTask, ...rowActions });

  if (searching) return <Search tasks={tasks} rowProps={rowProps} onClose={onCloseSearch} />;

  const section = (id, title) =>
    lists[id].length > 0 && (
      <Section className={`card ${id === 'due' ? '' : 'card-quiet'}`} title={title}>
        <div className="rack">
          {lists[id].map(({ task, project, steps, next }) =>
            project ? (
              <ProjectBlock key={project.id} {...{ project, steps, next, today, forDay, rowProps }} onSelect={onSelectTask} onAdd={onAddToProject} />
            ) : (
              <TaskRow key={task.id} {...rowProps(task)} group={id} />
            )
          )}
        </div>
      </Section>
    );

  const openDrawer = (id) => {
    closeRow();
    setDrawer(id);
  };
  const opened = DRAWERS.find((d) => d.id === drawer);
  const inside = opened ? lists[drawer].slice(0, drawer === 'done' ? doneLimit : undefined) : [];

  return (
    <div className="flex flex-1 flex-col gap-2.5">
      {lists.due.length === 0 && lists.free.length === 0 && (
        <p className="plain text-[0.9375rem] leading-relaxed text-secondary">Hier ist gerade nichts. Mit + schreibst du etwas auf.</p>
      )}
      {section('due', 'Mit Frist')}
      {section('free', 'Ohne Frist')}
      <button type="button" onClick={onNewProject} className="word ml-1.5 self-start">
        Neues Projekt
      </button>

      <div className="plain">
        {DRAWERS.filter((d) => lists[d.id].length > 0).map((d) => (
          <Drawer key={d.id} label={d.label} tasks={lists[d.id]} onOpen={() => openDrawer(d.id)} />
        ))}
      </div>

      <Sheet open={Boolean(opened)} onClose={() => setDrawer('')} title={opened?.label} size="lg">
        {inside.length === 0 && <p className="pb-4 text-[0.9375rem] text-secondary">Hier ist gerade nichts.</p>}
        <div className="rack">
          {inside.map((task) => (
            <TaskRow key={task.id} {...rowProps(task)} group={drawer === 'done' ? '' : drawer} />
          ))}
        </div>
        {drawer === 'done' && lists.done.length > doneLimit && <Disclosure open={false} onToggle={() => setDoneLimit((n) => n + DONE_STEP)} label="Ältere zeigen" />}
      </Sheet>
    </div>
  );
}
