import React, { useState, useMemo } from 'react';
import TaskRow from './TaskRow';
import { toISODate, isDeferred, isStaleTask, taskAgeDays } from '../utils/dates';

const TABS = [
  { id: 'next', label: 'Nächste' },
  { id: 'planned', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'someday', label: 'Irgendwann' }
];

export default function ListsView({
  tasks,
  buckets,
  onToggleDone,
  onToggleFocus,
  onSelectTask,
  onUpdateTask,
  onDeferTomorrow
}) {
  const [tab, setTab] = useState('next');
  const [bucketFilter, setBucketFilter] = useState('');
  const [showDone, setShowDone] = useState(false);
  const today = toISODate();

  const bucketMap = useMemo(
    () => Object.fromEntries(buckets.map((b) => [b.id, b.name])),
    [buckets]
  );

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => (!bucketFilter ? true : t.bucketId === bucketFilter))
      .filter((t) => {
        if (t.status === 'done') return false;
        if (tab === 'planned') return isDeferred(t, today);
        if (tab === 'next') return t.status === 'next' && !isDeferred(t, today);
        return t.status === tab && !isDeferred(t, today);
      })
      .sort((a, b) => {
        if (tab === 'planned') return (a.startDate || '').localeCompare(b.startDate || '');
        if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [tasks, tab, bucketFilter, today]);

  const doneTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'done')
        .filter((t) => (!bucketFilter ? true : t.bucketId === bucketFilter))
        .slice(0, 20),
    [tasks, bucketFilter]
  );

  const countFor = (tabId) =>
    tasks.filter((t) => {
      if (t.status === 'done') return false;
      if (tabId === 'planned') return isDeferred(t, today);
      if (tabId === 'next') return t.status === 'next' && !isDeferred(t, today);
      return t.status === tabId && !isDeferred(t, today);
    }).length;

  return (
    <div className="space-y-5">
      {/* Flache Text-Tabs */}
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

      {/* Optionaler PARA-Filter */}
      {buckets.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setBucketFilter('')}
            className={`px-2.5 py-1 text-xs rounded whitespace-nowrap transition-colors ${
              !bucketFilter
                ? 'bg-paper-subtle dark:bg-obsidian-subtle text-ink dark:text-chalk font-medium'
                : 'text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk'
            }`}
          >
            Alle
          </button>
          {buckets
            .filter((b) => b.kind !== 'archive')
            .map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucketFilter(bucketFilter === b.id ? '' : b.id)}
                className={`px-2.5 py-1 text-xs rounded whitespace-nowrap transition-colors ${
                  bucketFilter === b.id
                    ? 'bg-paper-subtle dark:bg-obsidian-subtle text-ink dark:text-chalk font-medium'
                    : 'text-ink-secondary dark:text-chalk-secondary hover:text-ink dark:hover:text-chalk'
                }`}
              >
                {b.name}
              </button>
            ))}
        </div>
      )}

      {/* Liste */}
      <div>
        {filteredTasks.length === 0 ? (
          <p className="py-10 text-sm text-center text-ink-muted dark:text-chalk-muted">
            {tab === 'planned'
              ? 'Keine zukünftigen Startdaten hinterlegt.'
              : 'Keine Einträge in dieser Liste.'}
          </p>
        ) : (
          <div className="border-t border-paper-border dark:border-obsidian-border">
            {filteredTasks.map((task) => {
              const stale = isStaleTask(task, today);
              return (
                <TaskRow
                  key={task.id}
                  task={task}
                  bucketName={bucketMap[task.bucketId]}
                  onToggleDone={onToggleDone}
                  onToggleFocus={tab === 'planned' ? undefined : onToggleFocus}
                  onSelect={onSelectTask}
                  onDeferTomorrow={onDeferTomorrow}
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
                  bucketName={bucketMap[task.bucketId]}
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
