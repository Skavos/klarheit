import React, { useState, useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskRow from './TaskRow';
import Chip, { ChipRow } from './ui/Chip';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import { toISODate, isDeferred, isActiveFocusToday, taskAgeDays, formatDate } from '../utils/dates';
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

export function matchesTab(t, tabId, today) {
  if (t.status === 'done') return false;
  if (tabId === 'next') return t.status === 'next' && !isDeferred(t, today);
  if (tabId === 'planned') return t.status === 'next' && isDeferred(t, today);
  return t.status === tabId;
}

export default function ListsView({
  tasks,
  tab,
  onTabChange,
  onToggleDone,
  onToggleFocus,
  onSelectTask,
  onSpawnNextAction,
  onOpenReview
}) {
  const [contextFilter, setContextFilter] = useState('');
  const [showDone, setShowDone] = useState(false);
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
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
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
        ? tasks.filter((t) => matchesTab(t, 'planned', today)).sort((a, b) => a.startDate.localeCompare(b.startDate))
        : [],
    [tasks, tab, today]
  );

  const handleSelectTab = (nextTab) => {
    onTabChange(nextTab);
    setShowDone(false);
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
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
        .slice(0, 20),
    [tasks, tab]
  );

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
            onToggleFocus={tab === 'next' ? onToggleFocus : undefined}
          />
        ))}
      </div>
    );

    // „Zu tun“ in höchstens drei Gruppen; eine Gruppe allein braucht keine Überschrift
    if (tab === 'next') {
      const groups = [
        ['Heute wichtig', filteredTasks.filter((t) => isActiveFocusToday(t, today))],
        ['Mit Frist', filteredTasks.filter((t) => t.dueDate && !isActiveFocusToday(t, today))],
        ['Ohne Frist', filteredTasks.filter((t) => !t.dueDate && !isActiveFocusToday(t, today))]
      ].filter(([, list]) => list.length > 0);
      if (groups.length > 1) {
        return groups.map(([title, list]) => (
          <Section key={title} title={title}>
            {rows(list)}
          </Section>
        ));
      }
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

      <div>
        {planned.length > 0 && !contextFilter && (
          <Disclosure
            open={showPlanned}
            onToggle={() => setShowPlanned((v) => !v)}
            label={planned.length === 1 ? '1 Aufgabe für später geplant' : `${planned.length} Aufgaben für später geplant`}
          >
            <div className="rack">
              {planned.map((task) => (
                <button key={task.id} type="button" onClick={() => onSelectTask(task)} className="strip flex w-full items-stretch text-left hover:bg-elevated">
                  <span className="flex w-[5.75rem] shrink-0 items-center text-sm tabular-nums text-secondary">
                    {formatDate(task.startDate, { relative: true, weekday: true })}
                  </span>
                  <span className="flex min-h-[48px] min-w-0 flex-1 items-center break-words py-2 pl-3 text-base leading-snug text-primary">
                    {task.title}
                  </span>
                </button>
              ))}
            </div>
          </Disclosure>
        )}

        {doneTasks.length > 0 && (
          <Disclosure open={showDone} onToggle={() => setShowDone((v) => !v)} label="Erledigte">
            <div className="rack">
              {doneTasks.map((task) => (
                <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} onSelect={onSelectTask} />
              ))}
            </div>
          </Disclosure>
        )}
      </div>

      {/* Freiwillig, darum ganz unten und bei jeder Liste an derselben Stelle. „Woche planen“ steht unter „Nächste Tage“. */}
      <button type="button" onClick={onOpenReview} className="btn btn-secondary mt-auto w-full">
        Listen aufräumen
      </button>
    </div>
  );
}
