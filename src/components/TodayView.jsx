import React, { useState, useMemo } from 'react';
import { SlidersHorizontal, Cloud, Check, X, Plus } from 'lucide-react';
import TaskRow from './TaskRow';
import {
  toISODate,
  addDays,
  formatShortDate,
  isDeferred,
  isStaleFocus,
  isActiveFocusToday,
  calcBookedMinutes,
  formatDurationHours
} from '../utils/dates';
import { CONTEXT_TAGS } from '../utils/caldav';

export default function TodayView({
  tasks,
  events,
  nextcloud,
  focusDoneTodayIds = [],
  onToggleCalendarVisibility,
  onOpenSyncSettings,
  onOpenEventModal,
  onSelectEvent,
  onToggleDone,
  onToggleFocus,
  onConfirmStaleFocus,
  onReleaseStaleFocus,
  onReleaseAllStaleFocus,
  onSelectTask,
  onDeferTask,
  onUpdateTask
}) {
  const [range, setRange] = useState('today'); // today | tomorrow | week
  const [showCalFilters, setShowCalFilters] = useState(false);
  const [contextFilter, setContextFilter] = useState('');
  const [showDoneToday, setShowDoneToday] = useState(false);

  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);

  const calendars = nextcloud?.calendars || [];
  const hiddenCalendars = nextcloud?.hiddenCalendars || [];

  const visibleEvents = useMemo(() => {
    return events
      .filter((e) => !hiddenCalendars.includes(e.calendarHref))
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
  }, [events, hiddenCalendars, range, today, tomorrow, weekEnd]);

  const todayEvents = useMemo(
    () =>
      events.filter(
        (e) => e.date === today && !hiddenCalendars.includes(e.calendarHref)
      ),
    [events, hiddenCalendars, today]
  );

  const tomorrowEvents = useMemo(
    () =>
      events.filter(
        (e) => e.date === tomorrow && !hiddenCalendars.includes(e.calendarHref)
      ),
    [events, hiddenCalendars, tomorrow]
  );

  const bookedMinutesToday = useMemo(() => calcBookedMinutes(todayEvents), [todayEvents]);
  const bookedMinutesTomorrow = useMemo(
    () => calcBookedMinutes(tomorrowEvents),
    [tomorrowEvents]
  );
  const activeBookedMinutes =
    range === 'today' ? bookedMinutesToday : range === 'tomorrow' ? bookedMinutesTomorrow : 0;
  const isHeavyCalendarDay = bookedMinutesToday >= 300; // >= 5 Std. verplant

  const matchesContext = (task) =>
    !contextFilter || (task.contexts || []).includes(contextFilter);

  const staleFocusTasks = useMemo(
    () => tasks.filter((t) => isStaleFocus(t, today)),
    [tasks, today]
  );

  const allFocusToday = useMemo(
    () => tasks.filter((t) => isActiveFocusToday(t, today)),
    [tasks, today]
  );

  const focusTasks = useMemo(
    () => allFocusToday.filter(matchesContext),
    [allFocusToday, contextFilter]
  );

  const doneFocusTodayCount = useMemo(() => {
    const idSet = new Set(focusDoneTodayIds);
    for (const t of tasks) {
      if (t.status === 'done' && t.completedAt === today && t.focusDate === today) {
        idSet.add(t.id);
      }
    }
    return idSet.size;
  }, [tasks, today, focusDoneTodayIds]);

  const tomorrowTasks = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== 'done' &&
            t.status !== 'projects' &&
            (t.startDate === tomorrow || t.dueDate === tomorrow)
        )
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')),
    [tasks, tomorrow]
  );

  const projectMap = useMemo(
    () =>
      Object.fromEntries(
        tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])
      ),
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
    [tasks, today, contextFilter]
  );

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

  return (
    <div className="space-y-8">
      {/* Morgen-Fokus-Check-In: Verhindert still veraltende Fokus-Sterne von gestern */}
      {staleFocusTasks.length > 0 && (
        <section className="p-4 rounded-md bg-paper-surface dark:bg-obsidian-surface border border-paper-border dark:border-obsidian-border space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent dark:text-accent-dark">
              Neuer Tag · Fokus von gestern
            </h2>
            <button
              type="button"
              onClick={() => onReleaseAllStaleFocus(staleFocusTasks)}
              className="text-xs text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
            >
              Alle freigeben
            </button>
          </div>
          <p className="text-xs text-ink-secondary dark:text-chalk-secondary leading-relaxed">
            Wähle bewusst, was heute wirklich zählt — alles andere wandert schuldfrei zurück in „Nächste“.
          </p>
          <div className="divide-y divide-paper-border dark:divide-obsidian-border border-t border-paper-border dark:border-obsidian-border">
            {staleFocusTasks.map((t) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-sm text-ink dark:text-chalk min-w-0 truncate">
                  {t.title}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onConfirmStaleFocus(t)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-ink text-paper dark:bg-chalk dark:text-obsidian rounded"
                  >
                    <Check className="h-3 w-3" strokeWidth={2} />
                    Heute
                  </button>
                  <button
                    type="button"
                    onClick={() => onReleaseStaleFocus(t)}
                    title="Zurück in Nächste"
                    className="p-1 text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Kalender-Block (stabile 2-Zeilen-Struktur: null Layout-Shift beim Tab-Wechsel) */}
      <section>
        <div className="space-y-2.5 mb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary shrink-0">
                Kalender
              </h2>
              {activeBookedMinutes > 0 && (
                <span className="text-xs tabular-nums text-ink-muted dark:text-chalk-muted truncate">
                  · {formatDurationHours(activeBookedMinutes)} belegt
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {calendars.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowCalFilters((v) => !v)}
                  aria-label="Nextcloud-Kalender filtern"
                  className={`p-1.5 rounded transition-colors ${
                    showCalFilters || hiddenCalendars.length > 0
                      ? 'text-accent dark:text-accent-dark'
                      : 'text-ink-secondary hover:text-ink dark:text-chalk-secondary dark:hover:text-chalk'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              )}
              {onOpenEventModal && (
                <button
                  type="button"
                  onClick={() => onOpenEventModal(range === 'tomorrow' ? tomorrow : today)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-ink dark:text-chalk border border-paper-border dark:border-obsidian-border rounded hover:bg-paper-subtle dark:hover:bg-obsidian-subtle transition-colors"
                >
                  <Plus className="h-3 w-3" strokeWidth={1.9} />
                  Termin
                </button>
              )}
            </div>
          </div>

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
                className={`px-2.5 py-1 rounded transition-colors ${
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

        {showCalFilters && calendars.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5 pb-2 border-b border-paper-border dark:border-obsidian-border">
            <span className="text-[11px] text-ink-muted dark:text-chalk-muted mr-1">
              Sichtbar:
            </span>
            {calendars.map((cal) => {
              const hidden = hiddenCalendars.includes(cal.href);
              return (
                <button
                  key={cal.href}
                  type="button"
                  onClick={() => onToggleCalendarVisibility(cal.href)}
                  className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                    hidden
                      ? 'border-paper-border dark:border-obsidian-border text-ink-muted dark:text-chalk-muted line-through'
                      : 'border-ink/30 dark:border-chalk/30 text-ink dark:text-chalk'
                  }`}
                >
                  {cal.name}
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
            {visibleEvents.map((ev) => {
              const isSecondaryCal =
                calendars.length > 1 &&
                ev.calendarName &&
                !/^(personal|persönlich|privat)$/i.test(ev.calendarName.trim());
              const subLine = [ev.location, isSecondaryCal ? ev.calendarName : '']
                .filter(Boolean)
                .join(' · ');
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent && onSelectEvent(ev)}
                  className="w-full text-left flex items-baseline justify-between gap-3 py-2.5 text-sm hover:opacity-80 transition-opacity"
                >
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="w-24 shrink-0 text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary">
                      {range === 'week' && (
                        <span className="block text-[11px] text-ink-muted dark:text-chalk-muted">
                          {formatShortDate(ev.date)}
                        </span>
                      )}
                      {ev.allDay
                        ? 'Ganztägig'
                        : ev.endTime
                          ? `${ev.startTime}–${ev.endTime}`
                          : ev.startTime}
                    </span>
                    <div className="min-w-0">
                      <p className="text-ink dark:text-chalk truncate">{ev.title}</p>
                      {subLine && (
                        <p className="text-xs text-ink-muted dark:text-chalk-muted truncate">
                          {subLine}
                        </p>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {!nextcloud?.enabled && (
          <button
            type="button"
            onClick={onOpenSyncSettings}
            className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk transition-colors"
          >
            <Cloud className="h-3.5 w-3.5" strokeWidth={1.6} />
            Beispieldaten aktiv — Nextcloud-Kalender & Aufgaben verbinden
          </button>
        )}

        {/* Morgen-Aufgaben-Vorschau (erscheint ruhig direkt beim Klick auf „Morgen“) */}
        {range === 'tomorrow' && tomorrowTasks.length > 0 && (
          <div className="mt-4 pt-3 border-t border-paper-border dark:border-obsidian-border">
            <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-muted dark:text-chalk-muted mb-1">
              Morgen anstehend · {tomorrowTasks.length}
            </p>
            <div className="divide-y divide-paper-border dark:divide-obsidian-border">
              {tomorrowTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="w-full py-2 flex items-baseline justify-between gap-3 text-left text-sm hover:opacity-80"
                >
                  <span className="text-ink dark:text-chalk truncate">{t.title}</span>
                  <span className="text-xs text-ink-muted dark:text-chalk-muted shrink-0">
                    {t.dueDate === tomorrow ? 'Fällig' : 'Wiedervorlage'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Kontext-/Energie-Filter (erst sinnvoll ab >= 2 verschiedenen Modi auf Heute) */}
      {availableContextsToday.length >= 2 && (
        <div className="flex items-center gap-1.5 overflow-x-auto -mt-3">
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
          {availableContextsToday.map((ctx) => (
            <button
              key={ctx.id}
              type="button"
              onClick={() =>
                setContextFilter(contextFilter === ctx.id ? '' : ctx.id)
              }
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

      {/* Fokus (WIP-Limit: max. 3 Aufgaben) */}
      <section>
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent dark:text-accent-dark">
              Heute im Fokus
            </h2>
            {isHeavyCalendarDay && (
              <span className="text-[11px] text-ink-muted dark:text-chalk-muted">
                Voller Tag — 1–2 reichen
              </span>
            )}
          </div>
          <span className="text-xs tabular-nums text-ink-secondary dark:text-chalk-secondary">
            {doneFocusTodayCount > 0
              ? allFocusToday.length > 0
                ? `${doneFocusTodayCount} erledigt · ${allFocusToday.length} offen`
                : `${doneFocusTodayCount} erledigt`
              : `${allFocusToday.length} / 3`}
          </span>
        </div>

        <div className="border-t border-paper-border dark:border-obsidian-border">
          {focusTasks.length === 0 ? (
            <p className="py-5 text-sm text-ink-muted dark:text-chalk-muted">
              {contextFilter
                ? 'Keine Fokus-Aufgabe mit diesem Filter.'
                : doneFocusTodayCount > 0
                  ? 'Tagesfokus geschafft. Kopf frei.'
                  : 'Wähle bis zu drei Aufgaben mit dem Stern als Tagesfokus.'}
            </p>
          ) : (
            focusTasks.map((task) => (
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
            ))
          )}
        </div>
      </section>

      {/* Projekt-Meilensteine (getrennt von ausführbaren Aufgaben) */}
      {dueProjects.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.09em] text-ink-secondary dark:text-chalk-secondary">
              Projekt-Meilenstein
            </h2>
          </div>
          <div className="border-t border-paper-border dark:border-obsidian-border divide-y divide-paper-border dark:divide-obsidian-border">
            {dueProjects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onSelectTask(proj)}
                className="w-full py-2.5 flex items-baseline justify-between gap-3 text-left text-sm hover:opacity-80"
              >
                <span className="text-ink dark:text-chalk truncate">{proj.title}</span>
                <span className="text-xs tabular-nums text-accent dark:text-accent-dark shrink-0">
                  {formatShortDate(proj.dueDate)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Fällig heute / Überfällig (nur ausführbare Aufgaben) */}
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

      {/* Heute erledigt (klappbar, sauber über completedAt) */}
      {doneTodayTasks.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDoneToday((v) => !v)}
            className="text-xs text-ink-muted hover:text-ink dark:text-chalk-muted dark:hover:text-chalk tabular-nums"
          >
            Heute erledigt: {doneTodayTasks.length}
          </button>
          {showDoneToday && (
            <div className="mt-2 border-t border-paper-border dark:border-obsidian-border">
              {doneTodayTasks.map((task) => (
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
