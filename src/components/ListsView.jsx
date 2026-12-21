import React, { useState, useMemo } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { MetaRow, MetaItem } from './ui/Meta';
import TaskRow from './TaskRow';
import LinkText from './ui/LinkText';
import Chip, { ChipRow } from './ui/Chip';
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
  onOpenReview,
  onPlanWeek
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
                  className="flex min-h-[60px] min-w-0 flex-1 flex-col justify-center px-3.5 py-2.5 text-left hover:bg-elevated"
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
                    className="strip-cell shrink-0 px-3.5 text-sm font-semibold text-accent hover:bg-elevated"
                  >
                    + Schritt
                  </button>
                ) : (
                  <span className="pointer-events-none flex w-10 shrink-0 items-center justify-center">
                    <ChevronRight className="h-4 w-4 text-muted" strokeWidth={2} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (tab === 'someday') {
      return (
        <div className="rack">
          {filteredTasks.map((task) => (
            <div key={task.id} className="strip min-h-[48px] px-3.5 py-3">
              <button
                type="button"
                onClick={() => onSelectTask(task)}
                aria-label={`${task.title} bearbeiten`}
                className="absolute inset-0 hover:bg-elevated"
              />
              <div className="pointer-events-none relative">
                <p className="break-words text-base leading-snug text-primary">
                  <LinkText text={task.title} />
                </p>
                {task.details && (
                  <p className="mt-0.5 line-clamp-2 break-words text-sm leading-snug text-secondary">
                    <LinkText text={task.details} />
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="rack">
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
      <div role="tablist" aria-label="Listen" className="flex flex-wrap gap-[3px] rounded-[4px] bg-elevated p-[3px]">
        {LIST_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => handleSelectTab(t.id)}
            className={`min-h-[48px] grow basis-[22%] rounded-[2px] px-1 text-[0.9375rem] ${
              tab === t.id ? 'bg-surface font-semibold text-primary' : 'text-secondary hover:text-primary'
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

      {planned.length > 0 && !contextFilter && (
        <div>
          <button type="button" onClick={() => setShowPlanned((v) => !v)} aria-expanded={showPlanned} className="btn btn-sm btn-ghost -ml-3">
            {planned.length === 1 ? '1 Aufgabe kommt später dran' : `${planned.length} Aufgaben kommen später dran`}
            <ChevronDown className={`h-4 w-4 transition-transform ${showPlanned ? 'rotate-180' : ''}`} strokeWidth={2} />
          </button>
          {showPlanned && (
            <div className="rack mt-2">
              {planned.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="strip flex w-full items-stretch text-left hover:bg-elevated"
                >
                  <span className="flex w-[5.75rem] shrink-0 items-center pl-3.5 text-sm tabular-nums text-secondary">
                    {formatDate(task.startDate, { relative: true, weekday: true })}
                  </span>
                  <span className="strip-cell flex min-h-[48px] min-w-0 flex-1 items-center break-words px-3 py-2 text-base leading-snug text-primary">
                    {task.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {doneTasks.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            aria-expanded={showDone}
            className="btn btn-sm btn-ghost -ml-3"
          >
            {showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen`}
            <ChevronDown className={`h-4 w-4 transition-transform ${showDone ? 'rotate-180' : ''}`} strokeWidth={2} />
          </button>
          {showDone && (
            <div className="rack mt-2">
              {doneTasks.map((task) => (
                <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} onSelect={onSelectTask} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Beides freiwillig; „Heute“ erinnert nur ans Planen, und nur zu Wochenbeginn */}
      {onOpenReview && (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onPlanWeek} className="btn btn-secondary flex-1">
            Woche planen
          </button>
          <button type="button" onClick={onOpenReview} className="btn btn-secondary flex-1">
            Aufräumen
          </button>
        </div>
      )}
    </div>
  );
}
