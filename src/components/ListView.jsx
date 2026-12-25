import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskRow from './TaskRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { toISODate, byDate } from '../utils/dates';
import { LIST_NAMES, groupTasks } from '../utils/today';
import { rowNote } from '../utils/why';
import { searchTasks } from '../utils/search';

const SHOWN = 5; // so viele je Gruppe auf einen Blick, der Rest auf Tippen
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
      {query.trim() && results.length === 0 && <p className="text-[0.9375rem] text-secondary">Nichts gefunden.</p>}
      <div className="rack">
        {results.slice(0, MAX_RESULTS).map((task) => (
          <TaskRow key={task.id} {...rowProps(task)} search showList />
        ))}
      </div>
      {results.length > MAX_RESULTS && <p className="text-sm text-secondary">Und {results.length - MAX_RESULTS} weitere. Ein genaueres Wort hilft.</p>}
    </div>
  );
}

function ProjectRow({ project, tasks, today, onSelect, onAdd }) {
  const steps = tasks.filter((t) => t.projectId === project.id && t.status !== 'done');
  const first = groupTasks(steps, today)[0]?.tasks[0];
  const note = rowNote(project, { today });
  return (
    <div className="strip flex items-stretch">
      <button type="button" onClick={() => onSelect(project)} className="min-w-0 flex-1 py-[11px] text-left hover:bg-elevated">
        <span className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 break-words text-[1.0625rem] leading-snug text-primary">{project.title}</span>
          {note.text && <span className="shrink-0 text-[0.9375rem] font-semibold tabular-nums text-primary">{note.text}</span>}
        </span>
        <MetaRow className="!text-[0.9375rem]">
          <MetaItem>{steps.length === 0 ? 'Keine offenen Aufgaben' : steps.length === 1 ? '1 Aufgabe offen' : `${steps.length} Aufgaben offen`}</MetaItem>
          {first && <MetaItem className="text-muted">{first.title}</MetaItem>}
        </MetaRow>
      </button>
      {steps.length === 0 && (
        <button type="button" onClick={() => onAdd(project)} aria-label={`Neue Aufgabe in „${project.title}“`} className="text-btn">
          Neue Aufgabe
        </button>
      )}
    </div>
  );
}

/**
 * Die Liste: alles, was nicht auf „Heute“ steht. Fristen oben, der Rest darunter, beides kurz gehalten.
 * Was man selten braucht, liegt zugeklappt am Ende. Eingang und „Next Actions“ aus Nextcloud stehen hier zusammen.
 */
export default function ListView({ tasks, projectNames, searching, onCloseSearch, onSelectTask, onAddToProject, onNewProject, rowActions }) {
  const [open, setOpen] = useState({}); // Gruppe → aufgeklappt
  const [doneLimit, setDoneLimit] = useState(DONE_STEP);
  const today = toISODate();
  // Nach „Tag abschließen“ zeigt die erste Seite morgen: Was heute offen blieb, liegt dann schon hier
  const day = rowActions.forDay || today;

  const projects = useMemo(() => tasks.filter((t) => t.status === 'projects').sort(byDate), [tasks]);
  const done = useMemo(() => tasks.filter((t) => t.status === 'done').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')), [tasks]);
  const groups = useMemo(() => Object.fromEntries(groupTasks(tasks.filter((t) => t.status !== 'done' && t.status !== 'projects'), day).map((g) => [g.id, g])), [tasks, day]);

  const rowProps = (task) => ({ task, projectName: projectNames[task.projectId] || '', onSelect: onSelectTask, ...rowActions });
  const toggle = (id) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  if (searching) return <Search tasks={tasks} rowProps={rowProps} onClose={onCloseSearch} />;

  const visible = (g) => {
    // Eine einzelne Zeile hinter „1 weitere“ zu verstecken spart nichts
    const shown = open[g.id] || g.tasks.length <= SHOWN + 1 ? g.tasks : g.tasks.slice(0, SHOWN);
    return (
      <Section key={g.id} title={g.label}>
        <div className="rack">
          {shown.map((task) => (
            <TaskRow key={task.id} {...rowProps(task)} group={g.id} />
          ))}
        </div>
        {shown.length < g.tasks.length && <Disclosure open={false} onToggle={() => toggle(g.id)} label={`${g.tasks.length - shown.length} weitere`} />}
      </Section>
    );
  };

  const folded = (id, label, content) => (
    <Disclosure key={id} open={Boolean(open[id])} onToggle={() => toggle(id)} label={label}>
      {content}
    </Disclosure>
  );
  const foldedGroup = (id) =>
    groups[id] &&
    folded(
      id,
      groups[id].label,
      <div className="rack">
        {groups[id].tasks.map((task) => (
          <TaskRow key={task.id} {...rowProps(task)} group={id} />
        ))}
      </div>
    );

  return (
    <div className="flex flex-1 flex-col gap-4">
      {!groups.due && !groups.free && <p className="text-[0.9375rem] leading-relaxed text-secondary">Hier ist gerade nichts. Mit + schreibst du etwas auf.</p>}
      {groups.due && visible(groups.due)}
      {groups.free && visible(groups.free)}

      <div>
        {projects.length > 0 &&
          folded(
            'projects',
            LIST_NAMES.projects,
            <>
              <div className="rack">
                {projects.map((p) => (
                  <ProjectRow key={p.id} project={p} tasks={tasks} today={today} onSelect={onSelectTask} onAdd={onAddToProject} />
                ))}
              </div>
              <button type="button" onClick={onNewProject} className="word -ml-2.5">
                Neues Projekt
              </button>
            </>
          )}
        {foldedGroup('waiting')}
        {foldedGroup('comes')}
        {foldedGroup('someday')}
        {done.length > 0 &&
          folded(
            'done',
            'Erledigte',
            <>
              <div className="rack">
                {done.slice(0, doneLimit).map((task) => (
                  <TaskRow key={task.id} {...rowProps(task)} />
                ))}
              </div>
              {done.length > doneLimit && <Disclosure open={false} onToggle={() => setDoneLimit((n) => n + DONE_STEP)} label="Ältere zeigen" />}
            </>
          )}
      </div>
    </div>
  );
}
