import React, { useState, useMemo } from 'react';
import { Cloud, Check, X, Plus, Compass } from 'lucide-react';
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
  onUpdateTask
}) {
  const [range, setRange] = useState('today'); // today | tomorrow | week
  const [contextFilter, setContextFilter] = useState('');
  const [showDoneToday, setShowDoneToday] = useState(false);

  const today = toISODate();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);

  const calendars = nextcloud?.calendars || [];
  const hiddenCalendars = nextcloud?.hiddenCalendars || [];

  const filteredEvents = useMemo(
    () => events.filter((e) => !hiddenCalendars.includes(e.calendarHref)),
    [events, hiddenCalendars]
  );

  const visibleEvents = useMemo(() => {
    return filteredEvents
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
  }, [filteredEvents, range, today, tomorrow, weekEnd]);

  // Gruppierung nach Tagen für 7-Tage-Ansicht (keine doppelten Datumszeilen!)
  const groupedWeekEvents = useMemo(() => {
    if (range !== 'week') return [];
    const map = new Map();
    for (const ev of visibleEvents) {
      if (!map.has(ev.date)) map.set(ev.date, []);
      map.get(ev.date).push(ev);
    }
    return [...map.entries()];
  }, [range, visibleEvents]);

  // Konsistente Kapazitätsberechnung für ALLE 3 Ansichten (Heute / 8h, Morgen / 8h, 7 Tage / 40h)
  const bookedMinutesToday = useMemo(
    () => calcBookedMinutes(filteredEvents.filter((e) => e.date === today)),
    [filteredEvents, today]
  );
  const bookedMinutesTomorrow = useMemo(
    () => calcBookedMinutes(filteredEvents.filter((e) => e.date === tomorrow)),
    [filteredEvents, tomorrow]
  );
  const bookedMinutesWeek = useMemo(() => {
    const byDay = new Map();
    for (const ev of filteredEvents) {
      if (ev.date >= today && ev.date <= weekEnd) {
        if (!byDay.has(ev.date)) byDay.set(ev.date, []);
        byDay.get(ev.date).push(ev);
      }
    }
    let total = 0;
    for (const dayEvs of byDay.values()) {
      total += calcBookedMinutes(dayEvs);
    }
    return total;
  }, [filteredEvents, today, weekEnd]);

  const capacityMeta = useMemo(() => {
    if (range === 'today') {
      return {
        minutes: bookedMinutesToday,
        maxMinutes: 480, // 8h Tag
        label: bookedMinutesToday > 0 ? `${formatDurationHours(bookedMinutesToday)} belegt` : 'Frei'
      };
    }
    if (range === 'tomorrow') {
      return {
        minutes: bookedMinutesTomorrow,
        maxMinutes: 480,
        label:
          bookedMinutesTomorrow > 0 ? `${formatDurationHours(bookedMinutesTomorrow)} belegt` : 'Frei'
      };
    }
    return {
      minutes: bookedMinutesWeek,
      maxMinutes: 2400, // 40h Woche
      label:
        bookedMinutesWeek > 0
          ? `${formatDurationHours(bookedMinutesWeek, { approx: true })} belegt`
          : 'Frei'
    };
  }, [range, bookedMinutesToday, bookedMinutesTomorrow, bookedMinutesWeek]);

  const capacityPct =
    capacityMeta.minutes > 0
      ? Math.max(8, Math.min(100, Math.round((capacityMeta.minutes / capacityMeta.maxMinutes) * 100)))
      : 0;
  const isHeavyCalendarDay = bookedMinutesToday >= 300; // >= 5 Std.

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

  // Leere Fokus-Slots: bei 0 Aufgaben 3 einladende Slots; ab 1 Aufgabe nur noch 1 ruhiger Slot (kein Über-Commitment-Nudge)
  const showAllThreeEmptySlots =
    !contextFilter && allFocusToday.length === 0 && doneFocusTodayCount === 0;
  const showSingleAddFocusSlot =
    !contextFilter && allFocusToday.length > 0 && allFocusToday.length < 3;

  const renderEventRow = (ev) => {
    const isSecondaryCal =
      calendars.length > 1 &&
      ev.calendarName &&
      !/^(personal|persönlich|privat)$/i.test(ev.calendarName.trim());
    const subLine = [ev.location, isSecondaryCal ? ev.calendarName : '']
      .filter(Boolean)
      .join(' · ');

    const timeText = ev.allDay
      ? 'Ganztägig'
      : ev.endTime
        ? `${ev.startTime}–${ev.endTime}`
        : ev.startTime;

    return (
      <button
        key={ev.id}
        type="button"
        onClick={() => onSelectEvent && onSelectEvent(ev)}
        className="w-full min-h-[44px] px-3 py-2.5 rounded-lg text-left grid grid-cols-[92px_1fr] gap-3 items-baseline hover:bg-elevated transition-colors"
      >
        <span
          className={`text-xs tabular-nums text-secondary whitespace-nowrap ${
            ev.allDay ? '' : 'font-mono'
          }`}
        >
          {timeText}
        </span>
        <div className="min-w-0">
          <p className="text-sm text-primary leading-snug truncate">{ev.title}</p>
          {subLine && (
            <p className="text-xs text-secondary truncate mt-0.5">{subLine}</p>
          )}
        </div>
      </button>
    );
  };

  const isPreviewRange = range !== 'today';
  const calendarHeading =
    range === 'tomorrow'
      ? 'Vorschau · Morgen'
      : range === 'week'
        ? 'Vorschau · 7 Tage'
        : 'Kalender';

  return (
    <div className="space-y-8">
      {/* Zeitgesteuerter Wochencheck-Nudge (nur sichtbar, wenn letzter Check > 7 Tage her ist) */}
      {reviewNudge && (
        <div className="px-3.5 py-2.5 rounded-xl bg-surface border border-subtle flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="h-4 w-4 shrink-0 text-focus" strokeWidth={1.6} />
            <p className="text-xs text-secondary truncate tabular-nums">
              Wochencheck zuletzt vor {reviewNudge.days} Tagen
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={reviewNudge.onStart}
              className="px-2.5 min-h-[36px] text-xs font-medium text-focus hover:opacity-80 transition-opacity"
            >
              Starten
            </button>
            <button
              type="button"
              onClick={reviewNudge.onDismiss}
              aria-label="Hinweis ausblenden"
              className="flex h-9 w-9 -mr-1.5 items-center justify-center rounded-lg text-muted hover:text-primary transition-colors"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          </div>
        </div>
      )}

      {/* Morgen-Fokus-Check-In: Fokus-Sterne von gestern bewusst übernehmen oder freigeben */}
      {staleFocusTasks.length > 0 && (
        <section className="p-4 rounded-xl bg-surface border border-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[13px] font-medium text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-focus" />
              Fokus von gestern
            </h2>
            <button
              type="button"
              onClick={() => onReleaseAllStaleFocus(staleFocusTasks)}
              className="text-xs text-muted hover:text-primary py-1 transition-colors"
            >
              Alle freigeben
            </button>
          </div>
          <p className="text-xs text-secondary leading-relaxed">
            Wähle bewusst, was heute wirklich zählt — alles andere geht schuldfrei zurück in „Nächste“.
          </p>
          <div className="space-y-2">
            {staleFocusTasks.map((t) => (
              <div
                key={t.id}
                className="px-3 py-2 rounded-lg bg-canvas border border-subtle flex items-center justify-between gap-3"
              >
                <span className="text-sm text-primary min-w-0 truncate">{t.title}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onConfirmStaleFocus(t)}
                    className="inline-flex items-center gap-1 px-3 min-h-[36px] text-xs font-medium bg-focus text-on-accent rounded-lg"
                  >
                    <Check className="h-3 w-3" strokeWidth={2} />
                    Heute
                  </button>
                  <button
                    type="button"
                    onClick={() => onReleaseStaleFocus(t)}
                    aria-label="Zurück in Nächste"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-primary hover:bg-elevated transition-colors"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Kalender-Sektion (eigene visuelle Karte mit klarer Vorschau-Kennzeichnung) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2
            className={`text-[13px] font-medium transition-colors ${
              isPreviewRange ? 'text-primary' : 'text-secondary'
            }`}
          >
            {calendarHeading}
          </h2>

          {/* Konsistente Kapazitäts-Anzeige + klar sichtbarer Mikro-Balken */}
          <div className="flex items-center gap-2.5">
            <span className="text-xs tabular-nums text-secondary">
              {capacityMeta.label}
            </span>
            <div
              className="w-16 h-1 rounded-full bg-elevated border border-subtle overflow-hidden"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  capacityPct >= 70 ? 'bg-focus/80' : 'bg-secondary'
                }`}
                style={{ width: `${capacityPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Zusammenhängendes Segmented Control (kein knallweißes Loch!) */}
        <div className="grid grid-cols-3 p-1 rounded-xl bg-surface border border-subtle text-xs">
          {[
            ['today', 'Heute'],
            ['tomorrow', 'Morgen'],
            ['week', '7 Tage']
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`min-h-[36px] rounded-lg transition-colors ${
                range === key
                  ? 'bg-elevated text-primary font-medium'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Termin-Liste in ruhiger Surface-Fläche (leicht abgesetzte Kante im Vorschau-Modus) */}
        <div
          className={`rounded-xl bg-surface border p-1.5 transition-colors ${
            isPreviewRange ? 'border-focus/25' : 'border-subtle'
          }`}
        >
          {visibleEvents.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted">
              Keine Termine in diesem Zeitraum.
            </p>
          ) : range === 'week' ? (
            <div className="space-y-3 py-1">
              {groupedWeekEvents.map(([dateIso, dayEvents]) => (
                <div key={dateIso} className="space-y-0.5">
                  <p className="px-3 pt-1 pb-0.5 text-xs font-medium text-secondary">
                    {formatShortDate(dateIso)}
                  </p>
                  {dayEvents.map(renderEventRow)}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-0.5">{visibleEvents.map(renderEventRow)}</div>
          )}
        </div>

        {!nextcloud?.enabled && (
          <button
            type="button"
            onClick={onOpenSyncSettings}
            className="inline-flex items-center gap-1.5 py-1 text-xs text-muted hover:text-primary transition-colors"
          >
            <Cloud className="h-3.5 w-3.5" strokeWidth={1.6} />
            Beispieldaten aktiv — Nextcloud in Einstellungen verbinden
          </button>
        )}

        {/* Morgen-Aufgaben-Vorschau beim Klick auf „Morgen“ */}
        {range === 'tomorrow' && tomorrowTasks.length > 0 && (
          <div className="pt-1 space-y-2">
            <p className="text-[13px] font-medium text-secondary">
              Morgen anstehend{' '}
              <span className="tabular-nums text-muted ml-1">
                {tomorrowTasks.length}
              </span>
            </p>
            <div className="space-y-1.5">
              {tomorrowTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTask(t)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-surface hover:bg-elevated border border-subtle flex items-baseline justify-between gap-3 text-left text-sm transition-colors"
                >
                  <span className="text-primary truncate">{t.title}</span>
                  <span className="text-xs text-muted shrink-0">
                    {t.dueDate === tomorrow ? 'Fällig' : 'Startet'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Modus-Filter (nur wenn >= 2 verschiedene Modi auf Heute vorkommen) */}
      {availableContextsToday.length >= 2 && (
        <div className="flex items-center gap-1.5 overflow-x-auto -mt-2">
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
          {availableContextsToday.map((ctx) => (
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

      {/* Heute im Fokus (6px Terrakotta-Punkt statt rotem ALL CAPS + interaktive Fokus-Slots) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-focus shrink-0" />
            <h2 className="text-[13px] font-medium text-primary">Heute im Fokus</h2>
            {isHeavyCalendarDay && (
              <span className="text-xs text-muted">· Voller Tag</span>
            )}
          </div>
          <span className="text-xs tabular-nums text-secondary">
            {doneFocusTodayCount > 0
              ? allFocusToday.length > 0
                ? `${doneFocusTodayCount} erledigt · ${allFocusToday.length} offen`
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

          {/* Ruhige Abschluss-Bestätigung, wenn alle heutigen Fokus-Aufgaben erledigt sind */}
          {focusTasks.length === 0 && !contextFilter && doneFocusTodayCount > 0 && (
            <div className="px-4 py-6 rounded-xl bg-surface border border-subtle text-center space-y-2">
              <p className="font-serif text-lg text-primary">
                Tagesfokus geschafft. Kopf frei.
              </p>
              <button
                type="button"
                onClick={onOpenFocusPicker}
                className="inline-flex items-center gap-1 px-3 min-h-[36px] text-xs text-secondary hover:text-primary transition-colors"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
                Weiteren Fokus wählen
              </button>
            </div>
          )}

          {focusTasks.length === 0 && contextFilter && (
            <p className="py-4 text-sm text-muted">
              Keine Fokus-Aufgabe mit diesem Filter.
            </p>
          )}

          {/* Bei 0 Fokus-Aufgaben: 3 ruhige Slots als sanfter Start-Anker */}
          {showAllThreeEmptySlots &&
            [1, 2, 3].map((slotNum) => (
              <button
                key={slotNum}
                type="button"
                onClick={onOpenFocusPicker}
                className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-dashed border-subtle hover:bg-surface flex items-center gap-3 text-left transition-colors group"
              >
                <span className="tabular-nums text-xs text-muted group-hover:text-focus transition-colors w-4 text-center">
                  {slotNum}
                </span>
                <span className="text-sm text-muted group-hover:text-secondary transition-colors">
                  Fokus-Aufgabe wählen
                </span>
              </button>
            ))}

          {/* Ab 1 Fokus-Aufgabe: nur noch 1 ruhiger Slot statt mehrerer leerer Kästen */}
          {showSingleAddFocusSlot && (
            <button
              type="button"
              onClick={onOpenFocusPicker}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-dashed border-subtle hover:bg-surface flex items-center gap-2.5 text-left transition-colors group"
            >
              <Plus
                className="h-4 w-4 text-muted group-hover:text-focus transition-colors shrink-0"
                strokeWidth={1.7}
              />
              <span className="text-sm text-muted group-hover:text-secondary transition-colors">
                Weiteren Fokus wählen
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Projekt-Meilensteine (getrennt von ausführbaren Aufgaben) */}
      {dueProjects.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[13px] font-medium text-secondary">Projekt-Meilenstein</h2>
          <div className="space-y-2">
            {dueProjects.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onSelectTask(proj)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-surface hover:bg-elevated border border-subtle flex items-baseline justify-between gap-3 text-left text-sm transition-colors"
              >
                <span className="text-primary truncate">{proj.title}</span>
                <span className="text-xs tabular-nums text-focus shrink-0">
                  {formatShortDate(proj.dueDate)}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Fällig heute / Überfällig */}
      {dueTasks.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[13px] font-medium text-secondary">Fällig</h2>
            <span className="text-xs tabular-nums text-muted">
              {dueTasks.length}
            </span>
          </div>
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
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowDoneToday((v) => !v)}
            className="min-h-[36px] text-xs tabular-nums text-muted hover:text-secondary transition-colors"
          >
            Heute erledigt: {doneTodayTasks.length}
          </button>
          {showDoneToday && (
            <div className="mt-2 space-y-2">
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
