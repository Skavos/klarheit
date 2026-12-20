import React, { useState, useMemo } from 'react';
import { Plus, Repeat, Check } from 'lucide-react';
import TaskRow from './TaskRow';
import {
  toISODate,
  isDeferred,
  isStaleTask,
  taskAgeDays,
  formatShortDate,
  formatCompactDate
} from '../utils/dates';
import { CONTEXT_TAGS, TIME_SLOTS, findProjectSteps } from '../utils/caldav';

const TABS = [
  { id: 'next', label: 'Nächste' },
  { id: 'projects', label: 'Projekte' },
  { id: 'planned', label: 'Geplant' },
  { id: 'waiting', label: 'Warten' },
  { id: 'someday', label: 'Später' }
];

const CONTEXT_LABEL_MAP = Object.fromEntries(CONTEXT_TAGS.map((c) => [c.id, c.label]));
const TIME_SLOT_LABEL_MAP = Object.fromEntries(TIME_SLOTS.map((s) => [s.id, s.label]));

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

  // Einheitliche Filterlogik (100 % deckungsgleich mit Wochencheck Schritt 3 & 4!)
  const matchesTab = (t, tabId) => {
    if (t.status === 'done') return false;
    if (tabId === 'next') return t.status === 'next' && !isDeferred(t, today);
    if (tabId === 'planned') return t.status === 'next' && isDeferred(t, today);
    if (tabId === 'projects') return t.status === 'projects';
    if (tabId === 'waiting') return t.status === 'waiting';
    if (tabId === 'someday') return t.status === 'someday';
    return false;
  };

  const showModeFilters = tab === 'next' || tab === 'planned';

  const handleSelectTab = (nextTab) => {
    setTab(nextTab);
    if (nextTab !== 'next' && nextTab !== 'planned') {
      setContextFilter('');
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => matchesTab(t, tab))
      .filter((t) =>
        !showModeFilters || !contextFilter
          ? true
          : (t.contexts || []).includes(contextFilter)
      )
      .sort((a, b) => {
        if (tab === 'planned') return (a.startDate || '').localeCompare(b.startDate || '');
        if (tab === 'waiting') return taskAgeDays(b, today) - taskAgeDays(a, today);
        if (a.isFocus !== b.isFocus) return a.isFocus ? -1 : 1;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [tasks, tab, showModeFilters, contextFilter, today]);

  // Gruppierung nach Startdatum unter „Geplant“ (1 gemeinsame Karte pro Tag)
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
      {/* Kompakte 5-Tab-Leiste: alle 5 Tabs inkl. Zähler passen ohne Abschneiden auf Mobile */}
      <div className="flex items-center justify-between sm:justify-start sm:gap-4 border-b border-subtle">
        {TABS.map((t) => {
          const active = tab === t.id;
          const cnt = countFor(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTab(t.id)}
              className={`min-h-[44px] px-1 sm:px-2 text-[13px] sm:text-sm whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-focus text-primary font-medium'
                  : 'border-transparent text-secondary hover:text-primary'
              }`}
            >
              {t.label}
              {cnt > 0 && (
                <span className="ml-1 text-[11px] sm:text-xs tabular-nums text-muted">
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Modus-Filter nur in „Nächste“ & „Geplant“ (ausgeblendet in Projekte, Warten, Später) */}
      {showModeFilters && (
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

      {/* Inhalt je Tab */}
      <div>
        {filteredTasks.length === 0 ? (
          <p className="py-12 font-serif text-base text-center text-secondary">
            {contextFilter
              ? 'Keine Aufgaben mit diesem Modus.'
              : tab === 'planned'
                ? 'Keine zukünftigen Startdaten hinterlegt.'
                : tab === 'projects'
                  ? 'Keine offenen Projekte.'
                  : tab === 'waiting'
                    ? 'Keine offenen „Warten“-Einträge.'
                    : tab === 'someday'
                      ? 'Keine geparkten Ideen.'
                      : 'Keine Einträge in dieser Liste.'}
          </p>
        ) : tab === 'projects' ? (
          /* Projekte: 1 gemeinsamer Container, 2 Zeilen, 6px Statuspunkt, 1 Zieldatum rechts */
          <div className="rounded-xl bg-surface border border-subtle divide-y divide-subtle overflow-hidden">
            {filteredTasks.map((project) => {
              const info = findProjectSteps(project, tasks, today);
              const needsStep = !info.hasAnyStep;
              const firstEntry =
                info.activeNext[0]?.task || info.plannedOrWaiting[0]?.task || null;
              const totalSteps =
                info.activeNext.length + info.plannedOrWaiting.length;

              return (
                <div
                  key={project.id}
                  className="px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-elevated/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTask(project)}
                    className="min-w-0 flex-1 text-left space-y-1"
                  >
                    {/* Zeile 1: Statuspunkt + Titel links | Projektdatum rechts */}
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            needsStep ? 'bg-warning' : 'bg-muted'
                          }`}
                        />
                        <span className="text-[15px] text-primary leading-snug truncate">
                          {project.title}
                        </span>
                      </div>
                      {project.dueDate && (
                        <span className="text-xs tabular-nums text-muted shrink-0">
                          {formatCompactDate(project.dueDate)}
                        </span>
                      )}
                    </div>

                    {/* Zeile 2: Ruhig nur der nächste Schritt ohne zweites Datums-Badge */}
                    <div className="pl-4 text-xs truncate">
                      {needsStep ? (
                        <span className="text-warning">Kein nächster Schritt</span>
                      ) : (
                        <span className="text-secondary">
                          ↳ {firstEntry?.title}
                          {totalSteps > 1 && (
                            <span className="ml-1.5 tabular-nums text-muted">
                              +{totalSteps - 1}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </button>

                  {needsStep && onSpawnNextAction && (
                    <button
                      type="button"
                      onClick={() => onSpawnNextAction(project)}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-xs font-medium text-focus bg-focus-soft rounded-lg hover:opacity-90 transition-opacity shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
                      Schritt
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : tab === 'planned' ? (
          /* Geplant: Alle Aufgaben desselben Tages in EINER Karte + konsistente Checkboxen & Modus-Tags */
          <div className="space-y-4">
            {groupedPlanned.map(([dateIso, groupTasks]) => (
              <div key={dateIso} className="space-y-1.5">
                <p className="text-[13px] font-medium text-secondary">
                  {dateIso === 'Ohne Datum' ? dateIso : formatShortDate(dateIso)}
                </p>
                <div className="rounded-xl bg-surface border border-subtle divide-y divide-subtle overflow-hidden">
                  {groupTasks.map((task) => {
                    const subMeta = [];
                    if (task.projectId && projectMap[task.projectId]) {
                      subMeta.push(projectMap[task.projectId]);
                    }
                    if (task.contexts?.length > 0) {
                      subMeta.push(
                        task.contexts.map((c) => CONTEXT_LABEL_MAP[c] || c).join(' · ')
                      );
                    }
                    if (task.timeSlot && TIME_SLOT_LABEL_MAP[task.timeSlot]) {
                      subMeta.push(TIME_SLOT_LABEL_MAP[task.timeSlot]);
                    }
                    return (
                      <div
                        key={task.id}
                        className="flex items-start gap-1.5 px-2 py-1.5 hover:bg-elevated/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleDone(task)}
                          aria-label="Abhaken"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg group"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-muted group-hover:border-primary transition-colors">
                            {task.status === 'done' && (
                              <Check className="h-3 w-3" strokeWidth={2.5} />
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="flex-1 min-w-0 py-2.5 pr-2 text-left"
                        >
                          <p className="text-[15px] text-primary leading-snug">
                            {task.title}
                            {task.hasRecurrence && (
                              <Repeat
                                className="inline-block h-3.5 w-3.5 ml-1.5 -mt-0.5 text-muted"
                                strokeWidth={1.6}
                                title="Wiederkehrende Aufgabe"
                              />
                            )}
                          </p>
                          {subMeta.length > 0 && (
                            <p className="text-xs text-secondary mt-0.5">
                              {subMeta.join(' · ')}
                            </p>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'someday' ? (
          /* Später (Parkplatz): keine Checkbox links, kein Fokus-Stern rechts */
          <div className="rounded-xl bg-surface border border-subtle divide-y divide-subtle overflow-hidden">
            {filteredTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => onSelectTask(task)}
                className="w-full min-h-[48px] px-3.5 py-3 text-left hover:bg-elevated/40 transition-colors"
              >
                <p className="text-[15px] text-primary leading-snug">{task.title}</p>
                {task.details && (
                  <p className="text-xs text-secondary truncate mt-0.5">{task.details}</p>
                )}
              </button>
            ))}
          </div>
        ) : (
          /* Nächste & Warten */
          <div className="space-y-2">
            {filteredTasks.map((task) => {
              const stale = isStaleTask(task, today);
              return (
                <TaskRow
                  key={task.id}
                  task={task}
                  variant={tab === 'waiting' ? 'waiting' : 'task'}
                  projectName={task.projectId ? projectMap[task.projectId] : ''}
                  onToggleDone={onToggleDone}
                  onToggleFocus={tab === 'waiting' ? undefined : onToggleFocus}
                  onSelect={onSelectTask}
                  onDeferTask={onDeferTask}
                  onUpdateTask={onUpdateTask}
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
            className="min-h-[36px] text-xs tabular-nums text-muted hover:text-secondary transition-colors"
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
