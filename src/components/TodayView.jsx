import React, { useMemo, useState } from 'react';
import { Check, X, ChevronDown, ChevronRight } from 'lucide-react';
import TaskRow from './TaskRow';
import { EventList } from './ui/Calendar';
import Chip, { ChipRow } from './ui/Chip';
import {
  toISODate,
  addDays,
  formatDate,
  quickDates,
  isDeferred,
  isStaleFocus,
  isActiveFocusToday,
  isUpcomingFocus,
  calcBookedMinutes,
  sortEvents,
  tasksOnDay,
  pickPrompt
} from '../utils/dates';

export const MAX_IMPORTANT = 3;
const HEAVY_DAY_MINUTES = 300;

/** Ein ruhiger Hinweis: Text links, eine Aktion rechts. */
function Prompt({ text, action, onAction, onDismiss, dismissLabel }) {
  return (
    <section className="strip flex items-stretch">
      <button
        type="button"
        onClick={onAction}
        className="flex min-h-[56px] min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-2 text-left hover:bg-elevated"
      >
        <span className="min-w-0">
          <span className="block text-base font-semibold text-primary">{action}</span>
          {text && <span className="block text-sm leading-snug text-secondary">{text}</span>}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-accent" strokeWidth={2} />
      </button>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label={dismissLabel} className="strip-cell flex w-[48px] items-center justify-center text-secondary hover:bg-elevated">
          <X className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      )}
    </section>
  );
}

function SectionHead({ title, children }) {
  return (
    <div className="flex min-h-[32px] flex-wrap items-center justify-between gap-x-3">
      <h2 className="section-title">{title}</h2>
      {children}
    </div>
  );
}

export default function TodayView({
  tasks,
  events,
  nextcloud,
  focusDoneTodayIds = [],
  onOpenSyncSettings,
  onOpenFocusPicker,
  onOpenUpcoming,
  onOpenDayClose,
  onPlanWeek,
  onSnoozeWeekPlan,
  onSelectEvent,
  onToggleDone,
  onToggleFocus,
  onConfirmStaleFocus,
  onReleaseStaleFocus,
  onReleaseAllStaleFocus,
  onSelectTask,
  onDeferTask,
  onPark,
  onDeleteTask,
  onBulkReschedule,
  onUpdateTask,
  welcomeBack = false,
  dayClosed = false,
  weekPlanDue = false
}) {
  const [showDone, setShowDone] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);

  const today = toISODate();
  const day = dayClosed ? addDays(today, 1) : today;
  const showCalendarName = (nextcloud?.calendars || []).length > 1;
  const hiddenCalendars = nextcloud?.hiddenCalendars;

  const dayEvents = useMemo(
    () => events.filter((e) => e.date === day && !(hiddenCalendars || []).includes(e.calendarHref)).sort(sortEvents),
    [events, hiddenCalendars, day]
  );
  const heavyDay = calcBookedMinutes(dayEvents) >= HEAVY_DAY_MINUTES;

  const projectMap = useMemo(
    () => Object.fromEntries(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])),
    [tasks]
  );

  const important = useMemo(
    () => tasks.filter((t) => (dayClosed ? t.isFocus && t.focusDate === day && t.status !== 'done' : isActiveFocusToday(t, today))),
    [tasks, dayClosed, day, today]
  );
  const stale = useMemo(() => tasks.filter((t) => isStaleFocus(t, today)), [tasks, today]);

  const importantDone = useMemo(() => {
    const ids = new Set(focusDoneTodayIds);
    for (const t of tasks) if (t.status === 'done' && t.completedAt === today && t.focusDate === today) ids.add(t.id);
    return ids.size;
  }, [tasks, today, focusDoneTodayIds]);

  // Fällig: Aufgaben und Projekte mit Datum bis heute, Ältestes zuerst; Vorgemerktes für später bleibt weg
  const due = useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== 'done' &&
            t.dueDate &&
            t.dueDate <= today &&
            !isDeferred(t, today) &&
            !isActiveFocusToday(t, today) &&
            !isUpcomingFocus(t, today) &&
            !isStaleFocus(t, today)
        )
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [tasks, today]
  );
  const overdue = useMemo(() => due.filter((t) => t.dueDate < today && t.status !== 'projects'), [due, today]);

  const alsoTomorrow = useMemo(
    () => (dayClosed ? tasksOnDay(tasks, day).filter((x) => x.reason !== 'important') : []),
    [tasks, dayClosed, day]
  );

  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);

  const prompt = pickPrompt({
    evening: new Date().getHours() >= 18,
    dayClosed,
    hasTasks: tasks.length > 0,
    staleCount: stale.length,
    overdueCount: overdue.length,
    welcomeBack,
    weekPlanDue
  });

  const rowProps = (task) => ({
    task,
    projectName: task.projectId ? projectMap[task.projectId] : '',
    onToggleDone,
    onToggleFocus,
    onSelect: onSelectTask,
    onDeferTask,
    onPark,
    onDelete: onDeleteTask,
    onUpdateTask
  });

  const bulkChips = (
    <ChipRow>
      {quickDates(today).map((q) => (
        <Chip
          key={q.id}
          onClick={() => {
            setBulkOpen(false);
            onBulkReschedule(overdue, q.value, q.label);
          }}
        >
          {q.label}
        </Chip>
      ))}
    </ChipRow>
  );

  const eventsSection = (
    <section className="space-y-1.5">
      <SectionHead title="Termine">
        {!dayClosed && (
          <button type="button" onClick={onOpenUpcoming} className="btn btn-sm btn-ghost -mr-3">
            Nächste Tage
            <ChevronRight className="h-4 w-4" strokeWidth={2} />
          </button>
        )}
      </SectionHead>
      <EventList events={dayEvents} onSelectEvent={onSelectEvent} showCalendarName={showCalendarName} />
      {!nextcloud?.enabled && (
        <button type="button" onClick={onOpenSyncSettings} className="btn btn-sm btn-ghost -ml-3">
          Nextcloud verbinden
        </button>
      )}
    </section>
  );

  // Tag ist abgeschlossen: nur noch, was morgen zählt
  if (dayClosed) {
    return (
      <div className="rack-in space-y-6">
        {eventsSection}
        <section className="space-y-1.5">
          <SectionHead title="Wichtig" />
          {important.length === 0 ? (
            <p className="text-[0.9375rem] text-secondary">Noch nichts ausgesucht. Das geht auch morgen früh.</p>
          ) : (
            <div className="rack">
              {important.map((task) => (
                <TaskRow key={task.id} {...rowProps(task)} forDay={day} onToggleFocus={undefined} />
              ))}
            </div>
          )}
        </section>
        {alsoTomorrow.length > 0 && (
          <section className="space-y-1.5">
            <SectionHead title="Steht auch an" />
            <div className="rack">
              {alsoTomorrow.map(({ task }) => (
                <TaskRow key={task.id} {...rowProps(task)} forDay={day} onToggleFocus={undefined} />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const freeSlots = Math.max(0, MAX_IMPORTANT - important.length - importantDone);

  return (
    <div className="space-y-6">
      {prompt === 'close' && (
        <Prompt
          action="Tag abschließen"
          text={done.length > 0 ? `${done.length} erledigt. Kurz festlegen, was morgen zählt.` : 'Kurz festlegen, was morgen zählt.'}
          onAction={onOpenDayClose}
        />
      )}
      {prompt === 'week' && (
        <Prompt
          action="Woche planen"
          text="Aussuchen, was fertig werden soll"
          onAction={onPlanWeek}
          onDismiss={onSnoozeWeekPlan}
          dismissLabel="Diese Woche nicht"
        />
      )}
      {prompt === 'welcome' && (
        <section className="panel space-y-3">
          <p className="text-base leading-snug text-primary">
            Schön, dass du wieder da bist. {overdue.length} Aufgaben sind liegen geblieben. Alle neu legen auf:
          </p>
          {bulkChips}
        </section>
      )}
      {prompt === 'stale' && (
        <section className="space-y-1.5">
          <SectionHead title={stale.every((t) => t.focusDate === addDays(today, -1)) ? 'Von gestern übrig' : 'Vom letzten Mal übrig'}>
            {stale.length > 1 && (
              <button type="button" onClick={() => onReleaseAllStaleFocus(stale)} className="btn btn-sm btn-ghost -mr-3">
                Alle weglegen
              </button>
            )}
          </SectionHead>
          <div className="rack">
            {stale.map((t) => (
              <div key={t.id} className="strip flex flex-wrap items-stretch">
                <span className="flex min-w-0 flex-[1_1_7.5rem] items-center break-words px-3.5 py-2.5 text-base leading-snug text-primary">
                  <span className="min-w-0">
                    {t.title}
                    {/* Ausweichplan genau dann zeigen, wenn er gebraucht wird */}
                    {t.planB && <span className="block text-sm text-secondary">Dein Ausweichplan: {t.planB}</span>}
                  </span>
                </span>
                <button type="button" onClick={() => onConfirmStaleFocus(t)} className="strip-cell ml-auto min-h-[48px] px-3.5 text-sm font-semibold text-accent hover:bg-elevated">
                  Heute
                </button>
                <button
                  type="button"
                  onClick={() => onReleaseStaleFocus(t)}
                  aria-label={`„${t.title}“ zurück zu „Zu tun“`}
                  className="strip-cell flex w-[48px] items-center justify-center text-secondary hover:bg-elevated"
                >
                  <X className="h-[18px] w-[18px]" strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {eventsSection}

      <section className="space-y-1.5">
        <SectionHead title="Heute wichtig">
          {heavyDay && important.length + importantDone < MAX_IMPORTANT && (
            <span className="text-sm text-secondary">Viele Termine, lieber wenig vornehmen</span>
          )}
        </SectionHead>
        <div className="rack">
          {important.map((task) => (
            <TaskRow key={task.id} {...rowProps(task)} />
          ))}
          {/* Freie Plätze: der erste ist beschriftet, die übrigen zeigen nur, wie viel noch hineinpasst */}
          {freeSlots > 0 && (
            <button type="button" onClick={onOpenFocusPicker} className="slot flex min-h-[48px] w-full items-center px-3.5 text-left text-[0.9375rem] font-medium text-secondary hover:text-primary">
              {important.length + importantDone === 0 ? 'Was zählt heute? Aussuchen' : 'Noch etwas aussuchen'}
            </button>
          )}
          {Array.from({ length: Math.max(0, freeSlots - 1) }, (_, i) => (
            <div key={i} className="slot h-4" aria-hidden="true" />
          ))}
          {important.length === 0 && importantDone > 0 && (
            <p className="flex items-center gap-2 pt-1 text-[0.9375rem] text-primary">
              <Check className="h-4 w-4 text-accent" strokeWidth={2.4} />
              {importantDone === 1 ? 'Das Wichtige für heute ist erledigt.' : `Alle ${importantDone} wichtigen Aufgaben sind erledigt.`}
            </p>
          )}
        </div>
      </section>

      {due.length > 0 && (
        <section className="space-y-1.5">
          <SectionHead title="Fällig">
            {overdue.length >= 2 && prompt !== 'welcome' && (
              <button type="button" onClick={() => setBulkOpen((v) => !v)} aria-expanded={bulkOpen} className="btn btn-sm btn-ghost -mr-3">
                Alle verschieben
                <ChevronDown className={`h-4 w-4 transition-transform ${bulkOpen ? 'rotate-180' : ''}`} strokeWidth={2} />
              </button>
            )}
          </SectionHead>
          {bulkOpen && overdue.length >= 2 && prompt !== 'welcome' && (
            <div className="pb-1">
              {bulkChips}
            </div>
          )}
          <div className="rack">
            {due.map((task) =>
              task.status === 'projects' ? (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelectTask(task)}
                  className="strip flex min-h-[48px] w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-elevated"
                >
                  <span className="min-w-0 break-words">
                    <span className="block text-base leading-snug text-primary">{task.title}</span>
                    <span className="block text-sm text-secondary">Projekt, Ziel {formatDate(task.dueDate, { relative: true, weekday: true })}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                </button>
              ) : (
                <TaskRow key={task.id} {...rowProps(task)} reschedule />
              )
            )}
          </div>
        </section>
      )}

      {done.length > 0 && (
        <section>
          <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="btn btn-sm btn-ghost -ml-3">
            {done.length} erledigt
            <ChevronDown className={`h-4 w-4 transition-transform ${showDone ? 'rotate-180' : ''}`} strokeWidth={2} />
          </button>
          {showDone && (
            <div className="rack mt-2">
              {done.map((task) => (
                <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} onSelect={onSelectTask} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
