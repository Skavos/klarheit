import React, { useMemo, useState } from 'react';
import { Check, X, ChevronRight } from 'lucide-react';
import TaskRow from './TaskRow';
import TaskCheck from './ui/TaskCheck';
import { EventList } from './ui/Calendar';
import NextDays from './NextDays';
import Chip, { ChipRow } from './ui/Chip';
import Section from './ui/Section';
import Disclosure from './ui/Disclosure';
import {
  toISODate,
  addDays,
  formatDate,
  quickDates,
  isStaleFocus,
  isActiveFocusToday,
  calcBookedMinutes,
  sortEvents,
  eventTimeState,
  minutesNow,
  openOnToday,
  tasksOnDay,
  pickPrompt,
  byDeadline
} from '../utils/dates';

export const MAX_IMPORTANT = 3;
const HEAVY_DAY_MINUTES = 300;

const SHOWN_OPEN = 3; // so viele auf einen Blick, der Rest auf Tippen

/** Der eine Hinweis: grüner Streifen, eine Aktion, rechts wegtippen. */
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
  onOpenDayClose, // jederzeit unten, ab 18 Uhr als Hinweis oben; danach „Ändern“
  onPlanWeek,
  onSnoozeWeekPlan,
  onSnoozeBackup,
  onSelectEvent,
  onToggleDone,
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
  weekPlanDue = false,
  backupDue = false,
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
    () => tasks.filter((t) => (dayClosed ? t.isFocus && t.focusDate === day && t.status !== 'done' : isActiveFocusToday(t, today))).sort(byDeadline),
    [tasks, dayClosed, day, today]
  );
  const stale = useMemo(() => tasks.filter((t) => isStaleFocus(t, today)), [tasks, today]);

  // Steht auch an: Fälliges und auf heute Gelegtes, Ältestes zuerst
  const evening = new Date().getHours() >= 18;
  const open = useMemo(() => openOnToday(tasks, today, !evening), [tasks, today, evening]);
  const late = useMemo(() => open.filter(({ task, since }) => since < today && task.status !== 'projects').map(({ task }) => task), [open, today]);
  // Was heute schon oben steht, muss unter „Nächste Tage“ nicht noch einmal kommen
  const laterTasks = useMemo(() => tasks.filter((t) => !isActiveFocusToday(t, today)), [tasks, today]);

  const alsoTomorrow = useMemo(
    () => (dayClosed ? tasksOnDay(tasks, day).filter((x) => x.reason !== 'important') : []),
    [tasks, dayClosed, day]
  );

  const done = useMemo(() => tasks.filter((t) => t.status === 'done' && t.completedAt === today), [tasks, today]);

  const prompt = pickPrompt({
    evening,
    dayClosed,
    hasTasks: tasks.length > 0,
    staleCount: stale.length,
    overdueCount: late.length,
    welcomeBack,
    weekPlanDue,
    backupDue
  });

  const rowProps = (task) => ({
    task,
    projectName: task.projectId ? projectMap[task.projectId] : '',
    onToggleDone,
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
            onBulkReschedule(late, q.value, q.label);
          }}
        >
          {q.label}
        </Chip>
      ))}
    </ChipRow>
  );

  const eventsSection = (
    <Section title="Termine">
      <EventList
        events={openEvents}
        onSelectEvent={onSelectEvent}
        showCalendarName={showCalendarName}
        emptyText={pastEvents.length > 0 ? 'Keine mehr.' : 'Keine.'}
      />
    </Section>
  );

  const nextDays = <NextDays events={events} tasks={laterTasks} from={addDays(day, 1)} onOpenDay={onOpenUpcoming} onPlanWeek={onPlanWeek} />;

  // Tag ist abgeschlossen: nur noch, was morgen zählt
  if (dayClosed) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        {eventsSection}
        <Section title="Morgen wichtig" action={important.length > 0 ? 'Ändern' : 'Aussuchen'} onAction={onOpenDayClose}>
          {important.length === 0 ? (
            <p className="row-text">Noch nichts ausgesucht. Das geht auch morgen früh.</p>
          ) : (
            <div className="rack">
              {important.map((task) => (
                <TaskRow key={task.id} {...rowProps(task)} forDay={day} />
              ))}
            </div>
          )}
        </Section>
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

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Der eine Hinweis liegt immer hier, darunter bleibt die Reihenfolge jeden Tag gleich */}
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
        <section className="notice space-y-3 py-3">
          <p className="text-base leading-snug text-primary">
            Schön, dass du wieder da bist. {late.length} Aufgaben sind liegen geblieben. Alle neu legen auf:
          </p>
          {bulkChips}
        </section>
      )}

      {eventsSection}

      {prompt === 'stale' && (
        <Section
          title={stale.every((t) => t.focusDate === addDays(today, -1)) ? 'Von gestern übrig' : 'Vom letzten Mal übrig'}
          action={stale.length > 1 && 'Alle weglegen'}
          onAction={() => onReleaseAllStaleFocus(stale)}
        >
          <div className="rack">
            {stale.map((t) => (
              <div key={t.id} className="strip flex flex-wrap items-stretch">
                {/* Gestern erledigt und nur nicht abgehakt: ein Tipp genügt */}
                <TaskCheck onToggle={() => onToggleDone(t)} label={`„${t.title}“ abhaken`} />
                <span className="flex min-w-0 flex-[1_1_7.5rem] items-center break-words py-2.5 pr-2 text-base leading-snug text-primary">
                  <span className="min-w-0">
                    {t.title}
                    {/* Ausweichplan genau dann zeigen, wenn er gebraucht wird */}
                    {t.planB && <span className="block text-sm text-secondary">Falls etwas dazwischenkommt: {t.planB}</span>}
                  </span>
                </span>
                <span className="-mr-3 ml-auto flex max-w-full flex-wrap justify-end">
                  <button type="button" onClick={() => onConfirmStaleFocus(t)} className="text-btn !m-0">
                    Heute
                  </button>
                  <button type="button" onClick={() => onReleaseStaleFocus(t)} aria-label={`„${t.title}“ weglegen, zurück zu „Zu tun“`} className="text-btn !m-0">
                    Weglegen
                  </button>
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title="Heute wichtig" action={important.length > 0 ? 'Ändern' : 'Aussuchen'} onAction={onOpenFocusPicker} actionProps={{ 'aria-label': important.length > 0 ? 'Heute wichtig ändern' : 'Aufgabe für heute aussuchen' }}>
        {important.length > 0 && (
          <div className="rack">
            {important.map((task) => (
              <TaskRow key={task.id} {...rowProps(task)} />
            ))}
          </div>
        )}
        {important.length === 0 && importantDone === 0 && (
          <p className="row-text">{heavyDay ? 'Du hast heute viele Termine. Eine Aufgabe reicht.' : 'Noch nichts ausgesucht, höchstens drei.'}</p>
        )}
        {important.length === 0 && importantDone > 0 && (
          <p className="row-text flex items-center gap-2 !text-primary">
            <Check className="h-4 w-4 text-accent" strokeWidth={2.4} />
            {importantDone === 1 ? 'Das Wichtige für heute ist erledigt.' : `Alle ${importantDone} wichtigen Aufgaben sind erledigt.`}
          </p>
        )}
      </Section>

      {open.length > 0 && (
        <Section
          title="Steht auch an"
          action={canBulk && 'Übriges verschieben'}
          onAction={() => setBulkOpen((v) => !v)}
          actionProps={{ 'aria-expanded': bulkOpen }}
        >
          {bulkOpen && canBulk && <div className="pb-3">{bulkChips}</div>}
          <div className="rack">
            {shownOpen.map(({ task }) =>
              task.status === 'projects' ? (
                <button key={task.id} type="button" onClick={() => onSelectTask(task)} className="strip flex min-h-[48px] w-full items-center py-2.5 text-left hover:bg-elevated">
                  <span className="w-14 shrink-0 text-sm text-secondary">Projekt</span>
                  <span className="min-w-0 flex-1 break-words">
                    <span className="block text-base leading-snug text-primary">{task.title}</span>
                    <span className="block text-sm text-secondary">Ziel {task.dueDate === today ? 'heute' : formatDate(task.dueDate, { weekday: true })}</span>
                  </span>
                  <ChevronRight className="ml-2 h-4 w-4 shrink-0 text-muted" strokeWidth={2} />
                </button>
              ) : (
                <TaskRow key={task.id} {...rowProps(task)} reschedule />
              )
            )}
          </div>
          {shownOpen.length < open.length && <Disclosure open={false} onToggle={() => setShowAllOpen(true)} label={`${open.length - shownOpen.length} weitere`} />}
        </Section>
      )}

      {nextDays}

      {/* Eilt nie: steht deshalb unten und nicht vor den Aufgaben */}
      {prompt === 'backup' && (
        <Prompt
          action="Alles sichern"
          text={savedBefore ? 'Letzte Sicherung vor über einem Monat' : 'Deine Aufgaben liegen nur auf diesem Handy'}
          onAction={() => window.open('/Tresor/', '_blank', 'noopener')}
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
              <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} onSelect={onSelectTask} />
            ))}
            {pastEvents.length > 0 && <EventList events={pastEvents} onSelectEvent={onSelectEvent} showCalendarName={showCalendarName} />}
          </div>
        </Disclosure>
      )}

      {/* Wer früher fertig ist, muss nicht bis zum Hinweis um 18 Uhr warten. Hier reißt das Blatt ab */}
      {prompt !== 'close' && tasks.length > 0 && (
        <button type="button" onClick={onOpenDayClose} className="tear-line btn btn-ghost">
          Tag abschließen
        </button>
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
