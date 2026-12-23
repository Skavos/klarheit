import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskRow from './TaskRow';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { LIST_NAMES } from './TaskMeta';
import { toISODate, formatDate, groupTasks, byDate } from '../utils/dates';
import { searchTasks } from '../utils/search';

const TABS = ['next', 'projects', 'waiting', 'someday'];

const EMPTY_TEXT = {
  next: 'Gerade nichts zu tun.',
  projects: 'Ein Projekt fasst mehrere Aufgaben zusammen. Mit + legst du eins an.',
  waiting: 'Hier steht, worauf du bei anderen wartest.',
  someday: 'Platz für Ideen, die noch keinen Termin brauchen.'
};

const SHOWN_LATER = 3; // „Startet später“: die nächsten drei, der Rest auf Tippen
const MAX_RESULTS = 40;

/** Suche über alle Listen, auch Erledigtes. */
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
          <TaskRow key={task.id} {...rowProps(task)} showList />
        ))}
      </div>
      {results.length > MAX_RESULTS && <p className="text-sm text-secondary">Und {results.length - MAX_RESULTS} weitere. Ein genaueres Wort hilft.</p>}
    </div>
  );
}

const DONE_STEP = 20;

export default function ListsView({ tasks, tab, onTabChange, searching, onCloseSearch, onToggleDone, canPick = false, onOpenFocusPicker, onSelectTask, onAddToProject }) {
  const [showDone, setShowDone] = useState(false);
  const [doneLimit, setDoneLimit] = useState(DONE_STEP);
  const [showLater, setShowLater] = useState(false);
  const today = toISODate();

  const open = useMemo(() => tasks.filter((t) => t.status === tab), [tasks, tab]);
  const groups = useMemo(() => (tab === 'projects' ? [] : groupTasks(open, today)), [open, tab, today]);
  const later = groups.find((g) => g.id === 'later')?.tasks || [];

  const projectMap = useMemo(() => Object.fromEntries(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])), [tasks]);

  const done = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'done' && (t.originList || 'next') === tab)
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    [tasks, tab]
  );

  // Eine einzelne Zeile hinter „1 weitere“ zu verstecken spart nichts
  const folded = !showLater && later.length > SHOWN_LATER + 1;

  // Für ein paar Punkte zu scrollen nervt: Passt mit einer oder zwei Zeilen weniger alles auf den Bildschirm,
  // fallen sie weg. Ist die Liste ohnehin länger, bleiben es drei. Gemessen wird immer mit allen dreien.
  const laterRef = useRef(null);
  const [cut, setCut] = useState(null); // null = noch nicht gemessen
  const [height, setHeight] = useState(() => window.innerHeight);
  useLayoutEffect(() => {
    const onResize = () => setHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useLayoutEffect(() => setCut(null), [groups, folded, done.length, height]);
  useLayoutEffect(() => {
    if (cut !== null) return;
    const rows = folded && !showDone && laterRef.current ? [...laterRef.current.children] : [];
    const over = document.documentElement.scrollHeight - window.innerHeight;
    let saved = 0;
    let n = 0;
    while (saved < over && n < rows.length - 1) saved += rows[rows.length - 1 - n++].offsetHeight;
    setCut(over > 0 && saved >= over ? n : 0);
  }, [cut, folded, showDone]);

  const rowProps = (task) => ({
    task,
    projectName: task.projectId ? projectMap[task.projectId] : '',
    onToggleDone,
    onSelect: onSelectTask
  });

  if (searching) return <Search tasks={tasks} rowProps={rowProps} onClose={onCloseSearch} />;

  const renderProjects = () => (
    <div className="rack">
      {[...open].sort(byDate).map((project) => {
        const steps = tasks.filter((t) => t.projectId === project.id && t.status !== 'done');
        const first = groupTasks(steps, today)[0]?.tasks[0];
        return (
          <div key={project.id} className="strip flex items-stretch">
            <button
              type="button"
              onClick={() => onSelectTask(project)}
              className="flex min-h-[60px] min-w-0 flex-1 flex-col justify-center py-2.5 pr-3 text-left hover:bg-elevated"
            >
              <span className="block w-full break-words text-base font-semibold leading-snug text-primary">{project.title}</span>
              {first && <span className="block w-full truncate text-sm leading-snug text-secondary">{first.title}</span>}
              <MetaRow>
                {project.dueDate && <MetaItem strong>fällig {project.dueDate === today ? 'heute' : formatDate(project.dueDate)}</MetaItem>}
                <MetaItem>{steps.length === 0 ? 'Keine offenen Aufgaben' : steps.length === 1 ? '1 Aufgabe offen' : `${steps.length} Aufgaben offen`}</MetaItem>
              </MetaRow>
            </button>
            {steps.length === 0 ? (
              <button type="button" onClick={() => onAddToProject(project)} aria-label={`Neue Aufgabe in „${project.title}“`} className="text-btn">
                Neue Aufgabe
              </button>
            ) : (
              <span className="pointer-events-none flex w-10 shrink-0 items-center justify-end">
                <ChevronRight className="h-4 w-4 text-muted" strokeWidth={2} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );

  // Gibt es nur Aufgaben ohne Datum, sagt die Überschrift nichts
  const plain = tab !== 'next' && groups.length === 1 && groups[0].id === 'undated';
  const renderGroups = () =>
    groups.map((g) => {
      if (plain) return <div key={g.id} className="rack">{g.tasks.map((task) => <TaskRow key={task.id} {...rowProps(task)} />)}</div>;
      const isLater = g.id === 'later';
      const shown = isLater && folded ? g.tasks.slice(0, SHOWN_LATER - (cut || 0)) : g.tasks;
      const pick = tab === 'next' && g.id === 'today' && canPick;
      return (
        <Section key={g.id} title={g.label} action={pick && 'Ändern'} onAction={onOpenFocusPicker} actionProps={{ 'aria-label': 'Heute wichtig ändern' }}>
          <div ref={isLater ? laterRef : undefined} className="rack">
            {shown.map((task) => (
              <TaskRow key={task.id} {...rowProps(task)} />
            ))}
          </div>
          {shown.length < g.tasks.length && <Disclosure open={false} onToggle={() => setShowLater(true)} label={`${g.tasks.length - shown.length} weitere`} />}
        </Section>
      );
    });

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div role="tablist" aria-label="Listen" className="track flex flex-wrap">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => {
              onTabChange(id);
              setShowDone(false);
              setDoneLimit(DONE_STEP);
              setShowLater(false);
            }}
            className={`min-h-[44px] grow basis-[22%] px-1 text-[0.9375rem] ${tab === id ? 'thumb' : 'text-secondary hover:text-primary'}`}
          >
            {LIST_NAMES[id]}
          </button>
        ))}
      </div>

      {open.length === 0 && <p className="text-[0.9375rem] leading-relaxed text-secondary">{EMPTY_TEXT[tab]}</p>}
      {tab === 'projects' ? open.length > 0 && renderProjects() : renderGroups()}

      {done.length > 0 && (
        <Disclosure open={showDone} onToggle={() => setShowDone((v) => !v)} label="Erledigte">
          <div className="rack">
            {done.slice(0, doneLimit).map((task) => (
              <TaskRow key={task.id} {...rowProps(task)} />
            ))}
          </div>
          {done.length > doneLimit && <Disclosure open={false} onToggle={() => setDoneLimit((n) => n + DONE_STEP)} label="Ältere zeigen" />}
        </Disclosure>
      )}
    </div>
  );
}
