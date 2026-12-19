import React, { useState, useMemo } from 'react';
import TaskRow from './TaskRow';
import {
  toISODate,
  isDeferred,
  isStaleTask,
  taskAgeDays,
  formatShortDate
} from '../utils/dates';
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
        if (tab === 'waiting') {
          // Längste Wartezeit oben, damit Altlasten sofort sichtbar sind
          return taskAgeDays(b, today) - taskAgeDays(a, today);
        }
        if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [tasks, tab, contextFilter, today]);

  // Gruppierung nach Startdatum unter „Geplant“ (kein wiederholtes „Ab …“ unter jeder Zeile)
  const groupedPlanned = useMemo(() => {
    if (tab !== 'planned') return [];
    const map = new Map();
    for (const t of filteredTasks) {
      const key = t.startDate || 'Ohne Datum';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    }
    return [...map.entries()];
  }, [tab, filteredTasks]);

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
      {/* Ruhige Segment-Tabs */}
      <div className="flex items-center gap-1 border-b border-subtle overflow-x-auto pb-0.5">
        {TABS.map((t) => {
          const active = tab === t.id;
          const cnt = countFor(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[44px] px-2.5 text-sm whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-focus text-primary font-medium'
                  : 'border-transparent text-secondary hover:text-primary'
              }`}
            >
              {t.label}
              {cnt > 0 && (
                <span className="ml-1.5 text-xs font-mono tabular-nums text-muted">
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Harmonisierte Modus-Chips (Alle | Deep | Leicht | Unterwegs) */}
      {tab !== 'projects' && (
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setContextFilter('')}
            className={`px-3 min-h-[36px] text-xs rounded-lg whitespace-nowrap transition-colors ${
              !contextFilter
                ? 'bg-elevated text-primary font-medium'
                : 'bg-surface text-secondary hover:text-primary'
            }`}
          >
            Alle
          </button>
          {CONTEXT_TAGS.map((ctx) => (
            <button
              key={ctx.id}
              type="button"
              onClick={() => setContextFilter(contextFilter === ctx.id ? '' : ctx.id)}
              className={`px-3 min-h-[36px] text-xs rounded-lg whitespace-nowrap transition-colors ${
                contextFilter === ctx.id
                  ? 'bg-elevated text-primary font-medium'
                  : 'bg-surface text-secondary hover:text-primary'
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
          <p className="py-12 font-serif text-base text-center text-secondary">
            {contextFilter
              ? 'Keine Aufgaben mit diesem Modus.'
              : tab === 'planned'
                ? 'Keine zukünftigen Startdaten hinterlegt.'
                : tab === 'projects'
                  ? 'Keine offenen Projekte.'
                  : 'Keine Einträge in dieser Liste.'}
          </p>
        ) : tab === 'planned' ? (
          <div className="space-y-5">
            {groupedPlanned.map(([dateIso, groupTasks]) => (
              <div key={dateIso} className="space-y-2">
                <p className="text-[13px] font-medium text-secondary">
                  {dateIso === 'Ohne Datum' ? dateIso : formatShortDate(dateIso)}
                </p>
                <div className="space-y-2">
                  {groupTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      variant="planned"
                      projectName={task.projectId ? projectMap[task.projectId] : ''}
                      onSelect={onSelectTask}
                      onUpdateTask={onUpdateTask}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filteredTasks.map((task) => {
              const stale = isStaleTask(task, today);
              const projectStepInfo =
                tab === 'projects' ? findProjectSteps(task, tasks, today) : null;
              const rowVariant =
                tab === 'projects'
                  ? 'project'
                  : tab === 'waiting'
                    ? 'waiting'
                    : 'task';

              return (
                <TaskRow
                  key={task.id}
                  task={task}
                  variant={rowVariant}
                  projectName={task.projectId ? projectMap[task.projectId] : ''}
                  projectStepInfo={projectStepInfo}
                  onToggleDone={onToggleDone}
                  onToggleFocus={tab === 'projects' ? undefined : onToggleFocus}
                  onSelect={onSelectTask}
                  onDeferTask={onDeferTask}
                  onUpdateTask={onUpdateTask}
                  onSpawnNextAction={tab === 'projects' ? onSpawnNextAction : undefined}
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
            className="min-h-[36px] text-xs font-mono tabular-nums text-muted hover:text-secondary transition-colors"
          >
            {showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen (${doneTasks.length})`}
          </button>
          {showDone && (
            <div className="mt-2 space-y-2">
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
