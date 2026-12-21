import React, { useState, useMemo } from 'react';
import { Plus, ChevronDown, ChevronRight } from 'lucide-react';
import TaskRow from './TaskRow';
import LinkText from './ui/LinkText';
import Chip, { ChipRow } from './ui/Chip';
import { toISODate, isDeferred, taskAgeDays, formatDate } from '../utils/dates';
import { CONTEXT_TAGS, findProjectSteps } from '../utils/caldav';

export const LIST_TABS = [
  { id: 'next', label: 'Nächste' },
  { id: 'projects', label: 'Projekte' },
  { id: 'planned', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'someday', label: 'Später' }
];

const EMPTY_TEXT = {
  next: 'Keine Einträge in „Nächste“.',
  planned: 'Keine zukünftigen Startdaten hinterlegt.',
  projects: 'Noch keine Projekte. Mit + legst du eins an.',
  waiting: 'Keine offenen „Warten“-Einträge.',
  someday: 'Keine geparkten Ideen.'
};

// Erledigte je Tab über die Herkunftsliste (originList)
const DONE_ORIGIN = { next: 'next', planned: 'next', projects: 'projects', waiting: 'waiting', someday: 'someday' };

export function matchesTab(t, tabId, today) {
  if (t.status === 'done') return false;
  if (tabId === 'next') return t.status === 'next' && !isDeferred(t, today);
  if (tabId === 'planned') return t.status === 'next' && isDeferred(t, today);
  if (tabId === 'projects') return t.status === 'projects';
  if (tabId === 'waiting') return t.status === 'waiting';
  if (tabId === 'someday') return t.status === 'someday';
  return false;
}

export default function ListsView({
  tasks,
  tab,
  onTabChange,
  onToggleDone,
  onToggleFocus,
  onSelectTask,
  onUpdateTask,
  onDeferTask,
  onSpawnNextAction
}) {
  const [contextFilter, setContextFilter] = useState('');
  const [showDone, setShowDone] = useState(false);
  const today = toISODate();
  const isModeTab = tab === 'next' || tab === 'planned';

  // Modus-Filter nur, wenn es in diesem Tab wirklich etwas zu filtern gibt (≥ 2 Modi im Einsatz)
  const usedContexts = useMemo(
    () =>
      isModeTab
        ? CONTEXT_TAGS.filter(
            (c) => c.id === contextFilter || tasks.some((t) => matchesTab(t, tab, today) && (t.contexts || []).includes(c.id))
          )
        : [],
    [isModeTab, tasks, tab, today, contextFilter]
  );
  const showModeFilters = isModeTab && (usedContexts.length >= 2 || Boolean(contextFilter));

  const handleSelectTab = (nextTab) => {
    onTabChange(nextTab);
    setShowDone(false);
    if (nextTab !== 'next' && nextTab !== 'planned') setContextFilter('');
  };

  const filteredTasks = useMemo(
    () =>
      tasks
        .filter((t) => matchesTab(t, tab, today))
        .filter((t) => !isModeTab || !contextFilter || (t.contexts || []).includes(contextFilter))
        .sort((a, b) => {
          if (tab === 'planned') return (a.startDate || '').localeCompare(b.startDate || '');
          if (tab === 'waiting') return taskAgeDays(b, today) - taskAgeDays(a, today);
          if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
        }),
    [tasks, tab, isModeTab, contextFilter, today]
  );

  const groupedPlanned = useMemo(() => {
    if (tab !== 'planned') return [];
    const map = new Map();
    for (const t of filteredTasks) {
      if (!map.has(t.startDate)) map.set(t.startDate, []);
      map.get(t.startDate).push(t);
    }
    return [...map.entries()];
  }, [tab, filteredTasks]);

  const projectMap = useMemo(
    () => Object.fromEntries(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])),
    [tasks]
  );

  const doneTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'done' && (t.originList || 'next') === DONE_ORIGIN[tab])
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
        .slice(0, 20),
    [tasks, tab]
  );

  const countFor = (tabId) => tasks.filter((t) => matchesTab(t, tabId, today)).length;

  const rowProps = (task) => ({
    task,
    flat: true,
    projectName: task.projectId ? projectMap[task.projectId] : '',
    onToggleDone,
    onSelect: onSelectTask,
    onDeferTask,
    onUpdateTask
  });

  const renderContent = () => {
    if (filteredTasks.length === 0) {
      return (
        <p className="py-12 text-center font-serif text-base text-secondary">
          {contextFilter ? 'Keine Aufgaben mit diesem Modus.' : EMPTY_TEXT[tab]}
        </p>
      );
    }

    if (tab === 'projects') {
      return (
        <div className="card divide-y divide-subtle overflow-hidden">
          {filteredTasks.map((project) => {
            const info = findProjectSteps(project, tasks, today);
            const needsStep = !info.hasAnyStep;
            const first = info.activeNext[0]?.task || info.plannedOrWaiting[0]?.task || null;
            const total = info.activeNext.length + info.plannedOrWaiting.length;
            return (
              <div key={project.id} className="relative flex items-center gap-2 py-1 pl-3.5 pr-1.5">
                <button
                  type="button"
                  onClick={() => onSelectTask(project)}
                  aria-label={`Projekt „${project.title}“ öffnen`}
                  className="absolute inset-0 hover:bg-elevated/50"
                />
                <div className="pointer-events-none min-w-0 flex-1 py-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${needsStep ? 'bg-warning' : 'bg-strong'}`}
                      />
                      <span className="break-words text-[15px] leading-snug text-primary">{project.title}</span>
                    </span>
                    {project.dueDate && (
                      <span className="shrink-0 text-xs tabular-nums text-secondary">
                        {formatDate(project.dueDate)}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate pl-[18px] text-xs">
                    {needsStep ? (
                      <span className="text-warning">Kein nächster Schritt</span>
                    ) : (
                      <span className="text-secondary">
                        ↳ {first?.title}
                        {total > 1 && <span className="ml-1.5 tabular-nums">+{total - 1}</span>}
                      </span>
                    )}
                  </p>
                </div>
                {needsStep && onSpawnNextAction ? (
                  <button
                    type="button"
                    onClick={() => onSpawnNextAction(project)}
                    className="btn btn-sm relative z-10 bg-focus-soft text-accent"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                    Schritt
                  </button>
                ) : (
                  <ChevronRight className="pointer-events-none h-4 w-4 shrink-0 text-muted" strokeWidth={1.7} />
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (tab === 'planned') {
      return (
        <div className="space-y-4">
          {groupedPlanned.map(([dateIso, group]) => (
            <section key={dateIso} className="space-y-1.5">
              <h3 className="section-title tabular-nums">{formatDate(dateIso, { weekday: true, relative: true })}</h3>
              <div className="card divide-y divide-subtle overflow-hidden">
                {group.map((task) => (
                  <TaskRow key={task.id} {...rowProps(task)} onToggleFocus={onToggleFocus} />
                ))}
              </div>
            </section>
          ))}
        </div>
      );
    }

    if (tab === 'someday') {
      return (
        <div className="card divide-y divide-subtle overflow-hidden">
          {filteredTasks.map((task) => (
            <div key={task.id} className="relative min-h-[48px] px-3.5 py-3">
              <button
                type="button"
                onClick={() => onSelectTask(task)}
                aria-label={`${task.title} bearbeiten`}
                className="absolute inset-0 hover:bg-elevated/50"
              />
              <div className="pointer-events-none relative">
                <p className="break-words text-[15px] leading-snug text-primary">
                  <LinkText text={task.title} />
                </p>
                {task.details && (
                  <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed text-secondary">
                    <LinkText text={task.details} />
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // Nächste & Warten
    return (
      <div className="card divide-y divide-subtle overflow-hidden">
        {filteredTasks.map((task) => (
          <TaskRow
            key={task.id}
            {...rowProps(task)}
            variant={tab === 'waiting' ? 'waiting' : 'task'}
            onToggleFocus={tab === 'waiting' ? undefined : onToggleFocus}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs: horizontal scrollbar, Fade rechts, ≥ 44 px */}
      <div className="-mx-5 border-b border-subtle sm:mx-0">
        <div role="tablist" aria-label="Listen" className="no-scrollbar scroll-fade-right flex overflow-x-auto px-5 sm:px-0">
          {LIST_TABS.map((t) => {
            const active = tab === t.id;
            const cnt = countFor(t.id);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(t.id)}
                className={`-mb-px min-h-[44px] shrink-0 whitespace-nowrap border-b-2 px-3 text-sm transition-colors first:pl-0 last:mr-6 ${
                  active ? 'border-focus font-medium text-primary' : 'border-transparent text-secondary hover:text-primary'
                }`}
              >
                {t.label}
                {cnt > 0 && <span className="ml-1.5 text-xs tabular-nums text-secondary">{cnt}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {showModeFilters && (
        <ChipRow>
          <Chip active={!contextFilter} onClick={() => setContextFilter('')}>
            Alle
          </Chip>
          {usedContexts.map((ctx) => (
            <Chip
              key={ctx.id}
              active={contextFilter === ctx.id}
              onClick={() => setContextFilter(contextFilter === ctx.id ? '' : ctx.id)}
            >
              {ctx.label}
            </Chip>
          ))}
        </ChipRow>
      )}

      {renderContent()}

      {doneTasks.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            className="btn btn-sm btn-ghost -ml-3"
          >
            {showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen (${doneTasks.length})`}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showDone ? 'rotate-180' : ''}`} strokeWidth={1.8} />
          </button>
          {showDone && (
            <div className="card mt-2 divide-y divide-subtle overflow-hidden">
              {doneTasks.map((task) => (
                <TaskRow key={task.id} task={task} flat onToggleDone={onToggleDone} onSelect={onSelectTask} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
