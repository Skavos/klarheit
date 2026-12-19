import React, { useState, useMemo } from 'react';
import TaskRow from './TaskRow';
import { toISODate, isDeferred, isStaleTask, taskAgeDays, formatShortDate } from '../utils/dates';
import { CONTEXT_TAGS, findProjectSteps } from '../utils/caldav';

const TABS = [
  { id: 'next', label: 'Nächste' },
  { id: 'projects', label: 'Projekte' },
  { id: 'planned', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'someday', label: 'Irgendwann' }
];

export default function ListsView({
  tasks,
  onToggleDone,
  onToggleFocus,
  onSelectTask,
  onUpdateTask,
  onDeferTask,
  onDeleteTask,
  onSpawnNextAction
}) {
  const [tab, setTab] = useState('next');
  const [contextFilter, setContextFilter] = useState('');
  const [showDone, setShowDone] = useState(false);
  const today = toISODate();

  const matchesTab = (t, tabId) => {
    if (t.status === 'done') return false;
    if (tabId === 'planned') return isDeferred(t, today);
    if (tabId === 'next') return t.status === 'next' && !isDeferred(t, today);
    return t.status === tabId && !isDeferred(t, today);
  };

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => matchesTab(t, tab))
      .filter((t) => (!contextFilter ? true : (t.contexts || []).includes(contextFilter)))
      .sort((a, b) => {
        if (tab === 'planned') return (a.startDate || '').localeCompare(b.startDate || '');
        if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [tasks, tab, contextFilter, today]);

  const projectMap = useMemo(
    () =>
      Object.fromEntries(
        tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])
      ),
    [tasks]
  );

  const doneTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'done')
        .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
        .slice(0, 20),
    [tasks]
  );

  const countFor = (tabId) => tasks.filter((t) => matchesTab(t, tabId)).length;

  return (
    <div className="space-y-5">
      {/* Flache Text-Tabs (1:1 zu deinen Nextcloud-GTD-Listen) */}
      <div className="flex items-center gap-5 border-b border-paper-border dark:border-obsidian-border overflow-x-auto">
        {TABS.map((t) => {
          const active = tab === t.id;
          const cnt = countFor(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2.5 text-sm whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-ink text-ink dark:border-chalk dark:text-chalk font-medium'
                  : 'border-transparent text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
              }`}
            >
              {t.label}
              {cnt > 0 && (
                <span className="ml-1.5 text-xs tabular-nums text-ink-muted dark:text-chalk-muted">
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Energie- & Kontext-Filter (z. B. nach dem BJJ-Training nur "Wenig Energie" oder "15 Min") */}
      {tab !== 'projects' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setContextFilter('')}
            className={`px-2.5 py-1 text-xs rounded whitespace-nowrap transition-colors ${
              !contextFilter
                ? 'bg-paper-subtle dark:bg-obsidian-subtle text-ink dark:text-chalk font-medium'
                : 'text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk'
            }`}
          >
            Alle
          </button>
          {CONTEXT_TAGS.map((ctx) => (
            <button
              key={ctx.id}
              type="button"
              onClick={() => setContextFilter(contextFilter === ctx.id ? '' : ctx.id)}
              className={`px-2.5 py-1 text-xs rounded whitespace-nowrap transition-colors ${
                contextFilter === ctx.id
                  ? 'bg-paper-subtle dark:bg-obsidian-subtle text-ink dark:text-chalk font-medium'
                  : 'text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk'
              }`}
            >
              {ctx.label}
            </button>
          ))}
        </div>
      )}

      {/* Liste */}
      <div>
        {filteredTasks.length === 0 ? (
          <p className="py-10 text-sm text-center text-ink-muted dark:text-chalk-muted">
            {contextFilter
              ? 'Keine Aufgaben mit diesem Energie-/Kontext-Filter.'
              : tab === 'planned'
                ? 'Keine zukünftigen Startdaten hinterlegt.'
                : tab === 'projects'
                  ? 'Keine offenen Projekte in der Liste.'
                  : 'Keine Einträge in dieser Liste.'}
          </p>
        ) : (
          <div className="border-t border-paper-border dark:border-obsidian-border">
            {filteredTasks.map((task) => {
              const stale = isStaleTask(task, today);
              let projectStatus = null;
              if (tab === 'projects') {
                const info = findProjectSteps(task, tasks, today);
                if (info.activeNext.length > 0) {
                  const first = info.activeNext[0].task.title;
                  const extra =
                    info.activeNext.length > 1
                      ? ` (+${info.activeNext.length - 1})`
                      : '';
                  projectStatus = {
                    hasAnyStep: true,
                    summary: `↳ ${first}${extra}`
                  };
                } else if (info.plannedOrWaiting.length > 0) {
                  const first = info.plannedOrWaiting[0].task;
                  const extra =
                    info.plannedOrWaiting.length > 1
                      ? ` (+${info.plannedOrWaiting.length - 1})`
                      : '';
                  const when = first.startDate ? ` · Ab ${formatShortDate(first.startDate)}` : '';
                  projectStatus = {
                    hasAnyStep: true,
                    summary: `↳ Geplant: ${first.title}${when}${extra}`
                  };
                } else {
                  projectStatus = {
                    hasAnyStep: false,
                    summary: 'Kein nächster Schritt'
                  };
                }
              }

              return (
                <TaskRow
                  key={task.id}
                  task={task}
                  projectName={task.projectId ? projectMap[task.projectId] : ''}
                  projectStatus={projectStatus}
                  onToggleDone={onToggleDone}
                  onToggleFocus={tab === 'planned' || tab === 'projects' ? undefined : onToggleFocus}
                  onSelect={onSelectTask}
                  onDeferTask={onDeferTask}
                  onUpdateTask={onUpdateTask}
                  onDeleteTask={onDeleteTask}
                  onSpawnNextAction={tab === 'projects' ? onSpawnNextAction : undefined}
                  showStartDate={tab === 'planned'}
                  staleAction={
                    stale
                      ? {
                          days: taskAgeDays(task, today),
                          onPark: () =>
                            onUpdateTask(task.id, { status: 'someday', isFocus: false })
                        }
                      : null
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Erledigt (Progressive Disclosure) */}
      {doneTasks.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            className="text-xs text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
          >
            {showDone
              ? 'Erledigte ausblenden'
              : `Erledigte anzeigen (${doneTasks.length})`}
          </button>
          {showDone && (
            <div className="mt-2 border-t border-paper-border dark:border-obsidian-border">
              {doneTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggleDone={onToggleDone}
                  onSelect={onSelectTask}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
