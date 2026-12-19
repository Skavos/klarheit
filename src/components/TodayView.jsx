import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Download, SlidersHorizontal } from 'lucide-react';
import TaskRow from './TaskRow';
import { toISODate, addDays, formatShortDate, isDeferred } from '../utils/dates';
import { downloadEventICS } from '../utils/ics';

const CATEGORIES = ['Privat', 'Arbeit', 'Studium'];

export default function TodayView({
  tasks,
  events,
  buckets,
  hiddenCategories,
  onToggleCategory,
  onToggleDone,
  onToggleFocus,
  onSelectTask,
  onDeferTomorrow,
  onOpenEventModal,
  onDeleteEvent
}) {
  const [range, setRange] = useState('today'); // today | tomorrow | week
  const [showFilters, setShowFilters] = useState(false);
  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);

  const bucketMap = useMemo(
    () => Object.fromEntries(buckets.map((b) => [b.id, b.name])),
    [buckets]
  );

  const visibleEvents = useMemo(() => {
    return events
      .filter((e) => !hiddenCategories.includes(e.category))
      .filter((e) => {
        if (range === 'today') return e.date === today;
        if (range === 'tomorrow') return e.date === tomorrow;
        return e.date >= today && e.date <= weekEnd;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        if (a.allDay && !b.allDay) return -1;
        if (!a.allDay && b.allDay) return 1;
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
  }, [events, hiddenCategories, range, today, tomorrow, weekEnd]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'done' && !isDeferred(t, today)),
    [tasks, today]
  );

  const focusTasks = useMemo(
    () => activeTasks.filter((t) => t.isFocus),
    [activeTasks]
  );

  const dueTasks = useMemo(
    () =>
      activeTasks
        .filter((t) => !t.isFocus && t.dueDate && t.dueDate <= today)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [activeTasks, today]
  );

  const doneTodayCount = useMemo(
    () => tasks.filter((t) => t.status === 'done' && t.updatedAt === today).length,
    [tasks, today]
  );

  return (
    <div className="space-y-8">
      {/* Kalender-Block (CRAP Proximity: Termine stehen ruhig direkt ueber dem Fokus) */}
      <section>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
              Kalender
            </h2>
            <div className="inline-flex items-center gap-1 text-xs">
              {[
                ['today', 'Heute'],
                ['tomorrow', 'Morgen'],
                ['week', '7 Tage']
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRange(key)}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    range === key
                      ? 'bg-ink text-paper dark:bg-chalk dark:text-obsidian font-medium'
                      : 'text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-label="Kalender filtern"
              className={`p-1.5 rounded transition-colors ${
                showFilters || hiddenCategories.length > 0
                  ? 'text-accent dark:text-accent-dark'
                  : 'text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={onOpenEventModal}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-ink dark:text-chalk border border-paper-border dark:border-obsidian-border rounded hover:bg-paper-subtle dark:hover:bg-obsidian-subtle transition-colors"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
              Termin
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5 pb-2 border-b border-paper-border dark:border-obsidian-border">
            <span className="text-[11px] text-ink-muted dark:text-chalk-muted mr-1">
              Sichtbar:
            </span>
            {CATEGORIES.map((cat) => {
              const hidden = hiddenCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onToggleCategory(cat)}
                  className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                    hidden
                      ? 'border-paper-border dark:border-obsidian-border text-ink-muted dark:text-chalk-muted line-through'
                      : 'border-ink/30 dark:border-chalk/30 text-ink dark:text-chalk'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {visibleEvents.length === 0 ? (
          <div className="py-3 text-sm text-ink-muted dark:text-chalk-muted border-t border-paper-border dark:border-obsidian-border">
            Keine Termine in diesem Zeitraum.
          </div>
        ) : (
          <div className="border-t border-paper-border dark:border-obsidian-border divide-y divide-paper-border dark:divide-obsidian-border">
            {visibleEvents.map((ev) => (
              <div
                key={ev.id}
                className="group flex items-baseline justify-between gap-3 py-2.5 text-sm"
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span className="w-20 shrink-0 text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary">
                    {range === 'week' && (
                      <span className="block text-[11px] text-ink-muted dark:text-chalk-muted">
                        {formatShortDate(ev.date)}
                      </span>
                    )}
                    {ev.allDay ? 'Ganztägig' : `${ev.startTime}–${ev.endTime}`}
                  </span>
                  <div className="min-w-0">
                    <p className="text-ink dark:text-chalk truncate">{ev.title}</p>
                    {(ev.location || ev.category) && (
                      <p className="text-xs text-ink-muted dark:text-chalk-muted">
                        {[ev.category, ev.location].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => downloadEventICS(ev)}
                    title="Als .ics für Nextcloud/Kalender speichern"
                    className="p-1 text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    title="Termin entfernen"
                    className="p-1 text-ink-muted hover:text-accent dark:text-chalk-muted dark:hover:text-accent-dark"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Fokus (WIP-Limit: max. 3 Aufgaben) */}
      <section>
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent dark:text-accent-dark">
            Heute im Fokus
          </h2>
          <span className="text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary">
            {focusTasks.length} / 3
          </span>
        </div>

        <div className="border-t border-paper-border dark:border-obsidian-border">
          {focusTasks.length === 0 ? (
            <p className="py-5 text-sm text-ink-muted dark:text-chalk-muted">
              Wähle bis zu drei Aufgaben mit dem Stern als Tagesfokus.
            </p>
          ) : (
            focusTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                bucketName={bucketMap[task.bucketId]}
                onToggleDone={onToggleDone}
                onToggleFocus={onToggleFocus}
                onSelect={onSelectTask}
                onDeferTomorrow={onDeferTomorrow}
              />
            ))
          )}
        </div>
      </section>

      {/* Faellig heute / Ueberfaellig */}
      {dueTasks.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
              Fällig
            </h2>
            <span className="text-xs tabular-nums text-ink-muted dark:text-chalk-muted">
              {dueTasks.length}
            </span>
          </div>
          <div className="border-t border-paper-border dark:border-obsidian-border">
            {dueTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                bucketName={bucketMap[task.bucketId]}
                onToggleDone={onToggleDone}
                onToggleFocus={onToggleFocus}
                onSelect={onSelectTask}
                onDeferTomorrow={onDeferTomorrow}
              />
            ))}
          </div>
        </section>
      )}

      {doneTodayCount > 0 && (
        <p className="text-xs text-ink-muted dark:text-chalk-muted tabular-nums pt-2">
          Heute erledigt: {doneTodayCount}
        </p>
      )}
    </div>
  );
}
