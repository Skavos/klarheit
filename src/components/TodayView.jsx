import React, { useMemo, useRef, useState } from 'react';
import { X, ChevronRight } from 'lucide-react';
import TaskRow from './TaskRow';
import DayEvents from './DayEvents';
import { EventList } from './ui/Calendar';
import MonthView from './MonthView';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import Suggestions, { togglePick } from './Suggestions';
import { readDraft, writeDraft } from '../hooks/useDraft';
import { toISODate, addDays, isActiveFocusToday, calcBookedMinutes, sortEvents, eventTimeState, minutesNow, pickPrompt, byDate } from '../utils/dates';
import { SUGGESTED, anyDue, fixedTasks, plannedLater, suggestions } from '../utils/today';

const HEAVY_DAY_MINUTES = 300;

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

/** Morgens: fünf Vorschläge, höchstens drei. Was angehakt ist, bleibt auch nach einem Wechsel der Seite angehakt. */
function Ask({ list, later, today, heavyDay, projectNames, onApply }) {
  const [picks, setPicks] = useState(() => {
    const draft = readDraft('aussuchen');
    return draft?.day === today ? draft.ids : [];
  });
  const chosen = picks.filter((id) => [...list, ...later].some(({ task }) => task.id === id));
  const save = (ids) => {
    setPicks(ids);
    writeDraft('aussuchen', ids.length > 0 ? { day: today, ids } : null);
  };
  return (
    <Section title="Was zählt heute?" aside={heavyDay ? 'viele Termine, eine reicht' : 'höchstens drei'}>
      <Suggestions list={list} later={later} picks={chosen} onToggle={(id) => save(togglePick(id)(chosen))} projectNames={projectNames}>
        <button
          type="button"
          onClick={() => {
            writeDraft('aussuchen', null);
            onApply(chosen, []);
          }}
          className={`btn mb-2 mt-1 ${chosen.length > 0 ? 'btn-primary min-w-[7.5rem]' : 'btn-secondary'}`}
        >
          {chosen.length > 0 ? 'Fertig' : 'Nichts aussuchen'}
        </button>
      </Suggestions>
    </Section>
  );
}

export default function TodayView({
  tasks,
  events,
  nextcloud,
  projectNames,
  since, // Tag, an dem die App zuletzt offen war: Was seitdem offen blieb, wird einmal vorgeschlagen
  importantDone = 0,
  asked = false, // heute schon ausgesucht oder weggelegt: nicht noch einmal fragen
  onApplyPicks,
  onOpenSyncSettings,
  onOpenFocusPicker,
  onOpenUpcoming,
  onOpenDayClose,
  onPlanWeek,
  onSnoozeBackup,
  onDismissNews,
  onSelectEvent,
  onSelectTask,
  rowActions,
  dayClosed = false,
  news = '', // '' | 'days' | 'moved': was sich durch eine neue Fassung geändert hat
  backupDue = false,
  cloudTrouble = '', // Sicherung in Nextcloud klappt nicht: der Grund
  onOpenSettings,
  savedBefore = false
}) {
  const [showDone, setShowDone] = useState(false);

  const today = toISODate();
  const day = dayClosed ? addDays(today, 1) : today;
  const showCalendarName = (nextcloud?.calendars || []).length > 1;
  const dayEvents = useMemo(() => events.filter((e) => e.date === day).sort(sortEvents), [events, day]);
  // Vorbei ist vorbei: Vergangene Termine wandern zu den erledigten Aufgaben
  const now = minutesNow();
  const pastEvents = dayEvents.filter((e) => eventTimeState(e, today, now) === 'past');
  const openEvents = dayEvents.filter((e) => !pastEvents.includes(e));
  const heavyDay = calcBookedMinutes(dayEvents) >= HEAVY_DAY_MINUTES;

  const important = useMemo(
    () => tasks.filter((t) => (dayClosed ? t.isFocus && t.focusDate === day && t.status !== 'done' : isActiveFocusToday(t, today))).sort(byDate),
    [tasks, dayClosed, day, today]
  );
  // „Erledigt, was heute zählt.“ wird nur scharf, wenn eben noch etwas offen war, nicht bei jedem Öffnen
  const wasOpen = useRef(false);
  if (important.length > 0) wasOpen.current = true;
  // Darunter, ohne Aussuchen: Frist an diesem Tag, fester Tag, Wiederholung
  const fixed = useMemo(() => fixedTasks(tasks, day), [tasks, day]);
  const list = useMemo(() => suggestions(tasks, today, since), [tasks, today, since]);
  const later = useMemo(() => plannedLater(tasks, today, since), [tasks, today, since]);
  const due = useMemo(() => anyDue(tasks, day), [tasks, day]);
  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);

  // Solange heute Abend noch ein Termin kommt, ist der Tag nicht vorbei (spätestens ab 21 Uhr doch)
  const hour = new Date().getHours();
  // Gefragt wird einmal am Tag. Ab 18 Uhr nicht mehr, dann geht es mit „Tag abschließen“ um morgen
  const ask = !dayClosed && important.length === 0 && importantDone === 0 && !asked && hour < 18 && list.length > 0;
  // Was bei den Vorschlägen steht, braucht darunter keine zweite Zeile
  const offered = useMemo(() => (ask ? list.slice(0, SUGGESTED).map(({ task }) => task.id) : undefined), [ask, list]);
  const prompt = pickPrompt({
    evening: hour >= 21 || (hour >= 18 && openEvents.every((e) => e.allDay)),
    dayClosed,
    hasTasks: tasks.length > 0,
    news,
    backupDue
  });

  const rowProps = (task) => ({
    task,
    projectName: projectNames[task.projectId] || '',
    showList: true,
    onSelect: onSelectTask,
    ...rowActions
  });

  // Termine stehen fest und erklären sich selbst: keine sichtbare Überschrift, nur Uhrzeit und Titel
  const eventsSection = (
    <section aria-label="Termine" className="plain">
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

  // Wie im Tagesfenster entscheidet der jeweilige Tag: Ausgesuchtes kann später noch eine Frist haben.
  const calendar = <MonthView events={events} tasks={tasks} day={day} onOpenDay={onOpenUpcoming} onSelectTask={onSelectTask} onPlanWeek={onPlanWeek} above={offered} />;

  const alsoSection = fixed.length > 0 && (
    // Ohne Überschrift: Die Linie trennt es vom Ausgesuchten, und rechts steht, warum es dasteht
    <section aria-label="Von selbst dran" className="rack">
      <div className="chart-line" />
      {fixed.map(({ task, reason }) => (
        <TaskRow key={task.id} {...rowProps(task)} reason={reason} />
      ))}
    </section>
  );

  // Tag ist abgeschlossen: nur noch, was morgen zählt
  if (dayClosed) {
    return (
      <div className="flex flex-1 flex-col gap-2.5">
        {eventsSection}
        <div className="card">
          <Section title="Morgen" action={important.length > 0 ? 'Ändern' : 'Aussuchen'} onAction={onOpenDayClose} actionProps={{ 'aria-label': important.length > 0 ? 'Auswahl für morgen ändern' : 'Für morgen aussuchen' }}>
            {important.length === 0 ? (
              <p className="row-text">Noch nichts ausgesucht. Das geht auch morgen früh.</p>
            ) : (
              <div className="rack">
                {important.map((task) => (
                  <TaskRow key={task.id} {...rowProps(task)} big />
                ))}
              </div>
            )}
          </Section>
          {alsoSection}
        </div>
        {calendar}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-2.5">
      {/* Der eine Hinweis liegt immer hier, darunter bleibt die Reihenfolge jeden Tag gleich */}
      {prompt === 'close' && (
        <Prompt
          action="Tag abschließen"
          text={`${done.length > 0 ? `${done.length} erledigt. ` : ''}Aussuchen, was morgen zählt`}
          onAction={onOpenDayClose}
        />
      )}
      {prompt === 'news' && (
        <section className="notice flex items-stretch">
          <p className="min-w-0 flex-1 py-3 text-sm leading-snug text-primary">
            {news === 'days'
              ? 'Neu: Jeder Tag fängt frisch an. Was offen bleibt, liegt in der Liste und wird am nächsten Tag vorgeschlagen.'
              : '„Wartet auf“ und „Falls etwas dazwischenkommt“ stehen jetzt in der Beschreibung.'}
          </p>
          <button type="button" onClick={onDismissNews} aria-label="Hinweis schließen" className="edge-btn hover:bg-transparent !text-primary">
            <X className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>
        </section>
      )}

      {eventsSection}

      <div className="card">
        {ask ? (
          <Ask list={list} later={later} today={today} heavyDay={heavyDay} projectNames={projectNames} onApply={onApplyPicks} />
        ) : (
          <Section title="Heute" action={important.length > 0 ? 'Ändern' : 'Aussuchen'} onAction={onOpenFocusPicker} actionProps={{ 'aria-label': important.length > 0 ? 'Auswahl für heute ändern' : 'Für heute aussuchen' }}>
            {important.length > 0 && (
              <div className="rack">
                {important.map((task) => (
                  <TaskRow key={task.id} {...rowProps(task)} big />
                ))}
              </div>
            )}
            {important.length === 0 && importantDone === 0 && <p className="row-text">{due ? 'Nichts ausgesucht.' : 'Nichts ausgesucht, nichts fällig.'}</p>}
            {/* Ist noch eine Frist offen, wäre „Erledigt, was heute zählt.“ falsch. Mit der letzten wird der Satz wahr und scharf */}
            {important.length === 0 && importantDone > 0 && (
              <p key={due ? 'offen' : 'fertig'} className={`task-big pb-3 ${wasOpen.current ? 'sharpen' : ''}`}>
                {due ? 'Ausgesuchtes erledigt.' : 'Erledigt, was heute zählt.'}
              </p>
            )}
          </Section>
        )}
        {alsoSection}
      </div>

      {calendar}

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
          className="plain"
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
