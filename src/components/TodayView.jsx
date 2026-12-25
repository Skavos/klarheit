import React, { useMemo, useState } from 'react';
import { X, ChevronRight } from 'lucide-react';
import TaskRow from './TaskRow';
import DayEvents from './DayEvents';
import { EventList } from './ui/Calendar';
import NextDays from './NextDays';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import {
  toISODate,
  addDays,
  quickDates,
  isActiveFocusToday,
  calcBookedMinutes,
  sortEvents,
  eventTimeState,
  minutesNow,
  openOnToday,
  pickPrompt,
  byDate
} from '../utils/dates';

export const MAX_IMPORTANT = 3;
const HEAVY_DAY_MINUTES = 300;

const SHOWN_OPEN = 3; // so viele auf einen Blick, der Rest auf Tippen

/** Der eine Hinweis: hinterlegter Streifen, eine Aktion, rechts wegtippen. */
function Prompt({ text, action, onAction, onDismiss, dismissLabel }) {
  return (
    <section className="notice flex items-stretch">
      <button type="button" onClick={onAction} className="flex min-h-[60px] min-w-0 flex-1 items-center justify-between gap-3 py-2.5 text-left">
        <span className="min-w-0">
          <span className="block text-base font-semibold text-accent">{action}</span>
          {text && <span className="block text-sm leading-snug text-primary">{text}</span>}
        </span>
        {!onDismiss && <ChevronRight className="h-5 w-5 shrink-0 text-accent" strokeWidth={2} />}
      </button>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label={dismissLabel} className="edge-btn hover:bg-transparent !text-primary">
          <X className="h-[18px] w-[18px]" strokeWidth={2} />
        </button>
      )}
    </section>
  );
}

export default function TodayView({
  tasks,
  events,
  nextcloud,
  importantDone = 0,
  onOpenSyncSettings,
  onOpenFocusPicker,
  onOpenUpcoming,
  onOpenDayClose,
  onPlanWeek,
  onSnoozeBackup,
  onDismissMoved,
  onSelectEvent,
  onToggleDone,
  onSelectTask,
  onMoveTask,
  onPark,
  onWake,
  onDeleteTask,
  onMoveAll,
  welcomeBack = false,
  dayClosed = false,
  fieldsMoved = false,
  backupDue = false,
  cloudTrouble = '', // Sicherung in Nextcloud klappt nicht: der Grund
  onOpenSettings,
  savedBefore = false
}) {
  const [showDone, setShowDone] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showAllOpen, setShowAllOpen] = useState(false);

  const today = toISODate();
  const day = dayClosed ? addDays(today, 1) : today;
  const showCalendarName = (nextcloud?.calendars || []).length > 1;
  const dayEvents = useMemo(() => events.filter((e) => e.date === day).sort(sortEvents), [events, day]);
  // Vorbei ist vorbei: Vergangene Termine wandern zu den erledigten Aufgaben
  const now = minutesNow();
  const pastEvents = dayEvents.filter((e) => eventTimeState(e, today, now) === 'past');
  const openEvents = dayEvents.filter((e) => !pastEvents.includes(e));
  const heavyDay = calcBookedMinutes(dayEvents) >= HEAVY_DAY_MINUTES;

  const projectMap = useMemo(
    () => Object.fromEntries(tasks.filter((t) => t.status === 'projects').map((p) => [p.id, p.title])),
    [tasks]
  );

  const important = useMemo(
    () => tasks.filter((t) => (dayClosed ? t.isFocus && t.focusDate === day && t.status !== 'done' : isActiveFocusToday(t, today))).sort(byDate),
    [tasks, dayClosed, day, today]
  );

  // Steht auch an: alles Fällige, Begonnene und früher Wichtige, Ältestes zuerst
  const open = useMemo(() => openOnToday(tasks, today), [tasks, today]);
  const late = useMemo(() => open.filter(({ task, since }) => since < today && task.status !== 'projects').map(({ task }) => task), [open, today]);
  // Was heute schon oben steht, muss unter „Nächste Tage“ nicht noch einmal kommen
  const laterTasks = useMemo(() => tasks.filter((t) => !isActiveFocusToday(t, today)), [tasks, today]);

  // Nach dem Abschließen genau das, was morgen früh dasteht
  const alsoTomorrow = useMemo(
    () => (dayClosed ? openOnToday(tasks, day) : []),
    [tasks, dayClosed, day]
  );

  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);

  // Solange heute Abend noch ein Termin kommt, ist der Tag nicht vorbei (spätestens ab 21 Uhr doch)
  const hour = new Date().getHours();
  const prompt = pickPrompt({
    evening: hour >= 21 || (hour >= 18 && openEvents.every((e) => e.allDay)),
    dayClosed,
    hasTasks: tasks.length > 0,
    moved: fieldsMoved,
    openCount: late.length,
    welcomeBack,
    backupDue
  });

  const rowProps = (task) => ({
    task,
    projectName: task.projectId ? projectMap[task.projectId] : '',
    onToggleDone,
    showList: true,
    onToday: true,
    onSelect: onSelectTask,
    onMoveTask,
    onPark,
    onWake,
    onDelete: onDeleteTask
  });

  const bulkWords = (
    <div className="words">
      {quickDates(today).slice(1).map((q) => (
        <button
          key={q.id}
          type="button"
          className="word"
          onClick={() => {
            setBulkOpen(false);
            onMoveAll(late, q.value);
          }}
        >
          {q.label}
        </button>
      ))}
    </div>
  );

  // Termine stehen fest und erklären sich selbst: keine sichtbare Überschrift, nur Uhrzeit und Titel
  const eventsSection = (
    <section aria-label="Termine">
      <DayEvents
        events={openEvents}
        today={today}
        now={now}
        onSelectEvent={onSelectEvent}
        showCalendarName={showCalendarName}
        emptyText={pastEvents.length > 0 ? 'Keine Termine mehr' : 'Keine Termine'}
      />
    </section>
  );

  const nextDays = <NextDays events={events} tasks={laterTasks} from={addDays(day, 1)} onOpenDay={onOpenUpcoming} onPlanWeek={onPlanWeek} />;

  // Tag ist abgeschlossen: nur noch, was morgen zählt
  if (dayClosed) {
    return (
      <div className="flex flex-1 flex-col gap-2">
        {eventsSection}
        <Section title="Morgen wichtig" action={important.length > 0 ? 'Ändern' : 'Aussuchen'} onAction={onOpenDayClose} actionProps={{ 'aria-label': important.length > 0 ? 'Morgen wichtig ändern' : 'Aufgabe für morgen aussuchen' }}>
          {important.length === 0 ? (
            <p className="row-text">Noch nichts ausgesucht. Das geht auch morgen früh.</p>
          ) : (
            <div className="rack">
              {important.map((task) => (
                <TaskRow key={task.id} {...rowProps(task)} forDay={day} big />
              ))}
            </div>
          )}
        </Section>
        <div className="chart-line" />
        {alsoTomorrow.length > 0 && (
          <Section title="Steht auch an">
            <div className="rack">
              {alsoTomorrow.map(({ task }) => (
                <TaskRow key={task.id} {...rowProps(task)} forDay={day} />
              ))}
            </div>
          </Section>
        )}
        {nextDays}
      </div>
    );
  }

  const canBulk = late.length >= 2 && prompt !== 'welcome';
  // Eine einzelne Zeile hinter „1 weitere“ zu verstecken spart nichts
  const shownOpen = showAllOpen || open.length <= SHOWN_OPEN + 1 ? open : open.slice(0, SHOWN_OPEN);
  const hidden = open.slice(shownOpen.length);
  const dueToday = hidden.filter(({ task }) => task.dueDate === today).length;

  return (
    <div className="flex flex-1 flex-col gap-2">
      {/* Der eine Hinweis liegt immer hier, darunter bleibt die Reihenfolge jeden Tag gleich */}
      {prompt === 'close' && (
        <Prompt
          action="Tag abschließen"
          text={`${done.length > 0 ? `${done.length} erledigt. ` : ''}Aussuchen, was morgen wichtig ist`}
          onAction={onOpenDayClose}
        />
      )}
      {prompt === 'moved' && (
        <section className="notice flex items-stretch">
          <p className="min-w-0 flex-1 py-3 text-sm leading-snug text-primary">
            „Wartet auf“ und „Falls etwas dazwischenkommt“ stehen jetzt in der Beschreibung. Tage gibt es nur noch zwei: Start und Fällig.
          </p>
          <button type="button" onClick={onDismissMoved} aria-label="Hinweis schließen" className="edge-btn hover:bg-transparent !text-primary">
            <X className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>
        </section>
      )}
      {prompt === 'welcome' && (
        <section className="notice pb-1 pt-3">
          <p className="text-base leading-snug text-primary">
            {late.length} Aufgaben sind liegen geblieben. Alle verschieben auf:
          </p>
          {bulkWords}
        </section>
      )}

      {eventsSection}

      <Section title="Heute wichtig" action={important.length > 0 ? 'Ändern' : 'Aussuchen'} onAction={onOpenFocusPicker} actionProps={{ 'aria-label': important.length > 0 ? 'Heute wichtig ändern' : 'Aufgabe für heute aussuchen' }}>
        {important.length > 0 && (
          <div className="rack">
            {important.map((task) => (
              <TaskRow key={task.id} {...rowProps(task)} big />
            ))}
          </div>
        )}
        {important.length === 0 && importantDone === 0 && (
          <p className="row-text">{heavyDay ? 'Du hast heute viele Termine. Eine Aufgabe reicht.' : 'Noch nichts ausgesucht, höchstens drei.'}</p>
        )}
        {important.length === 0 && importantDone > 0 && (
          <p className="task-big pb-3">
            {importantDone === 1 ? 'Das Wichtige für heute ist erledigt.' : `Alle ${importantDone} wichtigen Aufgaben sind erledigt.`}
          </p>
        )}
      </Section>
      <div className="chart-line" />

      {open.length > 0 && (
        <Section
          title="Steht auch an"
          action={canBulk && 'Älteres verschieben'}
          onAction={() => setBulkOpen((v) => !v)}
          actionProps={{ 'aria-expanded': bulkOpen }}
        >
          {bulkOpen && canBulk && bulkWords}
          <div className="rack">
            {shownOpen.map(({ task }) => (
              <TaskRow key={task.id} {...rowProps(task)} />
            ))}
          </div>
          {hidden.length > 0 && (
            <Disclosure
              open={false}
              onToggle={() => setShowAllOpen(true)}
              label={dueToday ? `${hidden.length} weitere, davon ${dueToday} heute fällig` : `${hidden.length} weitere`}
            />
          )}
        </Section>
      )}

      {nextDays}

      {/* Eilt nie: steht deshalb unten und nicht vor den Aufgaben */}
      {prompt === 'backup' && (
        <Prompt
          action="Sicherung ansehen"
          text={cloudTrouble || (savedBefore ? 'Letzte Sicherung vor über einem Monat' : 'Deine Aufgaben liegen nur auf diesem Handy')}
          onAction={onOpenSettings}
          onDismiss={onSnoozeBackup}
          dismissLabel="Später sichern"
        />
      )}

      {(done.length > 0 || pastEvents.length > 0) && (
        <Disclosure
          open={showDone}
          onToggle={() => setShowDone((v) => !v)}
          label={[
            done.length > 0 && `${done.length} erledigt`,
            pastEvents.length > 0 && (pastEvents.length === 1 ? '1 Termin vorbei' : `${pastEvents.length} Termine vorbei`)
          ]
            .filter(Boolean)
            .join(', ')}
        >
          <div className="rack">
            {done.map((task) => (
              <TaskRow key={task.id} {...rowProps(task)} />
            ))}
            {pastEvents.length > 0 && <EventList events={pastEvents} onSelectEvent={onSelectEvent} showCalendarName={showCalendarName} />}
          </div>
        </Disclosure>
      )}

      {/* Nur solange die App leer ist; danach steht es in den Einstellungen */}
      {!nextcloud?.enabled && tasks.length === 0 && events.length === 0 && (
        <button type="button" onClick={onOpenSyncSettings} className="btn btn-secondary">
          Nextcloud verbinden
        </button>
      )}
    </div>
  );
}
