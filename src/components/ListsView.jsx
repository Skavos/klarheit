import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskRow from './TaskRow';
import Chip, { ChipRow } from './ui/Chip';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { toISODate, plannedDay, isActiveFocusToday, taskAgeDays, formatDate, deadlineOf, byDeadline } from '../utils/dates';
import { CONTEXT_TAGS, findProjectSteps } from '../utils/caldav';

export const LIST_TABS = [
  { id: 'next', label: 'Zu tun' },
  { id: 'projects', label: 'Projekte' },
  { id: 'waiting', label: 'Warten' },
  { id: 'someday', label: 'Später' }
];

const EMPTY_TEXT = {
  next: 'Gerade nichts zu tun.',
  projects: 'Ein Projekt ist alles, was mehr als einen Schritt braucht. Mit + legst du eins an.',
  waiting: 'Hier steht, worauf du bei anderen wartest.',
  someday: 'Platz für Ideen, die noch keinen Termin brauchen.'
};

// Filter lohnt sich erst, wenn die Liste länger als ein Bildschirm ist
const FILTER_FROM = 8;
const DONE_STEP = 20;
const SHOWN_PLANNED = 3; // wie „Steht auch an“ auf „Heute“: die nächsten drei, der Rest auf Tippen

export function matchesTab(t, tabId, today) {
  if (t.status === 'done') return false;
  if (tabId === 'next') return t.status === 'next' && !plannedDay(t, today);
  if (tabId === 'planned') return t.status === 'next' && Boolean(plannedDay(t, today));
  return t.status === tabId;
}

export default function ListsView({
  tasks,
  tab,
  onTabChange,
  onToggleDone,
  canPick = false, // nicht mehr, wenn der Tag abgeschlossen ist
  importantDone = 0,
  onOpenFocusPicker,
  onSelectTask,
  onSpawnNextAction,
  onPlanWeek
}) {
  const [contextFilter, setContextFilter] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [doneLimit, setDoneLimit] = useState(DONE_STEP);
  const today = toISODate();
  const [showPlanned, setShowPlanned] = useState(false);

  const tabTasks = useMemo(
    () =>
      tasks
        .filter((t) => matchesTab(t, tab, today))
        .sort((a, b) => {
          if (tab === 'waiting') return taskAgeDays(b, today) - taskAgeDays(a, today);
          const fa = isActiveFocusToday(a, today);
          const fb = isActiveFocusToday(b, today);
          if (fa !== fb) return fa ? -1 : 1;
          return byDeadline(a, b);
        }),
    [tasks, tab, today]
  );

  const usedContexts = useMemo(
    () => (tab === 'next' ? CONTEXT_TAGS.filter((c) => tabTasks.some((t) => (t.contexts || []).includes(c.id))) : []),
    [tab, tabTasks]
  );
  const showFilter = tab === 'next' && usedContexts.length >= 2 && (tabTasks.length >= FILTER_FROM || Boolean(contextFilter));
  const filteredTasks =
    showFilter && contextFilter ? tabTasks.filter((t) => (t.contexts || []).includes(contextFilter)) : tabTasks;

  const planned = useMemo(
    () =>
      tab === 'next'
        ? tasks.filter((t) => matchesTab(t, 'planned', today)).sort((a, b) => plannedDay(a, today).localeCompare(plannedDay(b, today)))
        : [],
    [tasks, tab, today]
  );

  const handleSelectTab = (nextTab) => {
    onTabChange(nextTab);
    setShowDone(false);
    setDoneLimit(DONE_STEP);
    setContextFilter('');
  };

  const projectMap = useMemo(
    () => Object.fromEntries(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])),
    [tasks]
  );

  const doneTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'done' && (t.originList || 'next') === tab)
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
    [tasks, tab]
  );

  // Eine einzelne Zeile hinter „1 weitere“ zu verstecken spart nichts
  const folded = !showPlanned && planned.length > SHOWN_PLANNED + 1;

  // Für ein paar Punkte zu scrollen nervt: Passt mit einer oder zwei Zeilen weniger alles auf den Bildschirm,
  // fallen sie weg. Ist die Liste ohnehin länger, bleiben es drei. Gemessen wird immer mit allen dreien.
  const plannedRef = useRef(null);
  const [cut, setCut] = useState(null); // null = noch nicht gemessen
  const [height, setHeight] = useState(() => window.innerHeight);
  useLayoutEffect(() => {
    const onResize = () => setHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  useLayoutEffect(() => setCut(null), [filteredTasks, planned, folded, contextFilter, doneTasks.length, height]);
  useLayoutEffect(() => {
    if (cut !== null) return;
    const rows = folded && !showDone && plannedRef.current ? [...plannedRef.current.children] : [];
    const over = document.documentElement.scrollHeight - window.innerHeight;
    let saved = 0;
    let n = 0;
    while (saved < over && n < rows.length - 1) saved += rows[rows.length - 1 - n++].offsetHeight;
    setCut(over > 0 && saved >= over ? n : 0);
  }, [cut, folded, showDone]);
  const shownPlanned = folded ? planned.slice(0, SHOWN_PLANNED - (cut || 0)) : planned;

  const rowProps = (task) => ({
    task,
    projectName: task.projectId ? projectMap[task.projectId] : '',
    onToggleDone,
    onSelect: onSelectTask
  });

  const renderContent = () => {
    if (filteredTasks.length === 0) {
      return (
        <p className="text-[0.9375rem] leading-relaxed text-secondary">
          {contextFilter ? 'Dazu passt gerade nichts.' : EMPTY_TEXT[tab]}
        </p>
      );
    }

    if (tab === 'projects') {
      return (
        <div className="rack">
          {filteredTasks.map((project) => {
            const info = findProjectSteps(project, tasks, today);
            const needsStep = !info.hasAnyStep;
            const first = info.activeNext[0]?.task || info.plannedOrWaiting[0]?.task || null;
            const total = info.activeNext.length + info.plannedOrWaiting.length;
            return (
              <div key={project.id} className="strip flex items-stretch">
                <button
                  type="button"
                  onClick={() => onSelectTask(project)}
                  className="flex min-h-[60px] min-w-0 flex-1 flex-col justify-center py-2.5 pr-3 text-left hover:bg-elevated"
                >
                  <span className="block w-full break-words text-base font-semibold leading-snug text-primary">{project.title}</span>
                  <span className="block w-full break-words text-sm leading-snug text-secondary">
                    {needsStep ? 'Noch kein nächster Schritt' : first?.title}
                  </span>
                  {(project.dueDate || total > 1) && (
                    <MetaRow>
                      {project.dueDate && <MetaItem>Ziel {formatDate(project.dueDate)}</MetaItem>}
                      {total > 1 && <MetaItem>{total} Schritte offen</MetaItem>}
                    </MetaRow>
                  )}
                </button>
                {needsStep && onSpawnNextAction ? (
                  <button
                    type="button"
                    onClick={() => onSpawnNextAction(project)}
                    aria-label={`Nächsten Schritt für „${project.title}“ anlegen`}
                    className="-mr-3 shrink-0 px-3 text-sm font-semibold text-accent hover:bg-elevated"
                  >
                    Schritt anlegen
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
    }

    const rows = (list) => (
      <div className="rack">
        {list.map((task) => (
          <TaskRow
            key={task.id}
            {...rowProps(task)}
            variant={tab === 'next' ? 'task' : tab}
          />
        ))}
      </div>
    );

    // „Zu tun“ in Gruppen, immer mit Überschrift
    if (tab === 'next') {
      const groups = [
        ['Heute wichtig', filteredTasks.filter((t) => isActiveFocusToday(t, today)), canPick && !contextFilter],
        ['Mit Frist', filteredTasks.filter((t) => deadlineOf(t) && !isActiveFocusToday(t, today))],
        ['Ohne Frist', filteredTasks.filter((t) => !deadlineOf(t) && !isActiveFocusToday(t, today))]
      ].filter(([, list, pick]) => list.length > 0 || pick);
      return groups.map(([title, list, pick]) => (
        // „Aussuchen“ wie auf „Heute“: dieselbe Überschrift, dieselbe Aktion
        <Section key={title} title={title} action={pick && (list.length > 0 ? 'Ändern' : 'Aussuchen')} onAction={onOpenFocusPicker} actionProps={{ 'aria-label': list.length > 0 ? 'Heute wichtig ändern' : 'Aufgabe für heute aussuchen' }}>
          {list.length > 0 ? rows(list) : <p className="row-text">{importantDone > 0 ? 'Das Wichtige für heute ist erledigt.' : 'Noch nichts ausgesucht, höchstens drei.'}</p>}
        </Section>
      ));
    }
    return rows(filteredTasks);
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div role="tablist" aria-label="Listen" className="track flex flex-wrap">
        {LIST_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => handleSelectTab(t.id)}
            className={`min-h-[44px] grow basis-[22%] px-1 text-[0.9375rem] ${
              tab === t.id ? 'thumb' : 'text-secondary hover:text-primary'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {showFilter && (
        <ChipRow>
          {usedContexts.map((ctx) => (
            <Chip key={ctx.id} active={contextFilter === ctx.id} onClick={() => setContextFilter(contextFilter === ctx.id ? '' : ctx.id)}>
              {ctx.label}
            </Chip>
          ))}
        </ChipRow>
      )}

      {renderContent()}

      {/* Schon für einen Tag entschieden: gehört nicht mehr zur Auswahl. Der Tag steht in der Zeile. */}
      {tab === 'next' && !contextFilter && (
        <Section title="Geplant" action="Woche planen" onAction={onPlanWeek}>
          {planned.length === 0 && <p className="row-text">Noch nichts geplant.</p>}
          <div ref={plannedRef} className="rack">
            {shownPlanned.map((task) => (
              <TaskRow key={task.id} {...rowProps(task)} plannedGroup />
            ))}
          </div>
          {shownPlanned.length < planned.length && (
            <Disclosure open={false} onToggle={() => setShowPlanned(true)} label={`${planned.length - shownPlanned.length} weitere`} />
          )}
        </Section>
      )}

      <div>
        {doneTasks.length > 0 && (
          <Disclosure open={showDone} onToggle={() => setShowDone((v) => !v)} label="Erledigte">
            <div className="rack">
              {doneTasks.slice(0, doneLimit).map((task) => (
                <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} onSelect={onSelectTask} />
              ))}
            </div>
            {doneTasks.length > doneLimit && (
              <Disclosure open={false} onToggle={() => setDoneLimit((n) => n + DONE_STEP)} label="Ältere zeigen" />
            )}
          </Disclosure>
        )}
      </div>
    </div>
  );
}
