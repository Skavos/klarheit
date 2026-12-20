import React, { useState, useMemo, useCallback } from 'react';
import { Cloud, Check, X, Plus, Compass, ChevronDown, FolderKanban } from 'lucide-react';
import TaskRow from './TaskRow';
import Segmented from './ui/Segmented';
import Chip, { ChipRow } from './ui/Chip';
import { EventList, DayList } from './ui/Calendar';
import {
  toISODate,
  addDays,
  formatDate,
  quickDates,
  isDeferred,
  isStaleFocus,
  isActiveFocusToday,
  calcBookedMinutes,
  formatDurationHours,
  sortEvents,
  buildDays
} from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

const RANGES = [
  { value: 'today', label: 'Heute' },
  { value: 'tomorrow', label: 'Morgen' },
  { value: 'week', label: '7 Tage' }
];

export default function TodayView({
  tasks,
  events,
  nextcloud,
  focusDoneTodayIds = [],
  reviewNudge = null,
  onOpenSyncSettings,
  onOpenFocusPicker,
  onSelectEvent,
  onToggleDone,
  onToggleFocus,
  onConfirmStaleFocus,
  onReleaseStaleFocus,
  onReleaseAllStaleFocus,
  onSelectTask,
  onDeferTask,
  onBulkReschedule,
  onUpdateTask
}) {
  const [range, setRange] = useState('today');
  const [contextFilter, setContextFilter] = useState('');
  const [showDoneToday, setShowDoneToday] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const today = toISODate();
  const tomorrow = addDays(today, 1);

  const showCalendarName = (nextcloud?.calendars || []).length > 1;
  const hiddenCalendars = nextcloud?.hiddenCalendars;

  const filteredEvents = useMemo(
    () => events.filter((e) => !(hiddenCalendars || []).includes(e.calendarHref)),
    [events, hiddenCalendars]
  );

  const dayEvents = useMemo(() => {
    const target = range === 'tomorrow' ? tomorrow : today;
    return filteredEvents.filter((e) => e.date === target).sort(sortEvents);
  }, [filteredEvents, range, today, tomorrow]);

  const weekDays = useMemo(
    () => (range === 'week' ? buildDays(filteredEvents, today, 7) : []),
    [range, filteredEvents, today]
  );

  const bookedMinutesToday = useMemo(
    () => calcBookedMinutes(filteredEvents.filter((e) => e.date === today)),
    [filteredEvents, today]
  );

  const bookedLabel = useMemo(() => {
    if (range === 'week') {
      const total = weekDays.reduce((s, d) => s + d.bookedMinutes, 0);
      return total > 0 ? `${formatDurationHours(total, { approx: true })} belegt` : 'Frei';
    }
    const mins = calcBookedMinutes(dayEvents);
    return mins > 0 ? `${formatDurationHours(mins)} belegt` : 'Frei';
  }, [range, weekDays, dayEvents]);

  const isHeavyCalendarDay = bookedMinutesToday >= 300;

  const matchesContext = useCallback(
    (task) => !contextFilter || (task.contexts || []).includes(contextFilter),
    [contextFilter]
  );

  const staleFocusTasks = useMemo(() => tasks.filter((t) => isStaleFocus(t, today)), [tasks, today]);
  const allFocusToday = useMemo(() => tasks.filter((t) => isActiveFocusToday(t, today)), [tasks, today]);
  const focusTasks = useMemo(() => allFocusToday.filter(matchesContext), [allFocusToday, matchesContext]);

  const doneFocusTodayCount = useMemo(() => {
    const idSet = new Set(focusDoneTodayIds);
    for (const t of tasks) {
      if (t.status === 'done' && t.completedAt === today && t.focusDate === today) idSet.add(t.id);
    }
    return idSet.size;
  }, [tasks, today, focusDoneTodayIds]);

  const tomorrowTasks = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== 'done' && t.status !== 'projects' && (t.startDate === tomorrow || t.dueDate === tomorrow)
        )
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')),
    [tasks, tomorrow]
  );

  const projectMap = useMemo(
    () => Object.fromEntries(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])),
    [tasks]
  );

  const dueProjects = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'projects' && t.dueDate && t.dueDate <= today)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [tasks, today]
  );

  const dueTasks = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== 'done' &&
            t.status !== 'projects' &&
            !isDeferred(t, today) &&
            !t.isFocus &&
            t.dueDate &&
            t.dueDate <= today
        )
        .filter(matchesContext)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [tasks, today, matchesContext]
  );

  const overdueTasks = useMemo(() => dueTasks.filter((t) => t.dueDate < today), [dueTasks, today]);

  const doneTodayTasks = useMemo(
    () => tasks.filter((t) => t.status === 'done' && t.completedAt === today),
    [tasks, today]
  );

  const availableContextsToday = useMemo(() => {
    const used = new Set();
    for (const t of tasks) {
      if (t.status === 'done' || isDeferred(t, today)) continue;
      if (t.isFocus || (t.dueDate && t.dueDate <= today)) {
        for (const c of t.contexts || []) used.add(c);
      }
    }
    return CONTEXT_TAGS.filter((c) => used.has(c.id));
  }, [tasks, today]);

  const showAllThreeEmptySlots = !contextFilter && allFocusToday.length === 0 && doneFocusTodayCount === 0;
  const showSingleAddFocusSlot = !contextFilter && allFocusToday.length > 0 && allFocusToday.length < 3;
  const doneToggleRedundant = doneTodayTasks.length === doneFocusTodayCount;

  return (
    <div className="space-y-8">
      {/* Zeitgesteuerter Wochencheck-Hinweis (nur wenn letzter Check ≥ 7 Tage her) */}
      {reviewNudge && (
        <div className="card flex items-center justify-between gap-2 py-1 pl-3.5 pr-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <Compass className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.7} />
            <p className="text-xs tabular-nums text-secondary">Letzter Wochencheck vor {reviewNudge.days} Tagen</p>
          </div>
          <div className="flex shrink-0 items-center">
            <button type="button" onClick={reviewNudge.onStart} className="btn btn-sm btn-ghost text-accent">
              Starten
            </button>
            <button type="button" onClick={reviewNudge.onDismiss} aria-label="Hinweis ausblenden" className="icon-btn">
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>
      )}

      {/* Morgen-Fokus-Check-In */}
      {staleFocusTasks.length > 0 && (
        <section className="card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[13px] font-medium text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-focus" />
              Fokus von gestern
            </h2>
            <button
              type="button"
              onClick={() => onReleaseAllStaleFocus(staleFocusTasks)}
              className="btn btn-sm btn-ghost -mr-2"
            >
              Alle freigeben
            </button>
          </div>
          <p className="text-xs leading-relaxed text-secondary">
            Wähle bewusst, was heute wirklich zählt — alles andere geht schuldfrei zurück in „Nächste“.
          </p>
          <div className="space-y-2">
            {staleFocusTasks.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-canvas py-1 pl-3 pr-1"
              >
                <span className="min-w-0 break-words text-sm text-primary">{t.title}</span>
                <div className="flex shrink-0 items-center">
                  <button type="button" onClick={() => onConfirmStaleFocus(t)} className="btn btn-sm btn-primary">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                    Heute
                  </button>
                  <button
                    type="button"
                    onClick={() => onReleaseStaleFocus(t)}
                    aria-label={`„${t.title}“ zurück in Nächste`}
                    className="icon-btn"
                  >
                    <X className="h-4 w-4" strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Kalender */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="section-title">Kalender</h2>
            {range !== 'today' && (
              <span className="rounded-md border border-subtle bg-elevated px-1.5 py-px text-[11px] font-medium text-secondary">
                Vorschau
              </span>
            )}
          </div>
          <span className="text-xs tabular-nums text-secondary">{bookedLabel}</span>
        </div>

        <Segmented options={RANGES} value={range} onChange={setRange} label="Zeitraum" />

        {range === 'week' ? (
          <DayList days={weekDays} onSelectEvent={onSelectEvent} showCalendarName={showCalendarName} />
        ) : (
          <EventList
            events={dayEvents}
            onSelectEvent={onSelectEvent}
            showCalendarName={showCalendarName}
            emptyText={range === 'tomorrow' ? 'Morgen ist frei.' : 'Heute keine Termine.'}
          />
        )}

        {!nextcloud?.enabled && (
          <button type="button" onClick={onOpenSyncSettings} className="btn btn-sm btn-ghost -ml-3 text-secondary">
            <Cloud className="h-3.5 w-3.5" strokeWidth={1.7} />
            Beispieldaten aktiv — Nextcloud verbinden
          </button>
        )}

        {range === 'tomorrow' && tomorrowTasks.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-baseline justify-between">
              <h3 className="section-title">Morgen anstehend</h3>
              <span className="text-xs tabular-nums text-secondary">{tomorrowTasks.length}</span>
            </div>
            <div className="card divide-y divide-subtle overflow-hidden">
              {tomorrowTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="flex min-h-[44px] w-full items-baseline justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-elevated"
                >
                  <span className="min-w-0 break-words text-primary">{t.title}</span>
                  <span className="shrink-0 text-xs text-secondary">
                    {t.dueDate === tomorrow ? 'Fällig' : 'Startet'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Modus-Filter (nur wenn ≥ 2 Modi auf Heute vorkommen) */}
      {availableContextsToday.length >= 2 && (
        <ChipRow className="-mt-3">
          <Chip active={!contextFilter} onClick={() => setContextFilter('')}>
            Alle
          </Chip>
          {availableContextsToday.map((ctx) => (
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

      {/* Heute im Fokus */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-focus" />
            <h2 className="text-[13px] font-medium text-primary">Heute im Fokus</h2>
            {isHeavyCalendarDay && <span className="text-xs text-secondary">Voller Tag</span>}
          </div>
          <span className="text-xs tabular-nums text-secondary">
            {doneFocusTodayCount > 0
              ? allFocusToday.length > 0
                ? `${doneFocusTodayCount} erledigt, ${allFocusToday.length} offen`
                : `${doneFocusTodayCount} erledigt`
              : `${allFocusToday.length} / 3`}
          </span>
        </div>

        <div className="space-y-2">
          {focusTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              projectName={task.projectId ? projectMap[task.projectId] : ''}
              onToggleDone={onToggleDone}
              onToggleFocus={onToggleFocus}
              onSelect={onSelectTask}
              onDeferTask={onDeferTask}
              onUpdateTask={onUpdateTask}
            />
          ))}

          {focusTasks.length === 0 && !contextFilter && doneFocusTodayCount > 0 && (
            <div className="card space-y-2 px-4 py-6 text-center">
              <p className="font-serif text-lg text-primary">Tagesfokus geschafft. Kopf frei.</p>
              <button type="button" onClick={onOpenFocusPicker} className="btn btn-sm btn-ghost">
                <Plus className="h-3.5 w-3.5" strokeWidth={1.8} />
                Aus Aufgaben wählen
              </button>
            </div>
          )}

          {focusTasks.length === 0 && contextFilter && (
            <p className="py-4 text-sm text-secondary">Keine Fokus-Aufgabe mit diesem Filter.</p>
          )}

          {showAllThreeEmptySlots &&
            [1, 2, 3].map((slotNum) => (
              <button
                key={slotNum}
                type="button"
                onClick={onOpenFocusPicker}
                className="group flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-dashed border-strong px-4 py-3 text-left transition-colors hover:bg-surface"
              >
                <span className="w-4 text-center text-xs tabular-nums text-secondary group-hover:text-accent">
                  {slotNum}
                </span>
                <span className="text-sm text-secondary group-hover:text-primary">Fokus-Aufgabe wählen</span>
              </button>
            ))}

          {showSingleAddFocusSlot && (
            <button
              type="button"
              onClick={onOpenFocusPicker}
              className="group flex min-h-[48px] w-full items-center gap-2.5 rounded-xl border border-dashed border-strong px-4 py-2.5 text-left transition-colors hover:bg-surface"
            >
              <Plus className="h-4 w-4 shrink-0 text-secondary group-hover:text-accent" strokeWidth={1.8} />
              <span className="text-sm text-secondary group-hover:text-primary">Aus Aufgaben wählen</span>
            </button>
          )}
        </div>
      </section>

      {/* Projekt-Meilensteine */}
      {dueProjects.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="section-title">Projekt-Meilenstein</h2>
          <div className="card divide-y divide-subtle overflow-hidden">
            {dueProjects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onSelectTask(proj)}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-elevated"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <FolderKanban className="h-4 w-4 shrink-0 text-secondary" strokeWidth={1.7} />
                  <span className="break-words text-primary">{proj.title}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-accent">
                  {formatDate(proj.dueDate, { relative: true })}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Fällig & Überfällig */}
      {dueTasks.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h2 className="section-title">Fällig</h2>
              <span className="text-xs tabular-nums text-secondary">{dueTasks.length}</span>
            </div>
            {overdueTasks.length >= 2 && onBulkReschedule && (
              <button
                type="button"
                onClick={() => setBulkOpen((v) => !v)}
                aria-expanded={bulkOpen}
                className="btn btn-sm btn-ghost -mr-2"
              >
                Alle neu planen
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${bulkOpen ? 'rotate-180' : ''}`}
                  strokeWidth={1.8}
                />
              </button>
            )}
          </div>

          {bulkOpen && overdueTasks.length >= 2 && (
            <div className="card space-y-2.5 p-3.5">
              <p className="text-xs leading-relaxed text-secondary">
                {overdueTasks.length} überfällige Aufgaben gesammelt auf einen neuen Tag legen — ganz ohne Druck.
              </p>
              <ChipRow>
                {quickDates(today).map((q) => (
                  <Chip
                    key={q.id}
                    onClick={() => {
                      setBulkOpen(false);
                      onBulkReschedule(overdueTasks, q.value, q.label);
                    }}
                  >
                    {q.label}
                  </Chip>
                ))}
              </ChipRow>
            </div>
          )}

          <div className="space-y-2">
            {dueTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                projectName={task.projectId ? projectMap[task.projectId] : ''}
                onToggleDone={onToggleDone}
                onToggleFocus={onToggleFocus}
                onSelect={onSelectTask}
                onDeferTask={onDeferTask}
                onUpdateTask={onUpdateTask}
              />
            ))}
          </div>
        </section>
      )}

      {/* Heute erledigt (klappbar) */}
      {doneTodayTasks.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowDoneToday((v) => !v)}
            aria-expanded={showDoneToday}
            className="btn btn-sm btn-ghost -ml-3"
          >
            {showDoneToday
              ? 'Erledigte ausblenden'
              : doneToggleRedundant
                ? 'Erledigte anzeigen'
                : `Heute erledigt (${doneTodayTasks.length})`}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showDoneToday ? 'rotate-180' : ''}`}
              strokeWidth={1.8}
            />
          </button>
          {showDoneToday && (
            <div className="mt-2 space-y-2">
              {doneTodayTasks.map((task) => (
                <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} onSelect={onSelectTask} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
